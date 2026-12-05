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

  // V4 convergence: ignore only exact declared decorative assets and semantic emphasis.
  result=result.replace('<body class="sc-home">','<body>');
  for (const fragment of ["<link rel=\"stylesheet\" href=\"/assets/design-system/institutional-editorial-tech.css?v=20261202-1\">","<link rel=\"stylesheet\" href=\"/assets/design-system/editorial-tech-motion.css?v=20261202-1\">","<script defer src=\"/assets/design-system/editorial-tech-motion.js?v=20261202-1\"></script>","<figure class=\"sc-home-trust-art\" data-sc-art><img class=\"sc-home-photo\" src=\"/assets/creator-partners/images/collaboration.jpg\" alt=\"Escena editorial ilustrativa de colaboración profesional.\" loading=\"lazy\" decoding=\"async\"><img class=\"sc-home-hud\" src=\"/assets/creator-partners/visual/collaboration-hud.svg\" alt=\"\" aria-hidden=\"true\" decoding=\"async\"><span class=\"sc-home-visual-index\">CRITERIO / COLABORACIÓN</span><span class=\"sc-home-glow\" aria-hidden=\"true\"></span></figure>","<figure class=\"sc-home-trust-art\" data-sc-art><img class=\"sc-home-photo\" src=\"/assets/creator-partners/images/collaboration.jpg\" alt=\"Illustrative editorial scene of professional collaboration.\" loading=\"lazy\" decoding=\"async\"><img class=\"sc-home-hud\" src=\"/assets/creator-partners/visual/collaboration-hud.svg\" alt=\"\" aria-hidden=\"true\" decoding=\"async\"><span class=\"sc-home-visual-index\">EXPERTISE / COLLABORATION</span><span class=\"sc-home-glow\" aria-hidden=\"true\"></span></figure>","<figure class=\"sc-home-trust-art\" data-sc-art><img class=\"sc-home-photo\" src=\"/assets/creator-partners/images/collaboration.jpg\" alt=\"Scena editoriale illustrativa di collaborazione professionale.\" loading=\"lazy\" decoding=\"async\"><img class=\"sc-home-hud\" src=\"/assets/creator-partners/visual/collaboration-hud.svg\" alt=\"\" aria-hidden=\"true\" decoding=\"async\"><span class=\"sc-home-visual-index\">COMPETENZA / COLLABORAZIONE</span><span class=\"sc-home-glow\" aria-hidden=\"true\"></span></figure>"]) result=result.replace(fragment,'');
  for (const phrase of ["más de lo que está comunicando.","more than its communication suggests.","più di quanto riesca a comunicare."]) result=result.replace('<em>'+phrase+'</em>',phrase);
  return result;
}
// The release adds one explicitly approved anchor to each localized footer.
const creatorFooterLabels={es:'Creator Partners',en:'Creator Partners (in Spanish)',it:'Creator Partners (in spagnolo)'};
function creatorFooterMatch(html,locale){
  const label=creatorFooterLabels[locale];
  if(!label)return null;
  const anchor='<a href="/creator-partners/" hreflang="es-AR">'+label+'</a>';
  const footers=html.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi)||[];
  if(footers.length!==1||footers[0].split(anchor).length!==2||html.split(anchor).length!==2||html.split('href="/creator-partners/"').length!==2)return null;
  return {anchor,footer:footers[0]};
}
function stripCreatorFooter(html,locale){
  const match=creatorFooterMatch(html,locale);
  return match?html.replace(match.footer,match.footer.replace(match.anchor,'')):html;
}
module.exports={normalizeClosing,stripCreatorFooter,creatorFooterMatch,include,motif,icons};
