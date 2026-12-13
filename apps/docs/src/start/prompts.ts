/**
 * The prompt a newcomer pastes into an agent app to start, and what to ask once the app runs.
 * The home page's Get started section and the Get started page both read them, so the two never
 * show different words.
 *
 * The prompt is the same for everyone. It asks the agent to find out what to make first, and how
 * it should look, so a reader pastes it as it is. Then it names the steps: start an app with the
 * published `init`, which needs no token, with a name and a brief from the reader's answers, so
 * `init` writes a system and a palette of the app's own and asks no questions; read the AGENTS.md
 * it writes, correct the system and palette where the brief was read wrong before the first
 * screen, because a house look is the same for every app; build from the members, check the work
 * and open the app. `--template app` starts from a frame with navigation
 * and a light and dark switch, so the first thing the reader sees already has a look they can
 * change, and the prompt asks the agent to keep that switch.
 *
 * The checks are the app's own scripts. `validate` runs only the red rules, so a prop a member
 * does not take passes it and fails the typecheck, and `render` draws a spec, not a screen
 * written in code. So the prompt names the typecheck, the lint and the build, and asks the agent
 * to look at each screen where it can open a browser.
 *
 * The move prompt is for a reader whose app exists. It has the agent read the app's design, add
 * Polymorph, write a system and a palette of the app's own, and move one screen. It asks for a
 * stop after each step, because each one changes what the reader sees. It says what the reader
 * wants and leaves the method to the setup skill's reference for an app that moves a screen at a
 * time (`packages/cli/src/skills/setup-moved.ts`): the list of moved files the red rules hold,
 * the base styles beside the app's own, the old navigation around a moved page, and one light
 * and dark choice. The reader's own asks stay in the prompt: the same words on the moved screen,
 * and every other screen as it was, compared with what the agent kept before it changed anything.
 */

import { TOOLS } from '../reference/install'

export const START_PROMPT = `I want to build an app with Polymorph, the UI library at github.com/metamorph-labs/polymorph.

First, ask me a few short questions about what to make: who it's for, what they do in it, and how it should look and feel (its colours, its fonts, its mood).

Then:
1. Make sure Node.js 24 or later is installed. If it isn't, install it for me or tell me how.
2. Pick a short name for the app, and write a brief of a few words from my answers: who it's for, its colours, its fonts and its mood. In this folder, run: ${TOOLS} init my-app --template app --name <the name> --brief "<the brief>"
3. That gives the app a look of its own. Read my-app/AGENTS.md and follow it. Before the first screen, open the app's system and palette files, and change anything that doesn't match what I told you, so the app doesn't look like every other app made with Polymorph. Build every screen from Polymorph's components, and keep the light and dark switch the app starts with.
4. Before you show me anything, run npm run typecheck, npm run lint and npm run build in my-app, and fix everything they report.
5. Start the app and open it so I can see it. If you can open it in a browser yourself, first look at each screen at a phone's width and a desktop's, and fix anything that is empty, cut off or crowded.

I'm not a developer, so explain what you do in plain words, and suggest what I could ask for next.`

export const MOVE_PROMPT = `I want to move this app to Polymorph, the UI library at github.com/metamorph-labs/polymorph. It should still look and feel like our product afterwards, so make a design system of our own in Polymorph from the design the app has now.

Work in three steps, and stop after each one so I can look.

1. Study the design this app has now. Read its styles, its theme or Tailwind config and its components, and open the running app if you can. Note its colours, its fonts and text sizes, how round its corners are, how tight or airy its spacing is, its borders and shadows, how things move, and whether it has a dark mode. Keep a picture or the measurements of each screen as it is now, to compare against later. Show me a short summary.
2. Add Polymorph and make our design system. Run ${TOOLS} agents in this folder, then read the AGENTS.md it writes. Follow its polymorph-setup skill for an app that moves a screen at a time, and its polymorph-theme skill to write a system and a palette of our own, named after our product, from what you found in step 1. Don't settle for one of Polymorph's ready-made looks. Match our values as closely as the theme allows. If a theme check refuses one, change only that value, by the least that passes. Show me the new theme beside the old look, with a list of everything that differs and why.
3. Move one screen. Suggest a small one that has buttons, text and a form or a list, and rebuild it from Polymorph's components. It should do everything it did before, with the same words on it. Every other screen must look and work exactly as it did: compare them with what you kept in step 1.

Before you show me the moved screen, run the app's typecheck, lint and build, and fix everything they report. If you can open a browser yourself, compare the old screen and the new one at a phone's width and a desktop's. Tell me about anything that looks or behaves differently.

Then list the screens that are left, in the order you'd move them, and wait for me to say go. Don't remove old styles or components until nothing uses them.

Explain what you do in plain words.`

/** Things to ask for once the first screen has moved, in the reader's own words. */
export const MOVE_ASKS: readonly string[] = [
  'Go. Move the next screen.',
  'The buttons look a little off. Show me the old one and the new one side by side.',
  'Move the navigation too, now that most screens are done.',
  'Everything has moved. Remove the old styles and components nothing uses.',
  'Add a dark mode. We never had one.',
]

/** Things to ask for once the app is running, in the reader's own words. */
export const NEXT_ASKS: readonly string[] = [
  'Add a page where people can edit their profile.',
  'Make it feel calmer, with more space and softer corners.',
  'Use our brand colour for buttons and links. (Paste its hex code here.)',
  'Make it bolder: heavier outlines, rounder type and livelier motion.',
  'Show me how it looks on a phone, and in dark mode.',
  'Fill it with realistic example data.',
]
