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

/** Things to ask for once the app is running, in the reader's own words. */
export const NEXT_ASKS: readonly string[] = [
  'Add a page where people can edit their profile.',
  'Make it feel calmer, with more space and softer corners.',
  'Use our brand colour for buttons and links. (Paste its hex code here.)',
  "Make a design system of our own, with our brand's fonts and colours.",
  'Show me how it looks on a phone, and in dark mode.',
  'Fill it with realistic example data.',
]
