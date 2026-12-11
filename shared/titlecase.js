/* Headings in title case (Brooke, Dec 11, 2026): capitalize every word except short filler words.
   "Customer team" -> "Customer Team", "VVG and other partners" -> "VVG and Other Partners".
   SVTTitle.tc(text) for strings; SVTTitle.apply(root) rewrites h1-h4, .eyebrow and [data-tc] text in place
   (only their own text, so counts in <small> or .sub stay as they are). */
window.SVTTitle=(()=>{
  const SMALL=new Set("a an and as at but by for from in into nor of off on onto or per the to vs via with".split(" "));
  const tc=s=>String(s??"").replace(/[A-Za-z][A-Za-z'’]*/g,(w,i,all)=>{
    const before=all.slice(0,i),start=!/[A-Za-z0-9]/.test(before)||/[:·|—(\/]\s*$/.test(before);
    const last=!/[A-Za-z]/.test(all.slice(i+w.length));
    if(!start&&!last&&SMALL.has(w.toLowerCase())&&!/-$/.test(before))return w;
    if(/^(e|i)\.?$/i.test(w)&&all[i+w.length]===".")return w; /* e.g. / i.e. */
    return w[0].toUpperCase()+w.slice(1)});
  const skip=n=>n.closest&&n.closest("small,.sub,.chip,code,input,textarea,select,option,[data-notc]");
  const apply=(root=document)=>{for(const h of root.querySelectorAll("h1,h2,h3,h4,.eyebrow,[data-tc]")){
    const w=document.createTreeWalker(h,NodeFilter.SHOW_TEXT);let n;
    while(n=w.nextNode()){if(skip(n.parentElement)&&n.parentElement!==h)continue;const v=tc(n.nodeValue);if(v!==n.nodeValue)n.nodeValue=v}}};
  return {tc,apply};
})();
