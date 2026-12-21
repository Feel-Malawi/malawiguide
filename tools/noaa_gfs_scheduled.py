"""Weather-only cadence for the existing NOAA workflow; scoped owner decision.
QA is read-only. Main may publish only the validated weather snapshot.
"""
import base64
import contextlib
import datetime as dt
import io
import json
import os
import time
from pathlib import Path
import urllib.request
from noaa_gfs_candidate import OWNER, REPO_ID, UTC, require, iso, sha, read_url, candidate, validate_registry
from noaa_gfs_publish import api, content
import noaa_gfs_probe as probe
from noaa_gfs_public_verify import verify_current_snapshot

QA_REF = "refs/heads/qa/noaa-gfs-probe-20261204"
MAX_REUSE_HOURS = 10
MAIN_REF = "refs/heads/main"
APPROVAL = "africa-guide-weather-runtime-scope-owner-20261221"
RECEIPT = "operations/2026-12-21-weather-runtime-cutover.json"
RUN_LIST = "https://api.dynamical.org/v1/forecasts/runs?dataProductId=noaa-gfs-forecast&limit=1"

def latest_init():
    req = urllib.request.Request(RUN_LIST, headers={"Accept":"application/json","User-Agent":"FeelMalawi-Weather/1.0"})
    with urllib.request.urlopen(req,timeout=30) as res:
        require(res.status == 200,"model listing HTTP")
        raw = res.read(100001)
        require(len(raw)<=100000,"model listing size")
    info=json.loads(raw)
    require(info["dataProductId"]=="noaa-gfs-forecast" and len(info["runs"])==1,"model listing identity")
    return info["runs"][0]["initTime"]

def preflight(production=False):
    require(os.environ.get("GITHUB_REPOSITORY")==OWNER and os.environ.get("GITHUB_REPOSITORY_ID")==REPO_ID,"repository boundary")
    require(os.environ.get("GITHUB_REF")== (MAIN_REF if production else QA_REF),"execution branch boundary")
    if production:
        require(os.environ.get("GITHUB_EVENT_NAME") in ("schedule","workflow_dispatch"),"approved trigger")
        require(os.environ.get("GITHUB_ACTOR")=="feelmalawi-hue","approved scheduler actor")
        require(os.environ.get("RUNNER_ENVIRONMENT")=="github-hosted","standard hosted runner boundary")
        require(os.environ.get("FM_WEATHER_APPROVAL")==APPROVAL,"owner approval missing")
    repo=api("repos/"+OWNER)
    require(str(repo["id"])==REPO_ID and repo["owner"]["login"]=="Feel-Malawi" and not repo["private"] and repo["default_branch"]=="main","repo identity")
    pages=api("repos/"+OWNER+"/pages")
    require(pages["cname"]=="feelmalawi.com" and pages["https_enforced"] and pages["source"]=={"branch":"main","path":"/"} and pages["build_type"]=="legacy","Pages boundary")
    head=api("repos/"+OWNER+"/git/ref/heads/main")["object"]["sha"]
    if production:
        for path in (".github/workflows/noaa-gfs-probe.yml","tools/noaa_gfs_scheduled.py","tools/noaa_gfs_candidate.py","tools/noaa_gfs_probe.py","tools/noaa_gfs_publish.py","tools/noaa_gfs_public_verify.py",RECEIPT):
            _,current=content(path,head)
            require(current==Path(path).read_bytes(),"workflow source changed: "+path)
        receipt=json.loads(Path(RECEIPT).read_text())
        require(receipt["detail"]["approval_id"]==APPROVAL and receipt["detail"]["scope"]=="WEATHER_ONLY" and receipt["detail"]["editorial_timing_os"]=="HOLD" and receipt["detail"]["budget_net_eur"]==0,"scope receipt")
        _,link=content(".aihq/project-link.json",head)
        p=json.loads(link)
        require(p["project_ids"]==["africa-guide"] and p["storage_owner_ref"]==OWNER and p["storage_mode"]=="FEDERATED","canonical project link")
    blob,source=content("live/snapshot.json",head)
    _,registry_bytes=content("live/locations.json",head)
    registry=json.loads(registry_bytes)
    validate_registry(registry)
    public=read_url("https://feelmalawi.com/live/snapshot.json?weather_stage="+os.environ["GITHUB_RUN_ID"])
    data=json.loads(source)
    if sha(public)!=sha(source) and production:
        require(data.get("weather_acquisition",{}).get("acquisition_purpose")=="GitHub Actions weather-only autonomous acquisition","unrecognized public/source divergence")
        deliver(source,request_build=False)
        public=read_url("https://feelmalawi.com/live/snapshot.json?weather_recovered="+os.environ["GITHUB_RUN_ID"])
    require(sha(public)==sha(source),"public/source divergence; no overwrite")
    require(data["schema"]==1 and data["timezone"]=="Africa/Blantyre","snapshot schema and zone")
    return head,blob,data,registry

def reusable(data,registry,model,now):
    m=data["weather_acquisition"]
    if m["model_init_at"]!=model: return False
    if not (dt.timedelta(0)<=now-iso(m["fetched_at"])<dt.timedelta(hours=MAX_REUSE_HOURS)): return False
    if not (dt.timedelta(0)<=now-iso(model)<=dt.timedelta(hours=24)): return False
    if len(data["locations"])!=16 or {x["id"] for x in data["locations"]}!={x[0] for x in registry}: return False
    total=0
    for loc in data["locations"]:
        if loc["kind"]!="model_forecast" or loc["status"]!="available" or loc["model_init_at"]!=model or loc["fetched_at"]!=m["fetched_at"]: return False
        hours=[h for day in loc["forecast"] for h in day["hour"]]
        if len(hours)<48 or not any(abs((iso(h["valid_at"])-now).total_seconds())<=5400 for h in hours): return False
        if not all((iso(b["valid_at"])-iso(a["valid_at"])).total_seconds()==3600 for a,b in zip(hours,hours[1:])): return False
        total+=len(hours)
    return total==m["hourly_records"]

def acquire(old,registry,model):
    series=[]
    for start in range(0,len(registry),5):
        subset=registry[start:start+5]
        for result,row in zip(probe.fetch(subset,model),subset):
            buf=io.StringIO()
            with contextlib.redirect_stdout(buf):
                probe.check(result,row,model)
            raw=buf.getvalue()
            print(raw,end="",flush=True)
            rows=[json.loads(line[len("GFS_SERIES "):]) for line in raw.splitlines() if line.startswith("GFS_SERIES ")]
            require(len(rows)==1,"one validated series")
            series.extend(rows)
    fetched=dt.datetime.now(UTC)
    run_id=int(os.environ["GITHUB_RUN_ID"])
    jobs=api("repos/"+OWNER+"/actions/runs/"+str(run_id)+"/jobs")["jobs"]
    job=[x for x in jobs if x["name"] in ("probe","weather") and x["status"]=="in_progress"]
    require(len(job)==1,"actual job identity")
    return candidate(old,registry,series,fetched,{"request_id":"weather-"+str(run_id),"run_url":"https://github.com/"+OWNER+"/actions/runs/"+str(run_id),"run_id":run_id,"job_id":job[0]["id"],"source_commit":os.environ["GITHUB_SHA"]})

def deliver(payload,request_build):
    expected=sha(payload)
    status=api("repos/"+OWNER+"/pages/builds/latest")
    if request_build or status["status"] not in ("building","queued"):
        build=api("repos/"+OWNER+"/pages/builds","POST")
        print("WEATHER_PAGES_BUILD_REQUEST "+json.dumps({"status":build.get("status"),"url":build.get("url")}),flush=True)
    for n in range(6):
        if n: time.sleep(35)
        head=api("repos/"+OWNER+"/git/ref/heads/main")["object"]["sha"]
        _,actual_source=content("live/snapshot.json",head)
        require(sha(actual_source)==expected,"weather source changed during deployment")
        status=api("repos/"+OWNER+"/pages/builds/latest")
        try:
            actual=read_url("https://feelmalawi.com/live/snapshot.json?weather_proof="+os.environ["GITHUB_RUN_ID"]+"-"+str(n))
        except (OSError,ValueError):
            continue
        if status["status"]=="built" and sha(actual)==expected:
            print("WEATHER_PUBLIC_PASS "+json.dumps({"source_main":head,"pages_commit":status.get("commit"),"source_sha256":expected,"public_sha256":sha(actual)}),flush=True)
            return
        print("WEATHER_PUBLIC_WAIT "+json.dumps({"attempt":n+1,"pages":status["status"],"match":sha(actual)==expected}),flush=True)
    raise RuntimeError("Weather source retained; public delivery not verified")

def publish(head,blob,registry,out):
    latest=api("repos/"+OWNER+"/git/ref/heads/main")["object"]["sha"]
    actual_blob,_=content("live/snapshot.json",latest)
    _,registry_bytes=content("live/locations.json",latest)
    require(actual_blob==blob and json.loads(registry_bytes)==registry,"CAS: weather snapshot or registry changed")
    for path in (".github/workflows/noaa-gfs-probe.yml",RECEIPT):
        _,data=content(path,latest)
        require(data==Path(path).read_bytes(),"scope changed before publication")
    out["scheduler_active"]=True
    out["weather_acquisition"]["acquisition_purpose"]="GitHub Actions weather-only autonomous acquisition"
    payload=(json.dumps(out,ensure_ascii=False,indent=2,allow_nan=False)+"\n").encode()
    written=api("repos/"+OWNER+"/contents/live/snapshot.json","PUT",{"message":"Update validated Malawi weather forecasts","content":base64.b64encode(payload).decode("ascii"),"sha":blob,"branch":"main"})
    commit=written["commit"]["sha"]
    _,saved=content("live/snapshot.json",commit)
    require(saved==payload,"source write readback")
    print("WEATHER_PUBLISH_COMMIT "+json.dumps({"commit":commit,"records":out["weather_acquisition"]["hourly_records"],"model_init_at":out["weather_acquisition"]["model_init_at"],"fetched_at":out["weather_acquisition"]["fetched_at"],"sha256":sha(payload)}),flush=True)
    deliver(payload,request_build=True)

def main():
    production=os.environ.get("FM_WEATHER_PRODUCTION")=="1"
    head,blob,old,registry=preflight(production)
    model=latest_init()
    now=dt.datetime.now(UTC)
    require(dt.timedelta(0)<=now-iso(model)<=dt.timedelta(hours=24),"model freshness")
    require(iso(model)>=iso(old["weather_acquisition"]["model_init_at"]),"model regression")
    force=production and os.environ.get("GITHUB_EVENT_NAME")=="workflow_dispatch" and os.environ.get("FM_WEATHER_FORCE")=="true"
    if not force and reusable(old,registry,model,now):
        verify_current_snapshot()
        print(("WEATHER_AUTONOMOUS_REUSE_PASS " if production else "WEATHER_STAGE_REUSE_PASS ")+json.dumps({"source_main":head,"snapshot_blob":blob,"model_init_at":model,"locations":16,"records":old["weather_acquisition"]["hourly_records"],"mode":"PRODUCTION" if production else "READ_ONLY"}),flush=True)
        return
    out=acquire(old,registry,model)
    if production:
        publish(head,blob,registry,out)
        print("WEATHER_AUTONOMOUS_PUBLISH_PASS",flush=True)
    else:
        print("WEATHER_STAGE_CANDIDATE_PASS "+json.dumps({"source_main":head,"snapshot_blob":blob,"model_init_at":model,"locations":16,"records":out["weather_acquisition"]["hourly_records"],"mode":"READ_ONLY"}),flush=True)

if __name__=="__main__":
    main()
