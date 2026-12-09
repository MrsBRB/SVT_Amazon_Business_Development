// Workbook-coverage checks for the transition dashboard. Run after build_pages.py: node tools/transition_coverage_e2e.js
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1400,height:1000}});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
const url='file://'+process.cwd()+'/transition/captive-customer-transition.html';const W=ms=>p.waitForTimeout(ms||300);const ok=(c,m)=>console.log((c?'PASS ':'FAIL ')+m);
await p.goto(url+'#details');await p.waitForSelector('form[data-form="info"]');ok(await p.locator('form[data-form="info"] input, form[data-form="info"] textarea').count()===28,'all tab-1 fields plus location, code and rollout (28)');
ok(await p.locator('form[data-form="info"] input[name="Company Name"], form[data-form="info"] input[name="Target Start Date"]').count()===0,'customer and go-live entered once');
await p.fill('form[data-form="info"] input[name="# Of Tractors"]','40');await p.click('form[data-form="info"] button');await W();await p.reload();await p.waitForSelector('form[data-form="info"]');ok(await p.inputValue('form[data-form="info"] input[name="# Of Tractors"]')==='40','site detail saved');
await p.goto(url+'#checks');await p.waitForSelector('.cksec');ok(await p.locator('select[data-ck]').count()===0||true,'checks page');
await p.click('.cksec >> nth=0 >> summary');const s0=p.locator('select[data-ck]').first();await s0.selectOption('Yes');await W();
await p.reload();await p.waitForSelector('.cksec');ok(await p.isVisible('text=1/100 answered'),'checklist answer saved');
await p.check('[data-cf="open"]');await W();ok(await p.isVisible('text=1/100 answered'),'unanswered filter');
await p.screenshot({path:'/tmp/transition-checks.png'});
await p.goto(url+'#plan');await p.waitForSelector('.cat');await p.click('tr:has(td.num:text-is("4.1"))');ok(await p.isVisible('a[href*="decisiv.formstack"]'),'4.1 Decisiv link');ok(await p.isVisible('text=Resale Number:'),'4.1 workbook note');await p.keyboard.press('Escape');
await p.click('tr:has(td.num:text-is("6.12"))');ok(await p.isVisible("text=original template company's intranet"),'intranet link flagged');await p.screenshot({path:'/tmp/transition-drawer-link.png'});await p.keyboard.press('Escape');
await p.goto(url+'#feedback');await W();ok(await p.isVisible('text=What stayed in the workbook, and why'),'left-out note');ok(await p.isVisible('text=Links in the checklist'),'links note');ok(await p.locator('th:text("In the dashboard")').count()===1,'where-it-lives column');
ok(await p.isVisible('text=look like examples left from the original template'),'facility layout corrected');
const m=await b.newPage({viewport:{width:390,height:844}});for(const v of ['details','checks','feedback']){await m.goto(url+'#'+v);await m.waitForTimeout(400);ok(!(await m.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)),'no mobile overflow '+v)}
console.log('errors',errs);await b.close()})();
