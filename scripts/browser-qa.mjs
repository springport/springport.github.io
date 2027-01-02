// Optional visual regression. Uses an already-installed Playwright browser or an existing Chrome.
// No dependencies installed or external requests made by this script.
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=process.env.PREVIEW_ORIGIN||'http://127.0.0.1:4173';
if(!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin))throw Error('Local loopback preview only');
const root=fileURLToPath(new URL('../',import.meta.url));
const apps=JSON.parse(await fs.readFile(root+'content/apps.json','utf8'));
const privacy=JSON.parse(await fs.readFile(root+'content/privacy/index.json','utf8'));
const report=process.env.QA_OUTPUT||'../springport-site-browser-qa';
await fs.mkdir(report,{recursive:true});
const paths=['/','/support/',...apps.map(a=>'/apps/'+a.slug+'/'),...Object.keys(privacy).map(s=>'/apps/'+s+'/privacy/')];
const pages=[...paths,...paths.map(p=>'/en'+p),'/404.html','/apps/night-aquarium/privacy/','/apps/hoshishirube/privacy/'];
const widths=process.env.QUICK==='1'?[390,1280]:[320,390,768,1024,1280];
const browser=await chromium.launch({headless:true,...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{})});
const failures=[], errors=[], rows=[];
try {
 const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',deviceScaleFactor:1});
 await ctx.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 const page=await ctx.newPage();
 page.on('pageerror',err=>errors.push(String(err)));
 for(const width of widths){
  await page.setViewportSize({width,height:844});
  for(const path of pages){
   try{
    const response=await page.goto(origin+path,{waitUntil:'load'});
    assert.equal(response.status(),200);
    await page.evaluate(()=>document.fonts.ready);
    // Activate lazy images without external loading; then inspect response readiness.
    await page.evaluate(()=>{for(const im of document.images)im.loading='eager'});
    await page.evaluate(()=>Promise.all(Array.from(document.images).map(im=>im.decode().catch(()=>null))));
    const metrics=await page.evaluate(()=>{
     const issues=[];
     for(const im of document.images){if(!im.complete||!im.naturalWidth)issues.push(im.getAttribute('src'))}
     const cta=document.querySelector('main a[data-store]');
     const rect=cta?.getBoundingClientRect();
     return {horizontalOverflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,
       imagesBroken:issues,firstCtaTop:rect?.top??null,firstCtaHeight:rect?.height??null,lang:document.documentElement.lang};
    });
    assert.ok(metrics.horizontalOverflow<=1,JSON.stringify(metrics));
    assert.deepEqual(metrics.imagesBroken,[]);
    if(path==='/'||path==='/en/'||/\/apps\/[^/]+\/$/.test(path)){
     assert.ok(metrics.firstCtaHeight>=44,JSON.stringify(metrics));
    }
    if(path==='/en/'||path.startsWith('/en/'))assert.equal(metrics.lang,'en');
    rows.push({path,width,...metrics});
    if([390,1280].includes(width)&&['/','/en/','/apps/kitchen-notes/','/apps/night-aquarium/','/en/apps/hoshishirube/'].includes(path)){
     await page.screenshot({path:report+'/'+width+'-'+(path.replaceAll('/','-')||'home')+'.png'});
    }
   } catch(err){failures.push({path,width,error:String(err)});}
  }
 }
 await page.setViewportSize({width:390,height:844});
 await page.goto(origin+'/?from=x&campaign=qa_local_only');
 for(const [key,count] of [['cook',1],['unwind',2],['solo',3],['together',1],['all',7]]){
  await page.locator('button[data-filter="'+key+'"]').click();
  assert.equal(await page.locator('#apps .app-card:visible').count(),count,key);
 }
 await page.locator('a[data-language-switch]').click();await page.waitForURL('**/en/**');
 await page.locator('#apps h3 a[href*="/apps/kitchen-notes/"]').click();await page.waitForURL('**/en/apps/kitchen-notes/**');
 const href=await page.locator('main a[data-place="detail"]').getAttribute('href');
 const destination=new URL(href), referrer=new URLSearchParams(destination.searchParams.get('referrer'));
 assert.equal(destination.searchParams.get('id'),'com.springport.kitchennotes');assert.equal(destination.searchParams.get('utm_source'),'x');
 assert.equal(destination.searchParams.get('utm_campaign'),'qa_local_only');
 assert.equal(destination.searchParams.get('hl'),'en');
 for(const key of ['utm_source','utm_medium','utm_campaign','utm_content'])assert.equal(destination.searchParams.get(key),referrer.get(key));
 await ctx.close();
 // Static/no-JS baseline: filters hidden, all seven apps still accessible.
 const noJS=await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:844},serviceWorkers:'block'});
 await noJS.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 const p=await noJS.newPage();await p.goto(origin);
 assert.equal(await p.locator('#apps .app-card:visible').count(),7);
 assert.equal(await p.locator('#apps .app-card a[data-store]:visible').count(),7);
 await noJS.close();
 assert.deepEqual(errors,[]);
} catch(err){failures.push({phase:'interaction',error:String(err)});}
finally{await browser.close();await fs.writeFile(report+'/browser-qa.json',JSON.stringify({rows,errors,failures},null,2));}
console.log(JSON.stringify({checks:rows.length,expected:pages.length*widths.length,failures,errors},null,2));
if(failures.length||rows.length!==pages.length*widths.length)process.exitCode=1;
