import type { RichTextDocument } from '@polymorph/engine/rich-text'

import { addDays, daysBetween, mondayOf, momentOn } from './dates'
import { NO_FILTERS } from '../logic/issues'
import { STATUS_LABEL } from './labels'
import { bold, code, codeBlock, doc, heading, issueRef, list, mention, para, quote } from './rich'
import { ACCOUNT_IDS, PEOPLE, PROJECT_AGE_DAYS, PROJECTS } from './team'
import { COMMENTS, REPLIES, TITLES, type IssueKind } from './titles'
import type {
  Activity,
  Comment,
  Cycle,
  Data,
  Issue,
  Notification,
  Priority,
  Project,
  Reply,
  Status,
  View,
} from './types'

/**
 * Builds the seeded workspace against one day. The same day gives the same workspace: every
 * choice comes from one seeded generator, so a test names an issue by its key and a reload
 * without stored state shows the same data.
 */

/** A small seeded generator (mulberry32). */
function generator(seed: number) {
  let state = seed
  const next = () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1))
  const pick = <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)] as T
  const weighted = <T>(pairs: readonly (readonly [T, number])[]): T => {
    const total = pairs.reduce((sum, [, weight]) => sum + weight, 0)
    let at = next() * total
    for (const [value, weight] of pairs) {
      at -= weight
      if (at < 0) return value
    }
    return (pairs[pairs.length - 1] as readonly [T, number])[0]
  }
  const shuffle = <T>(items: readonly T[]): T[] => {
    const out = [...items]
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = Math.floor(next() * (i + 1))
      ;[out[i], out[j]] = [out[j] as T, out[i] as T]
    }
    return out
  }
  return { next, int, pick, weighted, shuffle }
}

type Random = ReturnType<typeof generator>

/** The number each project's oldest seeded issue has, so the keys read as a project with a past. */
const FIRST_NUMBER: Record<string, number> = { mobile: 84, platform: 197, web: 131, design: 22 }

/** How far back the seeded issues reach, in days. */
const SPAN_DAYS = 150

const CURRENT_CYCLE = 24

/** The cycles: six finished, the one today is in, and the next. Today is in a cycle's second week. */
export function buildCycles(today: string): Cycle[] {
  const currentStart = addDays(mondayOf(today), -7)
  return [-6, -5, -4, -3, -2, -1, 0, 1].map((offset) => {
    const start = addDays(currentStart, offset * 14)
    const number = CURRENT_CYCLE + offset
    return {
      id: `cycle-${number}`,
      number,
      name: `Cycle ${number}`,
      start,
      end: addDays(start, 13),
    }
  })
}

const cycleOn = (cycles: Cycle[], day: string): Cycle | undefined =>
  cycles.find((cycle) => cycle.start <= day && day <= cycle.end)

const EXTRA_LABELS: Record<IssueKind, readonly (readonly [string | null, number])[]> = {
  bug: [
    [null, 40],
    ['regression', 15],
    ['customer', 20],
    ['accessibility', 10],
    ['performance', 10],
    ['flaky', 5],
  ],
  feature: [
    [null, 45],
    ['customer', 20],
    ['needs-design', 20],
    ['pilot', 15],
  ],
  chore: [
    [null, 40],
    ['tech-debt', 40],
    ['performance', 10],
    ['security', 10],
  ],
  design: [
    [null, 50],
    ['accessibility', 30],
    ['needs-copy', 20],
  ],
  research: [
    [null, 60],
    ['customer', 40],
  ],
}

const BUG_FACTS = [
  'It happens on both platforms.',
  'First seen in the build that went out two weeks ago.',
  'Support has four tickets that mention it.',
  'No data is lost, but the screen has to be reopened.',
  'There is a workaround: restart the app.',
  'It only happens on a slow connection.',
  'The logs show the request succeeding, so the fault is on the client.',
  'It does not happen for accounts created this year.',
  'One of the pilot homes hits it every morning.',
]

const FEATURE_WHY = [
  'This came up in four of the last six installer calls.',
  'It is the most requested change in the feedback form this quarter.',
  'Two partners asked for it before they renew.',
  'People work around it today with a spreadsheet, which tells us it matters.',
  'It removes the most common reason people write to support.',
]

const FEATURE_SCOPE = [
  'The happy path, end to end, behind a flag.',
  'Empty, loading and error states.',
  'Works with the keyboard and a screen reader.',
  'Copy reviewed by Abel.',
  'An event for each step, so we can see where people stop.',
  'A note in the changelog.',
]

function descriptionFor(kind: IssueKind, title: string, random: Random): RichTextDocument {
  switch (kind) {
    case 'bug': {
      const facts = random.shuffle(BUG_FACTS).slice(0, 3)
      return doc(
        para(`${title}.`),
        heading('What we know'),
        list(false, ...facts),
        heading('Done when'),
        list(
          false,
          'The steps in the first comment no longer reproduce it.',
          'A test covers the case.',
        ),
      )
    }
    case 'feature':
      return doc(
        para(random.pick(FEATURE_WHY)),
        heading('Scope'),
        list(false, ...random.shuffle(FEATURE_SCOPE).slice(0, 4)),
        heading('Out of scope'),
        list(false, 'Anything that needs a change to the meter firmware.'),
      )
    case 'chore':
      return doc(
        para(
          'Nobody outside the team will notice this, and it makes the next three changes cheaper.',
        ),
        list(
          false,
          'No change in behaviour.',
          'The old path is deleted, not left behind a flag.',
          'The runbook is updated where it names the old way.',
        ),
      )
    case 'design':
      return doc(
        para('A design task. The file is linked from the project page.'),
        list(
          false,
          'Both modes and the largest text size.',
          'A note on what changes for a screen reader.',
          'Reviewed with an engineer before hand-off.',
        ),
      )
    case 'research':
      return doc(
        para('The output is a one-page note with what we learned and what we will do about it.'),
        list(false, 'Who we talked to or what we measured.', 'Three findings.', 'One decision.'),
      )
  }
}

interface Pin {
  status?: Status
  priority?: Priority
  assigneeId?: string
  daysAgo?: number
  dueIn?: number
  estimate?: number
  flaky?: boolean
  description?: (people: Map<string, string>) => RichTextDocument
  thread?: {
    by: string
    text: string
    mention?: string
    replies?: { by: string; text: string }[]
  }[]
  children?: string[]
}

/** The issues written by hand, found by how their title starts. A visitor is shown these first. */
const PINS: Record<string, Pin> = {
  'Rework onboarding so a household': {
    status: 'in-progress',
    priority: 'high',
    assigneeId: 'tomasz',
    daysAgo: 23,
    dueIn: 6,
    estimate: 8,
    description: (people) =>
      doc(
        para(
          'Four in ten households who download the app do not have their meter yet. Today they reach the pairing step and stop. This lets them finish sign-up, see a sample home, and pair later.',
        ),
        heading('Scope'),
        list(
          false,
          'A "My meter has not arrived" choice on the pairing step.',
          'A sample home with a week of realistic readings, clearly marked as a sample.',
          'A reminder three days later, and a way to pair from Home.',
        ),
        heading('Decisions'),
        para(
          bold('The sample is not editable. '),
          'We tried an editable sample in the prototype and people thought it was their own data.',
        ),
        quote('I just want to see what it does before the engineer comes. — a pilot household'),
        heading('Notes'),
        para(
          'The reminder is sent by the platform. ',
          mention('omar', people.get('omar') ?? ''),
          ' owns that part; the flag is ',
          code('onboarding.pair_later'),
          '.',
        ),
      ),
    thread: [
      {
        by: 'mireille',
        text: 'The sample home is in the design file with all three empty states. The banner copy is a first draft, so say if it reads badly.',
      },
      {
        by: 'tomasz',
        text: 'First two screens are merged behind the flag. The reminder needs the platform change before I can test it end to end.',
        mention: 'omar',
        replies: [
          {
            by: 'omar',
            text: 'The endpoint is on staging since this morning. Same payload as the weekly summary.',
          },
        ],
      },
      {
        by: 'saoirse',
        text: 'Tested the first two screens on the oldest phones in the lab. The button on the pairing step is cut off on the iPhone 12 mini, which already has its own issue.',
      },
    ],
    children: [
      'Shorter copy on the three sign-up screens',
      'Empty state for a home with no readings yet',
      'Retry pairing in place instead of starting over',
      'Explain Bluetooth permission with a short animation',
    ],
  },
  'Intermittent 502 from the readings endpoint': {
    status: 'in-progress',
    priority: 'urgent',
    assigneeId: 'kenji',
    daysAgo: 6,
    dueIn: 1,
    estimate: 5,
    flaky: true,
    description: () =>
      doc(
        para(
          'About one request in three hundred to the readings endpoint returns a 502 when a batch of meters reconnects at once. The app retries, so households see a short delay. Partners using the public API see the error.',
        ),
        heading('What we know'),
        list(
          false,
          'It started after the move to the smaller instance type.',
          'The load balancer reports the target as unhealthy for a few seconds each time.',
          'It follows the top of the hour, when meters upload.',
        ),
        heading('How to see it'),
        codeBlock(
          'for i in $(seq 1 2000); do\n  curl -s -o /dev/null -w "%{http_code}\\n" "$API/v2/readings?limit=1"\ndone | sort | uniq -c',
          'sh',
        ),
      ),
    thread: [
      {
        by: 'kenji',
        text: 'The health check and the upload burst compete for the same connection pool. Raising the pool on staging made it go away for a day of replayed traffic.',
      },
      {
        by: 'ines',
        text: 'Good. Roll it out to one region first and leave it over the weekend before the rest.',
        mention: 'priya',
      },
    ],
  },
  'Compare two households side by side': {
    status: 'in-review',
    priority: 'medium',
    assigneeId: 'jonah',
    daysAgo: 31,
    estimate: 5,
    dueIn: 3,
  },
  'A warning colour that passes contrast': {
    status: 'todo',
    priority: 'high',
    assigneeId: 'hattie',
    daysAgo: 9,
    estimate: 2,
    dueIn: 8,
  },
  'Pairing times out on Android 14': {
    status: 'in-review',
    priority: 'urgent',
    assigneeId: 'daniyar',
    daysAgo: 12,
    estimate: 3,
    dueIn: -1,
    thread: [
      {
        by: 'saoirse',
        text: 'Steps: turn Bluetooth off, open the app, start pairing, turn Bluetooth on when asked. It times out after thirty seconds on every Android 14 phone in the lab.',
      },
      {
        by: 'daniyar',
        text: 'The scan starts before the adapter reports ready. Fix is up for review.',
        mention: 'tomasz',
      },
    ],
  },
  'Scoped API keys that can read one household': {
    status: 'todo',
    priority: 'high',
    assigneeId: 'ines',
    daysAgo: 16,
    estimate: 5,
    dueIn: 10,
    children: [
      'Audit log of every key that read a household',
      'Revoked key still works for up to ten minutes',
    ],
  },
  'Fleet view map with meters that have gone quiet': {
    status: 'in-progress',
    priority: 'medium',
    assigneeId: 'lucia',
    daysAgo: 19,
    estimate: 8,
    children: [
      'Paginate the fleet endpoint on the server',
      'Search in fleet view ignores the meter’s serial number',
    ],
  },
  'Dark mode pass on the history charts': {
    status: 'in-progress',
    priority: 'medium',
    assigneeId: 'mireille',
    daysAgo: 8,
    estimate: 3,
    dueIn: 4,
  },
  'One pattern for every destructive action': {
    status: 'todo',
    priority: 'medium',
    assigneeId: 'mireille',
    daysAgo: 5,
    estimate: 3,
    dueIn: 12,
  },
  'Rotate the signing keys and write down how': {
    status: 'todo',
    priority: 'high',
    assigneeId: 'ines',
    daysAgo: 4,
    estimate: 2,
    dueIn: 2,
  },
}

const pinFor = (title: string): Pin | undefined => {
  const key = Object.keys(PINS).find((start) => title.startsWith(start))
  return key === undefined ? undefined : PINS[key]
}

interface Line {
  kind: IssueKind
  componentId: string
  title: string
}

const linesOf = (projectId: string): Line[] =>
  (TITLES[projectId] ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')
    .map((line) => {
      const [kind = 'chore', componentId = '', ...rest] = line.split('|')
      return { kind: kind as IssueKind, componentId, title: rest.join('|') }
    })

function statusFor(daysAgo: number, random: Random): Status {
  if (daysAgo > 90) {
    return random.weighted([
      ['done', 84],
      ['cancelled', 8],
      ['backlog', 8],
    ])
  }
  if (daysAgo > 45) {
    return random.weighted([
      ['done', 62],
      ['cancelled', 5],
      ['in-review', 6],
      ['in-progress', 7],
      ['todo', 8],
      ['backlog', 12],
    ])
  }
  if (daysAgo > 14) {
    return random.weighted([
      ['done', 30],
      ['cancelled', 3],
      ['in-review', 14],
      ['in-progress', 20],
      ['todo', 20],
      ['backlog', 13],
    ])
  }
  return random.weighted([
    ['done', 6],
    ['in-review', 10],
    ['in-progress', 24],
    ['todo', 30],
    ['backlog', 30],
  ])
}

/** The statuses an issue passes through to reach its own, in order. */
function pathTo(status: Status): Status[] {
  switch (status) {
    case 'backlog':
      return []
    case 'todo':
      return ['todo']
    case 'in-progress':
      return ['todo', 'in-progress']
    case 'in-review':
      return ['todo', 'in-progress', 'in-review']
    case 'done':
      return ['todo', 'in-progress', 'in-review', 'done']
    case 'cancelled':
      return ['todo', 'cancelled']
  }
}

function buildProjectIssues(
  project: Project,
  today: string,
  cycles: Cycle[],
  random: Random,
): Issue[] {
  const names = new Map(PEOPLE.map((person) => [person.id, person.name]))
  const first = FIRST_NUMBER[project.id] ?? 1
  const lines = random.shuffle(linesOf(project.id))
  const workers = project.memberIds.filter((id) => id !== 'abel')
  const current = cycleOn(cycles, today)
  const next = cycles[cycles.length - 1]

  // Oldest first, so a key's number rises with the day the issue was written.
  const ages = lines
    .map((line, index) => {
      const pin = pinFor(line.title)
      const spread = Math.round(SPAN_DAYS * (1 - index / lines.length) ** 1.5)
      return { line, pin, daysAgo: pin?.daysAgo ?? Math.max(1, spread + random.int(-2, 2)) }
    })
    .sort((a, b) => b.daysAgo - a.daysAgo)

  let serial = 0
  const id = (prefix: string) => `${prefix}-${project.key}-${(serial += 1)}`

  return ages.map(({ line, pin, daysAgo }, index) => {
    const number = first + index
    const key = `${project.key}-${number}`
    const createdDay = addDays(today, -daysAgo)
    const createdAt = momentOn(createdDay, random.int(7, 16), random.int(0, 59))
    const status = pin?.status ?? statusFor(daysAgo, random)
    const reporterId = random.weighted([
      [random.pick(project.memberIds), 60],
      ['saoirse', 20],
      ['abel', 20],
    ])
    const unassigned =
      pin?.assigneeId === undefined &&
      ((status === 'backlog' && random.next() < 0.55) || (status === 'todo' && random.next() < 0.2))
    const assigneeId = unassigned ? null : (pin?.assigneeId ?? random.pick(workers))
    const priority =
      pin?.priority ??
      random.weighted<Priority>(
        line.kind === 'bug'
          ? [
              ['urgent', 8],
              ['high', 30],
              ['medium', 38],
              ['low', 18],
              ['none', 6],
            ]
          : [
              ['urgent', 2],
              ['high', 18],
              ['medium', 40],
              ['low', 26],
              ['none', 14],
            ],
      )
    const extra = random.weighted(EXTRA_LABELS[line.kind])
    const labels = extra === null ? [line.kind] : [line.kind, extra]
    const estimate =
      pin?.estimate ??
      (status === 'backlog' && random.next() < 0.5
        ? null
        : random.weighted([
            [1, 18],
            [2, 28],
            [3, 26],
            [5, 18],
            [8, 6],
            [null, 4],
          ]))

    // The moments its status changed, spread between the day it was written and the day it was
    // finished, or yesterday for an issue still open.
    const closed = status === 'done' || status === 'cancelled'
    // Half of what was finished lately was finished in the cycle today is in, so the cycle has a
    // pace to show.
    const sinceStart = current === undefined ? 0 : daysBetween(current.start, today)
    const lately =
      status === 'done' &&
      pin === undefined &&
      sinceStart > 0 &&
      daysAgo <= 60 &&
      random.next() < 0.3
    const lead = lately
      ? Math.max(1, daysAgo - random.int(1, sinceStart))
      : closed
        ? Math.min(daysAgo - 1, random.int(2, 24))
        : daysAgo - 1
    const path = pathTo(status)
    const activity: Activity[] = [
      { id: id('act'), at: createdAt, actorId: reporterId, kind: 'created' },
    ]
    let lastAt = createdAt
    let from: Status = 'backlog'
    const actor = assigneeId ?? project.leadId
    if (assigneeId !== null) {
      const at = momentOn(createdDay, 17, random.int(0, 59))
      activity.push({
        id: id('act'),
        at,
        actorId: project.leadId,
        kind: 'changed',
        field: 'assignee',
        from: '',
        to: names.get(assigneeId) ?? '',
      })
      lastAt = at
    }
    path.forEach((step, at) => {
      const offset = Math.max(0, Math.round((lead * (at + 1)) / path.length))
      const moment = momentOn(
        addDays(createdDay, Math.min(offset, daysAgo - 1)),
        18 + Math.min(at, 4),
        random.int(0, 59),
      )
      activity.push({
        id: id('act'),
        at: moment,
        actorId: step === 'done' ? (random.next() < 0.5 ? project.leadId : actor) : actor,
        kind: 'changed',
        field: 'status',
        from: STATUS_LABEL[from],
        to: STATUS_LABEL[step],
      })
      from = step
      lastAt = moment
    })
    const completedAt = closed ? lastAt : null

    const comments: Comment[] = []
    const thread = pin?.thread
    const commentCount =
      thread?.length ??
      random.weighted([
        [0, 42],
        [1, 26],
        [2, 16],
        [3, 10],
        [4, 6],
      ])
    const lastDay = closed ? lastAt.slice(0, 10) : addDays(today, -1)
    const window = Math.max(0, daysBetween(createdDay, lastDay))
    for (let at = 0; at < commentCount; at += 1) {
      const written = thread?.[at]
      const authorId = written?.by ?? random.pick(project.memberIds)
      const offset = Math.round((window * (at + 1)) / (commentCount + 1))
      const planned = momentOn(addDays(createdDay, offset), 9 + at, random.int(0, 59))
      // A comment on the day the issue was written comes after it was written.
      const moment =
        planned > createdAt
          ? planned
          : new Date(Date.parse(createdAt) + (at + 1) * 25 * 60_000).toISOString()
      const others = project.memberIds.filter((member) => member !== authorId)
      const who = written?.mention ?? random.pick(others)
      const text = written?.text ?? random.pick(COMMENTS)
      const [before = '', after] = text.split('{who}')
      const body =
        after !== undefined
          ? doc(para(before, mention(who, names.get(who) ?? ''), after))
          : written?.mention !== undefined
            ? doc(para(mention(who, names.get(who) ?? ''), ` ${text}`))
            : doc(para(text))
      const replies: Reply[] = (
        written?.replies ??
        (thread === undefined && random.next() < 0.22
          ? [{ by: random.pick(others), text: random.pick(REPLIES) }]
          : [])
      ).map((reply, replyAt) => ({
        id: id('reply'),
        authorId: reply.by,
        at: new Date(
          Date.parse(moment) + (replyAt + 1) * (40 + random.int(0, 90)) * 60_000,
        ).toISOString(),
        body: doc(para(reply.text)),
        edited: false,
      }))
      comments.push({
        id: id('comment'),
        authorId,
        at: moment,
        body,
        edited: thread === undefined && random.next() < 0.08,
        replies,
      })
      activity.push({ id: id('act'), at: moment, actorId: authorId, kind: 'commented' })
      if (moment > lastAt) lastAt = moment
    }
    activity.sort((a, b) => a.at.localeCompare(b.at))

    const open = !closed
    const due =
      pin?.dueIn !== undefined
        ? addDays(today, pin.dueIn)
        : open && status !== 'backlog' && random.next() < 0.4
          ? addDays(today, random.int(-6, 24))
          : closed && random.next() < 0.2
            ? addDays(lastDay, random.int(-3, 5))
            : null

    const cycle =
      status === 'done'
        ? cycleOn(cycles, lastDay)
        : status === 'in-progress' || status === 'in-review'
          ? pin !== undefined || random.next() < 0.5
            ? current
            : undefined
          : status === 'todo'
            ? random.weighted([
                [current, pin === undefined ? 12 : 1000],
                [next, 35],
                [undefined, 40],
              ])
            : status === 'backlog' && random.next() < 0.1
              ? next
              : undefined

    const issue: Issue = {
      id: key,
      projectId: project.id,
      number,
      title: line.title,
      description: pin?.description?.(names) ?? descriptionFor(line.kind, line.title, random),
      status,
      priority,
      assigneeId,
      reporterId,
      labels,
      estimate,
      due,
      parentId: null,
      cycleId: cycle?.id ?? null,
      componentId: line.componentId,
      createdAt,
      updatedAt: lastAt,
      completedAt,
      activity,
      comments,
    }
    return pin?.flaky === true ? { ...issue, flaky: true } : issue
  })
}

/** Gives each written parent its sub-issues, and a few more parents their later neighbours. */
function linkChildren(issues: Issue[], random: Random): Issue[] {
  const parentOf = new Map<string, string>()
  for (const parent of issues) {
    const pin = pinFor(parent.title)
    for (const start of pin?.children ?? []) {
      const child = issues.find(
        (issue) => issue.projectId === parent.projectId && issue.title.startsWith(start),
      )
      if (child !== undefined && child.id !== parent.id) parentOf.set(child.id, parent.id)
    }
  }
  const features = issues.filter(
    (issue) => issue.labels.includes('feature') && pinFor(issue.title) === undefined,
  )
  for (const parent of random.shuffle(features).slice(0, 14)) {
    if (parentOf.has(parent.id)) continue
    const later = issues.filter(
      (issue) =>
        issue.projectId === parent.projectId &&
        issue.number > parent.number &&
        issue.componentId === parent.componentId &&
        !parentOf.has(issue.id) &&
        ![...parentOf.values()].includes(issue.id),
    )
    for (const child of later.slice(0, random.int(1, 3))) parentOf.set(child.id, parent.id)
  }
  return issues.map((issue) =>
    parentOf.has(issue.id) ? { ...issue, parentId: parentOf.get(issue.id) ?? null } : issue,
  )
}

const VIEWS: View[] = [
  {
    id: 'view-mine',
    name: 'My open issues',
    filters: { ...NO_FILTERS, status: 'open', assigneeId: 'me' },
    sort: { key: 'priority', direction: 'asc' },
  },
  {
    id: 'view-urgent-bugs',
    name: 'Urgent bugs',
    filters: { ...NO_FILTERS, status: 'open', priority: 'urgent', label: 'bug' },
    sort: { key: 'updated', direction: 'desc' },
  },
  {
    id: 'view-unassigned-mobile',
    name: 'Unassigned in Mobile',
    filters: { ...NO_FILTERS, status: 'open', projectId: 'mobile', assigneeId: 'unassigned' },
    sort: { key: 'priority', direction: 'asc' },
  },
  {
    id: 'view-due',
    name: 'Due this week',
    filters: { ...NO_FILTERS, status: 'open', due: 'week' },
    sort: { key: 'due', direction: 'asc' },
  },
]

/** An inbox for each account, from what the seeded issues say happened to that person. */
function buildNotifications(issues: Issue[], today: string, random: Random): Notification[] {
  const names = new Map(PEOPLE.map((person) => [person.id, person.name]))
  const out: Notification[] = []
  for (const personId of ACCOUNT_IDS) {
    const found: Omit<Notification, 'id' | 'read'>[] = []
    for (const issue of issues) {
      if (issue.assigneeId === personId) {
        const assigned = issue.activity.find(
          (entry) => entry.kind === 'changed' && entry.field === 'assignee',
        )
        if (assigned !== undefined && assigned.actorId !== personId) {
          found.push({
            personId,
            at: assigned.at,
            kind: 'assigned',
            issueId: issue.id,
            actorId: assigned.actorId,
            summary: 'assigned this to you',
          })
        }
        const moved = issue.activity.findLast(
          (entry) =>
            entry.kind === 'changed' && entry.field === 'status' && entry.actorId !== personId,
        )
        if (moved !== undefined && moved.kind === 'changed') {
          found.push({
            personId,
            at: moved.at,
            kind: 'status',
            issueId: issue.id,
            actorId: moved.actorId,
            summary: `moved this to ${moved.to}`,
          })
        }
      }
      for (const comment of issue.comments) {
        if (comment.authorId === personId) continue
        const mentions = comment.body.blocks.some(
          (block) =>
            block.type === 'paragraph' &&
            block.content.some((node) => node.type === 'entity' && node.id === personId),
        )
        if (mentions) {
          found.push({
            personId,
            at: comment.at,
            kind: 'mentioned',
            issueId: issue.id,
            actorId: comment.authorId,
            summary: 'mentioned you in a comment',
          })
        } else if (issue.assigneeId === personId || issue.reporterId === personId) {
          found.push({
            personId,
            at: comment.at,
            kind: 'commented',
            issueId: issue.id,
            actorId: comment.authorId,
            summary: 'commented',
          })
        }
      }
    }
    const recent = found
      .filter(
        (entry) => daysBetween(entry.at.slice(0, 10), today) <= 21 && names.has(entry.actorId),
      )
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, 16)
    recent.forEach((entry, at) => {
      out.push({ ...entry, id: `note-${personId}-${at}`, read: at >= 5 && random.next() < 0.85 })
    })
  }
  return out
}

export function buildData(today: string): Data {
  const random = generator(20240611)
  const cycles = buildCycles(today)
  const projects: Project[] = PROJECTS.map((project) => ({
    ...project,
    startedOn: addDays(today, -(PROJECT_AGE_DAYS[project.id] ?? 30)),
  }))
  const issues = linkChildren(
    projects.flatMap((project) => buildProjectIssues(project, today, cycles, random)),
    random,
  )
  // A reference from one written description to another issue, once the keys are known.
  const pairing = issues.find((issue) => issue.title.startsWith('Pairing times out on Android 14'))
  const withRefs = issues.map((issue) =>
    issue.title.startsWith('Rework onboarding') && pairing !== undefined
      ? {
          ...issue,
          description: {
            ...issue.description,
            blocks: [
              ...issue.description.blocks,
              para('Related: ', issueRef(pairing.id), ', which makes the pairing step fail today.'),
            ],
          },
        }
      : issue,
  )
  return {
    today,
    people: PEOPLE,
    accountIds: ACCOUNT_IDS,
    projects,
    cycles,
    issues: withRefs,
    views: VIEWS,
    notifications: buildNotifications(withRefs, today, random),
  }
}
