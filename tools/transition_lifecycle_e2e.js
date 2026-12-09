// Report and close-out checks for the transition dashboard. Run after build_pages.py: node tools/transition_lifecycle_e2e.js
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1400,height:1000}});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&!/html2pdf|cdnjs|ERR_/.test(m.text())&&errs.push(m.text()));
const url='file://'+process.cwd()+'/transition/captive-customer-transition.html';const W=ms=>p.waitForTimeout(ms||300);const ok=(c,m)=>console.log((c?'PASS ':'FAIL ')+m);
await p.goto(url+'#details');await p.waitForSelector('form[data-form="info"]');
await p.fill('input[name=name]','Mesa shop');await p.fill('input[name=group]','Arizona');await p.fill('input[name=goLive]','2027-02-15');await p.click('form[data-form="info"] button.primary');await W();
// some progress
await p.goto(url+'#plan');await p.waitForSelector('.cat');await p.fill('input[data-ownfor="Environmental"]','Megan');await p.click('button[data-fillown="Environmental"]');await W(800);
const rows=p.locator('section.cat:has(h2:text-is("Contract & Agreements")) tr[data-task]');
for(const [i,st] of [[0,'Completed'],[1,'Waiting on customer'],[2,'Blocked']]){await rows.nth(i).click();await p.selectOption('#f select[name=status]',st);if(i===1)await p.fill('#f input[name=due]','2026-12-01');await p.click('#f button[type=submit]');await W()}
// report
await p.goto(url+'#report');await p.waitForSelector('#rp-host .rp');ok(await p.isVisible('.rp h2:text("Mesa shop transition")'),'report renders for the location');
const fitsAt=async()=>p.evaluate(()=>{const b=document.querySelector('.rp-body');return b.scrollHeight<=b.clientHeight+1});const fits=await p.evaluate(()=>{const b=document.querySelector('.rp-body');return b.scrollHeight<=b.clientHeight+1});ok(fits,'report fits on one page');
const rp=await p.evaluate(()=>{const r=document.querySelector('.rp').getBoundingClientRect();return [Math.round(r.width),Math.round(r.height)]});ok(rp[0]===816&&rp[1]===1056,'US Letter size '+rp);
ok(await p.isVisible('.rp-kpi:has-text("Tasks complete")'),'KPIs');ok(await p.locator('.rp-risks li').count()>=3,'risks listed');ok(await p.isVisible('.rp-risks >> text=past due'),'past-due risk');
await p.locator('.rp').screenshot({path:'/tmp/transition-report.png'});
// second location without go-live: report still works
await p.goto(url+'#locations');await p.fill('form[data-form="site"] input[name=name]','Tucson shop');await p.fill('form[data-form="site"] input[name=group]','Arizona');await p.click('form[data-form="site"] button');await W(800);
await p.goto(url+'#report');await p.waitForSelector('#rp-host .rp');ok(await p.isVisible('.rp h2:text("Tucson shop transition")'),'report follows selected location');ok(await fitsAt(),'fits with no go-live');ok(await p.isVisible('.rp >> text=No go-live date set'),'missing go-live flagged');
ok(await p.locator('button[data-act="rp-all"]').count()===1,'download-all button with 2 active');
await p.selectOption('#rpsel',{index:0});await W();ok(await p.isVisible('.rp h2:text("Mesa shop transition")'),'report location picker');
// close out Mesa
await p.goto(url+'#details');await p.waitForSelector('#closeout');await p.fill('#closeout textarea[name=lessons]','Permits took longer than planned');await p.fill('#closeout textarea[name=changes]','Add a go / no-go check');
await p.click('[data-act="closeout"]');await p.click('[data-act="closeout"]');await W(500);ok(await p.isVisible('text=Closed out on'),'closed out');
await p.goto(url+'#plan');await W();ok(await p.isVisible('.alert >> text=was closed out'),'closed banner');
const k=await p.locator('tr[data-task]').first().getAttribute('data-task');await p.locator('tr[data-task]').first().click();ok(await p.locator('#f textarea[name=text][readonly]').count()===1&&await p.locator('[data-act="rm"]').count()===0,'closed location: wording frozen, no remove');await p.keyboard.press('Escape');
// change master checklist from the active site; closed site keeps the task
await p.selectOption('#sitesel',{index:1});await W();await p.goto(url+'#plan');await W();await p.click(`tr[data-task="${k}"]`);await p.click('[data-act="rm"]');await p.click('[data-act="rm"]');await W();
ok(await p.locator(`tr[data-task="${k}"]`).count()===0,'removed from master at active location');
await p.selectOption('#sitesel',{index:0});await W();ok(await p.locator(`tr[data-task="${k}"]`).count()===1,'closed location keeps its frozen checklist');
// locations + feedback
await p.goto(url+'#locations');await W();ok(await p.isVisible('summary:has-text("Closed out (1)")'),'closed list on All locations');ok(await p.locator('section.cat tr[data-site]').count()===1,'only active in main table');
await p.goto(url+'#feedback');await W();ok(await p.isVisible('text=Permits took longer than planned'),'lessons reach the checklist owner');
await p.fill('form[data-form="master"] input[name=owner]','Michelle');await p.click('form[data-form="master"] button:text("Save owner")');await W();await p.click('[data-act="reviewed"]');await W();ok(await p.isVisible('form[data-form="master"] input[value*="2026"]'),'reviewed date saved');
await p.screenshot({path:'/tmp/transition-feedback-top.png'});
// reopen
await p.goto(url+'#details');await W();await p.click('[data-act="reopen"]');await W();await p.goto(url+'#plan');await W();ok(await p.locator('.alert:has-text("was closed out")').count()===0&&await p.locator(`tr[data-task="${k}"]`).count()===0,'reopened location follows master again');
const m=await b.newPage({viewport:{width:390,height:844}});for(const v of ['report','locations','details']){await m.goto(url+'#'+v);await m.waitForTimeout(500);ok(!(await m.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)),'no mobile overflow '+v)}
console.log('errors',errs);await b.close()})();
