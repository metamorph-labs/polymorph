# Studio

Studio is where you make your product's own design system and design your screens with it. It runs
in your browser at `/studio`. You need no account, and your work stays on your computer. Studio is
in beta.

Building with it, or changing it? [How Studio works](studio-internals.md) has the technical detail.

## Start a project

Choose **New project**, type your product's name and pick a starting point.

- **Sample screens** gives you ready-made screens to explore and restyle.
- **Empty project** lets you pick a style and add your own screens.

## Save your work

| Browser | How it saves |
| --- | --- |
| Chrome and Edge | To a folder you choose, as you work. |
| Safari and Firefox | As one file you download with **Save** and open again later. |

Every browser also keeps your latest changes, so closing the tab loses nothing. The top bar shows
where your project is saved. **Download a copy**, in the project menu, gives you one file to share.

## Set your style

Open **System** in the Design panel.

- **Look** sets your brand colour, corners, spacing and type. If your exact brand colour would be
  hard to read, Studio uses the nearest shade that works and tells you.
- **Describe** turns words such as "calm" or "editorial" into three looks to pick from.
- **Tokens** lists every value in the system. Change one for finer control.
- **Assets** holds your fonts, icons and images.

**Advanced**, at the end of Look, has the rest. Every screen updates as you change something. The
panel tells you if any text gets hard to read.

**Components** in the top bar shows every component in your style, in light and dark.

## Build a screen

Choose **New screen** and start from a layout or an empty page. Then:

- **Add** components from the Design panel. Drag one onto the screen, or click it to place it.
- **Drop** it where a line or box appears. Those are the places that work. Elsewhere, Studio says
  why not.
- **Edit** the selected element in the Inspector. Double-click text to change it on the screen.
- **Move** things by dragging them on the screen or in Layers.

To design an empty, loading or error version, add a **state** and choose what shows in it. To fill
a list or a table, add **data** and repeat an element for each item.

### Change one thing, or everything

If a change doesn't fit your system, Studio asks where to apply it.

- **Only this one** changes this element and nothing else. It's listed as a one-off.
- **Update the system** changes every component of that kind.

### Reuse a part

Select it and choose **Save as block**. Edit a block once and every copy updates. **Detach** turns
one copy back into plain elements.

## Use the canvas

The canvas shows your screens side by side. Zoom out to see everything, and double-click a frame
to open its screen.

**Compare with** adds the same screen on a phone, in dark mode, or in another state or system. You
can also add notes and labels, group frames, and save them as a picture or a PDF.

## Link screens and play them

Select a button, link, row or card and choose a screen under **On click**. An arrow appears on the
canvas. **Play** then lets you click through the screens as a person would.

## Check how others see it

**Preview as**, above a screen, shows it with colour blindness, larger text, reduced motion, high
contrast, longer words, Thai or right to left. It never changes your design. With larger text or
longer words, Studio also lists any text that no longer fits.

## Comment

Press **C** to comment on what's selected. Comments are saved in the project, so anyone you send it
to can read and answer them.

## Go back

**Undo** reverses any change. **History** lists your changes and lets you save a version by name, to
open or compare later.

## Hand off to developers

**Handoff** has three tabs.

- **Code** gives you each screen in the framework your developers use, on the web, iOS or Android.
  It also has a prompt for their coding agent.
- **Checks** lists what to look at first: errors, hard-to-read text, one-offs, missing data and
  screens nothing links to.
- **Guide** makes a page about your design system to share.

To send only the system, choose **Export design system** in the project menu.

## Connect an agent

Claude Code, Codex or another agent can work in your open project while you watch.

1. Choose **Connect an agent** in the top bar and send your agent the message it shows.
2. Paste the code your agent gives you.
3. Keep the small window open while it works.

What the agent changes shows in History, and you can undo it.

## Use the keyboard

Everything works from the keyboard, dragging included. Press **?** to see the shortcuts, or
**Command or Control with K** to search for any command.
