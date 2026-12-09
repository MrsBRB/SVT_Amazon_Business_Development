// Builds the one-page brief and quick reference PDFs in transition/guides: node tools/transition_guides_pdf.js
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage();
for(const f of ['transition-dashboard-brief','transition-dashboard-quick-reference']){await p.goto('file://'+process.cwd()+'/transition/guides/'+f+'.html');await p.waitForLoadState('networkidle');await p.evaluate(()=>document.fonts.ready);
const o=await p.evaluate(()=>{const m=document.querySelector('main'),f=document.querySelector('footer');return [Math.round(m.getBoundingClientRect().bottom),Math.round(f.getBoundingClientRect().top)]});console.log(f,o);
await p.pdf({path:'transition/guides/'+({'transition-dashboard-brief':'SVT-Transition-Dashboard-Brief','transition-dashboard-quick-reference':'SVT-Transition-Dashboard-Quick-Reference'})[f]+'.pdf',format:'Letter',printBackground:true,margin:{top:0,bottom:0,left:0,right:0}});
await p.setViewportSize({width:816,height:1056});await p.screenshot({path:'/tmp/'+f+'.png'})}await b.close()})()
