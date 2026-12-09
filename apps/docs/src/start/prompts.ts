/**
 * The prompt a newcomer pastes into an agent app to start, and what to ask once the app runs.
 * The home page's Get started section and the Get started page both read them, so the two never
 * show different words.
 *
 * The prompt is the same for everyone. It asks the agent to find out what to make first, so a
 * reader pastes it as it is. Then it names the steps: start an app with the published `init`,
 * which needs no token and asks no questions, read the AGENTS.md it writes, build from the
 * members, check the work and open the app. `--template app` starts from a frame with navigation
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
 * stop after each step, because each one changes what the reader sees. Each sentence under
 * "While the app is partly moved", and each condition on the moved screen, names a fault an
 * agent given only the prompt meets in an app that is partly moved, or a choice it has to guess:
 * lint rules that read the screens not moved yet, a page padded twice inside the old navigation,
 * a mode switch that changes only the old screens, and two sets of styles that change an old
 * screen once a moved one has loaded. `agents` names the framework because,
 * in an app with no Polymorph yet, it writes its texts for React when none is given.
 */

import { TOOLS } from '../reference/install'

export const START_PROMPT = `I want to build an app with Polymorph, the UI library at github.com/metamorph-labs/polymorph.

First, ask me a few short questions about what to make: who it's for, and what they do in it.

Then:
1. Make sure Node.js 24 or later is installed. If it isn't, install it for me or tell me how.
2. In this folder, run: ${TOOLS} init my-app --template app
3. Read my-app/AGENTS.md and follow it. Build every screen from Polymorph's components, and keep the light and dark switch the app starts with.
4. Before you show me anything, run npm run typecheck, npm run lint and npm run build in my-app, and fix everything they report.
5. Start the app and open it so I can see it. If you can open it in a browser yourself, first look at each screen at a phone's width and a desktop's, and fix anything that is empty, cut off or crowded.

I'm not a developer, so explain what you do in plain words, and suggest what I could ask for next.`

export const MOVE_PROMPT = `I want to move this app to Polymorph, the UI library at github.com/metamorph-labs/polymorph. It should still look and feel like our product afterwards, so make a design system of our own in Polymorph from the design the app has now.

Work in three steps, and stop after each one so I can look.

1. Study the design this app has now. Read its styles, its theme or Tailwind config and its components, and open the running app if you can. Note its colours, its fonts and text sizes, how round its corners are, how tight or airy its spacing is, its borders and shadows, how things move, and whether it has a dark mode. Keep a picture or the measurements of each screen as it is now, to compare against later. Show me a short summary.
2. Add Polymorph and make our design system. Run ${TOOLS} agents --framework and this app's framework (react, vue, svelte, solid or angular) in this folder. Then follow the polymorph-setup skill it writes, for an app that already exists, and the polymorph-theme skill to write a system and a palette of our own, named after our product, from what you found in step 1. Don't settle for one of Polymorph's ready-made looks. Match our values as closely as the theme allows. If a theme check refuses one, change only that value, by the least that passes. Show me the new theme beside the old look, with a list of everything that differs and why.
3. Move one screen. Suggest a small one that has buttons, text and a form or a list, and rebuild it from Polymorph's components. It should do everything it did before, with the same words on it. Keep the app's navigation around it as it is for now, and make sure the page's padding isn't doubled inside it. If the app has a light and dark switch, make it change the new screen too.

While the app is partly moved:
- Turn Polymorph's lint rules on only for the files you have moved, and keep a list of them that grows.
- Every other screen must look and work exactly as it did. Check them again after opening the moved screen, because two sets of styles now share the page.
- Don't remove old styles or components until nothing uses them.

Before you show me the moved screen, run the app's typecheck, lint and build, and fix everything they report. If you can open a browser yourself, compare the old screen and the new one at a phone's width and a desktop's. Tell me about anything that looks or behaves differently.

Then list the screens that are left, in the order you'd move them, and wait for me to say go.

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
  "Make a design system of our own, with our brand's fonts and colours.",
  'Show me how it looks on a phone, and in dark mode.',
  'Fill it with realistic example data.',
]
