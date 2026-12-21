"""Read-only public verification; never acquire, publish, or request a build."""
import json
import os
import time
from pathlib import Path
from noaa_gfs_candidate import OWNER,REPO_ID,require,gh,sha,read_url

def verify_original_weather_candidate():
    require(os.environ.get("GITHUB_REPOSITORY")==OWNER and os.environ.get("GITHUB_REPOSITORY_ID")==REPO_ID,"repository boundary")
    require(os.environ.get("GITHUB_REF")=="refs/heads/qa/noaa-gfs-probe-20261204","verification branch only")
    proof=json.loads(Path("live/gfs-validated-series.json").read_text())["proof"]
    expected=proof["candidate_sha256"]
    source_sha=gh("repos/"+OWNER+"/git/ref/heads/main","--jq",".object.sha")
    source=read_url("https://raw.githubusercontent.com/"+OWNER+"/"+source_sha+"/live/snapshot.json")
    require(sha(source)==expected,"main snapshot is not the expected candidate; do not overwrite")
    data=json.loads(source)
    require(data["weather_acquisition"]["run_id"]==proof["run_id"] and len(data["locations"])==16 and sum(len(day["hour"]) for loc in data["locations"] for day in loc["forecast"])==proof["records"],"published provenance")
    for n in range(5):
        if n:time.sleep(45)
        status=json.loads(gh("repos/"+OWNER+"/pages/builds/latest"))
        try:
            actual=read_url("https://feelmalawi.com/live/snapshot.json?verify="+os.environ["GITHUB_RUN_ID"]+"-"+str(n))
        except (OSError,ValueError) as exc:
            print("PUBLIC_VERIFY_RETRY "+str(n+1)+" "+type(exc).__name__,flush=True)
            continue
        if status["status"]=="built" and sha(actual)==expected:
            print("DETERMINISTIC_PUBLIC_VERIFY_PASS "+json.dumps({"source_main":source_sha,"source_commit":"eb4b3f1f6d3feebf50e3a869cdf92439096c7c89","build_commit":status.get("commit"),"public_sha256":sha(actual),"source_sha256":sha(source),"exact_bytes":True,"locations":16,"records":proof["records"],"model_init_at":data["weather_acquisition"]["model_init_at"],"fetched_at":data["weather_acquisition"]["fetched_at"],"acquisition_run_id":proof["run_id"]}),flush=True)
            return
        print("PUBLIC_VERIFY_RETRY "+json.dumps({"attempt":n+1,"pages":status["status"],"match":sha(actual)==expected}),flush=True)
    raise RuntimeError("Public snapshot not verified; no further writes")


# Bounded one-off public verification of the dated official-bulletin refresh.
# The previously verified model acquisition and its checks remain unchanged.
def verify_official_bulletin():
    import hashlib
    require(os.environ.get("GITHUB_REPOSITORY")==OWNER and os.environ.get("GITHUB_REPOSITORY_ID")==REPO_ID,"repository boundary")
    require(os.environ.get("GITHUB_REF")=="refs/heads/qa/noaa-gfs-probe-20261204","verification branch only")
    revision="eb6c55a3f871b9b10942f6d21ca3ef433139f583"
    prior="4a8fdd02b33b7996a828d400558e61d9ce10d55d"
    raw="https://raw.githubusercontent.com/"+OWNER+"/"
    source=read_url(raw+revision+"/live/snapshot.json")
    require(hashlib.sha1(("blob "+str(len(source))+"\0").encode()+source).hexdigest()=="c3c1749e95e96d65651a90d46a9ae3d86aefff35","pinned Git blob")
    old=json.loads(read_url(raw+prior+"/live/snapshot.json"))
    data=json.loads(source)
    require(set(data)==set(old),"snapshot field set")
    require(all(data[k]==old[k] for k in old if k not in ("official_forecast","alerts")),"model or unrelated data changed")
    require(data["official_forecast"]["forecast_date"]=="2026-12-09" and data["official_forecast"]["regions"]==[],"dated summary without unverified regional values")
    require(data["alerts"]["items"][1:]==old["alerts"]["items"],"historical cautions lost")
    require(data["alerts"]["status"]=="active" and "not verified" in data["alerts"]["verification"],"warning/source qualification")
    require(len(data["locations"])==16 and sum(len(day["hour"]) for loc in data["locations"] for day in loc["forecast"])==1168,"preserved model records")
    for n in range(5):
        if n:time.sleep(35)
        status=json.loads(gh("repos/"+OWNER+"/pages/builds/latest"))
        head=gh("repos/"+OWNER+"/git/ref/heads/main","--jq",".object.sha")
        require(sha(read_url(raw+head+"/live/snapshot.json"))==sha(source),"newer snapshot exists; verify separately")
        try:
            actual=read_url("https://feelmalawi.com/live/snapshot.json?official_verify="+os.environ["GITHUB_RUN_ID"]+"-"+str(n))
        except (OSError,ValueError) as exc:
            print("PUBLIC_VERIFY_RETRY "+str(n+1)+" "+type(exc).__name__,flush=True)
            continue
        if status["status"]=="built" and sha(actual)==sha(source):
            print("OFFICIAL_BULLETIN_PUBLIC_VERIFY_PASS "+json.dumps({"source_revision":revision,"current_main":head,"pages_commit":status.get("commit"),"source_sha256":sha(source),"public_sha256":sha(actual),"date":data["official_forecast"]["forecast_date"],"model_unchanged":True,"locations":16,"records":1168,"historical_cautions_preserved":True,"active_CAP":"NOT_VERIFIED"}),flush=True)
            return
        print("PUBLIC_VERIFY_RETRY "+json.dumps({"attempt":n+1,"pages":status["status"],"match":sha(actual)==sha(source)}),flush=True)
    raise RuntimeError("Public bulletin not verified; no further writes")


# Bounded public proof of the recovered 00 CAT model. No publication here.
def verify_recovered_forecast():
    import hashlib
    require(os.environ.get("GITHUB_REPOSITORY")==OWNER and os.environ.get("GITHUB_REPOSITORY_ID")==REPO_ID,"repository boundary")
    require(os.environ.get("GITHUB_REF")=="refs/heads/qa/noaa-gfs-probe-20261204","verification branch only")
    revision="edd3f0f48f600a6079710b4d35649e15b45904b4"
    prior="eb6c55a3f871b9b10942f6d21ca3ef433139f583"
    raw="https://raw.githubusercontent.com/"+OWNER+"/"
    source=read_url(raw+revision+"/live/snapshot.json")
    require(hashlib.sha1(("blob "+str(len(source))+"\0").encode()+source).hexdigest()=="aec6a648d23c5cd78633fdabe81fc6ce411cd05c","pinned Git blob")
    old=json.loads(read_url(raw+prior+"/live/snapshot.json"))
    data=json.loads(source)
    require(set(data)==set(old),"snapshot field set")
    require(all(data[k]==old[k] for k in old if k not in ("locations","weather_acquisition","generated_at","experiences")),"official bulletin or unrelated data changed")
    m=data["weather_acquisition"]
    require(m["run_id"]==48189887309 and m["job_id"]==147914618877 and m["request_id"]=="gfs-20261209-00CAT" and m["model_init_at"]=="2026-12-08T18:00:00Z","acquisition provenance")
    require(m["fetched_at"]==data["generated_at"] and m["hourly_records"]==1152 and len(data["locations"])==16,"model metadata")
    require(sum(len(day["hour"]) for loc in data["locations"] for day in loc["forecast"])==1152,"hourly coverage")
    require(all(h["gust_kph"] is None and h["chance_of_rain"] is None and 0<=h["cloud_cover_pct"]<=100 for loc in data["locations"] for day in loc["forecast"] for h in day["hour"]),"unavailable fields and cloud range")
    for n in range(5):
        if n:time.sleep(35)
        status=json.loads(gh("repos/"+OWNER+"/pages/builds/latest"))
        head=gh("repos/"+OWNER+"/git/ref/heads/main","--jq",".object.sha")
        require(sha(read_url(raw+head+"/live/snapshot.json"))==sha(source),"newer snapshot exists; verify separately")
        try:
            actual=read_url("https://feelmalawi.com/live/snapshot.json?recovery_verify="+os.environ["GITHUB_RUN_ID"]+"-"+str(n))
        except (OSError,ValueError) as exc:
            print("PUBLIC_VERIFY_RETRY "+str(n+1)+" "+type(exc).__name__,flush=True)
            continue
        if status["status"]=="built" and sha(actual)==sha(source):
            print("RECOVERED_NOAA_PUBLIC_VERIFY_PASS "+json.dumps({"source_revision":revision,"current_main":head,"pages_commit":status.get("commit"),"source_sha256":sha(source),"public_sha256":sha(actual),"locations":16,"records":1152,"model_init_at":m["model_init_at"],"fetched_at":m["fetched_at"],"acquisition_run_id":m["run_id"],"official_bulletin_preserved":True}),flush=True)
            return
        print("PUBLIC_VERIFY_RETRY "+json.dumps({"attempt":n+1,"pages":status["status"],"match":sha(actual)==sha(source)}),flush=True)
    raise RuntimeError("Recovered public forecast not verified; no further writes")


# Reusable read-only verification of the currently published canonical snapshot.
# This verifies source integrity and delivery, not fresh autonomous acquisition.
def verify_current_snapshot():
    import math
    import datetime as dt
    require(os.environ.get("GITHUB_REPOSITORY")==OWNER and os.environ.get("GITHUB_REPOSITORY_ID")==REPO_ID,"repository boundary")
    require(os.environ.get("GITHUB_REF") in ("refs/heads/qa/noaa-gfs-probe-20261204","refs/heads/main"),"verification branch only")
    raw="https://raw.githubusercontent.com/"+OWNER+"/"
    head=gh("repos/"+OWNER+"/git/ref/heads/main","--jq",".object.sha")
    require(len(head)==40 and all(c in "0123456789abcdef" for c in head),"pinned main revision")
    source=read_url(raw+head+"/live/snapshot.json")
    data=json.loads(source)
    registry=json.loads(read_url(raw+head+"/live/locations.json"))
    require(data["schema"]==1 and data["timezone"]=="Africa/Blantyre","snapshot schema and zone")
    m=data["weather_acquisition"]
    iso=lambda s:dt.datetime.fromisoformat(s.replace("Z","+00:00"))
    now=dt.datetime.now(dt.timezone.utc)
    fetched=iso(m["fetched_at"])
    init=iso(m["model_init_at"])
    require(dt.timedelta(minutes=-5)<=now-fetched<=dt.timedelta(hours=14) and dt.timedelta(minutes=-5)<=now-init<=dt.timedelta(hours=24),"freshness gates")
    require(0< (fetched-init).total_seconds() <=86400,"source model chronology")
    require(isinstance(m["run_id"],int) and isinstance(m["job_id"],int) and m["request_id"] and m["source_commit"],"acquisition provenance metadata")
    require(len(registry)==len(data["locations"])==16 and len({x["id"] for x in data["locations"]})==16,"unique locations")
    require({x[0] for x in registry}=={x["id"] for x in data["locations"]},"registry coverage")
    total=0
    for ident,name,region,lat,lon in registry:
        x=next(v for v in data["locations"] if v["id"]==ident)
        require(x["name"]==name and x["region"]==region and x["lat"]==lat and x["lon"]==lon,"registry identity "+ident)
        require(x["kind"]=="model_forecast" and x["status"]=="available" and x["model_init_at"]==m["model_init_at"] and x["fetched_at"]==m["fetched_at"] and x["snapshot_id"]==m["snapshot_id"],"model identity "+ident)
        require(abs(x["grid_lat"]-lat)<=.26 and abs(x["grid_lon"]-lon)<=.26,"grid identity "+ident)
        hours=[h for day in x["forecast"] for h in day["hour"]]
        require(len(hours)>=48,"hour coverage "+ident)
        require(min(abs((iso(h["valid_at"])-now).total_seconds()) for h in hours)<=5400,"current coverage "+ident)
        for i,h in enumerate(hours):
            require(not i or (iso(h["valid_at"])-iso(hours[i-1]["valid_at"])).total_seconds()==3600,"hour continuity "+ident)
            require(all(isinstance(h[k],(int,float)) and not isinstance(h[k],bool) and math.isfinite(h[k]) for k in ("temp_c","humidity","wind_kph","rain_mm_h","cloud_cover_pct")),"numeric values "+ident)
            require(-80<=h["temp_c"]<=70 and 0<=h["humidity"]<=100 and 0<=h["wind_kph"]<=764 and h["rain_mm_h"]>=0 and 0<=h["cloud_cover_pct"]<=100,"physical range "+ident)
            direction=h["wind_degrees"]
            require(direction is None or isinstance(direction,(int,float)) and not isinstance(direction,bool) and math.isfinite(direction) and 0<=direction<=360,"wind direction")
            require(h["gust_kph"] is None and h["chance_of_rain"] is None,"unavailable fields")
        total+=len(hours)
    require(total==m["hourly_records"] and m["locations"]==16,"declared coverage")
    off=data.get("official_forecast",{})
    require(isinstance(off.get("regions",[]),list),"official region structure")
    for n in range(5):
        if n:time.sleep(35)
        status=json.loads(gh("repos/"+OWNER+"/pages/builds/latest"))
        latest=gh("repos/"+OWNER+"/git/ref/heads/main","--jq",".object.sha")
        require(sha(read_url(raw+latest+"/live/snapshot.json"))==sha(source),"newer snapshot exists; verify separately")
        try:
            actual=read_url("https://feelmalawi.com/live/snapshot.json?current_verify="+os.environ["GITHUB_RUN_ID"]+"-"+str(n))
        except (OSError,ValueError) as exc:
            print("PUBLIC_VERIFY_RETRY "+str(n+1)+" "+type(exc).__name__,flush=True)
            continue
        if status["status"]=="built" and sha(actual)==sha(source):
            print("CURRENT_NOAA_PUBLIC_VERIFY_PASS "+json.dumps({"source_revision":head,"current_main":latest,"pages_commit":status.get("commit"),"source_sha256":sha(source),"public_sha256":sha(actual),"locations":16,"records":total,"model_init_at":m["model_init_at"],"fetched_at":m["fetched_at"],"acquisition_run_id":m["run_id"],"official_date":off.get("forecast_date"),"official_regions":len(off.get("regions",[])),"cap_listing":data.get("alerts",{}).get("cap_listing",{}).get("status"),"autonomous_runtime":"NOT_CERTIFIED_BY_HTTP_QA"}),flush=True)
            return
        print("PUBLIC_VERIFY_RETRY "+json.dumps({"attempt":n+1,"pages":status["status"],"match":sha(actual)==sha(source)}),flush=True)
    raise RuntimeError("Current public snapshot not verified; no further writes")

if __name__=="__main__":
    verify_current_snapshot()

# Read-only verification request: 16 December 00 CAT recovery, production 64e3ba3.
# Read-only verification request: 15–19 December DCCMS outlook, production 3b714b5.

# Read-only verification request: 21 December NOAA recovery, production e505547.
