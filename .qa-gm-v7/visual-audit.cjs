const { request, chromium } = require('playwright');
const fs=require('fs');const crypto=require('crypto');
const items=[
  {
    "file": "history-livingstonia-plan-public-domain.jpg",
    "url": "https://upload.wikimedia.org/wikipedia/commons/f/f7/Plan_of_Livingstonia_Institiution%2C_Malawi%2C_ca._1894-1904_%28imp-cswc-GB-237-CSWC47-LS5-1-037%29.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Plan_of_Livingstonia_Institiution%2C_Malawi%2C_ca._1894-1904_%28imp-cswc-GB-237-CSWC47-LS5-1-037%29.jpg",
    "license": "Public domain",
    "w": 4877,
    "h": 4880
  },
  {
    "file": "history-chilembwe-church-national-archives-cc-by-sa-4.jpg",
    "url": "https://upload.wikimedia.org/wikipedia/commons/4/49/Demolition_of_Chilembwe_church.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Demolition_of_Chilembwe_church.jpg",
    "license": "CC BY-SA 4.0",
    "w": 816,
    "h": 941
  },
  {
    "file": "history-blantyre-stansfield-cc-by-sa-4.jpg",
    "url": "https://upload.wikimedia.org/wikipedia/commons/2/27/Late_1930s._View_down_Haile_Selassie_Road%2C_Blantyre%2C_Malawi.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Late_1930s._View_down_Haile_Selassie_Road%2C_Blantyre%2C_Malawi.jpg",
    "license": "CC BY-SA 4.0",
    "w": 1179,
    "h": 833
  }
];
async function main(){fs.mkdirSync('visual-qa/originals',{recursive:true});let req=await request.newContext({userAgent:'Feel Malawi editorial source QA/1.0 (feelmalawi.com; public-domain and CC licensed media verification)'});const browser=await chromium.launch({headless:true});let page=await browser.newPage();let proof=[];for(const x of items){let last;for(let attempt=0;attempt<3;attempt++){try{let r=await req.get(x.url,{timeout:45000});if(!r.ok())throw Error('HTTP '+r.status());let b=await r.body();if(b[0]!==255||b[1]!==216||b[b.length-2]!==255||b[b.length-1]!==217)throw Error('not JPEG');let dims=await page.evaluate(async data=>{let i=new Image();i.src='data:image/jpeg;base64,'+data;await i.decode();return [i.naturalWidth,i.naturalHeight]},b.toString('base64'));if(dims[0]!==x.w||dims[1]!==x.h)throw Error('dimension mismatch '+dims);let sha1=crypto.createHash('sha1').update(b).digest('hex');if(x.file.includes('chilembwe')&&sha1!=='f8bd8207d8c1831314c2ff4e4b8d9fad9e992bf2')throw Error('original SHA1 mismatch');let gitBlob=crypto.createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex');fs.writeFileSync('visual-qa/originals/'+x.file,b);let q={...x,dimensions:dims,bytes:b.length,sha1,gitBlob,status:r.status(),finalURL:r.url()};proof.push(q);console.log('ARCHIVE_ORIGINAL '+JSON.stringify(q));last=null;break;}catch(e){last=e;console.log('attempt '+attempt+' '+x.file+' '+e);await new Promise(r=>setTimeout(r,1500));}}if(last)throw last;}await browser.close();await req.dispose();fs.writeFileSync('visual-qa/results.json',JSON.stringify(proof,null,2));if(proof.length!==items.length)process.exit(1);}
main().catch(e=>{console.error(e);process.exit(1)});