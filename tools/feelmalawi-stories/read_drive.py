#!/usr/bin/env python3
"""Read only selected Meta JSON metadata from a verified Feel Malawi Drive folder.
No writes to Drive, no media downloads, no automatic publication. Stdlib only.
"""
import argparse, json, os, re, tempfile
from pathlib import Path
from urllib.parse import urlencode, quote
from urllib.request import Request, build_opener, HTTPRedirectHandler
from probe_meta_export import allowed, probe, MAX_FILE, MAX_TOTAL

ACCOUNT = "feelmalawi@gmail.com"
DRIVE = "https://www.googleapis.com/drive/v3"
TOKEN = "https://oauth2.googleapis.com/token"
FOLDER = "application/vnd.google-apps.folder"
JSON_TYPES = {"application/json", "text/plain", "application/octet-stream"}
ID = re.compile(r"^[A-Za-z0-9_-]{10,200}$")
MAX_NODES = 2000

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        raise ValueError("Unexpected redirect blocked")

def http_json_or_bytes(url, token=None, data=None, limit=MAX_FILE):
    req=Request(url, data=data, headers={"Accept":"application/json"} if token is None else {"Authorization":"Bearer "+token})
    with build_opener(NoRedirect()).open(req, timeout=30) as resp:
        payload=resp.read(limit+1)
    if len(payload)>limit:
        raise ValueError("Response exceeds size limit")
    return payload

def access_token():
    existing=os.environ.get("FM_DRIVE_ACCESS_TOKEN")
    if existing:
        return existing
    fields={k:os.environ.get("FM_DRIVE_"+k.upper()) for k in ("client_id","client_secret","refresh_token")}
    if not all(fields.values()):
        raise ValueError("Drive credentials not installed")
    raw=http_json_or_bytes(TOKEN,data=urlencode({"grant_type":"refresh_token",**fields}).encode(),limit=64*1024)
    result=json.loads(raw)
    if not result.get("access_token"):
        raise ValueError("Token refresh failed")
    return result["access_token"]

class Drive:
    def __init__(self, token):
        self.token=token
    def get(self, route, **params):
        return json.loads(http_json_or_bytes(DRIVE+route+"?"+urlencode(params), self.token))
    def identity(self):
        return self.get("/about",fields="user(emailAddress)")["user"]["emailAddress"].casefold()
    def metadata(self, fid):
        return self.get("/files/"+quote(fid,safe=""),fields="id,name,mimeType,trashed,owners(emailAddress),capabilities(canDownload)")
    def children(self, fid):
        page=None
        seen_tokens=set()
        while True:
            params={"q":f"'{fid}' in parents and trashed = false","pageSize":1000,"fields":"nextPageToken,incompleteSearch,files(id,name,mimeType,size,trashed,capabilities(canDownload))"}
            if page: params["pageToken"]=page
            result=self.get("/files",**params)
            if result.get("incompleteSearch"): raise ValueError("Incomplete Drive search")
            yield from result.get("files",[])
            page=result.get("nextPageToken")
            if not page: break
            if page in seen_tokens: raise ValueError("Repeated Drive page token")
            seen_tokens.add(page)
    def read_metadata(self,fid):
        return http_json_or_bytes(DRIVE+"/files/"+quote(fid,safe="")+"?alt=media",self.token)

def collect(drive, folder, taxonomy):
    if not ID.fullmatch(folder): raise ValueError("Invalid root folder id")
    if drive.identity()!=ACCOUNT: raise ValueError("Wrong Drive identity")
    meta=drive.metadata(folder)
    if meta.get("trashed") or meta.get("id")!=folder or meta.get("mimeType")!=FOLDER:
        raise ValueError("Invalid root folder")
    if ACCOUNT not in {x.get("emailAddress","").casefold() for x in meta.get("owners",[])}:
        raise ValueError("Export folder not owned by Feel Malawi")
    seen=set(); queue=[folder]; total=0; nodes=0; zipped=0; count=0
    with tempfile.TemporaryDirectory(prefix="fm-private-json-") as tmp:
        root=Path(tmp)
        while queue:
            parent=queue.pop(0)
            if parent in seen: raise ValueError("Repeated folder id")
            seen.add(parent)
            for item in drive.children(parent):
                nodes+=1
                if nodes>MAX_NODES: raise ValueError("Folder scan exceeds limit")
                fid=item.get("id",""); name=item.get("name",""); fmt=item.get("mimeType","")
                if not ID.fullmatch(fid) or item.get("trashed"): continue
                if fmt==FOLDER:
                    queue.append(fid); continue
                if name.lower().endswith(".zip"):
                    zipped+=1; continue
                if fmt not in JSON_TYPES or not allowed(name) or "/" in name or "\\" in name:
                    continue
                if not item.get("capabilities",{}).get("canDownload",False):
                    raise ValueError("Metadata download not allowed")
                try: size=int(item["size"])
                except (KeyError,ValueError,TypeError): raise ValueError("Missing or invalid metadata size")
                if size<0 or size>MAX_FILE or total+size>MAX_TOTAL: raise ValueError("Metadata size limit exceeded")
                raw=drive.read_metadata(fid)
                if len(raw)!=size or len(raw)>MAX_FILE: raise ValueError("Drive file changed during read")
                total+=len(raw); count+=1
                target=root/fid/name
                if target.exists(): raise ValueError("Duplicate metadata file id")
                target.parent.mkdir(mode=0o700,parents=True,exist_ok=True)
                target.write_bytes(raw)
        result=probe(root,taxonomy)
    # Temporary directory has been deleted. Receipt is private, not a public feed.
    result["verified_drive_account"]=ACCOUNT
    result["metadata_files_read"]=count
    result["zip_files_skipped"]=zipped
    result["drive_source_state"]="REVIEW_REQUIRED" if count else "WAITING_FOR_JSON"
    return result

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--folder-id",required=True)
    p.add_argument("--output",required=True,type=Path,help="New private report path")
    args=p.parse_args()
    taxonomy=json.loads((Path(__file__).resolve().parents[2] / "assets/feelmalawi-stories/taxonomy.json").read_text())
    try:
        result=collect(Drive(access_token()),args.folder_id,taxonomy)
        fd=os.open(args.output,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
        with os.fdopen(fd,"w") as f: json.dump(result,f,indent=2,ensure_ascii=False)
        return 0 if result["metadata_files_read"] else 2
    except Exception as exc:
        # Never output remote URLs, tokens, responses or private raw content.
        print("BLOCKED: "+type(exc).__name__)
        return 2

if __name__=="__main__":
    raise SystemExit(main())
