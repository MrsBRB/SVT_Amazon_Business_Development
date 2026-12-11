// Builds the Test Location how-to guide PDF from transition/guides/transition-hub-how-to.html.
// Run node tools/transition_test_location_e2e.js first to refresh the screenshots.
// node tools/transition_howto_pdf.js
const {chromium}=require('playwright');const path=require('path');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const root=path.resolve(__dirname,'..');
await p.goto('file://'+root+'/transition/guides/transition-hub-how-to.html');await p.waitForLoadState('networkidle');await p.evaluate(()=>document.fonts.ready);
await p.pdf({path:root+'/transition/guides/SVT-Captive-Transition-Hub-How-To-Guide.pdf',format:'Letter',printBackground:true,displayHeaderFooter:true,headerTemplate:'<div></div>',
 footerTemplate:'<div style="font:9px Arial;color:#5b6b7f;width:100%;padding:0 0.55in;display:flex;justify-content:space-between"><span>SVT Fleet Solutions · Captive Transition Hub · How-To Guide · Internal</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>'});
await b.close()})();
