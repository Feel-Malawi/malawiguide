#!/usr/bin/env python3
"""Read-only, offline first-export probe for Feel Malawi. Python >= 3.10.
It reads only allowlisted JSON metadata inside an owner-provided ZIP or directory.
No Instagram/Dropbox calls, media extraction, database writes, or publishing.
All reported story associations are candidates, never authoritative.
"""
import argparse
import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path, PurePosixPath
from urllib.parse import urlsplit

MAX_FILE = 8 * 1024 * 1024
MAX_TOTAL = 32 * 1024 * 1024
SAVED = {"saved_posts.json", "saved_collections.json"}
STORY_RE = re.compile(r"^(?:stories|story_highlights|highlights|stories_archive|archived_stories|story_archive)(?:_\d+)?\.json$", re.I)
IG_PATH = re.compile(r"^/(p|reel|reels|tv)/([A-Za-z0-9_-]{3,64})/?$")
HOSTS = {"instagram.com", "www.instagram.com"}
HANDLE = re.compile(r"^[A-Za-z0-9._]{1,30}$")
URL_FIELDS = {"href", "url", "permalink", "link", "value", "original_url", "original_post_url", "reshared_post_url"}

def canonical_url(value):
    if not isinstance(value, str) or len(value) > 2048:
        return None
    try:
        p = urlsplit(value.strip())
        if p.scheme != "https" or p.netloc.lower() not in HOSTS or p.username or p.password:
            return None
        m = IG_PATH.fullmatch(p.path)
        if not m:
            return None
        kind, code = m.groups()
        kind = "reel" if kind == "reels" else kind
        return f"https://www.instagram.com/{kind}/{code}/"
    except ValueError:
        return None

def shortcode(url):
    return url.rstrip("/").rsplit("/", 1)[-1]

def allowed(name):
    parts = PurePosixPath(name.replace("\\", "/")).parts
    if not parts or ".." in parts or parts[0] == "/":
        return False
    basename = parts[-1].lower()
    return basename in SAVED or bool(STORY_RE.fullmatch(basename))

def load_files(source):
    total = 0
    if source.is_file() and zipfile.is_zipfile(source):
        with zipfile.ZipFile(source) as z:
            seen = set()
            for item in z.infolist():
                if item.is_dir() or not allowed(item.filename):
                    continue
                if item.filename in seen:
                    raise ValueError("Duplicate archive entry")
                seen.add(item.filename)
                if item.file_size > MAX_FILE or total + item.file_size > MAX_TOTAL:
                    raise ValueError("Metadata size limit exceeded")
                if item.flag_bits & 1:
                    raise ValueError("Encrypted metadata: inspect securely outside this probe")
                with z.open(item) as f:
                    data = f.read(MAX_FILE + 1)
                if len(data) > MAX_FILE:
                    raise ValueError("Metadata size limit exceeded")
                total += len(data)
                yield item.filename, data
    elif source.is_dir():
        root = source.resolve()
        for p in sorted(source.rglob("*.json")):
            if p.is_symlink() or not p.is_file():
                continue
            resolved = p.resolve()
            if not resolved.is_relative_to(root) or not allowed(p.relative_to(source).as_posix()):
                continue
            if p.stat().st_size > MAX_FILE or total+p.stat().st_size > MAX_TOTAL:
                raise ValueError("Metadata size limit exceeded")
            with p.open("rb") as f:
                data = f.read(MAX_FILE+1)
            if len(data)>MAX_FILE:
                raise ValueError("Metadata size limit exceeded")
            total += len(data)
            yield p.relative_to(source).as_posix(), data
    else:
        raise ValueError("Supply the official export as a ZIP or extracted folder")

def readable(s):
    if not isinstance(s, str):
        return ""
    try:
        return s.encode("latin-1").decode("utf-8")
    except (UnicodeEncodeError, UnicodeDecodeError):
        return s

def code_links(node, depth=0):
    """Only direct canonical IG post URLs found in URL-like fields.
    Does not assume any link is the original of a Story."""
    if depth > 40:
        raise ValueError("JSON too deeply nested")
    if isinstance(node, dict):
        for k,v in node.items():
            if k.lower() in URL_FIELDS:
                url = canonical_url(v)
                if url:
                    yield url
            if isinstance(v, (list, dict)):
                yield from code_links(v, depth+1)
    elif isinstance(node, list):
        for item in node:
            yield from code_links(item, depth+1)

def saved_records(payload):
    if isinstance(payload, list):
        return payload
    if isinstance(payload, dict):
        if isinstance(payload.get("saved_saved_media"),list):
            return payload["saved_saved_media"]
        if "label_values" in payload or "string_map_data" in payload:
            return [payload]
    return None

def saved_link(row):
    if not isinstance(row, dict):
        return None
    fields = row.get("label_values")
    if not isinstance(fields,list):
        old = row.get("string_map_data")
        fields = list(old.values()) if isinstance(old,dict) else []
    links = {canonical_url(v.get("href")) for v in fields if isinstance(v,dict)}
    links.discard(None)
    if len(links) != 1:
        return None
    return next(iter(links))

def modern_owner_pairs(payload, is_collections):
    """Only exact URL + direct owner username in observed Meta nested rows.
    No captions, owner profile links, hashtags or inferred usernames.
    Conflicts are kept as negative evidence, not silently resolved.
    """
    if not isinstance(payload,list):
        return []
    rows=[]
    for row in payload:
        fields=row.get("label_values") if isinstance(row,dict) else None
        if not isinstance(fields,list): continue
        if is_collections:
            for block in fields:
                if isinstance(block,dict) and block.get("title") in ("Contenuti multimediali","Media") and isinstance(block.get("dict"),list):
                    rows.extend(x.get("dict") for x in block["dict"] if isinstance(x,dict) and isinstance(x.get("dict"),list))
        else: rows.append(fields)
    result=[]
    for fields in rows:
        links={canonical_url(x.get("href")) for x in fields if isinstance(x,dict) and x.get("label")=="URL"}
        links.discard(None)
        if len(links)!=1: continue
        owners=[]
        for field in fields:
            if not isinstance(field,dict) or field.get("title") not in ("Titolare","Owner") or not isinstance(field.get("dict"),list): continue
            for owner in field["dict"]:
                if not isinstance(owner,dict) or not isinstance(owner.get("dict"),list): continue
                for v in owner["dict"]:
                    if isinstance(v,dict) and v.get("label") in ("Nome utente","Username") and isinstance(v.get("value"),str) and HANDLE.fullmatch(v["value"]):
                        owners.append(v["value"].lower())
        result.append((next(iter(links)),set(owners)))
    return result

def old_collection_rows(payload):
    """Documented older ordered schema only; unknown schemas remain unassigned."""
    if not isinstance(payload,dict) or not isinstance(payload.get("saved_saved_collections"),list):
        return None
    out=[]
    current=None
    for row in payload["saved_saved_collections"]:
        d=row.get("string_map_data") if isinstance(row,dict) else None
        f=d.get("Name") if isinstance(d,dict) else None
        if not isinstance(f,dict):
            current=None
            continue
        if not f.get("href"):
            current=readable(f.get("value")).strip() or None
            continue
        url=canonical_url(f.get("href"))
        if current and url:
            out.append((current,url))
    return out

def modern_collection_rows(payload):
    """Meta's nested label_values export, observed in the Dec 29 Italian export.
    Match direct collection names and media URL rows only; never recurse into owner,
    caption, hashtags or external links. Unknown shapes stay quarantined.
    """
    if not isinstance(payload,list) or not payload:
        return None
    if not all(isinstance(row,dict) and isinstance(row.get("label_values"),list) for row in payload):
        return None
    out=[]
    for row in payload:
        fields=[v for v in row["label_values"] if isinstance(v,dict)]
        names=[readable(v.get("value")).strip() for v in fields
               if v.get("label") in ("Nome","Name")]
        media=[v.get("dict") for v in fields if v.get("title") in
               ("Contenuti multimediali","Media") and isinstance(v.get("dict"),list)]
        if len(names)!=1 or not names[0] or len(media)!=1:
            return None
        for item in media[0]:
            if not isinstance(item,dict) or not isinstance(item.get("dict"),list):
                continue
            links={canonical_url(v.get("href")) for v in item["dict"]
                   if isinstance(v,dict) and v.get("label")=="URL"}
            links.discard(None)
            if len(links)==1: out.append((names[0],next(iter(links))))
    return out

def probe(source, taxonomy):
    known={x["label"].casefold():x["id"] for x in taxonomy["categories"]}
    # Meta Saved collections on 30 Dec used the explicit MA/ namespace for
    # macroareas. Resolve only exact taxonomy matches, never infer a destination
    # from captions or arbitrary prefixes, and never broaden a held route.
    held=set(taxonomy.get("held_routes",[]))
    for c in taxonomy["categories"]:
        if c.get("group")=="macroarea" and not held.intersection(c.get("routes",[])):
            known["ma/"+c["label"].casefold()]=c["id"]
    candidates={}
    owner_evidence={}
    files=[]
    for name,raw in load_files(source):
        payload=json.loads(raw)
        base=PurePosixPath(name).name.lower()
        info={"file":name,"sha256":hashlib.sha256(raw).hexdigest(),
              "bytes":len(raw),"root_type":type(payload).__name__}
        if base=="saved_posts.json":
            rows=saved_records(payload)
            info["schema"]="supported_saved_rows" if rows is not None else "unknown_schema_review"
            info["records"]=len(rows) if rows is not None else None
            urls=[saved_link(row) for row in (rows or [])]
            info["unresolved_rows"]=sum(u is None for u in urls) if rows is not None else None
            mapped=[(None,u) for u in urls if u]
        elif base=="saved_collections.json":
            old=old_collection_rows(payload)
            modern=modern_collection_rows(payload) if old is None else None
            info["schema"]=("legacy_ordered_collection_review" if old is not None else
                "meta_nested_label_values" if modern is not None else "unknown_collection_schema_review")
            mapped=old if old is not None else modern if modern is not None else [(None,u) for u in code_links(payload)]
        else:
            info["schema"]="story_metadata_discovery_only"
            mapped=[(None,u) for u in code_links(payload)]
        if base in SAVED:
            for link,handles in modern_owner_pairs(payload,base=="saved_collections.json"):
                owner_evidence.setdefault(shortcode(link),{}).setdefault(base,set()).update(handles)
        info["distinct_post_link_candidates"]=len({shortcode(u) for _,u in mapped})
        files.append(info)
        for label,url in mapped:
            key=shortcode(url)
            rec=candidates.setdefault(key,{"id":key,"url":url,"candidate_category_ids":[],"sources":[],"confirmed_collection_ids":[],"state":"REVIEW_REQUIRED"})
            if rec["url"] != url and "/reel/" in url:
                rec["url"]=url
            if base not in rec["sources"]:
                rec["sources"].append(base)
            if label and label.casefold() in known:
                cat=known[label.casefold()]
                if cat not in rec["candidate_category_ids"]:
                    rec["candidate_category_ids"].append(cat)
                if info["schema"]=="meta_nested_label_values" and cat not in rec["confirmed_collection_ids"]:
                    rec["confirmed_collection_ids"].append(cat)
    for key,rec in candidates.items():
        evidence=owner_evidence.get(key,{})
        posts=evidence.get("saved_posts.json",set())
        collections=evidence.get("saved_collections.json",set())
        if len(posts)==1 and posts==collections:
            rec["creator_handle"]=next(iter(posts))
            rec["creator_state"]="VERIFIED_SAVED_EXPORT_OWNER"
        elif len(posts|collections)>1:
            rec["creator_state"]="CONFLICTING_OWNER"
        else:
            rec["creator_state"]="OWNER_NOT_CROSSCHECKED"
    return {
        "mode":"offline_probe_review_only",
        "source_identity":"OPERATOR_MUST_VERIFY_FEEL_MALAWI_ACCOUNT",
        "files":files,
        "distinct_candidate_links":len(candidates),
        "category_candidate_links":sum(bool(v["candidate_category_ids"]) for v in candidates.values()),
        "candidates":sorted(candidates.values(),key=lambda x:x["id"]),
        "notes":["No media accessed or extracted.","No date published inferred from save date.","Unknown schema or Story link requires human confirmation.","No deletion or release inferred from absence in an incremental export."],
    }

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("export",type=Path)
    ap.add_argument("--taxonomy",type=Path,default=Path(__file__).resolve().parents[2] / "assets/feelmalawi-stories/taxonomy.json")
    ap.add_argument("--output",type=Path,help="Local private JSON report; do not commit it")
    args=ap.parse_args()
    try:
        taxonomy=json.loads(args.taxonomy.read_text(encoding="utf-8"))
        result=probe(args.export,taxonomy)
        output=json.dumps(result,ensure_ascii=False,indent=2)+"\n"
        if args.output:
            with args.output.open("x",encoding="utf-8") as f:
                f.write(output)
        else:
            print(output,end="")
        return 0 if result["files"] else 2
    except (OSError,ValueError,TypeError,KeyError,zipfile.BadZipFile,RuntimeError) as e:
        print("BLOCKED: "+type(e).__name__+": "+str(e),file=sys.stderr)
        return 2

if __name__=="__main__":
    raise SystemExit(main())
