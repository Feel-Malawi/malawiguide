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

if __name__=="__main__":
    verify_recovered_forecast()
