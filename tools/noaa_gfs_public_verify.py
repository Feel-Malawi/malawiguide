"""Read-only public verification; never acquire, publish, or request a build."""
import json
import os
import time
from pathlib import Path
from noaa_gfs_candidate import OWNER,REPO_ID,require,gh,sha,read_url

def main():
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

if __name__=="__main__":
    main()
