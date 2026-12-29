import json
import tempfile
import unittest
import zipfile
from pathlib import Path
from probe_meta_export import canonical_url, probe

TAXONOMY=json.loads((Path(__file__).resolve().parents[2] / "assets/feelmalawi-stories/taxonomy.json").read_text())

class ProbeTests(unittest.TestCase):
    def test_normalization(self):
        self.assertEqual(canonical_url("https://instagram.com/reel/DemoA1/?igsh=abc"),"https://www.instagram.com/reel/DemoA1/")
    def test_reject_redirects_and_hosts(self):
        for url in ["https://instagram.com.evil.example/p/DemoA1/", "https://instagram.com@evil.example/reel/DemoA1/", "https://www.instagram.com/stories/highlights/123/", "https://www.instagram.com/share/reel/DemoA1/", "http://www.instagram.com/p/DemoA1/"]:
            self.assertIsNone(canonical_url(url))
    def test_old_new_merge_and_ignore_media(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"test.zip"
            with zipfile.ZipFile(p,"w") as z:
                z.writestr("your_instagram_activity/saved/saved_posts.json",json.dumps([{"label_values":[{"label":"URL","href":"https://instagram.com/reel/DemoA1/?igsh=abc"},{"label":"Owner","dict":[{"value":"https://instagram.com/reel/Other99/"}]}]},{"string_map_data":{"Saved on":{"href":"https://www.instagram.com/p/DemoA1/"}}}]))
                z.writestr("saved/saved_collections.json",json.dumps({"saved_saved_collections":[{"string_map_data":{"Name":{"value":"LIKOMA"}}},{"string_map_data":{"Name":{"href":"https://instagram.com/reel/DemoA1/"}}},{"string_map_data":{"Name":{"value":"BIRDS"}}},{"string_map_data":{"Name":{"href":"https://www.instagram.com/reel/DemoA1/"}}}]}))
                z.writestr("media/video.mp4",b"NOT A REAL VIDEO")
                z.writestr("messages/private.json",'{"url":"https://instagram.com/reel/PRIVATE1/"}')
            r=probe(p,TAXONOMY)
            self.assertEqual(r["distinct_candidate_links"],1)
            self.assertEqual(set(r["candidates"][0]["candidate_category_ids"]),{"likoma","birds"})
            self.assertEqual(r["candidates"][0]["state"],"REVIEW_REQUIRED")
            self.assertEqual(len(r["files"]),2)
    def test_unknown_collection_and_story_review_only(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"test.zip"
            with zipfile.ZipFile(p,"w") as z:
                z.writestr("saved_collections.json",json.dumps({"unexpected":[{"href":"https://instagram.com/reel/Other01/"}]}))
                z.writestr("story_highlights.json",json.dumps({"title":"LIKOMA","reshared_post_url":"https://instagram.com/p/Other02/"}))
            r=probe(p,TAXONOMY)
            self.assertEqual(r["category_candidate_links"],0)
            self.assertEqual(r["distinct_candidate_links"],2)
            self.assertTrue(all(x["state"]=="REVIEW_REQUIRED" for x in r["candidates"]))
    def test_no_allowed_files(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"test.zip"
            with zipfile.ZipFile(p,"w") as z:
                z.writestr("unrelated.json","{}")
            self.assertEqual(probe(p,TAXONOMY)["files"],[])
    def test_legacy_flat_saved(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"saved_posts.json"
            p.write_text(json.dumps({"saved_saved_media":[{"string_map_data":{"Salvato il":{"href":"https://instagram.com/p/DemoZ9/"}}}]}))
            self.assertEqual(probe(Path(d),TAXONOMY)["distinct_candidate_links"],1)

if __name__=="__main__":
    unittest.main(verbosity=2)
