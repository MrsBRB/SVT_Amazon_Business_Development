// End-to-end test of the Insurance Location Template flow in the Captive Transition Hub,
// run against the real Cloudflare Worker + Durable Object store on localhost:
//   cd cloudflare/transition && npx wrangler dev --local --port 8787 --var DEV_EMAIL:tester@example.com --persist-to <empty dir>
//   node tools/transition_insurance_e2e.js [http://localhost:8787]
// Use an empty --persist-to directory so the run starts from a clean store.
const {chromium}=require('playwright');
const BASE=process.argv[2]||'http://localhost:8787';
let pass=0,fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);c?pass++:fail++};
(async()=>{
  const b=await chromium.launch();const errs=[];
  const ctx=await b.newContext({viewport:{width:1300,height:950},permissions:['clipboard-read','clipboard-write']});
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
  await p.goto(BASE+'/#plan');await p.waitForSelector('button:has-text("Add task")',{timeout:15000});

  // The team added the insurance steps as tasks (not in the workbook), so add them the same way.
  const addTask=async(text,cat)=>{await p.click('button:has-text("Add task")');await p.fill('#f textarea[name="text"]',text);await p.fill('#f input[name="cat"]',cat);await p.click('#f button[type="submit"]');await p.waitForTimeout(700)};
  await addTask('Complete the Insurance Location Template for the new location and email it to John Engelke and Gavin Kennedy before SVT occupies the building.','Pre Start Up');
  await addTask('Send Gavin Kennedy the go-live date and confirm coverage is in place before day one.','Final Preparation');
  const t1=await p.$('tr[data-task]:has-text("Insurance Location Template")');ok(!!t1,'insurance task saved to the shared store');
  const num=await t1.$eval('td',e=>e.textContent.trim());ok(num==='3.10','new Pre Start Up task is numbered 3.10 (got '+num+')');

  await t1.click();await p.waitForSelector('#f');
  ok(await p.$$eval('#f [name^="ins_"]',a=>a.length)===18,'task shows all 16 template fields plus date sent and notes');
  ok(await p.$eval('.insbox legend',e=>e.textContent)==='Insurance Location Template','template box is titled in title case');
  const V={loc:'792',street:'343 Axminister Dr.',city:'Fenton',st:'MO',zip:'63026',stories:'1',own:'Customer owned / SVT occupied',cost:'150',sqft:'12,000'};
  for(const[k,v]of Object.entries(V))await p.fill(`#f input[name="ins_${k}"]`,v);

  await p.click('#f [data-act="copyins"]');await p.waitForTimeout(300);
  const clip=(await p.evaluate(()=>navigator.clipboard.readText())).split('\n');
  ok(clip[0].startsWith('LOC #\tBLDG #\tStreet Name & Number\tCITY')&&clip[0].endsWith('BUILDING Value'),'Copy for email keeps the template\'s exact column headers');
  ok(clip[1].endsWith('$1,800,000'),'building value worked out from cost x sq ft ('+clip[1].split('\t').pop()+')');

  await p.click('#f [data-act="insdoc"]');await p.waitForSelector('#ins-root .insdoc');
  ok(!!await p.$('#drawer-root #f'),'one-page summary opens over the task without closing it');
  ok((await p.$eval('#ins-root .insdoc header p',e=>e.textContent)).includes('LOC 792 · 343 Axminister Dr., Fenton, MO 63026'),'summary header shows LOC and full address');
  ok(await p.$eval('#ins-root .insdoc',e=>e.scrollHeight<=1056&&e.clientHeight===1056),'summary fits one letter page');
  ok((await p.$$('#ins-root .insdoc .tbc')).length===6,'blank fields print as To be confirmed');
  ok((await p.$eval('#ins-root .insdoc',e=>e.innerText)).includes('Gavin Kennedy, Brown & Brown'),'summary is addressed to Gavin Kennedy at Brown & Brown');
  await p.keyboard.press('Escape');await p.waitForTimeout(150);
  ok(!await p.$('#ins-root .insdoc')&&!!await p.$('#drawer-root #f'),'Escape closes the summary first and keeps the task open');

  await p.selectOption('#f select[name="status"]','Completed');await p.click('#f button[type="submit"]');await p.waitForTimeout(1000);

  // A second person (fresh browser, same server) sees what was saved, on Site details.
  const p2=await (await b.newContext({viewport:{width:1300,height:950}})).newPage();p2.on('pageerror',e=>errs.push(e.message));
  await p2.goto(BASE+'/#details');await p2.waitForSelector('#insurance',{timeout:15000});
  ok(await p2.$eval('input[name="location"]',e=>e.value)==='792','Site details location code filled from LOC # (seen by a second person)');
  ok(await p2.$eval('textarea[name="Company address"]',e=>e.value)==='343 Axminister Dr., Fenton, MO 63026','Site details company address filled from the template');
  const panel=await p2.$eval('#insurance',e=>e.innerText);
  ok(/10 of 16 filled · sent /.test(panel),'Site details shows the saved template and the date sent (stamped on completion)');
  ok(panel.includes('Filled in on task 3.10')&&!await p2.$('#insurance input'),'Site details is read-only and points to task 3.10');
  await p2.click('[data-opentask]');await p2.waitForSelector('#f');
  ok(await p2.$eval('#f input[name="ins_city"]',e=>e.value)==='Fenton','Open task from Site details shows the saved values');
  ok((await p2.$eval('#f',e=>e.closest('.modal').innerText)).includes('Insurance Location Template updated'),'task history records the template update');
  await p2.keyboard.press('Escape');

  const t2=await p2.$('tr[data-task]:has-text("confirm coverage")');
  if(!t2){await p2.goto(BASE+'/#plan');await p2.waitForSelector('tr[data-task]')}
  await p2.click('tr[data-task]:has-text("confirm coverage")');await p2.waitForSelector('#f');
  ok(await p2.$eval('#f input[name="ins_loc"]',e=>e.value)==='792','the 16.15 coverage task shows the same saved template');
  await p2.keyboard.press('Escape');

  await p2.goto(BASE+'/#team');await p2.waitForSelector('#view h2');
  const hs=await p2.$$eval('#view h2',a=>a.map(x=>x.textContent.trim()));
  ok(hs.includes('SVT Team')&&hs.includes('Customer Team')&&hs.includes('VVG and Other Partners'),'headings in title case: '+hs.slice(0,3).join(' | '));
  ok((await p2.$eval('#view',e=>e.innerText)).includes('Brooke Benkert'),'Brooke listed on the SVT Team');

  const m=await (await b.newContext({viewport:{width:390,height:844}})).newPage();m.on('pageerror',e=>errs.push(e.message));
  await m.goto(BASE+'/#details');await m.waitForSelector('#insurance',{timeout:15000});
  ok(await m.evaluate(()=>document.documentElement.scrollWidth)<=390,'no sideways scroll on a phone (Site details)');
  await m.click('[data-opentask]');await m.waitForSelector('#f');
  ok(await m.evaluate(()=>document.documentElement.scrollWidth)<=390,'no sideways scroll on a phone (task with template)');

  ok(errs.length===0,'no page errors'+(errs.length?': '+errs.join(' | '):''));
  console.log(`\n${pass} passed, ${fail} failed`);await b.close();process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
