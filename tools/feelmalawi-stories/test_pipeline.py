import copy, json, tempfile, unittest
from pathlib import Path
from read_drive import collect, ACCOUNT, FOLDER
from project_feed import project
TAX=json.loads((Path(__file__).resolve().parents[2] / "assets/feelmalawi-stories/taxonomy.json").read_text())
ROOT="rootFolder1001"; SUB="subFolder1001"; JSONID="jsonFile1001"
URL="https://www.instagram.com/reel/Example_TEST/"
BODY=json.dumps([{"label_values":[{"href":URL}]}]).encode()
def file(name,fid,fmt,size=10): return {"id":fid,"name":name,"mimeType":fmt,"size":str(size),"capabilities":{"canDownload":True}}
class FakeDrive:
    def __init__(self):
        self.mail=ACCOUNT;self.owner=ACCOUNT;self.reads=[]
        self.entries={ROOT:[file("batch",SUB,FOLDER),file("videos.zip","zipFile1001","application/zip"),file("private.json","privateFile1001","application/json"),file("video.mp4","videoFile1001","video/mp4")],SUB:[file("saved_posts.json",JSONID,"application/json",len(BODY))]}
        self.content={JSONID:BODY}
    def identity(self):return self.mail
    def metadata(self,fid):return {"id":fid,"mimeType":FOLDER,"owners":[{"emailAddress":self.owner}]}
    def children(self,fid):return iter(self.entries.get(fid,[]))
    def read_metadata(self,fid):self.reads.append(fid);return self.content[fid]

class DriveTests(unittest.TestCase):
    def test_only_allowlisted_json(self):
        d=FakeDrive();r=collect(d,ROOT,TAX)
        self.assertEqual(d.reads,[JSONID]);self.assertEqual(r["zip_files_skipped"],1)
        self.assertEqual(r["distinct_candidate_links"],1);self.assertEqual(r["verified_drive_account"],ACCOUNT)
    def test_wrong_account(self):
        d=FakeDrive();d.mail="wrong@example.invalid"
        with self.assertRaises(ValueError):collect(d,ROOT,TAX)
        self.assertEqual(d.reads,[])
    def test_wrong_owner(self):
        d=FakeDrive();d.owner="wrong@example.invalid"
        with self.assertRaises(ValueError):collect(d,ROOT,TAX)
    def test_empty(self):
        d=FakeDrive();d.entries={};r=collect(d,ROOT,TAX)
        self.assertEqual(r["drive_source_state"],"WAITING_FOR_JSON")
    def test_size_changed(self):
        d=FakeDrive();d.content[JSONID]=b"{}"
        with self.assertRaises(ValueError):collect(d,ROOT,TAX)
    def test_mime_rejected(self):
        d=FakeDrive();d.entries[SUB][0]["mimeType"]="video/mp4";r=collect(d,ROOT,TAX)
        self.assertEqual(r["metadata_files_read"],0);self.assertFalse(d.reads)
    def test_download_denied(self):
        d=FakeDrive();d.entries[SUB][0]["capabilities"]["canDownload"]=False
        with self.assertRaises(ValueError):collect(d,ROOT,TAX)
    def test_folder_cycle(self):
        d=FakeDrive();d.entries[SUB].append(file("cycle",ROOT,FOLDER))
        with self.assertRaises(ValueError):collect(d,ROOT,TAX)
    def test_metadata_size_limit(self):
        d=FakeDrive();d.entries[SUB][0]["size"]=str(9*1024*1024)
        with self.assertRaises(ValueError):collect(d,ROOT,TAX)
        self.assertFalse(d.reads)
    def test_shortcut_not_followed(self):
        d=FakeDrive();d.entries[ROOT].append(file("Other","shortcut1001","application/vnd.google-apps.shortcut"))
        self.assertEqual(collect(d,ROOT,TAX)["metadata_files_read"],1)

class ProjectionTests(unittest.TestCase):
    def setUp(self):
        self.report=collect(FakeDrive(),ROOT,TAX)
        self.review={"schema_version":1,"source_account":"feelmalawi","approved":[{"id":"Example_TEST","url":URL,"categories":["likoma","birds","likoma"],"embed_review":"PUBLIC_EMBED_ELIGIBLE"}],"suppressed_ids":[]}
    def test_review_only_projection(self):
        f=project(self.report,self.review,TAX)
        self.assertEqual(f["items"],[{"id":"Example_TEST","url":URL,"categories":["birds","likoma"]}])
    def test_no_review_no_release(self):
        self.review["approved"]=[]
        self.assertEqual(project(self.report,self.review,TAX)["items"],[])
    def test_review_required(self):
        self.review["approved"][0]["embed_review"]="UNKNOWN"
        with self.assertRaises(ValueError):project(self.report,self.review,TAX)
    def test_wrong_link(self):
        self.review["approved"][0]["url"]="https://www.instagram.com/reel/Wrong_CODE/"
        with self.assertRaises(ValueError):project(self.report,self.review,TAX)
    def test_wrong_source(self):
        self.report["verified_drive_account"]="other@example.invalid"
        with self.assertRaises(ValueError):project(self.report,self.review,TAX)
    def test_unknown_category(self):
        self.review["approved"][0]["categories"]=["fake"]
        with self.assertRaises(ValueError):project(self.report,self.review,TAX)
    def test_no_deletion_by_absence(self):
        f=project(self.report,self.review,TAX)
        self.review["approved"]=[];self.report["candidates"]=[]
        self.assertEqual(project(self.report,self.review,TAX,f),f)
    def test_takedown(self):
        f=project(self.report,self.review,TAX)
        self.review["approved"]=[];self.review["suppressed_ids"]=["Example_TEST"]
        self.assertFalse(project(self.report,self.review,TAX,f)["items"])
    def test_idempotent(self):
        f=project(self.report,self.review,TAX)
        self.assertEqual(project(self.report,self.review,TAX,f),f)
    def test_duplicate_review(self):
        self.review["approved"]*=2
        with self.assertRaises(ValueError):project(self.report,self.review,TAX)
    def test_reviewed_exact_route(self):
        self.review["approved"][0]["routes"]=["#/place/kaya-mawa"]
        self.assertEqual(project(self.report,self.review,TAX)["items"][0]["routes"],["#/place/kaya-mawa"])
    def test_held_route_rejected(self):
        self.review["approved"][0]["routes"]=["#/place/cape-maclear"]
        with self.assertRaises(ValueError):project(self.report,self.review,TAX)
    def test_made_up_route_rejected(self):
        self.review["approved"][0]["routes"]=["#/place/made-up"]
        with self.assertRaises(ValueError):project(self.report,self.review,TAX)
    def test_waiting_report(self):
        self.report["drive_source_state"]="WAITING_FOR_JSON"
        with self.assertRaises(ValueError):project(self.report,self.review,TAX)


