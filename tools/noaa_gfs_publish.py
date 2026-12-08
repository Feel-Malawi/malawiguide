"""One-time controlled publication of a tested deterministic candidate.

A verified operator has performed P0 externally for this exact candidate. The
request is short-lived, bound to the actor, candidate, expected snapshot blob,
and original job. This is NOT a scheduled publication permission. No credentials
other than the repo-scoped ephemeral GITHUB_TOKEN are used.
"""
import base64
import datetime as dt
import gzip
import io
import json
import os
import subprocess
import time
import zipfile
from pathlib import Path
from noaa_gfs_candidate import OWNER,REPO_ID,UTC,require,iso,sha,read_url,candidate

def api(path,method="GET",payload=None,raw=False):
    args=["gh","api","--method",method,path]
    if payload is not None:
        args+=["--input","-"]
    run=subprocess.run(args,input=None if payload is None else json.dumps(payload).encode(),capture_output=True,timeout=45)
    if run.returncode:
        import re
        status=re.search(r"HTTP (\d{3})",run.stderr.decode("utf-8",errors="replace"))
        raise RuntimeError("GitHub API "+method+" "+path+" failed, HTTP "+(status.group(1) if status else "unknown"))
    return run.stdout if raw else json.loads(run.stdout)

def content(path,ref):
    obj=api("repos/"+OWNER+"/contents/"+path+"?ref="+ref)
    require(obj["type"]=="file" and obj["encoding"]=="base64","file type")
    return obj["sha"],base64.b64decode(obj["content"])

def log_text(raw):
    if raw.startswith(b"\x1f\x8b"):
        raw=gzip.decompress(raw)
    if raw.startswith(b"PK\x03\x04"):
        with zipfile.ZipFile(io.BytesIO(raw)) as z:
            return "\n".join(z.read(n).decode("utf-8",errors="strict") for n in z.namelist() if not n.endswith("/"))
    return raw.decode("utf-8",errors="strict")

def one(lines,marker):
    vals=[l.split(marker,1)[1] for l in lines if marker in l]
    require(len(vals)==1,"missing or duplicate "+marker)
    return vals[0]

def main():
    require(os.environ.get("GITHUB_REPOSITORY")==OWNER and os.environ.get("GITHUB_REPOSITORY_ID")==REPO_ID,"repository boundary")
    require(os.environ.get("GITHUB_REF")=="refs/heads/qa/noaa-gfs-probe-20261204" and os.environ.get("GITHUB_ACTOR")=="feelmalawi-hue","authorized branch actor")
    event=json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text())
    require(event["sender"]["login"]=="feelmalawi-hue" and event["head_commit"]["id"]==os.environ["GITHUB_SHA"],"push provenance")
    request=json.loads(Path("live/gfs-publish-request.json").read_text())
    now=dt.datetime.now(UTC)
    require(request["scope"]=="ONE_TIME_CONTROLLED_PUBLICATION" and request["repository_id"]==REPO_ID and request["actor"]=="feelmalawi-hue","request boundary")
    require(request["decision_id"]=="africa-guide-live-deterministic-weather-owner-20261208" and request["publication_decision_id"]=="africa-guide-live-repository-transfer-owner-20261208","decision reference")
    require(0<=(now-iso(request["p0_checked_at"])).total_seconds()<=900 and now<=iso(request["expires_at"]),"expired preflight")
    require(request["budget_net_eur"]==0 and request["p0_session_verified"] is True,"external preflight missing")
    repo=api("repos/"+OWNER)
    require(str(repo["id"])==REPO_ID and repo["owner"]["login"]=="Feel-Malawi" and not repo["private"] and repo["default_branch"]=="main","repo API identity")
    pages=api("repos/"+OWNER+"/pages")
    require(pages["cname"]=="feelmalawi.com" and pages["https_enforced"] and pages["source"]=={"branch":"main","path":"/"} and pages["build_type"]=="legacy","Pages source")
    run=api("repos/"+OWNER+"/actions/runs/"+str(request["run_id"]))
    job=api("repos/"+OWNER+"/actions/jobs/"+str(request["job_id"]))
    require(run["workflow_id"]==441292088 and run["head_sha"]==request["source_commit"] and run["conclusion"]=="success" and run["head_branch"]=="qa/noaa-gfs-probe-20261204","candidate run identity")
    require(job["run_id"]==run["id"] and job["conclusion"]=="success" and job["name"]=="probe","candidate job identity")
    # The current authorized operator read the original public weather job logs.
    # Persist only non-sensitive forecast series and proof; verify the exact
    # candidate digest before any write. No runner credential escalation.
    evidence=json.loads(Path("live/gfs-validated-series.json").read_text())
    proof=evidence["proof"]
    require(proof["candidate_sha256"]==request["candidate_sha256"] and proof["base_snapshot_sha256"]==request["base_snapshot_sha256"] and proof["run_id"]==run["id"] and proof["job_id"]==job["id"] and proof["publication"]=="STAGING_READ_ONLY","candidate proof")
    series=evidence["series"]
    require(len(series)==16 and sum(len(x["hours"]) for x in series)==proof["records"],"series completeness")
    main=api("repos/"+OWNER+"/git/ref/heads/main")["object"]["sha"]
    blob,old_bytes=content("live/snapshot.json",main)
    require(blob==request["expected_snapshot_blob"] and sha(old_bytes)==proof["base_snapshot_sha256"],"concurrent snapshot change; refuse overwrite")
    _,registry_bytes=content("live/locations.json",main)
    _,old_registry=content("live/locations.json",proof["source_main"])
    require(registry_bytes==old_registry,"registry changed")
    old=json.loads(old_bytes)
    fetched=iso(proof["fetched_at"])
    require(0<=(now-fetched).total_seconds()<14*3600,"candidate freshness")
    out=candidate(old,json.loads(registry_bytes),series,fetched,{"request_id":proof["request_id"],"run_url":"https://github.com/"+OWNER+"/actions/runs/"+str(run["id"]),"run_id":run["id"],"job_id":job["id"],"source_commit":run["head_sha"]})
    require(all(any(abs((iso(h["valid_at"])-now).total_seconds())<=5400 for day in x["forecast"] for h in day["hour"]) for x in out["locations"]),"current coverage")
    payload=(json.dumps(out,ensure_ascii=False,indent=2,allow_nan=False)+"\n").encode()
    require(sha(payload)==proof["candidate_sha256"],"exact staged candidate hash")
    print("CONTROLLED_PUBLICATION_PREFLIGHT_PASS "+json.dumps({"source_blob":blob,"candidate_sha256":sha(payload),"source_main":main,"run_id":run["id"],"p0_checked_at":request["p0_checked_at"]}),flush=True)
    written=api("repos/"+OWNER+"/contents/live/snapshot.json","PUT",{"message":"Publish verified deterministic NOAA forecast candidate","content":base64.b64encode(payload).decode("ascii"),"sha":blob,"branch":"main"})
    commit=written["commit"]["sha"]
    new_blob,new_bytes=content("live/snapshot.json",commit)
    require(new_bytes==payload,"production source readback")
    print("CONTROLLED_PUBLICATION_COMMIT "+json.dumps({"commit":commit,"blob":new_blob,"candidate_sha256":sha(payload),"locations":16,"records":proof["records"]}),flush=True)
    build=api("repos/"+OWNER+"/pages/builds","POST")
    print("EXPLICIT_PAGES_BUILD_REQUEST "+json.dumps(build),flush=True)
    for n in range(5):
        time.sleep(45)
        try:
            status=api("repos/"+OWNER+"/pages/builds/latest")
            public=read_url("https://feelmalawi.com/live/snapshot.json?weather_verify="+os.environ["GITHUB_RUN_ID"]+"-"+str(n))
            if status["status"]=="built" and sha(public)==sha(payload):
                print("DETERMINISTIC_PRODUCTION_PASS "+json.dumps({"commit":commit,"build_commit":status.get("commit"),"public_sha256":sha(public),"records":proof["records"],"locations":16,"runtime":"CONTROLLED_ONE_TIME","automatic_schedule":"NOT_ACTIVATED"}),flush=True)
                return
        except (OSError,ValueError,subprocess.CalledProcessError,RuntimeError) as exc:
            print("Public verification attempt "+str(n+1)+": "+type(exc).__name__,flush=True)
    raise RuntimeError("PUBLICATION_COMMIT_EXISTS; exact public snapshot not yet verified")

if __name__=="__main__":
    main()
