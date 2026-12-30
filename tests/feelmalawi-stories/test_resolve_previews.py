import importlib.util, unittest, datetime as dt
from pathlib import Path
s=importlib.util.spec_from_file_location('resolver',Path(__file__).parents[2]/'tools/feelmalawi-stories/resolve_previews.py')
r=importlib.util.module_from_spec(s);s.loader.exec_module(r)
class ResolverTest(unittest.TestCase):
    def setUp(self):
        self.now=dt.datetime(2026,12,30,tzinfo=r.UTC);self.expiry=self.now+dt.timedelta(days=4)
        self.key=sorted(r.PILOT_IDS)[0];self.source='https://www.instagram.com/reel/'+self.key+'/'
        self.cover='https://scontent.cdninstagram.com/example.jpg?oe='+format(int(self.expiry.timestamp()),'x')
        self.body=f'<meta property="og:url" content="{self.source}"><meta property="og:image" content="{self.cover}"><meta property="og:title" content="Creator on Instagram: Example">'
        self.feed={'source':'feelmalawi','schema_version':1,'items':[{'id':self.key,'url':self.source}]}
    def test_share_metadata(self):
        x=r.cover_from_html(self.source,self.key,self.body,self.now)
        self.assertEqual(x['poster_url'],self.cover);self.assertEqual(x['credit'],'Creator')
    def test_wrong_canonical(self):
        with self.assertRaises(ValueError):r.cover_from_html(self.source,self.key,self.body.replace(self.key,'Other'),self.now)
    def test_nonprovider(self):
        with self.assertRaises(ValueError):r.cover_from_html(self.source,self.key,self.body.replace('cdninstagram.com','evil.example'),self.now)
    def test_expired(self):
        with self.assertRaises(ValueError):r.cover_from_html(self.source,self.key,self.body,self.expiry)
    def test_incremental(self):
        x=r.cover_from_html(self.source,self.key,self.body,self.now)
        prev={'items':[x]}
        out,sts=r.resolve(self.feed,prev,fetch=lambda i:self.fail('unnecessary network'),now=self.now)
        self.assertEqual(out['items'],[x]);self.assertEqual(sts[0][1],'fresh')
    def test_hold_outside_pilot(self):
        self.feed['items'].append({'id':'NewReel','url':'https://www.instagram.com/reel/NewReel/'})
        x=r.cover_from_html(self.source,self.key,self.body,self.now)
        out,_=r.resolve(self.feed,fetch=lambda i:x,now=self.now)
        self.assertEqual(len(out['items']),1)
    def test_expired_fallback(self):
        x=r.cover_from_html(self.source,self.key,self.body,self.now)
        def fail(i):raise OSError()
        out,_=r.resolve(self.feed,{'items':[x]},fetch=fail,now=self.expiry)
        self.assertEqual(out['items'],[])
if __name__=='__main__':unittest.main()
