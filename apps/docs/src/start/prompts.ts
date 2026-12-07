/**
 * The prompts a newcomer pastes into an agent app, by who they are. The home page's Get started
 * section and the Get started page both read them, so the two never show different words.
 *
 * Each prompt is one line that says what to make, then the same steps: start an app with the
 * published tools, read the AGENTS.md they write, build from the members, check the work and show
 * the app. The steps name the published `init`, which needs no token and asks no questions, so an
 * agent can run it unattended. `--template app` starts from a frame with navigation and a light
 * and dark switch, so the first thing the reader sees already has a look they can change.
 */

import { TOOLS } from '../reference/install'

export interface Role {
  value: string
  /** The tab's name. */
  label: string
  /** What a person in this role usually makes with an agent, in a sentence. */
  pitch: string
  /** The first line of the prompt: what to make. A reader changes it to their own idea. */
  idea: string
}

export const ROLES: readonly Role[] = [
  {
    value: 'designer',
    label: 'Designer',
    pitch:
      'Turn an idea into a working prototype that looks finished, then change its look in plain words.',
    idea: 'Build a booking app for a yoga studio: a week of classes, a page for each class, and a sign-up form.',
  },
  {
    value: 'product',
    label: 'Product manager',
    pitch:
      'Make a clickable prototype of a feature, so people can try it before anyone writes a spec.',
    idea: 'Build a prototype of a team inbox where support requests arrive, can be assigned to a person and marked as done.',
  },
  {
    value: 'business',
    label: 'Business',
    pitch:
      'Build the internal tool you keep wishing for: a tracker, a dashboard or a simple admin screen.',
    idea: 'Build a tracker for our customer orders: a table I can search and filter, a page for each order, and a dashboard of this month’s totals.',
  },
  {
    value: 'founder',
    label: 'Founder',
    pitch: 'Get the first version of your product in front of people, on the web and on phones.',
    idea: 'Build the first version of a client portal for a small accounting firm: clients sign in, see their documents and send a message.',
  },
]

/** The steps every prompt shares, after its first line. */
export const PROMPT_STEPS = `Use Polymorph, the design system at github.com/metamorph-labs/polymorph:

1. Make sure Node.js 24 or later is installed. If it isn't, install it for me or tell me how.
2. In this folder, run: ${TOOLS} init my-app --template app
3. Read my-app/AGENTS.md and follow it. Build every screen from Polymorph's components, and check each one with its validate and render tools.
4. Start the app and open it so I can see it.

I'm not a developer, so explain what you do in plain words, and suggest what I could ask for next.`

/** The whole prompt for a role. */
export function promptFor(role: Role): string {
  return `${role.idea}\n\n${PROMPT_STEPS}`
}

/** Things to ask for once the app is running, in the reader's own words. */
export const NEXT_ASKS: readonly string[] = [
  'Add a page where people can edit their profile.',
  'Make it feel calmer, with more space and softer corners.',
  'Use our brand colour for buttons and links. (Paste its hex code here.)',
  'Try the Pebble look with the Azure palette.',
  'Show me how it looks on a phone, and in dark mode.',
  'Fill it with realistic example data.',
]
