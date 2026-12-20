# harness/

This directory holds the docs site's pieces that no member can be. It is the only place in the
docs site allowed to contain CSS.

The red rules are the lint rules (ESLint and Stylelint) that fail the gate. They treat `apps/**`
as application code: no CSS files, no `style` props, no raw interactive elements. Their purpose is
to stop a screen from making a design decision. Some of what the site shows is not a screen built
from the vocabulary but a specimen of the system or a frame around one:

- the specimens of the tokens: colour swatches, the type ramp and the scale steps, each drawn in
  whatever value the live pairing resolves;
- frames: a demo application running over its picture, a screen drawn at its own size and scaled
  down, a member's whole states fixture drawn for the layout scan (`Gallery.tsx`);
- the site's own chrome that a member does not draw: the brand mark, the reference pages' layout,
  the link to the repository, the row of framework names, the route announcer, boxes of fixed
  height for a conversation or a log, a list whose items a line joins, and a region that says
  whether it is in view.

So `apps/*/src/harness/**` is a declared, bounded exemption from the app-code red rules. It is
configured in the root `eslint.config.ts`, next to the rules themselves, as the `HARNESS` glob that
both app-code rule blocks ignore. Every other file of the site, its pages among them, stays under
all the rules.

Two rules still apply here. Accessibility is never suspended. Anything the harness shares with the
system (colour, type, spacing, motion) reads `--pm-*` tokens rather than writing values of its
own. Stylelint's application rules (no motion, no declared token, no selector on the theme's
attributes or a member's identity) apply to every CSS file under `apps/`, this directory included.

Each piece says in its own opening comment why no member can be it. The red rules and the
exception ladder are described in [docs/rules.md](../../../../docs/rules.md).
