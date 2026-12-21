# harness/studio/

Studio's own pieces that no member can be. Studio's interface is application code under
`src/studio/`, composed from members and held to every red rule. What is here is the tool's chrome
around those members: a surface that pans and zooms, a panel that floats over it, the bar's row,
the frame that holds them, the space a screen is shown in and the frame a screen is drawn in. It sits in the harness zone, which the `HARNESS` glob in `eslint.config.ts` exempts from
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
| `StudioLayout` | The frame: the bar across the top and the space under it that the canvas fills and the panels float in. It fills the shell's content region, and it is the theme scope of Studio's pairing, in the document's mode. It measures the space under the bar and says, through `useOnePanelAtATime`, whether two panels fit there side by side at their first width (`panels.ts`). | A page archetype gives a page a reading measure and lets it scroll. A tool's surface is the whole region, and no member scopes a pairing. |
| `BarRow` | The bar as one row that never wraps: the page's `<h1>` at the bar's size, a badge, the project's name, the save mark, the commands and what follows them. The commands are as wide as all of them need, measured from the Toolbar's items, or as the row leaves; the Toolbar folds what does not fit into its more control, and the save mark has what room is left. | PageHeader draws its `<h1>` at one size, by law, and Heading draws no `<h1>`. No member lays out a row whose parts give way in this order. |
| `Canvas` | A viewport onto a surface with no edge. Its content is placed and scaled by one CSS transform (`view.ts`). It pans with a drag on its empty surface, the middle button, the wheel and the arrow keys, and zooms with the wheel and control or command held, a trackpad's pinch, and `+`, `-` and `0`. It shows its zoom and says it once it rests. | No member pans or zooms what it holds. A ScrollArea scrolls a box that has edges. |
| `OverlayPanel` | A panel docked at the start or the end edge of the space under the bar, over the canvas and outside its transform, so it keeps its size at every zoom. It folds to its header, by itself or as its owner says, and the edge it faces the canvas with is a separator that sets its width by pointer or by key. Its owner can hide it, and then it draws nothing. | A Drawer is modal and covers the page. A SplitPane takes room from the canvas instead of floating over it. |
| `PreviewStage` | The space under the bar where Studio shows one screen, in the room the open panels leave, centred and no wider than a desktop screen at its own size. Where the space is too narrow for a panel beside the screen, the panel covers it. It tells its owner of a press on its empty space, where no control and no mark takes it. | No member lays out the space between panels that float over a tool's surface. |
| `ScreenFrame` | One screen of a design project drawn live in the screen page (`screen.html`) inside a frame sandboxed to scripts alone, at a phone's, a tablet's, a desktop's or a given width, scaled down to fit, with the device's name under it. It talks to the page by the messages `src/screen/protocol.ts` defines: a change to what is drawn draws again, and a change to the look alone swaps the theme sheet. As a still picture it shows an SVG copy of the page the frame made of itself, and removes the frame. It draws what its owner gives it over the screen, at the screen's scale, says where each element is each time the frame draws or its drawing moves, and asks the frame to edit an element's text where the page draws it. | A screen wears its own pairing and must not reach Studio's page, so it is drawn in another document, and no member holds one. |
| `StageMarks` | The marks over a screen in its frame: the outline of what the pointer is over and of each selected element with its member's name. A press on it selects the element under the pointer, with Shift adds or takes one out, and a double press opens it; while the screen is tried, presses pass through. A press held and moved starts a drag of the element pressed. While something is dragged it draws where it would go: a line between siblings or a box over an empty element, the outline of the element it goes into, and the outline of an element that refuses it. It is hidden from assistive technology, because the layers offer the same selection and the same moves by keyboard. | No member draws over another document at its scale. |
| `DragSource` | A list of things a designer drags onto a screen, Insert's members and the project's blocks: a press held on one of its List's rows and moved a few pixels starts a drag of that row's item. A press that does not move, and every key, are the row's own. | No member starts a drag, and List's items take no handler for a press held. |
| `DragChip` | The name of what is dragged, drawn by the pointer over the whole page, with where it would go or why the place under the pointer refuses it. It takes no press and is hidden from assistive technology, because the live region says the same. | No member is drawn at the pointer's place. |
| `PictureChoice` | A choice of one among options each shown as a picture, a new screen's templates drawn small, in the radio group pattern: one tab stop, the arrow keys move and choose, Space or a press chooses. Each option is named by its title and described by its description; its picture is inert. | ChoiceCard draws an icon or a brand's mark on each option, and no member draws a picture another document made. |
| `Announcer` | A live region that a screen reader reads and nobody sees: what Studio says as a designer picks up, moves and drops an element by keyboard. The same words said twice are said twice. | Hiding the region takes a stylesheet, as the site's `RouteAnnouncer` does. |
| `LayerTree` | A screen's elements as a tree a person selects several rows of, by pointer or by keyboard, in the tree pattern with several selected: arrows, Home and End, Shift to extend, Control or Command to move without selecting, Space, type-ahead, and the keys it does not take handed to its owner. Rows are drawn flat with their level, place and count. | The Tree member picks one item, has no type-ahead and moves nothing, on purpose (`design/components/tree.md`). |
| `GalleryFrame` | One member's states fixture drawn in the specimen page (`frame.html`, opened with `look=1`) under a look this page sends it by `postMessage` (`frame-look.ts`): a design project's theme sheet, fonts, icons and mode, the entries a state asks for, and hover, focus or pressed forced on its controls (`frame-states.ts`). It loads near the visible part of the region that scrolls it, two at a time, and lets its document go when it is far. | No member draws another document. A member's states are drawn under a system the site does not ship, so they need a document of their own. |
| `ArrowLines` | Flow arrows drawn over the canvas as lines with rounded corners and a head, in the info tone, each one selectable by a press on its line; the lines keep their width at any zoom. The points are the caller's (`studio/flows/route.ts`); `arrow-path.ts` holds the geometry. It is hidden from assistive technology, because the inspector and the arrow list offer the same flows by keyboard. | No member draws lines between places on another surface. |
| `PlayerSurface` | The prototype player's surface: a layer over the whole page that makes the rest of the page inert, returns focus to where it was on close, closes on Escape, wears Studio's pairing, and holds a status only a screen reader reads. | A Dialog sits in a container and traps the menus a played screen opens; the player covers the window and keeps them reachable. |
| `PlayStage` | The change from one played screen to the next: the outgoing screen slides and fades out and the next one in, timed by the screen system's motion tokens, in the reading direction, as a fade alone under reduced motion. | The motion engine moves members; this moves two frames that are not members. |
| `Hotspots` | Press targets over the places of a played screen that lead to another screen, drawn at the screen's scale, shown on hover or on request. They are hidden from assistive technology, because the player lists the same places as buttons. | No member draws over another document at its scale. |
| `CanvasLayer` | A layer over the canvas's frames, in the canvas's pixels. It takes no press on its empty space, says a status to a screen reader, and reports its size. | No member is drawn over a surface that pans and zooms. |
| `CanvasNote` | A note or a label placed on the canvas at its canvas place and scale. A press selects it, a drag moves it, its end edge sets its width, and a double press or Enter edits its text in a text area where it is drawn. Its owner handles its keys. | No member is placed on a surface that pans and zooms, and no member edits text where it is drawn on one. |
| `Pin` | A comment's pin: the control that holds it, on a raised round surface, placed at a point of the canvas or of a screen at its scale, and marked while its thread is open. | No member is placed over a surface that pans and zooms or over another document at its scale. |
| `PicturePreview` | A box of a set height that the frame being pictured is fitted into, in the picture dialog. | A frame fitted to its height needs a box whose height is set, and no member sets one. |
| `SheetLayout` | The system sheet's page: a region over the space under the bar that scrolls by itself, with its controls held at the top. | A page archetype scrolls the document and gives it a reading measure. |
| `Swatch` | A patch of a colour a project's pairing resolves, beside the value's text. | No member draws a colour it is given. |
| `IconTile` | One of a design project's icons on a tile, drawn from the drawing the icon compiler made of its file. | The Icon member draws the icons the page registered, and Studio's page does not register a project's, which could redraw Studio's own icons. |

`view.ts` holds the canvas's arithmetic: where a point is drawn, the zoom steps the keys move
through, and the zoom a wheel's travel gives. `panels.ts` holds the width two panels need side by
side.

The tests are beside the pieces and run in the `docs` browser project (`vitest.config.ts`).
