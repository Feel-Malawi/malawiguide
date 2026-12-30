import copy,json,tempfile,unittest
from pathlib import Path
from probe_meta_export import probe
from project_feed import project_saved
TAX=json.loads((Path(__file__).resolve().parents[2] / 'assets/feelmalawi-stories/taxonomy.json').read_text())
URL='https://www.instagram.com/reel/Example_TEST/'
def row(name,url=URL):
    return {'label_values':[{'label':'Nome','value':name},{'title':'Contenuti multimediali','dict':[{'title':'','dict':[{'label':'URL','href':url},{'title':'Titolare','dict':[{'label':'URL','href':'https://www.instagram.com/reel/Other_TEST/'}]}]}]}]}
class ModernTests(unittest.TestCase):
    def report(self,collections,posts=True):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d); (root/'saved_collections.json').write_text(json.dumps(collections))
            if posts:(root/'saved_posts.json').write_text(json.dumps([{'label_values':[{'label':'URL','href':URL}]}]))
            r=probe(root,TAX)
        r.update(verified_drive_account='feelmalawi@gmail.com',drive_source_state='REVIEW_REQUIRED')
        return r
    def test_exact_membership_and_nested_owner_not_a_post(self):
        r=self.report([row('WILDLIFE'),row('BIRDS'),row('UNKNOWN')])
        self.assertEqual(r['distinct_candidate_links'],1)
        self.assertEqual(set(r['candidates'][0]['confirmed_collection_ids']),{'birds','wildlife'})
        f=project_saved(r,TAX);self.assertEqual(len(f['items']),1);self.assertEqual(f['items'][0]['categories'],['birds','wildlife'])
    def test_requires_saved_posts_crosscheck(self):
        self.assertEqual(project_saved(self.report([row('BIRDS')],False),TAX)['items'],[])
    def test_incremental_merges_no_deletes(self):
        a=project_saved(self.report([row('BIRDS')]),TAX)
        b=project_saved(self.report([row('WILDLIFE')]),TAX,a)
        self.assertEqual(b['items'][0]['categories'],['birds','wildlife'])
    def test_persistent_suppression(self):
        a=project_saved(self.report([row('BIRDS')]),TAX,suppressed_ids=['Example_TEST'])
        self.assertEqual(a['items'],[])
        self.assertEqual(project_saved(self.report([row('BIRDS')]),TAX,a)['items'],[])
    def test_bad_account(self):
        r=self.report([row('BIRDS')]);r['verified_drive_account']='wrong'
        with self.assertRaises(ValueError):project_saved(r,TAX)
    def test_unknown_collection(self):
        self.assertEqual(project_saved(self.report([row('NOT A REAL CATEGORY')]),TAX)['items'],[])
    def test_link_only_retained_on_increment(self):
        r=self.report([row('BIRDS')])
        f=project_saved(r,TAX);f['items'][0]['embed_mode']='link_only'
        self.assertEqual(project_saved(r,TAX,f)['items'][0]['embed_mode'],'link_only')
    def test_owner_requires_exact_agreement_between_both_exports(self):
        def owner(handle):
            return {'title':'Titolare','dict':[{'title':'','dict':[{'label':'Nome utente','value':handle}]}]}
        for handle,expected in [('creator_a','VERIFIED_SAVED_EXPORT_OWNER'),('creator_b','CONFLICTING_OWNER')]:
            with tempfile.TemporaryDirectory() as d:
                root=Path(d); col=row('BIRDS');col['label_values'][1]['dict'][0]['dict'].append(owner('creator_a'))
                (root/'saved_collections.json').write_text(json.dumps([col]))
                (root/'saved_posts.json').write_text(json.dumps([{'label_values':[{'label':'URL','href':URL},owner(handle)]}]))
                item=probe(root,TAX)['candidates'][0]
                self.assertEqual(item['creator_state'],expected)
                self.assertEqual(item.get('creator_handle'),'creator_a' if expected=='VERIFIED_SAVED_EXPORT_OWNER' else None)

    def test_explicit_macroarea_namespace_exact_only_and_held(self):
        r=self.report([row('MA/MULANJE'),row('MA/MANGOCHI'),row('MA/CAPE MACLEAR'),row('MA/BIRDS'),row('TRIBAL'),row('CLH')])
        self.assertEqual(set(r['candidates'][0]['confirmed_collection_ids']),{'mulanje','mangochi'})
        self.assertEqual(project_saved(r,TAX)['items'][0]['categories'],['mangochi','mulanje'])
