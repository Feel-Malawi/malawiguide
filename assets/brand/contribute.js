/* Feel Malawi public contribution module. No analytics, storage or backend calls. */
(() => {
  'use strict';
  if (window.__fmContributionInstalled) return;
  window.__fmContributionInstalled = true;
  const CONTACT='feelmalawi@gmail.com', COMMUNITY='/guide/community/';
  const footerOriginal=new WeakMap();
  const kinds = [
    ['photos','Share your photos','Original photography and video'],
    ['stories','Tell us your story','Local voices and personal experiences'],
    ['accommodation','Submit your accommodation','Hotels, lodges and places to stay'],
    ['restaurant','Submit your restaurant','Restaurants, cafés and local food'],
    ['places','Suggest a place','Hidden gems and new discoveries'],
    ['events','Share an event','Festivals and community events'],
    ['knowledge','Share your knowledge','History, wildlife, culture and more'],
    ['updates','Suggest an update','Corrections, changes or content requests']
  ];
  const byKind=new Map(kinds.map(k=>[k[0],k[1]]));
  const esc=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const route=()=>{
    const hash=location.hash.match(/^#\/([^?#]*)/);
    const meta=document.querySelector('meta[name="fm-seo-route"]')?.content?.match(/^#\/(.*)/);
    return (hash?.[1]||meta?.[1]||location.pathname.replace(/^\/+|\/+$/g,'')||'home').replace(/\/$/,'');
  };
  const pageRef=()=>location.origin+location.pathname+(location.hash.startsWith('#/')?location.hash.split('?')[0]:'');
  const excluded=r=>/^(?:guide\/)?gallery(?:\/|$)|^(?:editorial-center|partner-access|operations|tools|photo-pack)(?:\/|$)/i.test(r);
  const community=r=>/^(?:guide\/)?community(?:\/|$)/.test(r);
  const isHome=r=>/^(?:home|index\.html|design-v[567]\.html)$/.test(r);
  const url=(kind='')=>COMMUNITY+'?'+new URLSearchParams({...(kind?{type:kind}:{}),from:pageRef()}).toString();
  function contextual(r) {
    if(/stay|hotel|accommodation/.test(r)||/^\/stays\//.test(location.pathname))return ['Know somewhere special to stay?','Help travellers discover the places you love.','accommodation'];
    if(/restaurant|taste|food/.test(r))return ['Know somewhere worth tasting?','Share a restaurant, café or local food discovery.','restaurant'];
    if(/wildlife|flora|conservation|safari|gems|geology|deep-time/.test(r))return ['Discovered something extraordinary?','Share your observations, original photos or local knowledge.','knowledge'];
    if(/culture|history|heritage|music/.test(r))return ['Help preserve Malawi’s stories.','Share your knowledge, memories and cultural discoveries.','knowledge'];
    if(/journal|story|news|social|thandi/.test(r))return ['Every story matters.','Tell us about the people and experiences that make Malawi unique.','stories'];
    if(/place|destination|area|discover|attractions|experience|top10/.test(r))return ['Know a hidden gem?','Help us discover the places and experiences we haven’t covered yet.','places'];
    return ['Help us tell Malawi’s story.','Share a discovery, a recommendation or something we should know.','stories'];
  }
  function ensureStyle(){
    if(document.getElementById('fm-contribution-css'))return;
    const link=document.createElement('link');link.id='fm-contribution-css';link.rel='stylesheet';link.href='/assets/brand/contribute.css?v=1';document.head.append(link);
  }
  function full(){
    return `<div class="fm-contribute-inner"><h2>Help us tell Malawi’s <span>story.</span></h2>
      <p class="fm-contribute-lead">Malawi is best told by those who know it, live it and love it. Share your knowledge, experiences and discoveries to help us create the most comprehensive guide to this extraordinary country.</p>
      <div class="fm-contribute-grid">${kinds.map(([key,title,desc])=>`<a href="${esc(url(key))}"><strong>${esc(title)}</strong><small>${esc(desc)}</small><span aria-hidden="true">↗</span></a>`).join('')}</div>
      <div class="fm-contribute-rights"><strong>Are you featured on Feel Malawi?</strong><p>We believe the people and places we feature should have a voice in how their stories are told. If you would like to update your information, change an image, correct a detail or request the removal of any content, <a href="${esc(url('updates'))}">please get in touch</a>.</p></div></div>`;
  }
  function compact(r){
    const [title,desc,kind]=contextual(r);
    return `<div class="fm-contribute-inner"><div><h2>${esc(title)}</h2><p>${esc(desc)}</p></div><div class="fm-contribute-actions"><a class="fm-contribute-primary" href="${esc(url(kind))}">${esc(byKind.get(kind))} <span aria-hidden="true">↗</span></a><a href="${esc(url('updates'))}">Suggest a correction or content update</a></div></div>`;
  }
  function getSource(){
    try{const x=new URL(new URLSearchParams(location.search).get('from')||'',location.origin);return x.origin===location.origin&&new URLSearchParams(location.search).has('from')?x.origin+x.pathname+(x.hash.startsWith('#/')?x.hash.split('?')[0]:''):''}catch{return ''}
  }
  function formMarkup(){
    const initial=new URLSearchParams(location.search).get('type')||'';
    const source=getSource();
    return `<div class="fm-contribute-inner"><h2>Contribute to Feel Malawi.</h2><p class="fm-contribute-lead">Share something meaningful with our editorial team. We review every contribution before publication.</p>
      <form class="fm-contribute-form"><label>What would you like to share?<select name="type" required><option value="">Choose a contribution type</option>${kinds.map(([key,title])=>`<option value="${key}"${key===initial?' selected':''}>${esc(title)}</option>`).join('')}</select></label>
      <label>Your name (optional)<input name="name" autocomplete="name" maxlength="120"></label>
      <label>Place, story or subject<input name="title" required maxlength="160"></label>
      <label>Relevant source or website (optional)<input name="source" type="url" placeholder="https://…" maxlength="500"></label>
      <label>Tell us more<textarea name="message" rows="6" required maxlength="3500"></textarea></label>
      <p class="fm-contribute-note" data-fm-kind-note aria-live="polite"></p>
      ${source?`<p class="fm-contribute-note">Page referred to: <a href="${esc(source)}">${esc(source)}</a></p>`:''}
      <label class="fm-contribute-check"><input name="permission" type="checkbox" required> <span>I understand my contribution will be reviewed and is not automatically published. I will only share media I own or have permission to share, or identify its original source.</span></label>
      <p class="fm-contribute-note">Your details are sent only when you send the email. You can attach original photos in your email app. Please do not include sensitive personal information.</p>
      <button class="fm-contribute-primary" type="submit">Prepare email ↗</button>
      <p role="status" class="fm-contribute-note" data-fm-status></p>
      <p class="fm-contribute-note">Prefer to write directly? <a href="mailto:${CONTACT}?subject=Feel%20Malawi%20Contribution">${CONTACT}</a></p></form>
      <div class="fm-contribute-rights"><strong>Are you featured on Feel Malawi?</strong><p>We welcome corrections, image preferences, listing updates and requests to remove content. <a href="mailto:${CONTACT}?subject=Feel%20Malawi%20Contribution%20%7C%20Content%20request">Contact us directly</a> and include the relevant page or image.</p></div></div>`;
  }
  function wireForm(block){
    const form=block.querySelector('form'),note=block.querySelector('[data-fm-kind-note]'),status=block.querySelector('[data-fm-status]');
    const notes={photos:'Please attach your original images to the email and include the photographer, location and permission details.',updates:'Please specify what should be corrected, replaced or removed, and the relevant URL or photograph. Requests are reviewed privately.',accommodation:'Please include the property name, location and official contact details.',restaurant:'Please include the restaurant name, location and website or official contact.',events:'Please include dates, location and a reliable event link.'};
    const update=()=>{note.textContent=notes[form.elements.type.value]||'Include useful source links, dates or local context when you can.'};
    form.elements.type.addEventListener('change',update);update();
    form.addEventListener('submit',e=>{
      e.preventDefault();if(!form.reportValidity())return;
      block.querySelector('[data-fm-copy-fallback]')?.remove();
      const data=new FormData(form),type=byKind.get(data.get('type'))||'Contribution';
      const text=['Contribution type: '+type,'Name: '+(data.get('name')||'Not supplied'),'Subject: '+data.get('title'),'Source: '+(data.get('source')||'Not supplied'),'Page: '+(getSource()||'Not supplied'),'','Details:',data.get('message'),'','Media permissions: please provide relevant details and attach files if applicable.'].join('\n');
      const href='mailto:'+CONTACT+'?subject='+encodeURIComponent('Feel Malawi Contribution | '+type)+'&body='+encodeURIComponent(text);
      status.textContent='Your email is ready to open. Review it, attach any photos, and press Send in your email app. Nothing has been sent yet.';
      // Very long mailto URLs are unreliable on some devices: provide a selectable text fallback.
      if(href.length>1800){const area=document.createElement('textarea');area.readOnly=true;area.dataset.fmCopyFallback='1';area.rows=9;area.value=text;area.setAttribute('aria-label','Copy your prepared contribution');status.after(area);area.focus();area.select();status.textContent='Your contribution is long. Copy the prepared text below and paste it into an email to '+CONTACT+'. Nothing has been sent.';return;}
      location.href=href;
    });
  }
  let pending=false;
  function refresh(){
    pending=false;
    const r=route(),root=document.getElementById('app'),footer=document.querySelector('footer#footer,footer,.footer');
    let block=document.getElementById('fm-contribution');
    if(excluded(r)){block?.remove();document.getElementById('fm-contribution-footer')?.remove();for(const a of footer?.querySelectorAll('a')||[]){const original=footerOriginal.get(a);if(original){a.textContent=original.text;a.setAttribute('href',original.href);footerOriginal.delete(a);}}return;}
    if(!document.body)return;
    ensureStyle();
    if(community(r)){
      if(!root||!root.children.length)return;
      const old=root.querySelector('form#contribute');
      const oldWrap=old?.closest('section.wrap.intro');
      if(block&&block.parentElement===root&&block.dataset.route===r)return;
      block?.remove();block=document.createElement('section');block.id='fm-contribution';block.className='fm-contribute fm-contribute-full fm-contribute-form-section';block.dataset.route=r;block.setAttribute('aria-label','Contribute to Feel Malawi');block.innerHTML=formMarkup();
      if(oldWrap)oldWrap.replaceWith(block);else if(old)old.replaceWith(block);else root.append(block);
      wireForm(block);
    }else{
      if(!block||block.dataset.route!==r||!block.isConnected){
        block?.remove();block=document.createElement('section');block.id='fm-contribution';block.className='fm-contribute '+(isHome(r)?'fm-contribute-full':'fm-contribute-compact');block.dataset.route=r;block.setAttribute('aria-label','Contribute to Feel Malawi');block.innerHTML=isHome(r)?full():compact(r);
        if(footer)footer.before(block);else if(root)root.after(block);else document.body.append(block);
      }
    }
    if(footer){
      const existing=[...footer.querySelectorAll('a[href]')].find(a=>/^(?:https:\/\/feelmalawi\.com)?\/?guide\/community\/?$|^#\/community\/?$/.test(a.getAttribute('href'))&&!a.id);
      if(existing){if(!footerOriginal.has(existing))footerOriginal.set(existing,{text:existing.textContent,href:existing.getAttribute('href')});if(existing.textContent.trim()!=='Contribute to Feel Malawi')existing.textContent='Contribute to Feel Malawi';existing.setAttribute('href',COMMUNITY);}
      else if(!footer.querySelector('#fm-contribution-footer')){const a=document.createElement('a');a.id='fm-contribution-footer';a.href=COMMUNITY;a.textContent='Contribute to Feel Malawi';footer.append(a);}
    }
  }
  function queue(){if(!pending){pending=true;requestAnimationFrame(refresh);}}
  function start(){refresh();new MutationObserver(queue).observe(document.body,{childList:true,subtree:true});window.addEventListener('hashchange',queue);window.addEventListener('popstate',queue);}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
