import { apply, play, type Ref } from '../logic/engine/events'
import { scriptFor } from '../logic/engine/library'
import { addPrompt, addReply, askFor } from '../logic/engine/turns'
import { showBranch } from '../logic/tree'
import { SOURCE_TEXTS } from './sources'
import type {
  Account,
  Conversation,
  Decision,
  Person,
  Preferences,
  Project,
  Seed,
  Source,
  Workspace,
} from './types'

/**
 * The seeded workspace, resolved against the current instant so that "three days ago" stays true.
 * The conversations are not written out. Each is a list of prompts, played through the same
 * scripts a live answer uses, so the seed and a live answer cannot disagree.
 */

export const PEOPLE: Person[] = [
  { id: 'imani', name: 'Imani Okafor', role: 'Research lead' },
  { id: 'rafael', name: 'Rafael Bianchi', role: 'Data analyst' },
  { id: 'noor', name: 'Noor Haddad', role: 'Operations, joined this month' },
]

export const DEFAULT_PREFERENCES: Preferences = {
  tone: 'plain',
  length: 'standard',
  showReasoning: true,
  instructions: '',
  density: 'system',
}

const ACCOUNTS: Account[] = [
  { personId: 'imani', preferences: DEFAULT_PREFERENCES },
  {
    personId: 'rafael',
    preferences: {
      ...DEFAULT_PREFERENCES,
      tone: 'formal',
      length: 'thorough',
      instructions: 'Give every number with the source it comes from. Use British spelling.',
    },
  },
  { personId: 'noor', preferences: { ...DEFAULT_PREFERENCES, tone: 'warm', length: 'brief' } },
]

const MINUTE = 60_000
const DAY = 86_400_000

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

/** A month and a year, some months before an instant: "March 2026". */
export function monthBefore(now: string, months: number): string {
  const date = new Date(now)
  date.setUTCDate(1)
  date.setUTCMonth(date.getUTCMonth() - months)
  return `${MONTHS[date.getUTCMonth()] ?? ''} ${date.getUTCFullYear()}`
}

interface TurnSeed {
  say: string
  /** The answer to the approval the turn asks for. */
  decision?: Decision
  feedback?: 'helpful' | 'unhelpful'
  /** The prompt is a change to the artifact the conversation wrote last. */
  change?: boolean
  /** The reply fails part of the way through. */
  fails?: boolean
  /** Another answer to the prompt before, beside the first. */
  again?: boolean
  /** The prompt is an edit of an earlier one, by its place, and starts a branch beside it. */
  edits?: number
}

interface ConversationSeed {
  id: string
  projectId: string
  title: string
  /** How many days before now it began, and at what hour of that day. */
  daysAgo: number
  hour: number
  pinned?: boolean
  archivedDaysAgo?: number
  turns: TurnSeed[]
}

const REVIEW_QUESTIONS = [
  'How many riders were surveyed, and where?',
  'What share of riders are travelling for work?',
  'How long is the average wait?',
  'What did women say about waiting at stops?',
  'Which change would make riders ride more?',
  'How do night riders pay?',
  'When does the late shift end at the hospital?',
  'Where does the nurse wait instead?',
  'How many boardings does the N4 carry on a weeknight?',
  'What happens to boardings after two in the morning?',
  'Which stop is the busiest?',
  'Are weekends different from weeknights?',
  'How much of the fare income is cash?',
  'What does a flat fare cost the council?',
  'What does the nightly cap cost?',
  'How many stops have no working light?',
  'What does a solar column cost?',
  'What happened to ridership in Corran?',
  'What did the new routes in Corran cost per trip?',
  'What makes the driver late?',
  'What does the driver think of a flat fare?',
]

const CONVERSATIONS: ConversationSeed[] = [
  {
    id: 'council-brief',
    projectId: 'night-buses',
    title: 'Brief for the council',
    daysAgo: 6,
    hour: 10,
    pinned: true,
    turns: [
      { say: 'Draft a brief for the council from these sources', feedback: 'helpful' },
      { say: 'Make it shorter', change: true },
      { say: 'Add the open questions at the end', change: true },
      { say: 'Send a summary to the transport committee', decision: 'approved' },
    ],
  },
  {
    id: 'what-riders-want',
    projectId: 'night-buses',
    title: 'What riders want most',
    daysAgo: 24,
    hour: 14,
    turns: [
      { say: 'What do the sources say riders want most?', feedback: 'helpful' },
      { say: 'What did the nurse say about the bus after her shift?' },
      { say: 'How much would lighting the dark stops cost?' },
    ],
  },
  {
    id: 'fare-options',
    projectId: 'night-buses',
    title: 'Fare options side by side',
    daysAgo: 17,
    hour: 9,
    turns: [
      { say: 'Compare the three fare options in a table' },
      { say: 'Sort it by cost a year', change: true },
      { say: 'Chart boardings by hour of the night', decision: 'approved' },
      { say: 'Switch it to lines', change: true },
    ],
  },
  {
    id: 'headway-script',
    projectId: 'night-buses',
    title: 'A script for timetable gaps',
    daysAgo: 12,
    hour: 16,
    turns: [
      { say: 'Write a script that finds the long gaps in the timetable' },
      { say: 'Add a test', change: true },
      { say: 'Fetch the latest timetable from https://tideway-transit.example/night' },
    ],
  },
  {
    id: 'intercept-survey',
    projectId: 'night-buses',
    title: 'Intercept survey for the stops',
    daysAgo: 3,
    hour: 11,
    turns: [
      { say: 'Draw a short survey form an interviewer could use at a stop' },
      { say: 'Add a consent checkbox', change: true },
    ],
  },
  {
    id: 'evidence-review',
    projectId: 'night-buses',
    title: 'Evidence review, question by question',
    daysAgo: 31,
    hour: 13,
    turns: REVIEW_QUESTIONS.map((say) => ({ say })),
  },
  {
    id: 'which-liner',
    projectId: 'cold-chain',
    title: 'Which liner should we switch to?',
    daysAgo: 9,
    hour: 15,
    pinned: true,
    turns: [
      { say: 'Which liner should we switch to, and why?', feedback: 'helpful' },
      { say: 'Put the three liners side by side in a table' },
      { say: 'Chart hours under 5 °C for each liner', decision: 'denied' },
      { say: 'What does the food safety memo require before we ship?' },
    ],
  },
  {
    id: 'decision-memo',
    projectId: 'cold-chain',
    title: 'Decision memo for the switch',
    daysAgo: 5,
    hour: 10,
    turns: [
      { say: 'Draft a memo on the liner' },
      { say: 'Draft a decision memo for the packaging switch', edits: 0 },
      { say: 'Add a short summary at the top', change: true },
    ],
  },
  {
    id: 'logger-script',
    projectId: 'cold-chain',
    title: 'Script for the logger export',
    daysAgo: 15,
    hour: 17,
    archivedDaysAgo: 8,
    turns: [{ say: 'Write a script that reports hours under the limit for each box' }],
  },
  {
    id: 'arrival-check',
    projectId: 'cold-chain',
    title: 'Arrival check form and the liner chart',
    daysAgo: 2,
    hour: 9,
    turns: [
      { say: 'Draw a checklist form for when a box is opened' },
      { say: 'Chart hours under 5 °C for each liner', decision: 'approved' },
    ],
  },
  {
    id: 'drop-off',
    projectId: 'onboarding',
    title: 'Where new users drop off',
    daysAgo: 4,
    hour: 14,
    pinned: true,
    turns: [
      { say: 'Where do new users drop off, and why?' },
      { say: 'Chart the sign-up funnel', decision: 'approved' },
      { say: 'Draft a one-page plan to fix the first session' },
      { say: 'What did participant 4 do on day four?', fails: true },
    ],
  },
  {
    id: 'rivals',
    projectId: 'onboarding',
    title: 'Our setup against the rivals',
    daysAgo: 1,
    hour: 11,
    turns: [
      { say: 'Compare our setup with the three rivals', feedback: 'helpful' },
      { say: 'How do the rivals ask about tax?' },
      { say: '', again: true },
      { say: 'Write the SQL for the first-session rate' },
      { say: 'Draw the first screen of the new flow as a form' },
    ],
  },
]

function buildConversation(workspace: Workspace, seed: ConversationSeed, now: number): Workspace {
  const dayStart = now - seed.daysAgo * DAY
  const start = new Date(dayStart)
  start.setUTCHours(seed.hour, 12, 0, 0)
  // A conversation of today is never in the future.
  const began = Math.min(start.getTime(), now - 2 * seed.turns.length * MINUTE - 5 * MINUTE)
  const opened = new Date(began).toISOString()

  const conversation: Conversation = {
    id: seed.id,
    projectId: seed.projectId,
    title: seed.title,
    createdAt: opened,
    updatedAt: opened,
    pinned: seed.pinned === true,
    archivedAt:
      seed.archivedDaysAgo === undefined
        ? null
        : new Date(now - seed.archivedDaysAgo * DAY).toISOString(),
    messages: [],
    leafId: null,
  }
  let next: Workspace = { ...workspace, conversations: [...workspace.conversations, conversation] }

  const promptIds: string[] = []
  const promptParents: (string | null)[] = []
  let lastReply: string | null = null
  let lastPrompt: string | null = null
  let lastArtifact: string | undefined

  seed.turns.forEach((turn, index) => {
    const at = new Date(began + index * 2 * MINUTE).toISOString()
    const replyId = `${seed.id}-r${index}`
    if (turn.again === true && lastPrompt !== null) {
      next = addReply(next, seed.id, lastPrompt, replyId, at)
    } else {
      const userId = `${seed.id}-u${index}`
      const parentId = turn.edits === undefined ? lastReply : (promptParents[turn.edits] ?? null)
      next = addPrompt(next, {
        conversationId: seed.id,
        parentId,
        text: turn.say,
        attachments: [],
        at,
        userId,
        replyId,
        ...(turn.change === true && lastArtifact !== undefined
          ? { about: { artifactId: lastArtifact, change: true } }
          : {}),
      })
      promptIds.push(userId)
      promptParents.push(parentId)
      lastPrompt = userId
    }
    const ref: Ref = { conversationId: seed.id, messageId: replyId }
    const ask = askFor(next, seed.id, replyId, DEFAULT_PREFERENCES)
    if (ask === null) return
    const script = scriptFor(ask)
    if (turn.fails === true) {
      const half = script.steps.slice(0, Math.floor(script.steps.length * 0.55))
      for (const { event } of half) next = apply(next, ref, event, at)
      next = apply(next, ref, { type: 'fail' }, at)
    } else {
      next = play(next, ref, script, at, turn.decision ?? 'approved')
    }
    const made = next.conversations
      .find(({ id }) => id === seed.id)
      ?.messages.find(({ id }) => id === replyId)
    const part = made?.parts.find((held) => held.type === 'artifact')
    if (part?.type === 'artifact') lastArtifact = part.artifactId
    if (turn.feedback !== undefined) {
      const feedback = turn.feedback
      next = {
        ...next,
        conversations: next.conversations.map((held) =>
          held.id !== seed.id
            ? held
            : {
                ...held,
                messages: held.messages.map((message) =>
                  message.id === replyId ? { ...message, feedback } : message,
                ),
              },
        ),
      }
    }
    lastReply = replyId
  })

  // The seeded title stands, and the branch read is the one written last.
  return {
    ...next,
    conversations: next.conversations.map((held) =>
      held.id !== seed.id
        ? held
        : { ...showBranch(held, lastReply ?? held.leafId ?? ''), title: seed.title },
    ),
  }
}

/** The projects, resolved against an instant. */
function projects(now: number): Project[] {
  const at = (days: number) => new Date(now - days * DAY).toISOString()
  return [
    {
      id: 'night-buses',
      name: 'Night buses after midnight',
      summary:
        'Who rides the night buses in Marlowe Quay, what stops them riding more, and what the council should fund first.',
      icon: 'location',
      createdAt: at(46),
    },
    {
      id: 'cold-chain',
      name: 'Cold-chain packaging trial',
      summary:
        'Whether Saltmarsh Kitchen can replace its polystyrene boxes without more food arriving warm.',
      icon: 'delivery',
      createdAt: at(23),
    },
    {
      id: 'onboarding',
      name: 'Onboarding drop-off',
      summary:
        'Why four in five people who sign up for Brassline never send an invoice, and what to change first.',
      icon: 'user',
      createdAt: at(11),
    },
  ]
}

function sources(now: string): Source[] {
  const base = new Date(now).getTime()
  return SOURCE_TEXTS.map((text) => ({
    id: text.id,
    projectId: text.projectId,
    title: text.title,
    kind: text.kind,
    author: text.author,
    published: monthBefore(now, text.monthsOld),
    origin: text.origin,
    addedAt: new Date(base - text.addedDaysAgo * DAY).toISOString(),
    paragraphs: text.paragraphs,
    ...(text.fails === true ? { fails: true } : {}),
  }))
}

/** The seeded workspace at an instant. */
export function buildSeed(now: string): Seed {
  const instant = new Date(now).getTime()
  let workspace: Workspace = {
    projects: projects(instant),
    sources: sources(now),
    artifacts: [],
    conversations: [],
  }
  for (const seed of CONVERSATIONS) workspace = buildConversation(workspace, seed, instant)
  return { ...workspace, people: PEOPLE, accounts: ACCOUNTS }
}
