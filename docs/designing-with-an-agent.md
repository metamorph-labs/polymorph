# Designing with an agent

This guide is for designers who want to build a working interface with an AI coding agent and
Polymorph. You do not need to read or write code. The agent writes it. You describe the screens,
look at what the agent builds and ask for changes in your own words.

Polymorph decides every colour, size, font, shadow and animation from a few design decisions, and
lint rules stop the agent from deciding them on a screen. So every screen the agent builds follows
one design system, and a change to the look changes every screen at once.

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
3. builds the screens you asked for, and checks each one;
4. starts the app and opens it.

The app starts with navigation, a list page and a settings page with a light and dark switch. The
agent changes them into your screens.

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

## Change the look

A look is three decisions:

| Decision | What it sets |
| --- | --- |
| System | the shape of the interface: corners, spacing, type, depth, density and motion |
| Palette | the colours |
| Mode | light or dark |

Ask for a look in words, such as "calmer, with more space and softer corners" or "dense, for
people who use it all day". The agent turns the words into a system and a palette and checks them
against the theme's rules, which include contrast. Give it a brand colour as a hex value, such as
`#2E6B5E`, and it keeps that exact colour for the primary button.

To start from a ready-made look, open the [Systems](/systems) page, pick a system and a palette
there, and ask the agent for them by name: "Use the Pebble system with the Azure palette."

The agent changes the theme, not the screens. Every screen takes the new look, and you never
restyle a screen by hand. [theming.md](theming.md) explains the decisions in full.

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

- [theming.md](theming.md): how a system and a palette are made, and how to make your own.
- The [Systems](/systems) page: every ready-made look on real components.
- The [Components](/components) page: what the agent can build with.
