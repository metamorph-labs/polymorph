# Studio

Studio is a page of the docs site, at `/studio`, where a product designer makes their product's own
design system and designs the product's screens with it. It runs entirely in the browser, and the
site's server stores nothing a person makes in it.

| Browser | Where a project is kept |
| --- | --- |
| Chrome and Edge | A folder on the computer that the designer picks, holding the project as plain JSON files. Studio saves to the folder as the designer works. |
| Firefox and Safari | One project file that Studio downloads on Save and reads back on Open. These browsers do not let a page write to a folder. |
| Every browser | Studio also keeps the open project in the browser's own storage, so a closed tab or a crash loses no work. This copy is a safety net, and the folder or the project file is the project. |

Studio is in beta, and the page carries a "Beta" badge. The page draws its bar, its canvas and its
design panel. Opening and saving a project are not built yet, so the New, Open and Save commands
are shown and disabled.

## The page

The page has three parts.

- **The bar** across the top holds Studio's name, the "Beta" badge and the project commands: New,
  Open and Save.
- **The canvas** fills the space under the bar. It is where the project's screens are laid out,
  each at its device's real width. It is empty until a project is open.
- **The design panel** floats over the canvas at the start edge, which is the left in a
  left-to-right language. It holds the project's design system: its colours, type, corners and
  spacing, with the simple choices first. Until a project is open it says what it will hold.

The panel keeps its size at every zoom of the canvas. Its fold control, at the end of its header,
folds it to its header and opens it again. Its end edge sets its width: drag the edge, or move to
it with Tab and press the left and right arrow keys, with Shift for larger steps. Home and End give
the least and the most width, and Enter folds the panel. In a window too narrow for the panel
beside the canvas, the panel spans the canvas and its width is not set.

Studio's own interface keeps one look, the site's default system with its default palette, whatever
system the site's switcher shows. It follows the reader's light or dark mode. The screens of a
project wear the project's own system.

## Moving around the canvas

The canvas is reachable with Tab. Its name is "Screens", and it says the keys below to a screen
reader.

| To | With a pointer | With the keyboard |
| --- | --- | --- |
| Move around | Drag the canvas where it is empty, drag with the middle button anywhere, or scroll. Scroll with Shift held to move sideways. | The arrow keys, with Shift for larger steps |
| Zoom in or out | Scroll with Control held, or with Command held on a Mac, or pinch on a trackpad. The zoom follows the pointer. | `+` and `-`, which step through fixed zooms from 10% to 400% |
| Return to 100% | | `0` |

The zoom is shown in the canvas's bottom end corner. A screen reader hears it once the zoom stops
changing.

## How the page is built

Studio's interface is application code in `apps/docs/src/studio/`, composed from members and held
to every red rule. The pieces no member can be are in the harness zone
`apps/docs/src/harness/studio/`, whose
[README](../apps/docs/src/harness/studio/README.md) names each piece, why no member can be it and
the rules it keeps.

- **Its own chunk.** `apps/docs/src/pages.ts` loads the page with a dynamic import, and no other
  module of the site imports Studio's modules (`apps/docs/src/studio-split.test.ts`). So the home
  page and every other page load none of Studio's code.
- **A size budget.** `pnpm site` measures the files only Studio loads and fails when they pass
  their ceiling or when the home page's files include any of them
  ([verification.md](verification.md#the-site-check)). The ceiling is in
  `scripts/size/routes.json`, with the headroom every size budget has
  ([verification.md](verification.md#size-budgets)).
- **Its pairing.** `apps/docs/src/harness/studio/StudioLayout.tsx` is a theme scope of the site's
  default pairing, in the document's mode. A tooltip or a menu a member draws outside the page is
  in the document's pairing, because the scope is an element and the overlay is not inside it.
- **Its tests.** The render tests of the page and of the harness pieces run in the `docs` browser
  project ([verification.md](verification.md#test-projects)): a `.test.tsx` in Studio's folders
  runs in Chromium, and a `.test.ts` runs in `logic`.
