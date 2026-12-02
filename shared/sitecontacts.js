/* Amazon site contacts by site (shared by the SVT Team view, the Amazon View and the BD hub).
   On-site contacts stay with the site after go-live. Program contacts cover every ONT site.
   Only names, titles and site roles here: no internal notes, so it is safe on the Amazon View. */
window.SVTSiteContacts = (() => {
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const ONSITE = {
    ONT42: [
      ["Steven Olivo", "SoCal AFP Fleet Asset Specialist", "Site access and visits (ONT42 and ONT43)"],
      ["Aaliyah Rosas", "Fleet Asset Specialist", "ONT42 APP yard contact"],
      ["Scotty Gathright", "ONT42 uptime", "Tractor uptime and repair needs"]
    ],
    ONT43: [
      ["Steven Olivo", "SoCal AFP Fleet Asset Specialist", "Site access and visits (ONT42 and ONT43)"],
      ["Daniel Padilla", "ONT43 site team", "Coordinates units with SVT"],
      ["Leonardo Ruiz", "ONT43 site team", "Coordinates units with SVT"]
    ],
    ONT45: []
  };
  const PROGRAM = [
    ["Evan Christodoulides", "Sr. Program Manager, Middle Mile Vendor Strategy", "Pilot owner: scope, dates and success measures"],
    ["David Galanti", "Program Manager, Amazon fleet (West Region FAS)", "West Region fleet asset coverage"],
    ["Edmund Park", "Fleet Operations Specialist (Relay Garage)", "Relay Garage connection for work requests"]
  ];
  const row = ([n, t, r]) => `<li><b>${esc(n)}</b><span>${esc(t)}</span><small>${esc(r)}</small></li>`;
  // render(site, {program:true}) returns an HTML block for a site panel.
  function render(site, o = {}) {
    const on = ONSITE[site] || [];
    let h = `<div class="sc"><div class="sc-h">Amazon on-site contacts <span>stay with the site after go-live</span></div>`;
    h += on.length ? `<ul class="sc-list">${on.map(row).join("")}</ul>` : `<p class="sc-none">None named yet. To be confirmed with Evan once ${esc(site)} is in scope.</p>`;
    if (o.program) h += `<div class="sc-h" style="margin-top:12px">Amazon program contacts <span>all ONT sites</span></div><ul class="sc-list">${PROGRAM.map(row).join("")}</ul>`;
    return h + `</div>`;
  }
  return { ONSITE, PROGRAM, render };
})();
