# Sinecdo Motion & Interaction — Phase 1.3

Source: Figma master, Motion & Interaction (21:43), read directly 2026-12-01; project canon. The CSS handoff defines a single 620 ms specular sweep, 220 ms interaction feedback, a 1.8 s pulse and native contextual cursors. See https://www.figma.com/design/60zlnPJ1kmX4meinJ9GPNB?node-id=21-43.

## Implementation

- Import tokens.css, components.css, then motion.css. Home ES/EN/IT and privacy use typography.css; Quest uses quiz-bridge.css.
- Primary CTA: existing .button (excluding .secondary), .q-primary and .sc-button (excluding .sc-button--secondary). A diagonal highlight at 26% peak alpha follows the canonical token, with one 620 ms sweep per pointer entry. The handoff's transform-based strip is adapted to a moving CSS background inside a radius-clipped pseudo-element; no temporary Figma asset URL or new static illustration. The control's focus outline stays outside the clipping region. Secondary, disabled and busy controls never sweep. Touch, reduced motion and forced colors do not trigger the effect.
- Retain component-level 2 px hover lift, pressed state, solid keyboard focus and native contextual cursor. Navigation animates aqua underline color using the 220 ms token. No global cursor replacement, magnetic pointer, scroll-jacking or essential information hidden behind hover.
- Use the current hero eyebrow dot as the only animated ambient signal. A decorative halo expands twice (1.8 s each) then ends transparent; the underlying dot is always visible. This bounded animation is a deliberate accessibility adaptation of the Figma loop. The optional .sc-signal-pulse class can be placed on a decorative 8 px dot in future compositions; set aria-hidden=true when purely decorative.
- Reduced motion and forced colors disable sweep and pulse. Touch retains the finite ambient signal but never sticky pointer hover animation.
- No change to idle composition, content, HTML form semantics, backend, analytics or staging safeguards. No new JS runtime. No interactive diagram is added in this increment; the next art-direction slice addresses the hero and narrative layout.

## Verification

The existing component browser QA is extended to assert animation name, timing, iteration count, real animated midpoint, transparent end, no repeat while hovered, restart after pointer exit, busy/disabled exclusion and secondary exclusion. It also checks touch, reduced motion, forced colors, pulse limit and external request isolation. Existing foundations/GA4/Quiz/responsive tests are retained. CI is not proof of a live Hostinger deployment; confirm served assets and real-browser visuals before release. No merge to main without approval.
