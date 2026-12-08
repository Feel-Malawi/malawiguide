"""Deterministic candidate builder for the existing NOAA probe. STAGING ONLY.

Read-only runner: no repository writes, cron, deployment, secrets or external account
changes. A candidate is not a published snapshot. Runtime P0 owner decision, Gmail,
budget, Pages permission and public readback remain required for production cutover.
"""
import contextlib
import copy
import datetime as dt
import hashlib
import io
import json
import math
import os
import subprocess
import urllib.request
from pathlib import Path
import noaa_gfs_probe as probe

UTC=dt.timezone.utc
CAT=dt.timezone(dt.timedelta(hours=2))
OWNER="Feel-Malawi/malawiguide"
REPO_ID="1478567027"
COMPASS="N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW".split()

def require(condition, message):
    if not condition:
        raise ValueError(message)

def iso(t):
    return probe.iso(t)

def stamp(t):
    return t.isoformat().replace("+00:00","Z")

def gh(*args):
    return subprocess.check_output(["gh","api",*args],timeout=30,text=True).strip()

def read_url(url):
    req=urllib.request.Request(url,headers={"User-Agent":"FeelMalawi-Deterministic-QA/1.0","Cache-Control":"no-cache","Accept":"application/json"})
    with urllib.request.urlopen(req,timeout=25) as res:
        require(res.status==200,"HTTP status")
        require(res.geturl().startswith(("https://feelmalawi.com/","https://raw.githubusercontent.com/Feel-Malawi/malawiguide/")),"unexpected HTTP redirect")
        b=res.read(2_000_001)
        require(len(b)<=2_000_000,"oversized snapshot")
        return b

def sha(b):
    return hashlib.sha256(b).hexdigest()

def validate_registry(registry):
    require(len(registry)==16 and len({r[0] for r in registry})==16,"canonical 16-location registry")
    require(all(len(r)==5 and isinstance(r[3],(int,float)) and isinstance(r[4],(int,float)) for r in registry),"registry structure")

def candidate(old,registry,series,fetched,meta):
    validate_registry(registry)
    require(old["schema"]==1 and old["timezone"]=="Africa/Blantyre","snapshot schema")
    require(len(series)==16 and {v["id"] for v in series}=={r[0] for r in registry},"series identity")
    require(len({v["init"] for v in series})==1 and len({v["snapshotId"] for v in series})==1 and series[0]["snapshotId"],"model/snapshot coherence")
    init=series[0]["init"]
    require(0<=(fetched-iso(init)).total_seconds()<=86400,"stale model")
    require(iso(init)>=iso(old["weather_acquisition"]["model_init_at"]),"model regression")
    require(fetched>=iso(old["weather_acquisition"]["fetched_at"]),"acquisition regression")
    locations=[]
    records=0
    for ident,name,region,lat,lon in registry:
        item=next(v for v in series if v["id"]==ident)
        grid_lat,grid_lon=item["selected"]
        require(abs(grid_lat-lat)<=.26 and abs(grid_lon-lon)<=.26,"grid mismatch "+ident)
        require(len(item["hours"])>=48,"insufficient coverage "+ident)
        hourly=[]
        groups={}
        for i,row in enumerate(item["hours"]):
            require(len(row)==7,"wrong field count")
            t,temp,rh,wind,direction,rain,cloud=row
            when=iso(t)
            require(-.75<=(when-fetched).total_seconds()/3600<=72.1,"time range")
            require(not i or (when-iso(item["hours"][i-1][0])).total_seconds()==3600,"hourly discontinuity "+ident)
            require(all(isinstance(x,(int,float)) and not isinstance(x,bool) and math.isfinite(x) for x in (temp,rh,wind,rain,cloud)),"invalid value")
            require(-80<=temp<=70 and 0<=rh<=100 and 0<=wind<=764 and rain>=0 and 0<=cloud<=100,"physical range")
            require(direction is None or isinstance(direction,(int,float)) and not isinstance(direction,bool) and math.isfinite(direction) and 0<=direction<=360,"wind direction")
            local=when.astimezone(CAT).strftime("%Y-%m-%d %H:%M")
            hour={"valid_at":t,"time":local,"temp_c":temp,"humidity":rh,"wind_kph":wind,"wind_dir":None if direction is None else COMPASS[int(direction/22.5+.5)%16],"wind_degrees":direction,"rain_mm_h":rain,"gust_kph":None,"chance_of_rain":None,"cloud_cover_pct":cloud,"condition":{"text":"Model forecast"}}
            hourly.append(hour)
            groups.setdefault(local[:10],[]).append(hour)
        current=min(hourly,key=lambda h:abs((iso(h["valid_at"])-fetched).total_seconds()))
        require(abs((iso(current["valid_at"])-fetched).total_seconds())<=5400,"no current-hour coverage "+ident)
        forecasts=[{"date":date,"day":{"mintemp_c":min(x["temp_c"] for x in hours),"maxtemp_c":max(x["temp_c"] for x in hours),"coverage_hours":len(hours),"is_partial":len(hours)!=24},"hour":hours} for date,hours in groups.items()]
        records+=len(hourly)
        locations.append({"id":ident,"name":name,"region":region,"lat":lat,"lon":lon,"status":"available","kind":"model_forecast","observed_at":init,"model_init_at":init,"fetched_at":stamp(fetched),"valid_at":current["valid_at"],"grid_lat":grid_lat,"grid_lon":grid_lon,"snapshot_id":item["snapshotId"],"current":current,"forecast":forecasts})
    out=copy.deepcopy(old)
    out["locations"]=locations
    out["generated_at"]=stamp(max(fetched,iso(old["generated_at"])))
    out["weather_acquisition"]={**old["weather_acquisition"],**meta,"model_init_at":init,"fetched_at":stamp(fetched),"locations":16,"hourly_records":records,"snapshot_id":series[0]["snapshotId"],"acquisition_purpose":"Deterministic read-only candidate validation"}
    out["experiences"]=[]
    for field in old:
        if field not in ("locations","generated_at","weather_acquisition","experiences"):
            require(out[field]==old[field],"unrelated source changed: "+field)
    require(records==sum(len(v["hours"]) for v in series),"hour count")
    return out

def main():
    require(os.environ.get("GITHUB_REPOSITORY")==OWNER and os.environ.get("GITHUB_REPOSITORY_ID")==REPO_ID,"repository boundary")
    require(os.environ.get("GITHUB_REF")=="refs/heads/qa/noaa-gfs-probe-20261204","staging branch only")
    main_sha=gh("repos/"+OWNER+"/git/ref/heads/main","--jq",".object.sha")
    require(len(main_sha)==40 and all(c in "0123456789abcdef" for c in main_sha),"main source revision")
    raw="https://raw.githubusercontent.com/"+OWNER+"/"+main_sha+"/live/"
    old_bytes=read_url(raw+"snapshot.json")
    old=json.loads(old_bytes)
    registry=json.loads(read_url(raw+"locations.json"))
    validate_registry(registry)
    public_bytes=read_url("https://feelmalawi.com/live/snapshot.json?weather_qa="+os.environ["GITHUB_RUN_ID"])
    public=json.loads(public_bytes)
    require(public["weather_acquisition"]==old["weather_acquisition"] and public["locations"]==old["locations"],"public/source weather parity")
    print("PUBLIC_SNAPSHOT_WEATHER_PASS "+json.dumps({"source_main":main_sha,"exact_bytes":sha(public_bytes)==sha(old_bytes),"public_sha256":sha(public_bytes),"source_sha256":sha(old_bytes),"locations":len(public["locations"]),"fetched_at":public["weather_acquisition"]["fetched_at"]}),flush=True)
    job=gh("repos/"+OWNER+"/actions/runs/"+os.environ["GITHUB_RUN_ID"]+"/jobs","--jq",'.jobs[] | select(.name=="probe") | .id')
    require(job.isdigit(),"actual job id")
    request_id="deterministic-qa-"+os.environ["GITHUB_RUN_ID"]
    print("GFS_REQUEST "+json.dumps({"request_id":request_id,"purpose":"Deterministic read-only QA candidate"}),flush=True)
    collected=[]
    def record(result,row,run=None):
        buf=io.StringIO()
        with contextlib.redirect_stdout(buf):
            init=probe.check(result,row,run)
        log=buf.getvalue()
        print(log,end="",flush=True)
        for line in log.splitlines():
            if line.startswith("GFS_SERIES "):
                collected.append(json.loads(line[len("GFS_SERIES "):]))
        return init
    first=probe.fetch(registry[:1])
    init=record(first[0],registry[0])
    for start in range(1,len(registry),5):
        subset=registry[start:start+5]
        for res,row in zip(probe.fetch(subset,init),subset):
            record(res,row,init)
    fetched=dt.datetime.now(UTC)
    out=candidate(old,registry,collected,fetched,{"request_id":request_id,"run_url":"https://github.com/"+OWNER+"/actions/runs/"+os.environ["GITHUB_RUN_ID"],"run_id":int(os.environ["GITHUB_RUN_ID"]),"job_id":int(job),"source_commit":os.environ["GITHUB_SHA"]})
    path=Path(os.environ["RUNNER_TEMP"])/"malawi-weather-candidate.json"
    payload=(json.dumps(out,ensure_ascii=False,indent=2,allow_nan=False)+"\n").encode()
    path.write_bytes(payload)
    require(json.loads(path.read_bytes())==out,"candidate readback")
    print("NOAA_GFS_PROBE_PASS 16/16 run="+init+" fetched_at="+stamp(fetched)+" cloud_cover=percent",flush=True)
    print("DETERMINISTIC_CANDIDATE_PASS "+json.dumps({"candidate_sha256":sha(payload),"source_main":main_sha,"base_snapshot_sha256":sha(old_bytes),"records":out["weather_acquisition"]["hourly_records"],"locations":16,"run_id":int(os.environ["GITHUB_RUN_ID"]),"job_id":int(job),"request_id":request_id,"fetched_at":stamp(fetched),"publication":"STAGING_READ_ONLY","runtime_p0":"NOT_VERIFIED"}),flush=True)

if __name__=="__main__":
    main()
