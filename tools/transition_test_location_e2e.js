// Full end-to-end walkthrough of the Captive Transition Hub on the Test Location, against the real
// Cloudflare Worker + Durable Object store, with a screenshot at each step for the how-to guide.
//   cd cloudflare/transition && npx wrangler dev --local --port 8787 --var DEV_EMAIL:tester@example.com --persist-to <empty dir>
//   node tools/transition_test_location_e2e.js [http://localhost:8787]
// Screenshots go to transition/guides/howto/. Then rebuild the guide: node tools/transition_howto_pdf.js
const {chromium}=require('playwright');const path=require('path');const fs=require('fs');
const BASE=process.argv[2]||'http://localhost:8787';
const OUT=path.resolve(__dirname,'../transition/guides/howto');fs.mkdirSync(OUT,{recursive:true});
let pass=0,fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);c?pass++:fail++};
(async()=>{
  const b=await chromium.launch();const errs=[];
  const ctx=await b.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1.5,permissions:['clipboard-read','clipboard-write']});
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
  const W=(ms=700)=>p.waitForTimeout(ms);
  const shot=async(name,opt={})=>{await p.evaluate(()=>{const r=document.getElementById('toast-root');if(r)r.innerHTML=''});await W(150);
    if(opt.el){const e=await p.$(opt.el);await e.scrollIntoViewIfNeeded();await e.screenshot({path:`${OUT}/${name}.png`})}else await p.screenshot({path:`${OUT}/${name}.png`})};
  const go=async h=>{await p.goto(BASE+'/#'+h);await W();await p.evaluate(()=>scrollTo(0,0));await W(200)};
  const sel=async id=>{await p.selectOption('#sitesel',id);await W()};

  // Setup that mirrors the live Hub: the team added the two insurance steps to the master checklist.
  await p.goto(BASE+'/#plan');await p.waitForSelector('[data-act="add"]',{timeout:15000});await W(1200);
  const addTask=async(text,cat)=>{await p.click('[data-act="add"]');await p.fill('#f textarea[name="text"]',text);await p.fill('#f input[name="cat"]',cat);await p.click('#f button[type="submit"]');await W()};
  await addTask('Complete the Insurance Location Template for the new location and email it to John Engelke and Gavin Kennedy before SVT occupies the building.','Pre Start Up');
  await addTask('Send Gavin Kennedy the go-live date and confirm coverage is in place before day one.','Final Preparation');
  const realId=await p.inputValue('#sitesel');

  // 1. The test location exists on its own and is picked from the Location menu.
  const opts=await p.$$eval('#sitesel option',a=>a.map(o=>[o.value,o.textContent]));
  const testOpt=opts.find(o=>o[1].includes('· test'));ok(!!testOpt,'Test Location created automatically: '+(testOpt||[])[1]);
  ok(opts[0][0]===realId&&!opts[0][1].includes('test'),'the real location stays first in the Location menu');
  await sel(testOpt[0]);await go('overview');await W(900);
  ok(await p.$('.testnote')!==null,'test banner shows on the test location');
  await shot('01-overview');

  // 2. Site details
  await go('details');
  ok(await p.inputValue('input[name="location"]')==='TEST-001','test location has its own location code');
  await p.fill('textarea[name="Company address"]','100 Practice Way, Phoenix, AZ 85001');
  await p.fill('input[name="customer"]','Practice Customer');await p.fill('input[name="Fleet Manager"]','Pat Practice');await p.fill('input[name="# Of Tractors"]','40');
  await p.click('form[data-form="info"] button.primary');await W();
  await p.evaluate(()=>scrollTo(0,0));await shot('02-site-details');

  // 3. Plan and a task
  await go('plan');await shot('03-plan');
  const t11=p.locator('tr[data-task]').first();const k11=await t11.getAttribute('data-task');await t11.click();await p.waitForSelector('#f');
  ok(await p.$eval('#f textarea[name="text"]',e=>e.readOnly),'master checklist wording is locked on the test location');
  ok(!await p.$('#f [data-act="rm"]'),'no "remove from the checklist" on the test location');
  await p.fill('#f input[name="owner"]','Michelle');await p.selectOption('#f select[name="status"]','In process').catch(async()=>{await p.selectOption('#f select[name="status"]',{index:1})});
  await p.fill('#f input[name="due"]',await p.evaluate(()=>{const d=new Date();d.setDate(d.getDate()+10);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}));
  await p.fill('#f input[name="update"]','Letter of intent sent to the customer for signature.');
  await shot('04-task');
  await p.click('#f button[type="submit"]');await W();
  ok((await p.locator(`tr[data-task="${k11}"]`).innerText()).includes('Michelle'),'owner saved on the test location');

  // 4. Fill dates from the suggested timeline
  await p.click('[data-act="fill-dates"]');await W(300);await p.click('[data-act="fill-dates"]');
  await p.waitForFunction(()=>/tasks dated/.test(document.getElementById('toast-root').innerText),null,{timeout:120000});
  await go('timeline');await shot('05-timeline');

  // 5. Insurance task with the template
  await go('plan');
  await p.click('tr[data-task]:has-text("Insurance Location Template")');await p.waitForSelector('#f .insbox');
  const V={loc:'TEST-001',street:'100 Practice Way',city:'Phoenix',st:'AZ',zip:'85001',occ:'Truck maintenance shop',stories:'1',const:'Masonry',own:'Customer owned / SVT occupied',year:'2015',sprink:'Yes, 100%',alarm:'Yes',cost:'150',sqft:'12,000'};
  for(const[k,v]of Object.entries(V))await p.fill(`#f input[name="ins_${k}"]`,v);
  await p.$eval('#f .insbox',e=>e.scrollIntoView({block:'start'}));await W(200);await shot('06-insurance-task');
  await p.click('#f [data-act="copyins"]');await W(300);
  ok((await p.evaluate(()=>navigator.clipboard.readText())).includes('TEST-001'),'Copy for email copies the template row');
  await p.click('#f [data-act="insdoc"]');await p.waitForSelector('#ins-root .insdoc');await W(300);
  await shot('07-insurance-summary');
  ok((await p.$$('#ins-root .insdoc .tbc')).length===1,'only BLDG # left as To be confirmed');
  await p.keyboard.press('Escape');await W(200);
  await p.selectOption('#f select[name="status"]','Completed');await p.click('#f button[type="submit"]');await W(1000);
  await go('details');
  ok(/15 of 16 filled · sent /.test(await p.$eval('#insurance',e=>e.innerText)),'Site details shows the template and date sent');
  await shot('08-site-details-insurance',{el:'#insurance'});

  // 6. Team, checklists, equipment
  await go('team');
  await p.fill('form[data-form="person"] input[name="name"]','Pat Practice');await p.fill('form[data-form="person"] input[name="title"]','Site fleet manager (test)');
  await p.click('form[data-form="person"] button');await W();
  ok((await p.$eval('#view',e=>e.innerText)).includes('Pat Practice'),'team member added');
  await p.evaluate(()=>scrollTo(0,0));await shot('09-team');
  await go('checks');
  for(let i=0;i<3;i++){if(!await p.$eval('#view details.cksec',d=>d.open)){await p.click('#view details.cksec summary');await W(200)}
    await p.locator('#view details.cksec').first().locator('select[data-ck]').nth(i).selectOption('Yes');await W(500)}
  if(!await p.$eval('#view details.cksec',d=>d.open)){await p.click('#view details.cksec summary');await W(200)}
  ok((await p.$$eval('#view select[data-ck]',a=>a.filter(s=>s.value==='Yes').length))>=3,'checklist answers saved');
  await shot('10-checklists');
  await go('equipment');
  for(let i=0;i<2;i++){await p.locator('#view select[data-eq]').nth(i).selectOption('YES');await W(600)}
  ok((await p.$$eval('#view select[data-eq]',a=>a.filter(s=>s.value==='YES').length))>=2,'equipment needs saved');
  await shot('11-equipment');

  // 7. Overview, progress report, all locations
  await go('overview');await W(900);await shot('12-overview-progress');
  const dated=(await p.$eval('#view',e=>e.innerText)).match(/target date\s*(\d+)\s*\/\s*\d+/i);
  ok(dated&&+dated[1]>100,'blank dates filled from suggestions: '+(dated||[''])[0].replace(/\s+/g,' '));
  await go('report');await W(1500);await shot('13-report');
  await go('locations');await W(900);
  const loc=await p.$eval('#view',e=>e.innerText);
  ok(loc.includes('Test Location')&&/left out of every number/.test(loc),'All Locations shows the test location separately');
  await shot('14-all-locations');
  await p.locator('#view .panel',{hasText:'left out of every number'}).screenshot({path:`${OUT}/14b-test-panel.png`});

  // 8. The real location is untouched
  await sel(realId);await go('plan');
  ok(!(await p.locator(`tr[data-task="${k11}"]`).innerText()).includes('Michelle'),'real location unaffected by test changes');
  ok(!await p.$('.testnote'),'no test banner on the real location');

  // 9. Start fresh
  await sel(testOpt[0]);await go('details');
  await shot('15-start-fresh',{el:'form[data-form="info"] .actions'});
  await p.click('[data-act="resettest"]');await p.click('[data-act="resettest"]');await W(1500);
  const after=await p.$$eval('#sitesel option',a=>a.map(o=>[o.value,o.textContent]));
  const t2=after.filter(o=>o[1].includes('· test'));
  ok(t2.length===1&&t2[0][0]!==testOpt[0],'Start fresh replaces the test location with a clean one');
  await go('plan');
  ok(!(await p.locator(`tr[data-task="${k11}"]`).innerText()).includes('Michelle'),'fresh test location starts with no owners');

  // 10. Phone
  const m=await (await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2})).newPage();m.on('pageerror',e=>errs.push(e.message));
  await m.goto(BASE+'/#overview');await m.waitForTimeout(1500);
  ok(await m.evaluate(()=>document.documentElement.scrollWidth)<=390,'no sideways scroll on a phone');

  ok(errs.length===0,'no page errors'+(errs.length?': '+errs.join(' | '):''));
  console.log(`\n${pass} passed, ${fail} failed`);await b.close();process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
