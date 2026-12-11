// Renders the Document view of transition/captive-transition-workflow.html to a letter-size PDF.
// node tools/transition_workflow_pdf.js
const {chromium}=require('playwright');const path=require('path');
(async()=>{const b=await chromium.launch();const p=await b.newPage();
const root=path.resolve(__dirname,'..');
await p.goto('file://'+root+'/transition/captive-transition-workflow.html#document');await p.waitForTimeout(800);
await p.emulateMedia({media:'print'});
await p.pdf({path:root+'/transition/guides/SVT-Captive-Transition-Workflow.pdf',format:'Letter',printBackground:true,margin:{top:'0.4in',bottom:'0.55in',left:'0.3in',right:'0.3in'},displayHeaderFooter:true,headerTemplate:'<div></div>',
 footerTemplate:'<div style="font:9px Arial;color:#5b6b7f;width:100%;padding:0 0.5in;display:flex;justify-content:space-between"><span>SVT Fleet Solutions · Captive Transition Workflow · Internal</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>'});
await b.close()})();
