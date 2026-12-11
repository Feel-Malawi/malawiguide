import unittest
from datetime import datetime, timezone
from read_social_feeds import parse_feed, known_channels, video_ids
C='UCPNJ9AjoHqgl8DxDiyV_Jyg'
NOW=datetime(2026,12,11,tzinfo=timezone.utc)
HEADER='<feed xmlns="http://www.w3.org/2005/Atom" xmlns:yt="http://www.youtube.com/xml/schemas/2015"><yt:channelId>'+C[2:]+'</yt:channelId><author><name>Travel with Mervis</name></author>'
def entry(vid='abcdefghijk',date='2026-12-10T00:00:00Z',channel=C,url=None):
 return '<entry><yt:videoId>'+vid+'</yt:videoId><yt:channelId>'+channel+'</yt:channelId><title>Malawi &amp; lake</title><published>'+date+'</published><link rel="alternate" href="'+(url or 'https://www.youtube.com/shorts/'+vid)+'"/></entry>'
class FeedTests(unittest.TestCase):
 def test_valid(self):
  p=parse_feed((HEADER+entry()+'</feed>').encode(),C,'Travel with Mervis','mervis',NOW);self.assertEqual(len(p),1);self.assertEqual(p[0]['title'],'Malawi & lake');self.assertEqual(p[0]['video'],'abcdefghijk');self.assertEqual(p[0]['reviewStatus'],'candidate_not_published')
 def test_wrong_channel(self):
  with self.assertRaises(ValueError):parse_feed((HEADER.replace(C[2:],'other')+entry()+'</feed>').encode(),C,'Travel with Mervis','mervis',NOW)
 def test_wrong_author(self):
  with self.assertRaises(ValueError):parse_feed((HEADER+entry()+'</feed>').encode(),C,'Wrong creator','mervis',NOW)
 def test_reject_invalid_entries(self):
  p=parse_feed((HEADER+entry(date='2027-01-01T00:00:00Z')+entry(channel='wrong')+entry(url='https://example.com/abcdefghijk')+entry(date='bad')+'</feed>').encode(),C,'Travel with Mervis','mervis',NOW);self.assertEqual(p,[])
 def test_dedup(self):
  self.assertEqual(len(parse_feed((HEADER+entry()+entry()+'</feed>').encode(),C,'Travel with Mervis','mervis',NOW)),1)
 def test_known_channels(self):
  row={'id':'mervis','name':'Travel with Mervis','profiles':[{'platform':'YouTube','url':'https://www.youtube.com/channel/'+C},{'platform':'YouTube','url':'https://example.com/channel/'+C}]};self.assertEqual(known_channels([row]),[('mervis','Travel with Mervis',C)])
 def test_existing_video_dedup(self):
  self.assertEqual(video_ids([{'video':'abcdefghijk'},{'url':'https://www.youtube.com/shorts/abcdefghijk'}]),{'abcdefghijk'})
if __name__=='__main__':unittest.main()
