// Browser check for the transition dashboard (multi-location). Run after build_pages.py: node tools/transition_e2e.js
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1400,height:1000}});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
const url='file://'+process.cwd()+'/transition/captive-customer-transition.html';const W=ms=>p.waitForTimeout(ms||300);
const ok=(c,m)=>console.log((c?'PASS ':'FAIL ')+m);
await p.goto(url);await p.waitForSelector('.stats');ok(await p.isVisible('#sitesel'),'location switcher shows');
// name first site, set rollout
await p.click('a.cd-btn');await p.waitForSelector('form[data-form="info"]');
await p.fill('form[data-form="info"] input[name=name]','Mesa shop');await p.fill('form[data-form="info"] input[name=group]','Arizona');await p.fill('form[data-form="info"] input[name=goLive]','2027-03-01');await p.fill('form[data-form="info"] input[name=customer]','Acme Logistics');await p.click('form[data-form="info"] button.primary');await W();
await p.goto(url+'#overview');await W();ok(await p.isVisible('.countdown >> text=Mesa shop')&&await p.isVisible('.countdown >> text=Acme Logistics'),'site details show on overview');
ok(await p.locator('.countdown form').count()===0&&await p.isVisible('a.cd-btn:text("Edit site details")'),'overview has summary and edit link, no form');
ok(/\d+ days/.test(await p.textContent('.countdown .big')),'go-live from site details drives countdown');
// plan: fill blank owners for Environmental
await p.goto(url+'#plan');await p.waitForSelector('.cat');await p.fill('input[data-ownfor="Environmental"]','Megan');await p.click('button[data-fillown="Environmental"]');await W(800);
ok(await p.locator('section.cat:has(h2:text-is("Environmental")) td.ow:has-text("Megan")').count()>=10,'category owner fill');
// mark a contract task once-per-rollout with status
const r1=p.locator('section.cat:has(h2:text-is("Contract & Agreements")) tr[data-task]').first();const k1=await r1.getAttribute('data-task');await r1.click();
await p.check('#f input[name=shared]');await p.selectOption('#f select[name=status]','Completed');await p.click('#f button[type=submit]');await W();
ok(await p.locator(`tr[data-task="${k1}"] .chip.shared`).count()===1,'once-per-rollout chip');
// add location with copied owners
await p.goto(url+'#locations');await p.waitForSelector('form[data-form="site"]');await p.fill('form[data-form="site"] input[name=name]','Tucson shop');await p.fill('form[data-form="site"] input[name=group]','Arizona');await p.fill('form[data-form="site"] input[name=goLive]','2027-04-01');
await p.selectOption('form[data-form="site"] select[name=copy]',{index:1});await p.click('form[data-form="site"] button');await W(1500);
ok((await p.inputValue('#sitesel'))!==''&&(await p.locator('#sitesel option').count())===3&&(await p.locator('#sitesel option:has-text("· test")').count())===1,'second location added and selected (plus the test location)');
await p.goto(url+'#plan');await W();ok(await p.locator('section.cat:has(h2:text-is("Environmental")) td.ow:has-text("Megan")').count()>=10,'owners copied to new location');
ok(await p.locator(`tr[data-task="${k1}"] .chip.c-done`).count()===1,'shared task shows Completed at second location');
const r2=p.locator('section.cat:has(h2:text-is("Personnel")) tr[data-task]').first();const k2=await r2.getAttribute('data-task');ok(await p.locator(`tr[data-task="${k2}"] .chip`).first().innerText()!=='Completed','sanity');
await r2.click();await p.selectOption('#f select[name=status]','Blocked');await p.click('#f button[type=submit]');await W();
// site-only task
await p.click('button[data-act="add"]');await p.fill('#f textarea[name=text]','Tucson-only permit');await p.check('#f input[name=only]');await p.click('#f button[type=submit]');await W();
ok(await p.locator('tr:has-text("Tucson-only permit") >> text=this location only').count()===1,'site-only task added');
await p.selectOption('#sitesel',{index:0});await W();await p.goto(url+'#plan');await W();
ok(await p.locator('tr:has-text("Tucson-only permit")').count()===0,'site-only task hidden at other location');
ok(await p.locator(`tr[data-task="${k2}"] .chip.c-block`).count()===0,'per-location status kept separate');
// locations page
await p.goto(url+'#locations');await W();ok(await p.locator('tr[data-site]').count()===2,'two locations listed');ok(await p.isVisible('text=Startup windows'),'startup windows');ok(await p.isVisible('text=inside their 90-day startup window'),'overlap noted');
ok(await p.locator('text=Workload across locations').count()===1&&await p.locator('table:has(th:text("Due in 30 days")) td:has-text("Megan")').count()===1,'workload table');
ok(await p.locator('[data-site-task]').count()===1,'blocked task in cross-location list');
await p.screenshot({path:'/tmp/transition-locations.png',fullPage:true});
await p.click('[data-site-task]');ok(await p.isVisible('#dh'),'cross-location task opens');await p.keyboard.press('Escape');
// feedback + streamline
await p.goto(url+'#feedback');await W();ok(await p.locator('#streamline .fb').count()===7,'7 streamline items');
await p.selectOption('form[data-fb="s-once"] select','Agreed');await p.click('form[data-fb="s-once"] button');await W();ok(await p.locator('#fb-s-once .chip:text("Agreed")').count()===1,'streamline response saved');
await p.screenshot({path:'/tmp/transition-stream.png',fullPage:true});
await p.goto(url+'#overview');await W();await p.screenshot({path:'/tmp/transition-ov2.png',fullPage:true});
const m=await b.newPage({viewport:{width:390,height:844}});
for(const v of ['locations','plan','team','equipment','overview','feedback','timeline']){await m.goto(url+'#'+v);await m.waitForTimeout(400);ok(!(await m.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)),'no mobile overflow '+v)}
await m.goto(url+'#locations');await m.waitForTimeout(400);await m.screenshot({path:'/tmp/transition-m-loc.png',fullPage:false});
console.log('errors',errs);await b.close()})();
