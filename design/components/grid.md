# Grid

A grid of equal tracks for card fields, stat rows and form pairs. It is deliberately simple:
tracks are equal, gaps are tokens, and the archetype or screen decides how many columns, not
breakpoint props on each instance.

## API (delta from `stack.md`)

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `columns` | `1 \| 2 \| 3 \| 4 \| 6 \| 12` | `2` | the **ceiling**, not a guarantee *(container-first: N where the container has room, `ceil(N/2)` in the middle band, 1 below it; the table under "Responsive law")* |
| `minColumns` | `1 \| 2 \| 3 \| 4` | `1` | the **floor**: the fewest columns the grid draws, however narrow its container, so a grid of thumbnails stays two or three across on a phone. The cells grow narrower to fit. Never above `columns`: a floor above the ceiling is the ceiling. `1` is the ladder alone (§The floor) |
| `gap` / `p` / `px` / `py` / `patch` | as Stack | `gap` also sets row gap | |
| `as` | `'div' \| 'section' \| 'ul'` | `'div'` | |

The spacing props step down in a narrow container as Stack's do (`stack.md`, "The narrow
step"). A Grid is a container itself, so its own gap measures the container around it and its
children measure the Grid.

No `areas` and no per-cell spans. A screen that needs them is an archetype or a `<Bespoke>`
zone. Children fill tracks in order. Tracks use `minmax(0, 1fr)`, so content never overflows
its track, and truncation stays the cell owner's decision.

**A Bespoke zone as a cell.** A `<Bespoke>` zone draws no box (`display: contents`,
`docs/rules.md`), except as a Grid's own child: there it is the cell, a block box that takes the
span every child takes and paints nothing, so a one-off illustration beside two Cards takes one
column as they do. Its contents lay out inside that cell. The rule reads the zone's
`data-bespoke` attribute, which every renderer writes (`.grid > [data-bespoke]` in the layout
recipe), and the elements reach it through their hosts as they reach every Grid child. On iOS
and Android the zone is one cell too, with its views one under another at the start of the
cell. SwiftUI's zone draws its views in one column when it is a Grid's child, where elsewhere
they are its parent's views. Compose's zone is one `Box`, which draws several views over one
another, so in a Grid it is one `Column` instead. A Grid sets `--pm-surface-bleed` to
nothing, so a Table or a List in a track stands inside it and does not reach the edges of a Card
around the Grid (`card.md`, Inside the card).

## Responsive law

`columns` is the most columns this Grid will draw. The width of its **container** decides how
many it draws, never the viewport, because a Grid in a drawer and a Grid on a page have
different widths at the same moment (members adapt to their container, `docs/layout.md`).

| Container width | Columns | `columns=` 1 · 2 · 3 · 4 · 6 · 12 |
| --- | --- | --- |
| ≥ `44rem` | N | 1 · 2 · 3 · 4 · 6 · 12 |
| `28rem`–`44rem` | `ceil(N/2)` | 1 · 1 · 2 · 2 · 3 · 6 |
| < `28rem` | 1 | 1 · 1 · 1 · 1 · 1 · 1 |

In the middle band a last cell that is alone on its row takes the whole row. Three cells at
`columns={3}` draw as two and then one at full width, not one at half width beside nothing. At
the full count the columns are the author's, so a last cell keeps its track there.

`44rem` / `28rem` are rem literals with a comment in the stylesheet, not tokens. A breakpoint
is geometry, not theme. One that scaled with density would change the layout for a user who
only changed how compact their controls are (the shell's reasoning; `docs/layout.md`).

**Mechanism.** The Grid element declares `container-type: inline-size`, the template is
`repeat(12, minmax(0, 1fr))` at every count, and each **child** carries
`grid-column: span 12/N`. This is necessary because a container query is answered by the
nearest *ancestor* container, so no element can size itself from its own width. The tracks are
on the grid, so the grid cannot respond to its own query, but its children can. The spans
change nothing visually, because every count the API allows divides twelve, and so does every
halved count. Twelve tracks with `span 12/N` give exactly the widths and gutters of
`repeat(N, …)`. The only alternative is a wrapper element around every Grid in the system.

There are no breakpoint props, so every screen built on Grid works on a phone without
per-instance changes. Archetypes may set a *region's* count. The Dashboard stat row does, in
its own stylesheet: N from `52rem` and two below it (`dashboard.md`), because a stat's figure
steps down to fit a half-width card.

## The floor

`minColumns` is for cells that are tiles of one size and still read when small: thumbnails of
pictures, of albums, of files. A media product shows two or three to a row on a phone, where the
ladder alone would show one large picture to a row. The floor changes the two narrow bands and
nothing else:

| Container width | Columns |
| --- | --- |
| ≥ `44rem` | N |
| `28rem`–`44rem` | the larger of `ceil(N/2)` and the floor |
| < `28rem` | the floor |

The floor is held at `columns` at most, so `columns={3} minColumns={4}` draws three. Every floor
divides twelve, so the mechanism (above) gives each cell `12 / count` tracks as the ladder does.
At a floor of three in a phone's `24rem`, each cell is about a third of the width less the gaps:
the author chooses a floor whose cells still hold their content, and a cell's content is the
cell owner's to fit, as at every width (`minmax(0, 1fr)`, above).

A grid with a floor of two or more keeps every cell in its track in every band: the middle
band's rule that gives a last cell alone on its row the whole row does not apply, because a tile
across the row is a different size from the tiles above it.

`data-min-columns` carries the floor in use, written only when it is two or more.

**On iOS and Android** the floor is the same prop with the same rule, applied to the width the
Grid is offered: SwiftUI's `PMGridLayout` takes it as its `floor`, which Dashboard's stat row
already sets to two, and Compose's Grid takes the same floor in its column count. At every text
size the floor holds, because it is the author's count of tiles. A lazily drawn grid of many
thumbnails is still a Grid with `minColumns` on the web; a native app that draws hundreds of
thumbnails in a `LazyVGrid` or a `LazyVerticalGrid` gives it at least the floor's number of
columns of equal width, `space` apart.

## States

| Entry | Render | Expect |
| --- | --- | --- |
| 2/3/4 columns | six Cards | cells per row *(measured from the boxes, not from `grid-template-columns`, because the template is twelve tracks at every count and the visible row is what matters)* |
| gapped | `gap={5}` | both axes |
| twelve-col | `columns={12}` | — |
| a floor of two | `columns={4} minColumns={2}`, five cells | `data-min-columns="2"`; two across below `44rem`, the fifth cell in its track |
| a floor of three | `columns={6} minColumns={3}`, six cells | `data-min-columns="3"`; three across below `44rem` |
| patched | `patch={{ gap: 2 }}` | inventory rung 3 |

`requiredSelectors`: —.

`layout.test.tsx` asserts the ceiling ladder at three container widths for all six counts,
plus the identity above (`12/N` spans = `repeat(N, …)` geometry at full width). The floor is held
in every web renderer by `gridFloorLaw` (`packages/conformance/src/grid-floor.ts`). A fixture
cannot show a width it was not given, so the container widths are covered by the tests.

Everything else: exactly `stack.md`.
