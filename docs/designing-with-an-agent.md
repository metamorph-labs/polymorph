# Designing with an agent

This guide is for designers who want to build a working interface with an AI coding agent and
Polymorph. You do not need to read or write code. The agent writes it. You describe the screens,
look at what the agent builds and ask for changes in your own words.

The design decisions are yours. You make a few of them, such as the corners, the spacing, the
type and the colours, and Polymorph turns them into every colour, size, font, shadow and animation
in the app. Lint rules stop the agent from deciding any of these on a single screen. So every
screen the agent builds follows your design system, and a change to a decision changes every
screen at once.

You can make a design system that is entirely your own, or start from one of Polymorph's
ready-made ones and change it as far as you like.

## What you need

- An agent app that works on your computer: Claude, Cursor (now called Grok Build), ChatGPT's
  Codex or GitHub Copilot.
  The [Get started](/start) page has the steps for each.
- Node.js 24 or later. The prompt below asks the agent to check for it and install it if it is
  missing.
- About fifteen minutes for the first app.

## Start an app

Follow the [Get started](/start) page: add Polymorph to your agent app with its setup prompt, then
paste the start prompt. The agent asks a few questions about what you want to make. Then it:

1. runs `polymorph init`, which writes a new app with Polymorph's components, a theme, the lint
   rules and the instructions an agent reads (`AGENTS.md`);
2. installs what the app needs, which takes about a minute;
3. builds the screens you asked for;
4. runs the app's own checks, its typecheck, its lint rules and its build, and fixes what they
   report;
5. starts the app and opens it. Where the agent app has a browser of its own, such as Claude's
   desktop app, the prompt asks the agent to look at each screen at a phone's width and a
   desktop's first.

The app starts with navigation, a list page and a settings page with a light and dark switch. The
agent changes them into your screens and keeps the switch.

Most agent apps ask before the agent runs a command. Allow the ones that set up and start the
app, such as `npx` and `npm`.

## Describe a screen

Ask for one screen at a time, and look at each before you ask for the next. Say three things:

- who uses the screen;
- what they do there;
- what the screen shows.

For example: "A page for a studio manager to see today's classes. Each class shows its time, its
teacher and how many people booked it. The manager can cancel a class, and must confirm before it
is cancelled."

You do not need the components' names. If you know them, use them: "Show the bookings in a
DataTable with a FilterBar above it." The [Components](/components) page lists every component,
with its states.

## Make your design system

Your app's design system is yours. The agent writes your decisions into two short files in your
app, a system and a palette, and every component draws itself from them. Nothing in Polymorph's
repository changes, and no other app shares your system.

These are the decisions you make:

| Decision | Your choices |
| --- | --- |
| Corners | sharp, crisp, soft or round |
| Surfaces | flat, separated by borders, raised with shadows, or glass |
| Spacing | compact, standard or comfortable |
| Edges | soft, standard or stark contrast between a surface and the page |
| Type | a character (grotesque, humanist, mono or editorial); a font for body text, headings, large titles and code, from any family on [Fontsource](https://fontsource.org), which includes Google Fonts; a body text size from 12 to 20 pixels |
| Colour | the accent hue and how strong it is; neutral or tinted surfaces; the exact brand colours of the primary button and the focus ring |
| Motion | none, subtle, standard or expressive |
| Decoration | none, minimal, a grain or a grid |

One palette gives both light and dark mode, so you do not design dark mode separately. You can
still state exact colours for dark mode where the brand has them.

### Describe it

Start from what you already have. For example:

- "Make a design system of our own for this app: calm and editorial, a serif for headings, soft
  corners, plenty of space, and our green, `#2E6B5E`, on the primary button."
- "Here is a screenshot of our website. Make a design system that matches it."
- "Here are our brand guidelines. Use their fonts and colours."

You can also describe a feeling, such as "calmer, with more space and softer corners" or "dense,
for people who use it all day", and the agent turns the words into decisions.

### Or start from a ready-made one

The [Systems](/systems) page shows Polymorph's ready-made systems and palettes on real components.
Pick one there and ask the agent for it by name: "Use the Pebble system with the Azure palette."
It is a starting point, not a limit. Change any decision afterwards: "Keep Pebble, but make the
corners sharper and use our green."

### Change it at any time

Change one decision at a time, and look at the app after each: "Make the corners sharper and keep
everything else." "Try a humanist font for the body text." The agent changes the design system,
not the screens. Every screen takes the change, and you never restyle a screen by hand.

### What the agent checks

The agent checks your design system against the same rules every ready-made one passes. Text and
controls must be readable in light and in dark mode, the focus ring must be visible, and the type
sizes must stay in order. When a choice breaks a rule, the check names the rule and the measured
value, for example a brand green too light for white text on a button. The agent then changes the
nearest decision until the check passes, and tells you what it changed. A design system that fails
the check does not build, so it never reaches a screen. [theming.md](theming.md) explains every
decision in full.

## Rebuild a design you already have

Attach a screenshot of a mock to the chat and ask: "Rebuild this screen with Polymorph's
components." The agent picks the components nearest to each part of the mock and draws them with
the theme's values, not the mock's pixels. Where the result differs from the mock, the mock
differs from the system. Then decide which to change: the mock, or the theme.

## Check the result

Ask the agent to check what you cannot see from your seat:

- "Show me this screen at a phone's width, and at a desktop's."
- "Show me it in dark mode."
- "Can I reach and use everything with the keyboard alone?"

The agent's `render` tool draws a screen at a phone's width and a desktop's, and reports layout
faults: text cut off, a page that scrolls sideways, a control hidden by another.

## What the agent will not do

The agent does not write a colour, a size or a font into a screen, and it does not make a one-off
button or field. The lint rules stop it. This keeps every screen in the system.

When you want something the components do not do, the agent climbs the
[exception ladder](rules.md#the-exception-ladder). It tries a variant of a component first, then a
denser or a different-toned scope, then a small patch, then a zone of its own, and last a new
component in the system. Ask it which rung it chose, and why.

## Share it

Ask the agent to take screenshots of each screen, or to put the app online with a host you use.
The app is a normal web app: a developer can take it from the folder and carry on.

## Next

- [theming.md](theming.md): every decision in a system and a palette, and the rules a design
  system of your own must pass.
- The [Systems](/systems) page: every ready-made look on real components.
- The [Components](/components) page: what the agent can build with.
