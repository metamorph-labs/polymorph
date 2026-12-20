# harness/studio/

Studio's own pieces that no member can be. Studio's interface is application code under
`src/studio/`, composed from members and held to every red rule. What is here is the tool's chrome
around those members: a surface that pans and zooms, a panel that floats over it, and the frame that
holds both. It sits in the harness zone, which the `HARNESS` glob in `eslint.config.ts` exempts from
the application rules, because each piece draws with a stylesheet and raw elements.

The exemption is bounded. Each piece here keeps three rules:

- **Tokens only.** Every design value in its stylesheet is a `--pm-*` token: colour, space, type,
  radius, shadow and layer. The only other values are the structural ones the vocabulary allows
  (`0`, `1px`, `2px`, `100%`, `auto`, `none`) and the geometry a person sets by hand, such as the
  canvas's view and a panel's width, which the component writes as an inline style. Stylelint's
  application rules apply here as everywhere in `apps/`: no motion, no token declared, no selector
  on the theme's attributes or a member's name.
- **Accessibility.** Each piece is reachable and usable from the keyboard, has a name, and says its
  state. Its browser test runs axe over it (`accessibilityFaults`). The focus mark is a 2px line on
  the piece's own edge in `--pm-border-focus`.
- **Members inside.** A control, a heading or any text a piece holds is a member: the panel's
  heading is a `Heading` and its fold control a `Button`. A piece draws only what no member draws.

Studio's interface wears the site's default pairing, whatever look the site is switched to
(`StudioLayout`), and a project's screens wear the project's own system.

## The pieces

| Piece | What it is | Why no member can be it |
| --- | --- | --- |
| `StudioLayout` | The frame: the bar across the top and the space under it that the canvas fills and the panels float in. It fills the shell's content region, and it is the theme scope of Studio's pairing, in the document's mode. | A page archetype gives a page a reading measure and lets it scroll. A tool's surface is the whole region, and no member scopes a pairing. |
| `Canvas` | A viewport onto a surface with no edge. Its content is placed and scaled by one CSS transform (`view.ts`). It pans with a drag on its empty surface, the middle button, the wheel and the arrow keys, and zooms with the wheel and control or command held, a trackpad's pinch, and `+`, `-` and `0`. It shows its zoom and says it once it rests. | No member pans or zooms what it holds. A ScrollArea scrolls a box that has edges. |
| `OverlayPanel` | A panel docked at the start or the end edge of the space under the bar, over the canvas and outside its transform, so it keeps its size at every zoom. It folds to its header, by itself or as its owner says, and the edge it faces the canvas with is a separator that sets its width by pointer or by key. | A Drawer is modal and covers the page. A SplitPane takes room from the canvas instead of floating over it. |
| `GalleryFrame` | One member's states fixture drawn in the specimen page (`frame.html`, opened with `look=1`) under a look this page sends it by `postMessage` (`frame-look.ts`): a design project's theme sheet, fonts, icons and mode, the entries a state asks for, and hover, focus or pressed forced on its controls (`frame-states.ts`). It loads near the visible part of the region that scrolls it, two at a time, and lets its document go when it is far. | No member draws another document. A member's states are drawn under a system the site does not ship, so they need a document of their own. |
| `SheetLayout` | The system sheet's page: a region over the space under the bar that scrolls by itself, with its controls held at the top. | A page archetype scrolls the document and gives it a reading measure. |
| `Swatch` | A patch of a colour a project's pairing resolves, beside the value's text. | No member draws a colour it is given. |
| `IconTile` | One of a design project's icons on a tile, drawn from the drawing the icon compiler made of its file. | The Icon member draws the icons the page registered, and Studio's page does not register a project's, which could redraw Studio's own icons. |

`view.ts` holds the canvas's arithmetic: where a point is drawn, the zoom steps the keys move
through, and the zoom a wheel's travel gives.

The tests are beside the pieces and run in the `docs` browser project (`vitest.config.ts`).
