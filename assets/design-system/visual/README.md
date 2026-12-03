# Sinecdo — canonical visual assets

Source: Figma master page Visual Assets & Iconography, component area 20:5. This directory contains the 29 icon masters, 7 graphic motif masters and 6 miscellaneous specimens, exported directly from their canonical Figma component nodes as SVG. No paths were redrawn, recolored or reconstructed. Original dimensions are recorded in manifest.json. All files are first-party and self-contained.

## Use
- Use the local SVG path in manifest.json. Keep intrinsic width and height, aspect ratio and original stroke/color. No temporary Figma asset URLs.
- Decorative imagery gets alt="" and aria-hidden="true". Functional controls retain an accessible name. Only real actions receive interaction states.
- The six miscellaneous specimens contain outlined example text. They are references, not accessible live text, form controls, or data visualizations. Compose actual content with HTML and tokens; do not use the samples to display real data or headings.
- Use .sc-vector from visual-assets.css for responsive intrinsic sizing. The native .sc-signal-divider utility supplies a flexible layout treatment.
- Use motifs for signal, alignment and modular structure, not generic technology wallpaper.
- This is a local code asset library. Publishing a team Figma Library is a separate operation.
