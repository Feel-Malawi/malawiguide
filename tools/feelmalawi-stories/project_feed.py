#!/usr/bin/env python3
"""Generate safe publication projection only from explicit reviewed candidates.
No actual publishing, no credentials, no media, no inference of authors or dates.
"""
import argparse, json, os, tempfile, hashlib
from pathlib import Path
from probe_meta_export import canonical_url, shortcode

def read(p): return json.loads(Path(p).read_text(encoding="utf-8"))

def project(report, review, taxonomy, previous=None):
    if report.get("verified_drive_account")!="feelmalawi@gmail.com" or report.get("drive_source_state")!="REVIEW_REQUIRED":
        raise ValueError("Unverified source identity or missing metadata")
    if review.get("source_account")!="feelmalawi" or review.get("schema_version")!=1:
        raise ValueError("Invalid review identity")
    categories={c["id"]:c for c in taxonomy["categories"]}
    routes=set(taxonomy.get("reviewable_context_routes",[]))-set(taxonomy.get("held_routes",[]))
    candidates={c["id"]:c for c in report["candidates"]}
    records={}
    # Previous projection is deliberately retained. Daily exports can be incremental.
    if previous:
        if previous.get("source")!="feelmalawi" or previous.get("schema_version")!=1:
            raise ValueError("Previous projection schema mismatch")
        for r in previous["items"]: records[r["id"]]=validate(r,categories,routes)
    suppressed=set(review.get("suppressed_ids",[]))
    seen=set()
    for r in review.get("approved",[]):
        key=r.get("id")
        if key in seen: raise ValueError("Duplicate review item")
        seen.add(key)
        if key not in candidates: raise ValueError("Approval absent from verified candidate report")
        u=canonical_url(candidates[key]["url"])
        if not u or shortcode(u)!=key or r.get("url")!=u:
            raise ValueError("Review URL mismatch")
        if r.get("embed_review")!="PUBLIC_EMBED_ELIGIBLE":
            raise ValueError("Missing embed eligibility review")
        if key in suppressed: continue
        records[key]=validate({"id":key,"url":u,"categories":r["categories"],"routes":r.get("routes",[])},categories,routes)
    for key in suppressed: records.pop(key,None)
    return {"schema_version":1,"source":"feelmalawi","items":[records[k] for k in sorted(records)]}

def project_saved(report, taxonomy, previous=None, suppressed_ids=()):
    """Project exact, recognized memberships from a verified Meta Saved export.
    New automatic imports require an explicit Reel URL and remain gallery-only.
    Ambiguous /p/ entries require independent video classification.
    No media retrieval, inferred stream or guessed routes.
    Incremental batches merge memberships; removal requires explicit suppression.
    """
    if report.get("verified_drive_account")!="feelmalawi@gmail.com" or report.get("drive_source_state")!="REVIEW_REQUIRED":
        raise ValueError("Unverified source identity or missing metadata")
    categories={c["id"]:c for c in taxonomy["categories"]}
    routes=set(taxonomy.get("reviewable_context_routes",[]))-set(taxonomy.get("held_routes",[]))
    records={}
    suppressed=set(suppressed_ids)
    if previous:
        if previous.get("source")!="feelmalawi" or previous.get("schema_version")!=1:
            raise ValueError("Previous projection schema mismatch")
        suppressed.update(previous.get("suppressed_ids",[]))
        for r in previous["items"]: records[r["id"]]=validate(r,categories,routes)
    for c in report["candidates"]:
        key=c["id"]
        cats=c.get("confirmed_collection_ids",[])
        if not cats or "saved_posts.json" not in c["sources"] or key in suppressed:
            continue
        r=records.get(key,{})
        if not r and "/reel/" not in c["url"]: continue
        seed=r or {"id":key,"url":c["url"],"embed_mode":"link_only","gallery_only":True}
        records[key]=validate({**seed,"categories":[*r.get("categories",[]),*cats]},categories,routes)
    for key in suppressed: records.pop(key,None)
    return {"schema_version":1,"source":"feelmalawi","items":[records[k] for k in sorted(records)],
            "suppressed_ids":sorted(suppressed)}

def validate(r,categories,routes):
    u=canonical_url(r.get("url"))
    if not u or u!=r.get("url") or not ("/p/" in u or "/reel/" in u) or shortcode(u)!=r.get("id"):
        raise ValueError("Unsupported or noncanonical embed URL")
    cats=r.get("categories")
    if not isinstance(cats,list) or not cats or any(not isinstance(c,str) or c not in categories for c in cats):
        raise ValueError("Unknown or empty category")
    assigned=r.get("routes",[])
    if not isinstance(assigned,list) or any(not isinstance(x,str) or x not in routes for x in assigned):
        raise ValueError("Unverified or held contextual route")
    record={"id":r["id"],"url":u,"categories":sorted(set(cats))}
    if assigned: record["routes"]=sorted(set(assigned))
    mode=r.get("embed_mode","native")
    if mode not in ("native","link_only"):raise ValueError("Invalid embed mode")
    if mode=="link_only":record["embed_mode"]=mode
    if r.get("gallery_only") is True:record["gallery_only"]=True
    if isinstance(r.get("title"),str) and 0<len(r["title"].strip())<=140:record["title"]=r["title"].strip()
    return record

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--report",required=True); p.add_argument("--review")
    p.add_argument("--confirmed-saved",action="store_true",help="Exact known collection memberships cross-checked against Saved posts")
    p.add_argument("--previous"); p.add_argument("--output",required=True,type=Path)
    p.add_argument("--taxonomy",default=str(Path(__file__).resolve().parents[2] / "assets/feelmalawi-stories/taxonomy.json"))
    a=p.parse_args()
    if a.confirmed_saved == bool(a.review): p.error("Choose --review or --confirmed-saved")
    previous=read(a.previous) if a.previous else None
    if a.confirmed_saved:
        feed=project_saved(read(a.report),read(a.taxonomy),previous)
    else:
        feed=project(read(a.report),read(a.review),read(a.taxonomy),previous)
    a.output.parent.mkdir(exist_ok=True,parents=True)
    fd,tmp=tempfile.mkstemp(dir=a.output.parent,prefix=".fm-feed-")
    try:
        with os.fdopen(fd,"w") as f: json.dump(feed,f,indent=2,ensure_ascii=False);f.write("\n")
        os.replace(tmp,a.output)
    finally:
        if os.path.exists(tmp): os.unlink(tmp)
    print("Projection:",len(feed["items"]),"items; not deployed.")
if __name__=="__main__": main()
