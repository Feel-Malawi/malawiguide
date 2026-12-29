const { request, chromium } = require('playwright');
const fs=require('fs');const crypto=require('crypto');
const items=[
  {
    "url": "https://upload.wikimedia.org/wikipedia/commons/f/f2/Visit_of_Bakili_Muluzi%2C_President_of_Malawi%2C_to_the_EC_-_2002.jpg",
    "alt": "President Bakili Muluzi, 2002",
    "source": "https://commons.wikimedia.org/wiki/File:Visit_of_Bakili_Muluzi%2C_President_of_Malawi%2C_to_the_EC_-_2002.jpg",
    "licence": "CC BY 4.0",
    "credit": "President Bakili Muluzi, 2002 A later image of Malawi’s first president elected in the multiparty era; not a photograph of the 1994 election. © European Communities, 2002 / EC, Photo: Alain Dereymaeker; © European Union, 2026 · CC BY 4.0 · Archive record",
    "ref": "history.html:figure:30:image:1",
    "file": "history-muluzi-ec-2002-cc-by-4.jpg",
    "w": 2000,
    "h": 1312,
    "license": "CC BY 4.0"
  },
  {
    "url": "https://upload.wikimedia.org/wikipedia/commons/3/3a/Angoni_Warriors_at_King_George_Vs_Coronation_celebrations%2C_Zomba%2C_1911.jpg",
    "alt": "Ngoni participants at the coronation celebrations in Zomba, 1911. Historical context for Ngoni identity.",
    "source": "https://commons.wikimedia.org/wiki/File:Angoni_Warriors_at_King_George_Vs_Coronation_celebrations%2C_Zomba%2C_1911.jpg",
    "licence": "CC BY-SA 4.0",
    "credit": "Ngoni participants at the coronation celebrations in Zomba, 1911. Historical context for Ngoni identity. Society of Malawi, Historical and Scientific · CC BY-SA 4.0 · Unaltered · Source",
    "ref": "history.html:figure:4:image:1",
    "file": "history-ngoni-zomba-1911-cc-by-sa-4.jpg",
    "w": 1390,
    "h": 1032,
    "license": "CC BY-SA 4.0"
  },
  {
    "url": "https://upload.wikimedia.org/wikipedia/commons/d/d9/31_May_1913._Wedding_of_Lewis_and_Grace_Bandawe_at_St._Michaels_Church.jpg",
    "alt": "Wedding of Lewis and Grace Bandawe at St Michael’s Church, 31 May 1913.",
    "source": "https://commons.wikimedia.org/wiki/File:31_May_1913._Wedding_of_Lewis_and_Grace_Bandawe_at_St._Michaels_Church.jpg",
    "licence": "CC BY-SA 4.0",
    "credit": "Wedding of Lewis and Grace Bandawe at St Michael’s Church, 31 May 1913. Society of Malawi, Historical and Scientific · CC BY-SA 4.0 · Unaltered · Source",
    "ref": "history.html:figure:12:image:1",
    "file": "history-bandawe-wedding-1913-cc-by-sa-4.jpg",
    "w": 1323,
    "h": 930,
    "license": "CC BY-SA 4.0"
  },
  {
    "url": "https://upload.wikimedia.org/wikipedia/commons/e/e4/The_National_Archives_UK_-_Tobacco_Plantation_in_Nyasaland.jpg",
    "alt": "Tobacco Plantation in Nyasaland, 1928. Empire Marketing Board promotional artwork, not a photograph.",
    "source": "https://commons.wikimedia.org/wiki/File:The_National_Archives_UK_-_Tobacco_Plantation_in_Nyasaland.jpg",
    "licence": "CC BY 3.0",
    "credit": "Tobacco Plantation in Nyasaland, 1928. Empire Marketing Board promotional artwork, not a photograph. Frank C. Papé / The National Archives UK · CC BY 3.0 · Unaltered · Source",
    "ref": "history.html:figure:16:image:1",
    "file": "history-tobacco-plantation-1928-cc-by-3.jpg",
    "w": 1500,
    "h": 1000,
    "license": "CC BY 3.0"
  },
  {
    "url": "https://upload.wikimedia.org/wikipedia/commons/1/10/Imperial_Tobacco_Company_offices_pre_1931.jpg",
    "alt": "Imperial Tobacco Company offices before 1931. Commercial context for Conforzi’s early tobacco business; not a Conforzi property.",
    "source": "https://commons.wikimedia.org/wiki/File:Imperial_Tobacco_Company_offices_pre_1931.jpg",
    "licence": "CC BY-SA 4.0",
    "credit": "Imperial Tobacco Company offices before 1931. Commercial context for Conforzi’s early tobacco business; not a Conforzi property. Society of Malawi, Historical and Scientific · CC BY-SA 4.0 · Unaltered · Source",
    "ref": "history.html:figure:18:image:1",
    "file": "history-imperial-tobacco-offices-cc-by-sa-4.jpg",
    "w": 1142,
    "h": 781,
    "license": "CC BY-SA 4.0"
  },
  {
    "url": "https://upload.wikimedia.org/wikipedia/commons/0/05/Blantyre_looking_north_circa_1964_up_Hanover_Avenue.jpg",
    "alt": "Blantyre looking north up Hanover Avenue, circa 1964. A city at the time of independence; not a photograph of the ceremony.",
    "source": "https://commons.wikimedia.org/wiki/File:Blantyre_looking_north_circa_1964_up_Hanover_Avenue.jpg",
    "licence": "CC BY-SA 4.0",
    "credit": "Blantyre looking north up Hanover Avenue, circa 1964. A city at the time of independence; not a photograph of the ceremony. Society of Malawi, Historical and Scientific · CC BY-SA 4.0 · Unaltered · Source",
    "ref": "history.html:figure:28:image:1",
    "file": "history-blantyre-hanover-1964-cc-by-sa-4.jpg",
    "w": 1363,
    "h": 954,
    "license": "CC BY-SA 4.0"
  }
];
async function main(){fs.mkdirSync('visual-qa/originals',{recursive:true});let req=await request.newContext({userAgent:'Feel Malawi editorial source QA/1.0 (feelmalawi.com; public-domain and CC licensed media verification)'});const browser=await chromium.launch({headless:true});let page=await browser.newPage();let proof=[];for(const x of items){let last;for(let attempt=0;attempt<2;attempt++){try{let r=await req.get(x.url,{timeout:45000});if(r.status()===429){const h=r.headers()['retry-after'];let wait=h?(Number.isFinite(Number(h))?Number(h)*1000:Math.max(0,Date.parse(h)-Date.now())):60000;wait=Math.max(60000,wait||60000);if(wait>240000){console.log('Provider asks cooldown '+wait);throw Error('HTTP 429 provider requests longer pause');}console.log('Provider requested cooldown '+wait+'ms');await new Promise(r=>setTimeout(r,wait));throw Error('HTTP 429');}if(!r.ok())throw Error('HTTP '+r.status());let b=await r.body();if(b[0]!==255||b[1]!==216||b[b.length-2]!==255||b[b.length-1]!==217)throw Error('not JPEG');let dims=await page.evaluate(async data=>{let i=new Image();i.src='data:image/jpeg;base64,'+data;await i.decode();return [i.naturalWidth,i.naturalHeight]},b.toString('base64'));if(dims[0]!==x.w||dims[1]!==x.h)throw Error('dimension mismatch '+dims);let sha1=crypto.createHash('sha1').update(b).digest('hex');if(x.file.includes('chilembwe')&&sha1!=='f8bd8207d8c1831314c2ff4e4b8d9fad9e992bf2')throw Error('original SHA1 mismatch');let gitBlob=crypto.createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex');fs.writeFileSync('visual-qa/originals/'+x.file,b);let q={...x,dimensions:dims,bytes:b.length,sha1,gitBlob,status:r.status(),finalURL:r.url()};proof.push(q);console.log('ARCHIVE_ORIGINAL '+JSON.stringify(q));last=null;break;}catch(e){last=e;console.log('attempt '+attempt+' '+x.file+' '+e);if(String(e).includes('longer pause'))break;await new Promise(r=>setTimeout(r,5000));}}if(last){proof.push({...x,error:String(last)});console.log('ARCHIVE_UNAVAILABLE '+JSON.stringify({file:x.file,error:String(last)}));if(String(last).includes('429'))break;}await new Promise(r=>setTimeout(r,5000));}await browser.close();await req.dispose();fs.writeFileSync('visual-qa/results.json',JSON.stringify(proof,null,2));if(proof.length!==items.length||proof.some(p=>p.error))process.exit(1);}
main().catch(e=>{console.error(e);process.exit(1)});