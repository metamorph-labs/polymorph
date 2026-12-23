# Studio

Studio is a page of the docs site, at `/studio`, where a product designer makes their product's own
design system and designs the product's screens with it. It runs entirely in the browser, and the
site's server stores nothing a person makes in it.

| Browser | Where a project is kept |
| --- | --- |
| Chrome and Edge | A folder on the computer that the designer picks, holding the project as plain JSON files. Studio saves to the folder as the designer works. |
| Firefox and Safari | One project file that Studio downloads on Save and reads back on Open. These browsers do not let a page write to a folder. |
| Every browser | Studio also keeps the open project in the browser's own storage, so a closed tab or a crash loses no work. This copy is a safety net, and the folder or the project file is the project. |

Studio is in beta, and the page carries a "Beta" badge.

## The page

While no project is open, the page offers to start one or open one, and lists the projects the
browser keeps a copy of. Once a project is open, the page has four parts.

- **The bar** across the top is one row. At its start are Studio's name and the "Beta" badge, the
  project's name, which the person edits in place, the project menu and the save mark, which says
  where the project is saved. The project menu holds what is done to the project as a whole: New
  project, Open a project, Save, Download a copy and Export the design system. In the middle is
  the switch between the three areas (Canvas, Screen and Components). At its end are Undo and
  Redo, the panels (History, Comments and Handoff), Connect an agent, Play and the Help menu,
  which holds "Find a command…", "Keyboard keys", "Show the tour" and "Browser support". Where the
  bar is narrow, the save mark gives up its room first, then the commands that do not fit go into
  the menu of the toolbar's more control. In a window as narrow as a phone the switch takes a row
  of its own.
- **The area** fills the space under the bar. A project opens on the Canvas, every screen of the
  project side by side as frames ([The canvas of screens](#the-canvas-of-screens)). The Screen
  area is the preview: one of the project's screens under the project's system, as tall as its
  page, with marks over it for what is selected. The Components
  area is the system sheet: every member in the project's pairing
  ([The system sheet](#the-system-sheet)).
- **The design panel** floats over the area at the start edge, which is the left in a
  left-to-right language. A switch at its top shows the layers or the system in the Screen area,
  and the screens or the system on the Canvas. Layers holds Add and the layers of the screen on
  show; Screens lists the project's screens and groups; System holds the project's design system:
  its colours, type, corners and spacing, with the simple choices first. Components shows the
  system alone, with no switch.
- **The inspector** floats at the end edge. It shows what is selected and what can be set on it:
  on the Canvas, what is selected there; in the Screen area, what is selected on the screen. The
  two selections are kept apart. It folds to its header as the design panel does, and
  Components has none.
- **The history panel** opens in the inspector's place while it is open. The History command
  opens and closes it, and so does the fold control in its header. Closed, it draws nothing, and
  focus goes to the History command, or to the more control while History is in its menu.

Each panel keeps its size at every zoom of the canvas. The design panel's fold control, at the end
of its header, folds it to its header and opens it again. The edge a panel faces the preview with
sets its width: drag the edge, or move to it with Tab and press the left and right arrow keys, with
Shift for larger steps. Home and End give the least and the most width, and Enter folds the panel.
In a window too narrow for a panel beside the preview, the panel spans it and its width is not
set. In a window too narrow for both panels side by side at their first width, one panel is shown
at a time: opening the history closes the design panel and hides it, and opening the design panel
closes the history. There the inspector is drawn in the design panel under
the layers. In a window as narrow as a phone a project opens with the design panel folded.

The first time a project is open in a browser, a short tour points at the design panel, the
canvas, the inspector, Play and the Help menu, one step at a time. Next and Back move between the steps, and "Skip the tour" and Escape end it from any step.
The browser remembers that the tour was shown, under `polymorph-studio:tour` in its local
storage, as soon as it shows, so it does not show again by itself, whether it was finished,
skipped or left open when the tab closed. "Show the tour" in the Help menu shows it again from its
first step. It waits for a dialog open over the page, such as New's, to close first.

Studio's own interface keeps one look, the site's default system with its default palette, whatever
system the site's switcher shows. It follows the reader's light or dark mode. The screens of a
project wear the project's own system.

## The design panel

The top of the panel is one row. It names the system the panel edits, in a list of the project's
systems that says how many screens wear each, and that system's menu: Duplicate, Rename and Delete.
Rename asks for the name in a dialog and shows the name as a system file takes it. Delete is off
while a screen wears the system or while it is the only one, and its words say which. Beside them,
a word says whether every pair of colours can be read: "Readable", or how many things there are to
fix. It opens the list of what to fix, and each one is also shown beside the setting that causes
it. The tabs follow: Look, Mood words, Tokens and Brand files.

**The brand colour** is the first control. A designer picks it or pastes its code, and Studio keeps
it as near to that colour as stays readable (`brandChange` in
`apps/docs/src/studio/design/accent.ts`): the exact colour in light and dark, else the exact colour
in light with a derived one in dark, else the nearest shade the engine derives from its hue. The
line under the field says which. An exact colour is a pin of the palette. The hue slider is under
it, and moving it takes the pin off. A palette whose colour strength is None draws its accent as
ink, so a brand colour or a new hue there also raises the strength to Medium, the strength most of
the house palettes with colour have. Each is one step of the history.

**The Tokens tab** lists the token families by name in words, such as Background, Corners and
Spacing, with the custom properties each holds under it, such as `--pm-bg-*`, and how many tokens
it has. A family opens in the list's place, with a way back. A search matches a token's name and
value and a family's words or its key, and shows each family that has a match.

## Selecting on a screen

The stage, the layers and the inspector share one selection: elements and placed blocks of the
screen on show, by lasting id. It is the view's, so it is no change to save or undo.

- **On the stage**, a press selects the element under the pointer, the deepest one there. A press
  on a placed block selects the placement; once it or an element inside it is selected, a press
  reaches the elements inside it. Shift and a press adds an element or takes it out. A press beside the screen selects the screen
  itself. What the pointer is over is outlined, and each selected element is outlined with its
  member's name. "Try it" lets presses reach the screen instead, to use it as a person
  would. A selected element with no height, such as a stack that
  holds nothing, is marked by a dashed box. While what is selected is not drawn, as a closed dialog
  is not, the line under the screen says so. The marks are drawn over the frame, at its scale; nothing enters the frame, which says
  where each element is each time it draws and each time its drawing moves.
- **The layers** list the screen's elements as a tree: each member's name in words
  ("Nav item" for `AppShell.NavItem`) and the text it shows with the state's data where the text
  comes from data,
  a block by the block's name with its elements inside it, and a prop that holds other elements, such as a card's footer, as
  a place among its rows. The selected element's empty places are listed too, as "Nothing yet",
  so a drop can reach one. What the state on show does not draw is named so. The tree follows the
  tree pattern with several rows selected: the arrow keys, Home and End move and select, Shift
  extends, Control or Command moves without selecting and Space adds a row, Right and Left open
  and close a branch, and typing a name's first letters moves to it.
- **The inspector** shows the props of the selected element's member, from the registry: a choice
  of words or steps as a segmented control or a list, `true` and `false` as a switch, a text as a
  field. A design value is a choice of the system's own steps, never a length typed in. Each
  choice shows its default, which is read from the member's spec, and choosing the default takes
  the prop off. A needed prop is marked. Behaviour and accessibility props are under "More". A
  prop that holds other elements is listed with what it holds, and the layers select them. Each
  change is one step named in a designer's words, such as "Button: variant Soft"; typing in one
  field is one step. With several elements selected, it shows the props they share. With nothing
  selected, it shows the screen's name and what it is for.
- **Text in place.** A double press on the stage, or Enter on a selected row or with nothing
  focused, edits an element's text where the screen draws it. Enter keeps it and Escape puts it
  back; Shift and Enter starts a new line in a member that keeps line breaks. The edit is one step.
- **Through undo and redo**, the selection stays on every element the screen still holds. One an
  undo, a redo or a change made outside Studio removed leaves the selection, with nothing said.

**A screen's name** is shown in words wherever Studio names a screen ("Sign in"). The screen spec
has one name, in PascalCase (`SignIn`), which the emitters and the screen's file are named from.
Studio derives the words from it and writes the words a designer types back as PascalCase, so the
name in Studio and the name in code cannot drift apart and the format gains no field. The inspector
shows the code name under the name, and refuses words that start with no letter or that name
another screen's file.

## Insert, drag and drop

**Insert**, titled "Add" in the design panel above the layers, finds every member a screen can hold.
Its search shows the best matches, and "Browse everything" lists the members by kind: pages, layout,
content, controls, overlays and menus, charts, AI and icons. While an element is selected, the parts
of the member around it are listed first, under "Inside" and its name, such as `AppShell.NavItem`
inside an AppShell. A search finds a member by its name, what it is for, or another system's word
for it ("modal" finds Dialog), with the registry's own search (`@polymorph/registry/search`). A
part is found by its own name or by the name the layers show (`NavItem`, `AppShell.NavItem`).
Exception primitives are not listed. A new element is made with sample data where it needs data,
and that data and the insert are one step. A member that would draw nothing starts with a little
content: a table with three rows, an alert with a title
(`apps/docs/src/studio/insert/first-content.ts`). An empty screen says how to start it.

**Where things go.** The project core lists every place on a screen that takes a given element,
block or selection: each gap between the children of an element, and each gap of a prop that holds
elements, such as a card's `trailing`, in reading order (`lawfulSpots` in
`packages/project/src/spots.ts`). Each place is checked as the drop would be, so a place it lists
takes the drop and a place it leaves out refuses it, and a law holds the two to each other. A drag
and the keys offer only these places.

**Dragging.** A member is dragged from Insert, a block from the blocks list, and elements from the
stage or from the layers, where a drag of a selected element takes the whole selection. While it
is dragged:

- The stage draws the place under the pointer: a line between two siblings, or a box over an
  element that holds nothing yet, and an outline of the element it goes into. Of the elements
  under the pointer, the deepest that takes it is chosen, at its place nearest the pointer; near
  an element's edge, the place just before or after it. A place in a prop that holds nothing is
  not offered on the stage, because nothing is drawn there; the layers and the keys reach it.
- The layers draw it as a line before or after a row, at that row's level, or as the row of the
  element it goes into. The top quarter of a row is before it, the bottom quarter after it, and
  the middle inside it, at the end.
- A chip by the pointer names what is dragged and where it would go ("In Stack, after Button
  “Sign in”"). An element under the pointer that refuses it is outlined in red, and the chip says
  why: "A Card inside a Card: cards do not nest."
- Held for a moment near the top or bottom edge of a list that has more to show, such as the
  layers, the list scrolls, faster the nearer the edge, so a row out of view can be reached.
- A component's part goes only in its component: a table's row in its body, a Nav item in the
  App shell's sidebar. Another component goes in a table's cell and not between its rows.
- Letting go drops it, as one step, and selects it. Letting go where nothing takes it, Escape, or
  the window losing focus ends the drag with no change. An element inside a placed block does not
  move on its own: Studio says to move the block, or to change the block where it is defined.

**Moving by keys.** Every drag has a way by keys. Space picks up the selection, on the page or on
a selected row of the layers; Move, in the inspector's Place section, does the same. Enter or Space
on a member in Insert, or on a block, picks up a new one at the first place after the selection. A
press on a member in Insert puts it there at once. While something is picked up, the arrow keys
walk the places that take it in reading order, Home and End go to the first and the last, Enter or
Space puts it there, and Escape or Tab puts it back. The stage and the layers draw each place as
they do for a drag, and a live region says each pick-up, each place and the drop.

**Ungroup and Remove.** The Place section also has Ungroup and Remove, for the pointer alone.
Ungroup takes an element out and leaves what it holds in its place, as in a drawing tool. It takes
an element whose children are all elements and whose props hold none, so nothing goes with it. The
screen's outermost element ungroups when it holds one element, which becomes the outermost: a
screen started empty becomes a sign-in page by putting an `AuthPage` in its `Stack` and ungrouping
the `Stack`.

## A new screen

New screen, beside the screen's switch above the preview, below the frames on the canvas and in
the empty states, asks for the screen's name and what it starts from: one of the page archetypes
(`design/archetypes/`) with a little sample content, such as a list in a table or a form with
two fields, or an empty screen. Each is drawn small under the project's look, two at a time. Each
template is a screen the check accepts as it is
(`apps/docs/src/studio/templates/templates.test.ts`). Adding the screen is one step. In the
Screen area the new screen is shown; on the canvas its frame is selected and brought into view.

## Starting, opening and saving a project

**New project** asks for the product's name, whether to start with the sample screens or with an empty
project, and the style and colours its look starts from, drawn as they are chosen.

- **The style and colours**: a house system and a house palette, copied into the project under
  the product's name in kebab case ("Brew & Co" makes the system and the palette `brew-co`). The
  copy is the product's own from the first change, and the house files are never changed. A name
  that starts with no letter loses what comes before its first letter, and a name with no letter
  gives `product`.
- **The sample screens**: the starter project, a few ready-made screens to try a system on, with its
  system and palette renamed to the product's name.

A new project has no place yet. The browser keeps it until the person saves it.

**Open a project** opens a folder, in Chrome and Edge, or a project file, in every browser. It also lists the
projects the browser keeps a copy of: "Reopen" with the folder's name for a project kept in a
folder, and "Restore" with the project's name for one that had no folder. A folder that holds no
`project.json`, or a file that is not a project, is refused with the reason.

**Save** writes the project to where it is kept: the folder at once, or a download of the project
file. A project with no place yet is saved to a folder the person picks in Chrome and Edge, which
must not already hold a project, and is downloaded as a project file in Firefox and Safari. A
picked folder that already holds files with the names a project uses, such as a repository's
`assets/` or `screens/`, gets a new folder inside it named for the project in kebab case (`relay`,
or `relay-2` where `relay` is taken), and a toast says so, so no file of the repository is written
over or removed. From then on the folder or the file is where it is kept. **Download a copy** downloads a
project file of the project, history included, and leaves it where it is kept.

The save mark says one of these:

| The mark | What it means |
| --- | --- |
| Saved to `<folder>` | The folder holds the project as it is now. |
| Saved to `<name>.polymorph` | The last download holds the project as it is now. |
| Saved in this browser only | Only the browser's own copy holds the latest change. |
| Unsaved changes | A change is waiting to be written, which takes a second. |
| Read-only in this tab | Another tab writes the project. |

**A tab that only reads the project.** A second tab that opens a project another tab writes shows a
banner that says so, and follows each save of the first tab. Once the first tab lets the project
go, the banner offers "Take over", which reads the project again from where it is kept and makes
this tab the one that writes it.

**A change made to the folder outside Studio**, by an agent, git or another app, is taken in as one
step of the history, "Changes made outside Studio", which undo takes back, and the screen on show
draws it at once. A toast, "Changed outside Studio", says what the change did, a line for each
thing in the words of the design panel: "Button “Start” now reads “Go ahead”" on "Welcome view",
"Spacing is now Roomy" in the system "plain", "Added a note" on the canvas. A line that names an
element, a screen or a system shows it when pressed: the screen with the element selected, or the
system in the design panel. The toast stays until the person closes it, and gathers the changes
that arrive while it is open. While the change it tells is still the last step, it offers Undo,
which takes the change back and writes Studio's version to the folder again.

Where the change meets one Studio has not written yet, a dialog, "Choose what to keep", asks once
for each thing both changed: an element on a screen, a state, a frame or a note on the canvas, a
system or a palette, or a whole file such as an image. Each question names the thing, shows what
it was before, and offers "Keep mine" and "Take theirs", each with what that version holds
("Label: “Begin”" beside "Label: “Go”"). An element one side removed or moved is asked about as a
whole, with what it holds. Everything else from both sides comes in as it is. Nothing is taken in
and nothing is written to the folder until each question has an answer; "Apply" with a question
left open says which. With several questions, "Keep all mine" and "Take all theirs" answer them all
at once. The answers and the change are one step, "Changes made outside Studio, with your choices".

A change made outside that does not make a lawful project yet, such as a file an agent or git is
still writing, waits. A toast says why, Studio keeps its own version and writes nothing to the
folder, and the next change to the folder is merged again. **Save** writes Studio's version over
it.

**A change the core refuses** changes nothing. A toast names the change and the first reason.

## The history panel

The panel holds Undo and Redo, the latest steps by what each did, the latest first, and the
project's named versions. "Name this version" keeps the project as it is now under a name. Each
version's menu restores it, as one step that undo takes back, or compares it with the project now,
as a list of what changed: the project's name and main pairing, and each system, palette, screen,
block and asset added, removed or changed, with the count of elements changed in a screen or a
block.

## Blocks

A block is a part a designer saves once and places on any screen; the project keeps it in
`blocks/` ([How a project is stored](#how-a-project-is-stored)). Save as block, in the inspector's
Block section or on Command or Control with Alt and K, takes the selected element, or selected
siblings next to each other, and saves them as a block where they are: one element is the block's
root, and several are held in a `Stack`, or an `Inline` when their parent is one, laid out as their
parent. The elements keep their ids inside the block, and the arrows and threads on them follow
them through the placement. An element shown only in some states cannot be part of a block.

The blocks list names each block and where it is placed. Picking a block places it just after the
selection, on the screen the selection is on, or at the end of the screen on show, and selects
the placement. A block is also dragged onto the stage or the layers ([Insert, drag and
drop](#insert-drag-and-drop)). A block can be renamed, and deleted while nothing places it.

An element inside a placed block is selected by its address, `<placement>/<element>`. A change to
it is made in the block (`throughBlocks` in `packages/project/src/blocks.ts`), so it reaches every
placement, and the inspector says how many other places it reaches before the change. Detach turns
one placement into plain elements of the screen, with ids of their own; the block and its other
placements stay. A block whose copies elsewhere differ from it only in their text is shown with a
hint to ask for a member with those options, and "Copy the request" copies that request.

## Copy and paste

Command or Control with C, X and V copy, cut and paste the selected elements, on one screen or
between screens, tabs and projects. A copy carries the blocks it places, the inputs it reads, the
named types of those inputs and the states it shows in. It goes onto the system clipboard as text
in Studio's own format, and Studio keeps the last copy for a browser that gives the page no
clipboard. A paste goes just after the selection, or at the end of the screen, with new ids, and
is selected. A block the project lacks is added with it. An element shown in some states shows in
the screen's states of the same name, or in every state. A paste the screen cannot hold, such as
a second main action in a card, is refused with the reason, and makes no step. In a text field the
keys are the field's own.

## A screen's system

A screen wears the project's main system and palette unless it picks others. The inspector's
System section, for the selected screen or the screen on show, picks them, and "Same as the
project" goes back to the main pair. "Duplicate this screen" adds a copy next to it, and "Copy into
another system" adds a copy that wears another system of the project, named after it, to compare
the two side by side. Each copy is shown once it is made.

## One-offs

The inspector's Adjust section changes an element's corners, padding, density or tone. A change
the member takes as its own prop is made at once. Any other asks the one-off question: "Just here"
makes a one-off at the lowest rung of the exception ladder that makes it (`docs/rules.md`), and
"Update the system" changes the system so every element of the member follows. The question says
what each way changes, the update's reach by screen and block, and asks for the reason in at least
four words, which the change keeps. A way the core refuses is shown with why.

The one-offs list names each one-off, where it is and its reason. Show selects it. "Undo the
one-off" takes it away, so the element follows the system again. "Fold into the system" makes the
system say what the one-off says, and undoes the one-offs that say the same on screens in that
system; the question before it names what the change reaches. A one-off repeated in several places
is listed first, as the sign to fold it.

## Views of a screen

Under "See it as", above the preview, a designer sees the project's screens as other people
see them: with colour blindness, with larger text, with less motion, in a high-contrast theme, and
in a longer language or another script. A view changes only how Studio shows the screens. The
project, its files and its history stay as they are, in a project open to read only as in any
other. The views apply to the preview, to the frames on the Canvas and their still pictures, and
to Play, and they stay on when another project is opened.

While a view is on, a notice above the preview says which, what each shows and what it cannot,
and "Turn the view off" turns every view off. Wherever Studio is, the bar says which views are on,
and a press on it turns them off.

| View | What it shows | What it cannot show |
| --- | --- | --- |
| Colour vision: red-blind, green-blind, blue-blind or no colour | The screen's colours as a person without red, green or blue cones sees them, or in grey alone, so a state told by colour alone shows. Red and green look alike in the first two, the colour blindness most common in men. | Each is the condition at its strongest, and most colour-blind people see more colour than this. No simulation shows exactly how one person sees, and it works on the colours of the designer's own display. |
| Text size 200% | Text at twice its size, as when a person sets a larger text size in their browser. Space, controls and icons keep their size, so the screen shows where text no longer fits. | Zooming the whole page makes everything larger, which is the same as a narrower screen: the Tablet and Phone devices show that. A phone's own text size reaches native apps only. |
| Reduced motion | The screen as a person who asks for less motion gets it: what the system moves fades or appears at once. Motion happens when something opens or changes, so it shows when the screen is tried or played. | Motion the system does not define, such as a video or an animated picture, plays as it would. |
| Forced colours | A high-contrast theme such as Windows' contrast themes: a few system colours in place of the screen's, no shadows, and every border drawn, so it shows whether edges, states and focus still show. | A page cannot turn the real setting on, so Studio imitates it. The real setting uses the person's own colours, and the browser applies it, which differs in details such as how pictures are drawn. |
| Language: longer text | Every text about 40% longer, as English grows in German, French or Finnish, with accents and a bracket at each end. A text missing its closing bracket has been cut. | It is not a translation: languages grow by different amounts, and a short label can double. What a person types, code, addresses, links and numbers with units stay as they are. |
| Language: Thai script | Every text in Thai, which has marks above and below its letters and no spaces between words. The system's fonts have no Thai letters, so the device's own Thai font draws them, as it would for a person reading the product in Thai. | The words stand in for a translation and do not mean what the screen's words mean. The Thai font differs from one device to the next, and a line breaks where the browser finds the end of a word. |

Right to left is the reading direction under the same heading. The project ships no translations:
[Localisation](localisation.md) says how a product puts its words in another language.

### Text that does not fit

While text is at 200% or the language is longer text or Thai, the screen's frame measures every
text as the browser draws it and lists the text that does not fit: text its box cuts off, text
that runs out of its box, a word that breaks across lines, a screen that scrolls sideways, and
text an ellipsis shortens. Text an ellipsis shortens is listed after the faults, because its member
shortens it on purpose, but a person loses the words it hides. Each is named by its member and its
words and numbered, and the same number marks it over the screen. Choosing one selects its
element. The measure covers what the screen draws in its state and at its width.

### How the views are drawn

Each view is drawn inside the screen's frame, by the screen page, so Studio's own interface is not
seen through it. Colour vision is an SVG colour matrix on the page in linear light, after the
model of Machado, Oliveira and Fernandes, and greys by the Rec. 709 weights. Text at 200% doubles
the page's root font size, which every text size of a system is measured from. Reduced motion and
forced colours answer the page's `@media` rules and its `matchMedia` as the browser would with
the setting on, so the members' own rules for them apply, and the motion engine reads reduced
motion so. Forced colours also give every colour token of the theme sheet a system colour by its
role and take every shadow away. Longer text and Thai write every text node of the page again,
leaving fields, code, addresses, links, numbers with units and anything marked `translate="no"`,
and give the words back when the view is off.

## Keys

Command or Control with K opens the command search, and so does "Find a command…" in the Help
menu. It lists Studio's commands: the bar's, the canvas's, those of a selected frame's menu, the
screen's, the inspector's, the preview's switches, the views of a screen, the project's screens,
Play and the live agent. A command is found by the starts of the words a designer uses for it, in any order: "dup"
finds "Duplicate the selected frames", and "dark" finds "Show it in dark". Each shows its key
where it has one. While nothing is typed, the search lists what can be done in the area on show.
Once a person types, it lists the matching commands of the other areas too, and those cannot be
chosen until their area is on show. A command runs once the search has closed and given focus
back, so focus goes where the command puts it.

? opens the Keys dialog, and so does "Keyboard keys" in the Help menu. It lists every key below,
under where it works, with a field that narrows them by what they do, where they work or the keys
themselves. On a Mac it draws the keys as the Mac's menus do (⇧⌘E), and elsewhere with their
names (Ctrl+Shift+E).

The tables below, the Keys dialog and the command search's keys are made from the same lists
(`apps/docs/src/studio/commands/catalogue.ts`). The page passes a list's command only the keys
the list describes, and a law holds this guide's tables to the lists, so every key the page takes
is written here.

### Anywhere

| Key | What it does |
| --- | --- |
| Command or Control with Z | Undo |
| Command or Control with Shift and Z, or with Y | Redo |
| Command or Control with S | Save |
| Command or Control with K | Find a command |
| ? | See every key |
| Shift with D | Open or close the handoff |
| Shift with V | Show the screens with the next colour vision, and after the last as they are |
| Shift with L | Show the screens in longer text, then in Thai, then as written |

### On the canvas

| Key | What it does |
| --- | --- |
| The arrow keys | Move between frames, in reading order |
| Shift with the arrow keys | Select more frames |
| Home | Go to the first frame |
| End | Go to the last frame |
| Enter | Open the frame’s screen |
| Shift with 1 | See every frame |
| Shift with 2 | Zoom to what is selected |
| The context menu key, or Shift with F10 | Open the frame’s menu |
| + or = | Zoom in |
| - | Zoom out |
| 0 | Zoom to 100% |
| Delete or Backspace | Take what is selected off the canvas |
| Command or Control with D | Duplicate the selected frames |
| Command or Control with G | Group the selected frames |
| Command or Control with Shift and G | Ungroup the selected frames |
| Command or Control with A | Select every frame |
| Option or Alt with the arrow keys | Move the selected frames a grid step |
| Option or Alt with Shift and the arrow keys | Move them eight grid steps |
| Escape | Select nothing |
| N | Add a note |
| T | Add a label |
| C | Comment on what is selected |
| Command or Control with Shift and E | Save the selected frames as a picture, or several as a PDF |
| F | List the arrows that leave the selected frame |
| Shift with F | List the arrows that arrive at the selected frame |

### On a note

| Key | What it does |
| --- | --- |
| The arrow keys | Move it |
| Shift with the arrow keys | Move it further |
| Option or Alt with the left or right arrow, or with Shift and the left or right arrow | Change its width |
| Enter or F2 | Edit its text |
| Space | Select it |
| Shift with Space | Add it to the selection, or take it out |
| Command or Control with D | Duplicate it |
| Delete or Backspace | Delete it, with the comments on it |
| Escape | Select no note |

### On a screen

| Key | What it does |
| --- | --- |
| Delete or Backspace | Remove what is selected |
| Command or Control with D | Duplicate what is selected |
| Command or Control with Shift and G | Ungroup it, keeping what it holds in its place |
| Option or Alt with the up arrow | Move it up among what is beside it |
| Option or Alt with the down arrow | Move it down among what is beside it |
| Escape | Select what holds it |
| Enter | Edit its text where it is |
| Space | Pick it up, to move it by keys |
| Command or Control with C | Copy what is selected |
| Command or Control with X | Cut what is selected |
| Command or Control with V | Paste after what is selected |
| Command or Control with Option or Alt and K | Save what is selected as a block |
| C | Comment on what is selected |

### In the layers

| Key | What it does |
| --- | --- |
| The up or down arrow | Move to the row above or below, and select it |
| Shift with the up or down arrow | Select the rows above or below as well |
| Command or Control with the up or down arrow | Move without selecting |
| Space | Select only this row, or pick up what is selected |
| Command or Control with Space | Add the row to the selection, or take it out |
| Home or End | Go to the first row, or the last |
| The left or right arrow | Open a row’s branch or go into it, and close it or go to what holds it |
| Letters | Go to the row a name starts with, as you type it |
| Enter | Edit the row’s text where the screen draws it |

### Moving something by keys

| Key | What it does |
| --- | --- |
| The arrow keys | Choose the place it goes |
| Home or End | Choose the first place, or the last |
| Enter or Space | Put it there |
| Escape or Tab | Put it back where it was |

### Editing text on a screen

| Key | What it does |
| --- | --- |
| Enter | Keep the text |
| Shift with Enter | Start a new line, where the member keeps line breaks |
| Escape | Put the text back as it was |

### Writing a comment

| Key | What it does |
| --- | --- |
| Command or Control with Enter | Send it |

### In Play

| Key | What it does |
| --- | --- |
| Backspace | Go back a screen |
| R | Start again |
| H | Show where a press goes |
| Escape | Close Play |

### On a panel’s edge

| Key | What it does |
| --- | --- |
| The left or right arrow | Make the panel wider or narrower |
| Shift with the left or right arrow | Make it wider or narrower in larger steps |
| Home or End | Give it the least width, or the most |
| Enter | Fold the panel to its header |

In a text field, Z and Y undo and redo the typing, as in any field, and the selection's keys are
the field's. In a dialog, only Save is Studio's. A key a control has a use for keeps it: Enter on a
button presses it, and Escape closes an open list. When a project opens and the control that opened it is gone, focus goes to the first
project command.

## Opening a link

An agent hands a designer a theme or a screen as a link to `/studio#open=v1.<kind>.<payload>`
(the core's link module). On load, Studio reads the fragment once, clears it from the address bar
and checks the payload. It then names what arrives and asks before it adds anything. A theme
becomes a system and a palette of the open project, each under a name the project does not hold
yet, or a new project when none is open. A system or palette the project holds already, the same
document under the same name, is not added twice. A screen becomes a screen of the open project,
with the blocks it places, each with ids of its own. A screen's link may carry the system and
palette it is drawn in: they are added as a theme's are, and the screen wears them. With no
project open, the new project wears them. Either is one step that undo takes back. A link that
does not read is refused with the reason. The MCP tool `open_in_studio` and the verb
`polymorph theme link` make a theme's link ([tooling.md](tooling.md#themes-theme-propose-and-theme-link)),
and `open_in_studio` with `screen` and `polymorph screen link` a screen's
([tooling.md](tooling.md#screens-screen-link)).

## The canvas of screens

The Canvas area (`apps/docs/src/studio/canvas/`) draws the project's `canvas.frames`: each frame
is one screen at a size, in a state, in light or dark, in a direction and in a system, placed at a
point of an endless canvas. A screen can have several frames, and a frame belongs to at most one
group. Taking a frame off the canvas keeps its screen. A screen added anywhere in Studio gets a
frame in the same step, to the right of the others, at the size of the device on show
(`canvas/framing.ts`); the frame is selected, and the canvas brings it into view. New screen sits
at the middle of the canvas's bottom edge, where the side panels leave room, or in the middle of
an empty canvas. A project whose screens have no frame, such as one opened from an older
folder, offers to put every screen on the canvas.

The canvas opens showing every frame, in the room the panels leave. Beside New screen, at the
bottom edge, are the zoom controls: out, how far it is zoomed, and in. The percentage opens a menu
that shows every screen, shows the selection or goes to the screens' own size. The canvas is a labelled region named
"Canvas", reachable with Tab, and it holds a list named "Frames" with one item per frame, named by
its screen, state, mode and device, and "selected" when it is.

### Drawn live, or as a picture

A frame in view, drawn at half its size or more, is live: its screen is drawn in a frame of its
own, sandboxed to scripts alone, as the preview draws it. At most twelve frames are live at once,
and at most four load at a time, nearest the middle of the view first. Every other frame in view
or near it shows a still picture of its screen, drawn at half size from the copy the frame makes
of itself. One hidden frame makes the pictures, one at a time, while the view rests. A picture is
kept until its screen or how the frame shows it changes. A frame far from view is not drawn.
Nothing loads and no picture is made while the view moves, so a canvas of fifty screens pans and
zooms with no task over 50 ms once it has loaded (`canvas/speed.test.tsx`). The budget is
`canvas/budget.ts`.

### Selecting and arranging

| To | With a pointer | With the keyboard |
| --- | --- | --- |
| Select a frame | Press it | The arrow keys move between frames in reading order, rows top to bottom and left to right in each row |
| Select several | Shift and press, or drag a box across the empty canvas | Shift with the arrow keys |
| Select every frame | | Command or Control with A |
| Select a group | Press the outline round its frames, or its name in the Canvas view's list | |
| Clear the selection | Press the empty canvas | Escape |
| Move what is selected | Drag it. An edge or the middle that comes near another frame's lines up on it, with a guide, and otherwise it lands on the system's grid; hold Option or Alt to place it freely. | Option or Alt with the arrow keys, one grid step; with Shift, eight |
| Open its screen | Double-click it | Enter |
| See every frame | | Shift with 1 |
| Zoom to what is selected | | Shift with 2 |
| Open the frame's menu | Its "More" button, above its end corner, or a right press on it | The context menu key, or Shift with F10 |
| Move around | Hold Space and drag, drag with the middle button, or scroll | The frame the arrow keys reach is brought into view |
| Zoom in or out | Scroll with Control or Command held, or pinch | `+` and `-`; `0` returns to 100% |

The grid is the system's third space step, and "beside it" is its tenth, so a canvas follows the
spacing of the system it shows (`canvas/space.ts`). A frame added beside another, or duplicated,
goes to the first free place to its right, and the canvas brings it into view. A screen reader hears each frame as the arrow
keys reach it, with its place among the frames, and hears each change once it is made.

The frame's menu and the inspector arrange what is selected, each change one step that undo takes
back:

- **Show beside it** adds a frame of the same screen beside it, at another device's size, in
  another state, in light or dark, in the other direction or in another of the project's systems.
  The new frame joins its frame's group.
- **Duplicate**, with Command or Control and D, adds the same frames beside the selection.
- **Group**, with Command or Control and G, puts the selected frames in a new group, named "Group"
  and a number; **Ungroup**, with Shift as well, takes them out.
- **Line up** aligns the selected frames' left edges, centres, right edges, tops, middles or
  bottoms, and **Space evenly** puts equal room between three or more, across or down.
- **Take off the canvas**, with Delete or Backspace, removes the selected frames, groups and
  arrows. Their screens stay.

The inspector shows what is selected: for one frame, its screen, its device or size, its state,
light or dark, and under "More ways to show it" its direction, its system and its place. For a
group, its name and its frames. For several, how many and the arrangements. With nothing
selected, it says so. Screens, in the design panel, lists every screen with how many frames
it has, or "Not on the canvas" with a button that adds one, and every group; choosing one selects
it and brings it into view.

### Opening a frame and coming back

Opening a frame shows its screen in the Screen area, at the frame's device, state, mode and
direction. "Back to canvas", at the start of the switches above the preview, returns to the
Canvas at the zoom and place it was left, with the frame still selected and focus on the canvas.
Canvas in the bar does the same.

### Flows and Play

An element a person can press, such as a button, a link, a card, a row or a navigation item, can
lead to another screen. Select it, and choose the screen under "When pressed" in the inspector,
and the state it opens in when that screen has several. Each element leads to one place. On the
Canvas, an arrow runs from the element to the nearest frame of the screen it opens. Selecting an
arrow shows where it starts and ends, and Delete removes it.

When the screen itself is selected, its Flow section lists where it leads and what arrives at it.
With a frame selected on the Canvas, F lists the arrows that leave it and Shift with F those that
arrive, and choosing one selects the frame it reaches.

Play, in the bar, shows the screens as a person would use them: from the frame selected on the
Canvas, the screen on show, or the first screen. A press on an element that leads somewhere shows
the next screen, with the screen system's own motion. "Where this screen leads", beside the screen,
does the same from the keyboard. Backspace goes back, R starts again, H shows where a press goes,
and Escape closes Play. "Play from here" in a frame's menu starts from that frame.

### Notes, labels and comments

A note is a short text on a card on the Canvas. A label is larger text with no card, to name a part
of the Canvas. N adds a note and T adds a label, ready to type, beside the selected frame or in the middle
of the Canvas, where it covers no screen. Escape
or a press elsewhere ends the edit; on a label, Enter ends it too. A note moves with a drag or the
arrow keys, and its end edge sets its width. Delete removes it with the comments on it, and undo
brings them back.

A comment is pinned to a screen, to an element of it in the state on show, or to a note. C starts
one on what is selected, and Comments in the bar opens the list. It opens at the end edge in the
inspector's place and lists open and resolved comments, latest first. A comment can be answered,
resolved and opened again, and "Show where it is" selects its place. A pin with the writer's
initials marks each open comment on the Canvas and on the screen. A comment whose element is gone
stays in the list as "Lost its place", and "Pin it to the screen" moves it to its screen. Studio
asks for your name before your first comment and keeps it in this browser, not in the project.

### Pictures and PDFs

"Save as picture…" in a frame's menu saves the frame as a PNG at 1× or 2×. "Save as PDF…" for a
group, or Command or Control with Shift and E for the frames selected, saves them as one PDF: one
page for each frame in reading order, with the screen's name above each. Both are made in your
browser and nothing is sent anywhere.

The keys for notes, labels, comments and pictures are in [Keys](#keys).

## The system sheet

The system sheet (`apps/docs/src/studio/sheet/`) draws every member of the vocabulary in the
project's pairing: each entry of its states fixture, light and dark side by side. A search field,
a category and the modes narrow the list. The state control shows every member hovered, focused
or pressed, or only the entries a fixture names disabled or in error. A member with none of those
entries says so.

Each specimen is a frame of the site's `frame.html` in look mode (`?look=1`). The sheet sends the
frame the pairing's emitted CSS, the project's font files and icons and the state to show by
`postMessage`, and the frame answers with its height once its fonts are ready
(`apps/docs/src/frame-look.ts`). The sheet renames the system and palette to `studio-sheet`
before it emits them, so a project's names never meet the house pairings the frame carries. The
frame shows hover, focus and pressed without a pointer: it copies each stylesheet rule that has
`:hover`, `:active` or `:focus-visible` with an attribute in its place, and marks the elements
(`apps/docs/src/frame-states.ts`). A frame is loaded when it nears the view, at most two at once,
and unloaded when it is far away.

"What it's made of" opens a member's panel: the tokens it reads, from the registry, with their
values in light and dark and where each comes from, and the member's own changes. A change is one
of the system's `overrides.exceptions`: a member takes another step of a radius, shadow or inset
class, with the reason. The panel says how many of the project's screens draw the member before
the change is made.

## Brand files

The brand panel (`apps/docs/src/studio/assets/`) takes the brand's fonts (WOFF2, WOFF, TTF or OTF,
up to 2 MB each), icons (SVG, up to 64 KB, cleaned by the project core) and images (PNG, JPEG,
WebP, GIF, AVIF or SVG, up to 5 MB). A font's family, weight and style are read from its file name,
and the panel asks whether the font's licence lets the file be shared, because the project and its
export carry the file. A font family goes in one of the system's font slots. An icon named after a
house role replaces that role's drawing everywhere, and any other is the brand's own icon. Both
are read through the icon declaration `polymorph icons` reads. A file a screen uses, or a family a
font slot names, is not removed.

## Export

Export (`apps/docs/src/studio/export/`) writes what a developer or an agent builds with: each
system and palette as JSON, the stylesheet the engine emits for the pairing, `tokens.json`, the
icon declaration with its SVG files, the font files the system's slots name with `fonts.css`, and
a README. `tokens.json` is the pairing's tokens in the Design Tokens Community Group format's
2025.10 draft: each token has `$value` and `$type`, the groups follow the dots of its name, a
token that is another is an alias (`{radius.md}`), and the colours are under `light` and `dark`.
It is written from the engine's token document. A law reads the file of every house pairing as
the format reads it (`dtcg.test.ts`). The files download as one ZIP archive or one at a time, or
are written into the `export/` folder beside a project kept in a folder. Studio never reads
`export/`, so writing it is no change to the project.

## Handoff

The Handoff panel (`apps/docs/src/studio/handoff/`) holds what a developer needs from a design. It
opens at the end edge from the bar's Handoff command or Shift with D. Opening it folds the history
and closes the comments, which are drawn at the same edge. Its tabs are Code, Health and Guide.

**Code.** The tab shows the screens of the frames selected on the canvas, a group's frames
included, or else the screen on show. For a screen it names the system and palette the screen
wears and how each platform installs them, and it shows the screen's code in the framework the
developer picks: React, Vue, Svelte, Solid, Angular, SwiftUI or Compose. The browser keeps the
choice. The code is written in Studio's engine worker by the emitters `polymorph emit` runs. The
web code exports each state's data as `<Name>States`, and the tab lists each state's data too.

- The panel's module loads the first time the panel opens. The first code it shows starts the
  worker, which loads Prettier and its plugins. Angular, and SwiftUI or Compose for a screen with
  inputs, also load TypeScript, and SwiftUI and Compose each load their members as data. The tab
  says what the framework picked loads while it does.
- A SwiftUI or Compose screen is held to the native screen contract
  (`design/native/screen-contract.md`) before it is emitted. A screen the contract refuses, such
  as one whose root is not a page archetype, shows the contract's reason, and its handoff asks the
  developer's agent to build it from its design.
- A page with no build has no emitter, because such a page sets a screen's actions and lists from
  a script beside its markup (`ELEMENTS_UNEMITTED` in `packages/spec`). The tab gives the page's
  head, and its handoff asks the agent to write each page with the elements.

| Way out | What it gives |
| --- | --- |
| Copy | The code, a state's data or the prompt, from the copy control of its block. |
| Download | The file on show, the framework's handoff as `<project>-handoff-<framework>.zip`, or every framework's as `<project>-handoff.zip`. |
| Save into a folder | The framework's handoff, written under `handoff/` in a folder the designer picks, such as the developer's repository. A file of the same name is replaced after the designer agrees, and nothing else in the folder changes. Chrome and Edge only. |
| Prompt | A prompt for the developer's coding agent. It names the handoff's files, the system, the steps that install it and the commands that check the work: `polymorph validate`, `polymorph check` and `polymorph project check`. |

A handoff holds these files:

- `README.md`, which lists each framework's screens and files, the system, how each platform
  installs it and the commands that check the work; and `PROMPT.md`, the prompt.
- Each screen's code, in the framework's folder: `react/SignIn.tsx`, `vue/SignIn.vue`,
  `svelte/SignIn.svelte`, `solid/SignIn.tsx`, `angular/sign-in.ts`, `ios/SignInView.swift` and
  `android/SignInScreen.kt`.
- The system for each platform: `html/<system>-<palette>.css` for a page with no build,
  `ios/<system>-<palette>.json`, the token document an iOS app reads, and
  `android/<System>_<Palette>.kt`, the theme a Compose app passes to `ProvidePMTheme`. The Kotlin
  file declares no package, so the developer gives it the package of the folder it goes in.
- `icons.json`, when the project draws icons of its own, for `polymorph icons`.
- `design/`, the project's files without its comments, which `polymorph project check` reads.

**Health.** The report's sections are these, and each line selects what it names:

- Problems: the faults the project's check finds in a screen, a block or a system.
- Readability: each system in use whose text or controls fail their contrast.
- One-offs: each scope a screen sets where the system does not, with its reason.
- Outside the system: each patch and each zone drawn by hand, with its reason.
- States with no data: a screen with inputs and no state, and a state that gives no data for an
  input the screen shows.
- Flows: once a project has two screens, a screen no arrow leads to or from. The first screen
  needs no arrow into it.

A line about a screen shows the screen, the state and the element, and selects its frame on the
canvas. A line about a system opens the design panel on it. A comment that lost its place opens
its thread. The tab's count is the number of lines.

**Guide.** The system guide is written in the browser from the project. It has each system's
choices, fonts and member exceptions, each palette's colours and the colours it pins, every token
of each pairing in use in light and dark mode by family, the members the screens draw and how
often, every one-off with its reason, and the screens. It previews in a dialog and downloads as
Markdown and as an HTML page. The page wears the project's main pairing: its stylesheet is the one
the engine emits for the pairing, and its own styles read only the theme's tokens.

## Connecting an agent

A designer can let their coding agent work in the open project while they watch
(`apps/docs/src/studio/live/`). The agent needs polymorph's MCP server, which the plugin for
Claude Code and Codex starts, or `polymorph mcp`. The dialog gives the command that adds it to each,
and the words to ask the agent with. Studio is the only writer: the agent reads the
project and what the designer selects, and sends changes, which Studio checks and applies as it
applies the designer's own.

1. The designer asks the agent to connect to Studio. The agent calls `connect_studio`, which
   starts a small server on the designer's computer and answers a code such as
   `52814-K7QM-3XRP`: the server's port, then an eight-character secret.
2. The designer chooses Connect an agent and types the code. Studio opens a small window whose
   page the agent's server serves, and the window joins the two. It stays open while the agent
   works.
3. The bar shows the agent's name while it is connected. Pressing it opens the dialog again, where
   the designer disconnects.

The agent reads what the designer selected with `get_studio_selection`, by lasting id, and the
project's files with `get_studio_project`. `apply_in_studio` sends a group of operations, which
Studio applies through the dispatch every edit takes, so the project core's checker reads them as
it reads the designer's. A group becomes one step of the history, labelled with the agent's name
first, and the history marks it with an Agent badge. Undo takes it back. A group the checker
refuses changes nothing, and the agent is told each fault.

| What the designer sees | Why |
| --- | --- |
| That code didn't work | The secret is not the one the agent gave. Five wrong tries spend the code. |
| That code has expired | A code lasts ten minutes. |
| That code can't be used any more | A code works once, and five wrong tries spend it. |
| Your browser blocked the window | The browser blocks pop-ups for the site. |
| Studio couldn't reach your agent | Nothing answered at the code's port within 15 seconds, or the agent's server does not take this Studio's address. |
| Your agent's polymorph tools don't match this Studio | The agent's server speaks another version of the connection (`LIVE_PROTOCOL`): its tools are on another release. |

The connection ends when the designer closes the window or disconnects, when Studio's page goes
away, when the agent ends it, and when the agent's server stops. When the agent's side ends it,
Studio says so in a toast. A tab that only reads the project takes no change, and tells the agent
to ask for the tab that writes it. Opening another project keeps the connection, and the agent
reads the new project's name.

The window exists because a page on the public site cannot reach a server on the designer's
computer in every browser: WebKit refuses it, and Chromium asks the person first. The window's page
is served by that computer, so it can, and it talks to Studio with `postMessage`. Each side checks
the other's origin, and the server compares the secret in constant time
([tooling.md](tooling.md#the-live-tools-working-in-studio) lists every check). The test that runs
the connection end to end, with the bridge's page in a real window (`LiveConnection.test.tsx`),
runs on Chromium, Firefox and WebKit.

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
alone, so a product can keep its project in its repository's `design/` folder. The folders a
handoff and an export write into the project's folder, `handoff/` and `export/`, are never read,
watched or removed, so writing them is no change to the project. Git leaves `history/` out unless
the person adds it, and holds the rest as the files a product reviews.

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
to two places, the merge names the place, and Studio asks the person which version to keep. The
places of one thing are one question: the props, text and states of one element, the fields of one
state, one frame on the canvas, one system. An answer for an element one side removed or moved
covers the elements inside it too. `reconcile` takes the answers by file and place, and keeps
every other change of both sides in a file that has a conflict, so taking theirs for one element
loses no change of Studio's to another. A place left unanswered keeps Studio's version. The history
is Studio's own record, and Studio's history is kept. The merged project is checked before Studio
takes it in.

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
`capabilities.ts`, which says what the browser offers. A change made outside is told in
`apps/docs/src/studio/repo/`: `changes.ts` turns two projects into the toast's lines, `conflicts.ts`
turns the merge's conflicts into the dialog's questions and the answers into `reconcile`'s choices,
and `words.ts` holds the words both use. `OutsideChangesNotice` raises the toast and
`OutsideConflictDialog` asks the questions. Their tests run in the `docs` browser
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
- **Its state.** `apps/docs/src/studio/state/` holds the project store, one external store of the
  open project, its undo history, its log and where it is kept, which every change goes through as
  a labelled group of operations; the view store, which holds what a person looks at (the
  selection by lasting id, what is under the pointer, the text edited in place, the area on show,
  the canvas's place and its selection, the open panels and the design panel's view, whether presses select or try the screen, the device,
  mode, direction and state on show) and never reaches the project's files; and the session, which joins them to the stores in
  `storage/`. Parts of the page read them through the hooks in `state/context.tsx`.
- **Its slots.** The design panel's System view and the preview are parts of their own, which the
  page hands the open project, the means to change it and the view (`shell/slots.tsx`).
  What is dragged, and where it would go, is kept apart from the view, because it changes with
  each move of the pointer (`drag/store.ts`); the stage and the layers each say where a point is
  in them, and the pointer's drag and the keyboard's walk set the place they draw. Other
  parts of Studio fill three lists the same way: the parts after the layers and after the system's
  controls (`shell/start-parts.ts`), and the inspector's sections (`inspector/sections.ts`). The
  page's keys are a list too (`shell/commands.ts`). The Canvas area is the page's `canvas` slot.
- **Its keys and commands.** Each command of the page's keys is listed with the keys it answers to
  (`KeyUse` in `shell/keys.ts`), and `described` in `shell/commands.ts` passes it only those, so a
  key that no use names does nothing. The Keys dialog, the command search and the guide's tables
  read the uses through `commands/catalogue.ts`, with the keys a part takes while it has focus
  (`commands/part-keys.ts`). A part with keys of its own adds its uses there. The bar's commands
  are one list the bar and the search both read (`commands/bar.ts`). The search's other commands
  come from `COMMAND_SOURCES` in `commands/sources.ts`: a part with commands that have no key adds
  a function there, from the open project and the view to its commands. The tour's steps are in
  `commands/tour.ts`, and each points at a `Tour.Target` the page puts round its part.
- **The canvas's places.** Other parts of Studio add to the canvas through lists in
  `canvas/`. `layers.ts` holds what is drawn over the frames, such as notes and arrows: each layer
  fills the canvas, outside its zoom, and is handed the zoom, the canvas's origin, every frame's
  box and the boxes of a live frame's elements, all in canvas units, so it draws a canvas point at
  `origin + point × zoom` itself. It lets presses on its empty space through to the canvas.
  `inspectors.ts` holds the inspector for each kind of thing selected on the canvas, a frame, a
  group, a note and an arrow, and the sections drawn under it. `frame-actions.ts` holds the
  actions a frame's menu and inspector offer, and `commands.ts` the canvas's keys. The canvas's
  selection is the view's `canvasSelection`, a list of lasting ids of any kind; `run.ts` lets any
  part say something to a screen reader on the canvas or bring boxes into view.
- **Its tests.** The render tests of the page and of the harness pieces run in the `docs` browser
  project ([verification.md](verification.md#test-projects)): a `.test.tsx` in Studio's folders
  runs in Chromium, and a `.test.ts` runs in `logic`.
