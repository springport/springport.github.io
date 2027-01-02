import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const apps=JSON.parse(fs.readFileSync(root+'content/apps.json'));
const files=['index.html','support/index.html',...apps.map(a=>`apps/${a.slug}/index.html`)];
const privacy=JSON.parse(fs.readFileSync(root+'content/privacy/index.json'));
const privacyFiles=Object.keys(privacy).map(slug=>`apps/${slug}/privacy/index.html`);
const privacyPages=privacyFiles.flatMap(f=>[f,'en/'+f]);
const pages=[...files.flatMap(f=>[f,'en/'+f]),...privacyPages];
const decode=s=>s.replace(/&amp;/g,'&').replace(/&#39;/g,"'").replace(/&quot;/g,'"');
const attrs=tag=>Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(m=>[m[1],decode(m[2])]));
const origin='https://springport.github.io';
function urlFile(url){const p=decodeURIComponent(url.pathname).slice(1);return root+(p.endsWith('/')||!p?p+'index.html':p);}
test('all 28 generated pages and 404 have valid links, local media, headings and accessible images',()=>{
 for(const file of [...pages,'404.html']){
  const html=fs.readFileSync(root+file,'utf8');
  assert.equal((html.match(/<h1[ >]/g)||[]).length,1,file);
  assert.match(html,/<main id="main"/);
  for(const tag of html.matchAll(/<(?:a|img|script|link|source|video)\b[^>]*>/g)){
   const a=attrs(tag[0]);
   if(tag[0].startsWith('<img')){assert.ok('alt' in a,file);assert.ok(Number(a.width)>0&&Number(a.height)>0,file);}
   for(const value of [a.href,a.src,a.poster].filter(Boolean)){
    if(value.startsWith('mailto:'))continue;
    const url=new URL(value,origin+'/'+file.replace(/index.html$/,''));
    if(url.origin!==origin){assert.equal(url.protocol,'https:',file);continue;}
    const target=urlFile(url);assert.ok(fs.existsSync(target),`${file} → ${url.pathname}`);
    if(url.hash&&target.endsWith('.html'))assert.ok(fs.readFileSync(target,'utf8').includes(`id="${url.hash.slice(1)}"`),file+' '+url.hash);
   }
   if(tag[0].startsWith('<script')&&a.src)assert.ok(a.src.startsWith('/assets/'));
  }
 }
});
test('localized canonical, reciprocal hreflang, OGP and sitemap agree',()=>{
 const sitemap=fs.readFileSync(root+'sitemap.xml','utf8');
 assert.equal((sitemap.match(/<loc>/g)||[]).length,18+2*Object.values(privacy).filter(p=>p.effectiveDate).length);
 for(const file of pages){
  const html=fs.readFileSync(root+file,'utf8'),en=file.startsWith('en/'),p='/'+file.replace(/index.html$/,'');
  assert.ok(html.includes(`<html lang="${en?'en':'ja'}">`),file);
  assert.ok(html.includes(`<link rel="canonical" href="${origin}${p}">`),file);
  const slug=file.match(/apps\/([^/]+)\/privacy\//)?.[1];
  assert.equal(sitemap.includes(`<loc>${origin}${p}</loc>`),!slug||!!privacy[slug].effectiveDate,file);
  if(slug)assert.equal(html.includes('name="robots" content="noindex, follow"'),!privacy[slug].effectiveDate,file);
  for(const lang of ['ja','en','x-default'])assert.ok(html.includes(`hreflang="${lang}"`),file);
  const image=attrs(html.match(/<meta property="og:image"[^>]*>/)[0]).content;
  const bytes=fs.readFileSync(urlFile(new URL(image)));
  assert.equal(bytes.readUInt32BE(16),1200);assert.equal(bytes.readUInt32BE(20),630);
  assert.ok(html.includes('data-language-switch'),file);
  assert.ok(html.match(/<meta name="description" content="[^"]{30,}"/),file);
  for(const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g))assert.doesNotThrow(()=>JSON.parse(m[1]));
 }
 assert.match(fs.readFileSync(root+'404.html','utf8'),/name="robots" content="noindex, follow"/);
});
test('every static Play CTA targets one of the seven apps with language and matching Install Referrer tags',()=>{
 for(const file of pages){
  const html=fs.readFileSync(root+file,'utf8');
  for(const tag of html.matchAll(/<a\b[^>]*data-store[^>]*>/g)){
   const a=attrs(tag[0]),url=new URL(a.href),referrer=new URLSearchParams(url.searchParams.get('referrer'));
   assert.equal(url.hostname,'play.google.com');assert.equal(url.searchParams.get('id'),apps.find(app=>app.slug===a['data-app']).id);
   assert.equal(url.searchParams.get('hl'),file.startsWith('en/')?'en':'ja');
   for(const key of ['utm_source','utm_medium','utm_campaign','utm_content'])assert.equal(referrer.get(key),url.searchParams.get(key));
  }
 }
});
test('advertising, Search Console and Pages verification files remain byte-for-byte intact',()=>{
 const hashes={'app-ads.txt':'a36db5c2c9eaf2db058ff668f09b29dced5104d8b363bf5af5abfed5e0dd52f5','google15383816efe73253.html':'834d623b907f5071fd5409d1bb15a96b1690ece2e7dc8b59518f7e1ba758e964','.nojekyll':'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'};
 for(const [file,hash] of Object.entries(hashes))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(root+file)).digest('hex'),hash,file);
 for(const file of pages.filter(p=>p.endsWith('support/index.html')))for(const a of apps)assert.ok(fs.readFileSync(root+file,'utf8').includes('/apps/'+a.policy+'"'));
});

test('five app privacy pages retain bilingual policy links, contact, package and date state',()=>{
 for(const a of apps.filter(a=>a.slug in privacy)){
  for(const lang of ['ja','en']){
   const prefix=lang==='en'?'en/':'', detail=fs.readFileSync(root+prefix+`apps/${a.slug}/index.html`,'utf8'), support=fs.readFileSync(root+prefix+'support/index.html','utf8'), policy=fs.readFileSync(root+prefix+`apps/${a.slug}/privacy/index.html`,'utf8');
   const path='/'+prefix+`apps/${a.slug}/privacy/`;
   assert.ok(detail.includes(`href="${path}"`));assert.ok(support.includes(`href="${path}"`));
   assert.ok(policy.includes(a.id));assert.ok(policy.includes('mailto:springport_yh@outlook.jp'));assert.ok(policy.includes('/apps/'+a.policy+'"'));
   assert.ok(policy.includes(lang==='en'?'Versions that support Google':'UMP）に対応したバージョン'));
   assert.ok(!policy.includes('Draft for review')&&!policy.includes('公開候補・草案'));
   if(privacy[a.slug].effectiveDate)assert.ok(policy.includes(`<time datetime="${privacy[a.slug].effectiveDate}">`));
   else assert.ok(policy.includes(lang==='en'?'Unpublished preview':'未公開の確認用案'));
   assert.ok(policy.includes(lang==='en'?'/apps/'+a.slug+'/privacy/':'/en/apps/'+a.slug+'/privacy/'));
  }
 }
});

test('growth: all current 14 localized official store names appear in titles, metadata and visible detail identity',()=>{
 const latest={
 'night-aquarium':['おみくじ・今日の運勢｜癒やしのナイトアクアリウム','Omikuji: Fortune Aquarium'],
 bubble:['Bubble Fever 60｜60秒バブル割りゲーム','Bubble Fever 60: Color Pop'],
 'mamonya-merge':['まもにゃ｜ひっぱり合体パズル','Mamonya Merge: Slingshot Cats'],
 'mamonya-lantern':['まもにゃの探し物｜不思議な提灯','Mamonya: Lantern Seek & Find'],
 koedeka:['コエデカ！声量バトル｜大声パーティーゲーム','KOEDEKA! Voice Party Game'],
 'kitchen-notes':['キッチンノート｜食材から献立','Kitchen Notes: Meal Planner'],
 hoshishirube:['今日の運勢・星座占い｜星しるべ','Daily Horoscope: Love Arcana'],
 };
 for(const a of apps)for(const [i,lang]of ['ja','en'].entries()){
   const html=fs.readFileSync(root+(lang==='en'?'en/':'')+'apps/'+a.slug+'/index.html','utf8');
   const expected=latest[a.slug][i];assert.equal(a[lang].storeName,expected);
   const title=decode(html.match(/<title>(.*?)<\/title>/)[1]);
   assert.equal(title,expected+' | SpringPort');
   assert.equal(decode(html.match(/<p class="app-name">(.*?)<\/p>/)[1]),expected);
   for(const tag of html.matchAll(/<meta (?:property|name)="(?:og:title|twitter:title|og:image:alt|twitter:image:alt)"[^>]*>/g))assert.equal(attrs(tag[0]).content,title);
   const data=JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);assert.equal(data['@graph'][0].name,expected);
   assert.equal(new URL(data['@graph'][0].downloadUrl).searchParams.get('id'),a.id);
 }
});
test('growth: compact home retains all seven app cards and direct links; real gallery precedes feature text on detail pages',()=>{
 for(const lang of ['ja','en']){
   const pre=lang==='en'?'en/':'',html=fs.readFileSync(root+pre+'index.html','utf8');
   assert.equal((html.match(/<article class="app-card"/g)||[]).length,7);
   assert.equal((html.match(/data-store data-app=/g)||[]).length,7);
   assert.ok(!html.includes('class="spotlight wrap"'));
   for(const a of apps){
     const detail=fs.readFileSync(root+pre+'apps/'+a.slug+'/index.html','utf8');
     assert.equal((detail.match(/id="screenshots"/g)||[]).length,1);
     assert.ok(detail.indexOf('id="screenshots"')<detail.indexOf('WHAT YOU CAN DO'));
     assert.ok(detail.indexOf('data-place="detail"')<detail.indexOf('id="screenshots"'));
     assert.equal((detail.match(/class="screenshot-grid"/g)||[]).length,1);
     assert.ok(detail.includes('/assets/'+a.slug+'-'+lang+'-shot-1.webp'));
     assert.ok(detail.includes('/assets/'+a.slug+'-'+lang+'-shot-2.webp'));
   }
 }
});

test('growth: bilingual homepage ItemList names and URLs match exactly the seven published listings; no unverified app additions',()=>{
 for(const lang of ['ja','en']){
  const prefix=lang==='en'?'en/':'', html=fs.readFileSync(root+prefix+'index.html','utf8');
  const data=JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
  const list=data['@graph'].find(x=>x['@type']==='ItemList');
  assert.equal(list.numberOfItems,7);
  assert.deepEqual(list.itemListElement.map(x=>[x.name,x.url]),apps.map(a=>[a[lang].storeName,origin+'/'+prefix+'apps/'+a.slug+'/']));
  for(const a of apps){
   const detail=fs.readFileSync(root+prefix+'apps/'+a.slug+'/index.html','utf8');
   const gallery=detail.slice(detail.indexOf('id="screenshots"'),detail.indexOf('WHAT YOU CAN DO'));
   for(const tag of gallery.matchAll(/<img\b[^>]*>/g))assert.ok(attrs(tag[0]).alt.includes(a[lang].storeName));
  }
 }
});
