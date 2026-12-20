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

## How a project is stored

A project is a folder of plain files. The same files are the project in each place Studio keeps
it: a folder on the computer, one project file, and the browser's own copy.

```text
project.json              the project's name, its main pairing, and its screens and blocks in order
systems/<name>.json       each system, byte for byte a house system's file in design/systems/
palettes/<name>.json      each palette
screens/<name>.json       each screen, a screen spec with lasting ids, its pairing and its states
blocks/<name>.json        each block, a fragment of screen placed on screens
assets/assets.json        the list of fonts, icons and images
assets/fonts/  assets/icons/  assets/images/
canvas.json               the frames, groups, arrows and notes on the canvas
comments.json             every comment thread
history/                  the undo log, its snapshots and the named versions
history/.gitignore        `*`, so git leaves the history out unless the person adds it
```

Each screen, block, system and palette is one file. A file is JSON with two spaces of indent, its
keys in a fixed order and a final newline, so a change to one screen is a small diff in one file.
A file name is the name of what it holds in kebab case (`InboxView` is `screens/inbox-view.json`).
Studio reads and writes only these paths. A README, notes or a repository beside them are left
alone, so a product can keep its project in its repository's `design/` folder.

The rest of this section says what each browser does.

| | Chrome and Edge | Firefox and Safari |
| --- | --- | --- |
| The project | A folder the person picks | One project file, `<name>.polymorph` |
| Saving | As the person works, only the files that changed | On Save, a download of the whole file |
| A change made outside Studio | Read within two seconds, and merged | Not seen: the file is Studio's alone while it is open |
| The browser's own copy | Yes | Yes |
| One tab writes | Yes | Yes |

**A folder.** Chrome and Edge let a page write to a folder the person picks. Studio writes each
changed file whole: the browser writes it beside the old one and swaps it in when it is complete,
so an editor or an agent never reads half a file. The manifest is written after the files it
lists. While the page is in view, Studio compares each file's time and size every two seconds, and
again when its window gains focus, and reads the files that changed. The browser's own copy keeps
the folder's handle between visits. When a person comes back, Studio offers "Reopen" with the
folder's name, and the browser asks for leave to write to the folder again if it has not kept it.

**A change made outside, while Studio also changed the project.** Studio merges the two, file by
file, from the files both started from. A file only one side changed is that side's. A JSON file
both changed is merged key by key, and a list whose items have ids, such as the frames on the
canvas, item by item. A screen or a block is merged by its elements' lasting ids: a change to one
element and a change to another both stay, and so does a change to an element the other side
moved. Where both changed the same value, removed something the other changed, or moved one element
to two places, the file is a conflict. Studio keeps its own version and asks the person which to
keep. The history is Studio's own record, and Studio's history is kept. The merged project is
checked before Studio takes it in.

**The history after a change made outside.** When Studio reads a project, it replays the history
to its latest step and compares the result with the project's files. If they differ, the history
gains one step, "Changes made outside Studio", that turns one into the other, so undo can take back
an agent's edit like any other. A history that does not read, or does not lead to the project, is
set aside: the project opens with a new history, and Studio says why.

**One project file.** Firefox and Safari do not let a page write to a folder. There a project is
one JSON file that holds every file of the folder by its path, with the bytes of a font or an image
in base64. Open reads it and Save downloads it again under the project's name. The browser puts it
in the downloads folder and renames it if a file there has the same name. The file holds the
history, so named versions stay with the project. A file larger than a project may be (50 MB) is
refused before it is read. In a folder, the history is held to that limit apart from the project's
files.

**The browser's own copy.** Every browser keeps a copy of the open project in IndexedDB, written a
second after the changes pause and at once when the page is hidden or closed. It is a safety net,
and the folder or the project file is the project. Studio asks the browser once to keep this
storage when space runs low, and remembers each project's name and folder, so a person returning
after a closed tab or a crash is offered the project back.

**One tab writes.** The first tab to open a project holds a Web Lock named for it. A second tab
that opens the same project shows it read-only and follows each save the first tab makes. When the
first tab closes the project, the second one writes it.

What each engine lacks, beside the folder picker:

- Firefox and Safari have no `showDirectoryPicker`, so a project there is one file. Both have the
  browser's private file system (`navigator.storage.getDirectory()`), IndexedDB, Web Locks and
  `BroadcastChannel`, so the browser's copy and the single writer work as they do in Chrome.
- Firefox asks the person before it keeps a page's storage (`navigator.storage.persist()`); Chrome
  and Safari decide without asking.
- A file input's `cancel` event, which says the person closed the file chooser, is recent in each
  engine. Where it is missing, a closed chooser leaves Open waiting until the next choice.

The code is in two places. `packages/project/src/storage.ts` holds what needs no browser: the
`ProjectStore` interface the three places share, the layout's paths, the difference between two
sets of files, the saver that writes only that difference, the merge, and a project with its
history as a store holds them (`toStore`, `fromStore`). The stores are in
`apps/docs/src/studio/storage/`: `folder.ts`, `file.ts`, `autosave.ts`, `lock.ts` and
`capabilities.ts`, which says what the browser offers. Their tests run in the `docs` browser
project, with the browser's private file system standing in for a folder the person picks.
`apps/docs/src/studio/foundation.browser.test.ts` holds all of it together: a project built only
by operations, undone and redone, saved to each place and reopened as the same project with the
same history, a project in the format before this one upgraded, and every screen emitted for every
target by the engine worker.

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
