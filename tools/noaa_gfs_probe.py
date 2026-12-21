"""One-off, read-only NOAA GFS acquisition check; no writes to website or accounts."""
import json, math, sys, urllib.request, datetime
from pathlib import Path
UTC=datetime.timezone.utc
ENDPOINT="https://api.dynamical.org/v1/forecasts"
VARIABLES=["temperature_2m","relative_humidity_2m","wind_u_10m","wind_v_10m","precipitation_surface","total_cloud_cover_atmosphere"]
def fetch(rows, init=None):
    queries=[]
    for ident, name, group, lat, lon in rows:
        q={"dataProductId":"noaa-gfs-forecast","queryId":ident,"location":{"latitude":lat,"longitude":lon},"variables":VARIABLES,"maxLeadTimeHours":96}
        if init:q["initTime"]=init
        queries.append(q)
    req=urllib.request.Request(ENDPOINT,data=json.dumps({"queries":queries}).encode(),headers={"Content-Type":"application/json","Accept":"application/json","User-Agent":"MalawiGuide-WeatherProbe/1.0"},method="POST")
    with urllib.request.urlopen(req,timeout=45) as res:
        if res.status!=200:raise ValueError("Unexpected HTTP status")
        b=res.read(2_000_001)
        if len(b)>2_000_000:raise ValueError("Response exceeds bounded size")
        print("HTTP",res.status,"work units",res.headers.get("X-Dynamical-Work-Units","not supplied"),flush=True)
    data=json.loads(b); results=data["results"]
    if len(results)!=len(rows):raise ValueError("Incorrect result count")
    return results
def iso(s):return datetime.datetime.fromisoformat(s.replace("Z","+00:00"))
def check(result,row,run=None):
    ident,name,group,lat,lon=row
    if result.get("queryId")!=ident or result["dataProduct"]["id"]!="noaa-gfs-forecast":raise ValueError("Identity mismatch "+ident)
    p=result["point"]["selected"]
    if abs(p["latitude"]-lat)>0.26 or abs(p["longitude"]-lon)>0.26:raise ValueError("Wrong grid "+ident)
    if len(result["forecasts"])!=1:raise ValueError("Unexpected run count")
    f=result["forecasts"][0];init=f["initTime"];now=datetime.datetime.now(UTC)
    age=(now-iso(init)).total_seconds()/3600
    if age<-.1 or age>24 or run and init!=run:raise ValueError("Stale or inconsistent run")
    ts=f["validTimes"];d=f["data"]
    if any(len(d[v])!=len(ts) for v in VARIABLES):raise ValueError("Axis mismatch")
    if any(iso(b)<=iso(a) for a,b in zip(ts,ts[1:])):raise ValueError("Nonmonotonic dates")
    units={"temperature_2m":"degree_Celsius","relative_humidity_2m":"percent","wind_u_10m":"m s-1","wind_v_10m":"m s-1","precipitation_surface":"kg m-2 s-1","total_cloud_cover_atmosphere":"percent"}
    for var,unit in units.items():
        if result["variables"][var]["unit"]!=unit:raise ValueError("Unexpected unit "+var)
    valid=[]
    for i,t in enumerate(ts):
        delta=(iso(t)-now).total_seconds()/3600
        if not -.5<=delta<=72:continue
        vals=[d[v][i] for v in VARIABLES]
        if not all(isinstance(x,(int,float)) and not isinstance(x,bool) and math.isfinite(x) for x in vals):continue
        temp,rh,u,v,rain,cloud=vals
        if not (-80<=temp<=70 and 0<=rh<=100 and abs(u)<=150 and abs(v)<=150 and rain>=0 and 0<=cloud<=100):raise ValueError("Physical bounds")
        wind=math.hypot(u,v)*3.6
        direction=(math.degrees(math.atan2(-u,-v))+360)%360 if wind>.05 else None
        valid.append([t,round(temp,1),round(rh,1),round(wind,1),None if direction is None else round(direction),round(rain*3600,2),round(cloud,1)])
    if len(valid)<48:raise ValueError("Insufficient valid hourly coverage "+ident)
    if any((iso(b[0])-iso(a[0])).total_seconds()!=3600 for a,b in zip(valid,valid[1:])):raise ValueError("Non-contiguous hourly coverage "+ident)
    print("GFS_POINT "+json.dumps({"id":ident,"init":init,"snapshotId":result.get("snapshotId"),"selected":[p["latitude"],p["longitude"]],"hours":len(valid),"first":valid[0],"last":valid[-1]},separators=(",",":")),flush=True)
    print("GFS_SERIES "+json.dumps({"id":ident,"init":init,"snapshotId":result.get("snapshotId"),"selected":[p["latitude"],p["longitude"]],"hours":valid},separators=(",",":"),allow_nan=False),flush=True)
    return init
def main():
    request=json.loads(Path("live/gfs-request.json").read_text())
    if not isinstance(request.get("request_id"),str) or not request["request_id"] or len(request["request_id"])>100:raise ValueError("Invalid request")
    print("GFS_REQUEST "+json.dumps(request,separators=(",",":")),flush=True)
    rows=json.loads(Path("live/locations.json").read_text())
    if len(rows)!=16 or len({r[0] for r in rows})!=16:raise ValueError("Location registry mismatch")
    first=fetch(rows[:1]);run=check(first[0],rows[0])
    for start in range(1,len(rows),5):
        subset=rows[start:start+5]; results=fetch(subset,run)
        for res,row in zip(results,subset):check(res,row,run)
    print("NOAA_GFS_PROBE_PASS 16/16 run="+run+" fetched_at="+datetime.datetime.now(UTC).isoformat().replace("+00:00","Z")+" cloud_cover=percent",flush=True)
if __name__=="__main__":main()
