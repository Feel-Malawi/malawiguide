"""Read-only preparation for the existing NOAA workflow's deterministic cadence.

Staging only: no commits to main, Pages deploys, new schedules, or new credentials.
Runtime scope activation requires the verified owner gate and an atomic cutover.
"""
import contextlib
import datetime as dt
import io
import json
import os
import urllib.request
from noaa_gfs_candidate import OWNER, REPO_ID, UTC, require, iso, sha, read_url, candidate, validate_registry
from noaa_gfs_publish import api, content
import noaa_gfs_probe as probe
from noaa_gfs_public_verify import verify_current_snapshot

QA_REF = "refs/heads/qa/noaa-gfs-probe-20261204"
MAX_REUSE_HOURS = 10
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

def preflight():
    require(os.environ.get("GITHUB_REPOSITORY")==OWNER and os.environ.get("GITHUB_REPOSITORY_ID")==REPO_ID,"repository boundary")
    require(os.environ.get("GITHUB_REF")==QA_REF,"staging branch only")
    repo=api("repos/"+OWNER)
    require(str(repo["id"])==REPO_ID and repo["owner"]["login"]=="Feel-Malawi" and not repo["private"] and repo["default_branch"]=="main","repo identity")
    pages=api("repos/"+OWNER+"/pages")
    require(pages["cname"]=="feelmalawi.com" and pages["https_enforced"] and pages["source"]=={"branch":"main","path":"/"} and pages["build_type"]=="legacy","Pages boundary")
    head=api("repos/"+OWNER+"/git/ref/heads/main")["object"]["sha"]
    blob,source=content("live/snapshot.json",head)
    _,registry_bytes=content("live/locations.json",head)
    registry=json.loads(registry_bytes)
    validate_registry(registry)
    public=read_url("https://feelmalawi.com/live/snapshot.json?weather_stage="+os.environ["GITHUB_RUN_ID"])
    require(sha(public)==sha(source),"public/source divergence; no overwrite")
    data=json.loads(source)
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
    job=[x for x in jobs if x["name"]=="probe"]
    require(len(job)==1,"actual job identity")
    return candidate(old,registry,series,fetched,{"request_id":"weather-stage-"+str(run_id),"run_url":"https://github.com/"+OWNER+"/actions/runs/"+str(run_id),"run_id":run_id,"job_id":job[0]["id"],"source_commit":os.environ["GITHUB_SHA"]})

def main():
    head,blob,old,registry=preflight()
    model=latest_init()
    now=dt.datetime.now(UTC)
    require(dt.timedelta(0)<=now-iso(model)<=dt.timedelta(hours=24),"model freshness")
    require(iso(model)>=iso(old["weather_acquisition"]["model_init_at"]),"model regression")
    if reusable(old,registry,model,now):
        verify_current_snapshot()
        print("WEATHER_STAGE_REUSE_PASS "+json.dumps({"source_main":head,"snapshot_blob":blob,"model_init_at":model,"locations":16,"records":old["weather_acquisition"]["hourly_records"],"mode":"READ_ONLY","runtime_p0":"NOT_AUTHORIZED"}),flush=True)
        return
    out=acquire(old,registry,model)
    print("WEATHER_STAGE_CANDIDATE_PASS "+json.dumps({"source_main":head,"snapshot_blob":blob,"model_init_at":model,"locations":16,"records":out["weather_acquisition"]["hourly_records"],"mode":"READ_ONLY","runtime_p0":"NOT_AUTHORIZED"}),flush=True)

if __name__=="__main__":
    main()
