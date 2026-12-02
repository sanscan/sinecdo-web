'use strict';
// Normalize only the declared decorative additions from Phase 2.3.
// Keep the complete text, links, form markup and all other HTML in older gates.
const include="<link rel=\"stylesheet\" href=\"/assets/design-system/institutional-conversion.css?v=20261202-1\">",motif="<figure class=\"sc-map-visual\" aria-hidden=\"true\"><img class=\"sc-vector sc-vector--decorative\" src=\"/assets/design-system/visual/motifs/alignment-rings.svg\" width=\"160\" height=\"160\" alt=\"\" aria-hidden=\"true\" decoding=\"async\"></figure>";
const icons=["<img class=\"sc-vector sc-vector--icon sc-trust-icon\" src=\"/assets/design-system/visual/icons/nodes.svg\" width=\"24\" height=\"24\" alt=\"\" aria-hidden=\"true\" decoding=\"async\">","<img class=\"sc-vector sc-vector--icon sc-trust-icon\" src=\"/assets/design-system/visual/icons/signal.svg\" width=\"24\" height=\"24\" alt=\"\" aria-hidden=\"true\" decoding=\"async\">","<img class=\"sc-vector sc-vector--icon sc-trust-icon\" src=\"/assets/design-system/visual/icons/layers.svg\" width=\"24\" height=\"24\" alt=\"\" aria-hidden=\"true\" decoding=\"async\">","<img class=\"sc-vector sc-vector--icon sc-trust-icon\" src=\"/assets/design-system/visual/icons/users.svg\" width=\"24\" height=\"24\" alt=\"\" aria-hidden=\"true\" decoding=\"async\">"];
const glyphs=["🧩","💬","📐","🤝"];
function normalizeClosing(html) {
  let result=html.replace(include,'').replace(motif,'');
  icons.forEach((tag,i)=>{
    result=result.replace('<div class="trust-signal">'+tag+' ','<div class="trust-signal"> ');
    result=result.replace('<div class="trust-signal"><span aria-hidden="true">'+glyphs[i]+'</span> ','<div class="trust-signal"> ');
    result=result.replace('<div class="trust-signal">'+glyphs[i]+' ','<div class="trust-signal"> ');
  });
  return result;
}
module.exports={normalizeClosing,include,motif,icons};
