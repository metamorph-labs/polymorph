import {
  RICH_TEXT_FORMAT,
  type RichTextBlock,
  type RichTextDocument,
  type RichTextInline,
  type RichTextList,
} from '@polymorph/engine/rich-text'

import type { Handle } from './cast'
import type { AccountId, AttachmentKind, DraftMode, Place } from './types'

/**
 * The seeded mail as it was written: conversations between the cast, and templates for the mail
 * that recurs. `seed.ts` places them in time against one instant and turns them into the
 * conversations the store holds.
 *
 * A body is a list of blocks in a small markup (`body`). Each string is one block. A block whose
 * lines all start with `- ` is a bulleted list, and one whose lines all start with a number and a
 * full stop is a numbered list. Any other block is a paragraph, where a newline is a line break.
 * Inside a line, `**words**` is bold and `[words](https://…)` is a link.
 */

/* -------------------------------------------------------------------------- */
/* The shapes                                                                 */
/* -------------------------------------------------------------------------- */

/** The labels every persona starts with. */
export type LabelId =
  'clients' | 'suppliers' | 'finance' | 'planning' | 'site' | 'family' | 'running' | 'receipts'

export interface AttachmentScript {
  name: string
  kind: AttachmentKind
  /** Bytes. */
  size: number
  /** For a picture: its drawing in `src/art`, without the extension. */
  art?: string
  /** For a picture: what it shows. */
  alt?: string
}

export interface MessageScript {
  from: Handle
  to: readonly Handle[]
  cc?: readonly Handle[]
  /** Hours after the thread's first message. */
  h: number
  text: readonly string[]
  attachments?: readonly AttachmentScript[]
  /** The owner's message waits to leave at 08:00 UTC on the day after the seed's instant. */
  scheduled?: boolean
}

/** Whole days before the seed's day at an hour of the day (UTC), or minutes before its instant. */
export type When = { days: number; hour: number } | { minutes: number }

export interface ThreadScript {
  id: string
  account: AccountId
  subject: string
  labels: readonly LabelId[]
  /** When the last message was written. */
  last: When
  place: Place
  starred?: boolean
  /** How many of the newest messages are unread. */
  unread?: number
  /** Days after the seed's instant when the conversation comes back to the inbox. */
  snooze?: number
  /** The body fails to load until the person tries again. */
  fails?: boolean
  messages: readonly MessageScript[]
}

/**
 * When a template's instances fall. Ages are in days before the seed's day.
 *
 * - `every: 'week'` is one instance a week on a weekday (0 is Sunday) at an hour (UTC), every
 *   `step` weeks, for instances between the ages `from` and `to` (default 150 and 0).
 * - `every: 'month'` is one instance a month on a day of the month at an hour (UTC).
 * - `count` is that many instances at times the seed draws, more of them in the last three weeks,
 *   at an hour between the two given, on a weekday only when `weekdays` is set.
 */
export type Schedule =
  | { every: 'week'; weekday: number; hour: number; step?: number; from?: number; to?: number }
  | { every: 'month'; day: number; hour: number }
  | { count: number; hours: readonly [number, number]; weekdays?: boolean }

/** What a template's writer is given for one instance. */
export interface Slots {
  /** The instance's place in its template's run, from 0 for the oldest. */
  n: number
  /** How many instances the template has in this seed. */
  of: number
  /** When the message is sent. */
  at: Date
  /** A whole number from `min` to `max`, both included. */
  int: (min: number, max: number) => number
  /** One of the items. */
  pick: <T>(items: readonly T[]) => T
}

/** One instance of a template, as its writer returns it. */
export interface TemplateMail {
  subject: string
  text: readonly string[]
  attachments?: readonly AttachmentScript[]
  /** Replaces the template's recipients for this instance. */
  to?: readonly Handle[]
  cc?: readonly Handle[]
}

/** Mail that recurs: one message, written again for each instance with its own numbers and dates. */
export interface Template {
  id: string
  account: AccountId
  from: Handle
  /** Default: the owner. */
  to?: readonly Handle[]
  cc?: readonly Handle[]
  labels: readonly LabelId[]
  schedule: Schedule
  /** Mail of this kind is the kind a person deletes. */
  disposable?: boolean
  write: (slots: Slots) => TemplateMail
}

/* -------------------------------------------------------------------------- */
/* Bodies, sizes and dates                                                    */
/* -------------------------------------------------------------------------- */

const BULLET = /^- /
const NUMBERED = /^(\d+)\. /
const INLINE = /\*\*(.+?)\*\*|\[(.+?)\]\((https:\/\/[^)\s]+)\)/g

/** A body written in the markup above, as a rich-text document. */
export function body(blocks: readonly string[]): RichTextDocument {
  return { format: RICH_TEXT_FORMAT, blocks: blocks.map(blockOf) }
}

function blockOf(source: string): RichTextBlock {
  const lines = source.split('\n')
  if (lines.every((line) => BULLET.test(line))) {
    return listOf(
      lines.map((line) => line.slice(2)),
      false,
      1,
    )
  }
  const first = NUMBERED.exec(lines[0] ?? '')
  if (first !== null && lines.every((line) => NUMBERED.test(line))) {
    return listOf(
      lines.map((line) => line.replace(NUMBERED, '')),
      true,
      Number(first[1]),
    )
  }
  const content: RichTextInline[] = []
  lines.forEach((line, index) => {
    if (index > 0) content.push({ type: 'break' })
    content.push(...inlinesOf(line))
  })
  return { type: 'paragraph', content }
}

function listOf(items: readonly string[], ordered: boolean, start: number): RichTextList {
  return {
    type: 'list',
    ordered,
    ...(ordered && start !== 1 ? { start } : {}),
    items: items.map((item) => ({
      type: 'listItem',
      content: [{ type: 'paragraph', content: inlinesOf(item) }],
    })),
  }
}

function inlinesOf(line: string): RichTextInline[] {
  const out: RichTextInline[] = []
  const pattern = new RegExp(INLINE.source, 'g')
  let end = 0
  for (let match = pattern.exec(line); match !== null; match = pattern.exec(line)) {
    if (match.index > end) out.push({ type: 'text', text: line.slice(end, match.index) })
    const [, bold, words, href] = match
    if (bold !== undefined) out.push({ type: 'text', text: bold, marks: [{ type: 'bold' }] })
    else if (words !== undefined && href !== undefined) {
      out.push({ type: 'text', text: words, marks: [{ type: 'link', href }] })
    }
    end = match.index + match[0].length
  }
  if (end < line.length) out.push({ type: 'text', text: line.slice(end) })
  return out
}

/** Kilobytes as bytes. */
export const kb = (amount: number): number => Math.round(amount * 1024)
/** Megabytes as bytes. */
export const mb = (amount: number): number => Math.round(amount * 1024 * 1024)

const DAY = 86_400_000
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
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

/** The date `days` after `date`, at the same time of day. */
export const plusDays = (date: Date, days: number): Date => new Date(date.getTime() + days * DAY)
/** "Friday". The seed's dates are UTC, so the words are too. */
export const weekdayOf = (date: Date): string => WEEKDAYS[date.getUTCDay()] ?? ''
/** "January". */
export const monthOf = (date: Date): string => MONTHS[date.getUTCMonth()] ?? ''
/** "12 January". */
export const dayMonth = (date: Date): string => `${date.getUTCDate()} ${monthOf(date)}`
/** "Friday 12 January". */
export const longDay = (date: Date): string => `${weekdayOf(date)} ${dayMonth(date)}`
/** "£1,284.50". */
export const pounds = (amount: number): string =>
  `£${amount.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`

/* -------------------------------------------------------------------------- */
/* Work threads                                                               */
/* -------------------------------------------------------------------------- */

/** What each drawing a written thread attaches shows: its alternative text. */
export const PICTURE_ALT = {
  'kitchen-plan':
    'Revised ground floor plan of the kitchen extension: an island in the middle, a pantry in the corner, a rooflight over the dining table and wide doors to the garden.',
  'timber-frame':
    'The garden studio’s timber frame standing on its base, with studs, a door opening and roof joists against a pale sky.',
  'glazing-detail':
    'A section sketch of the sliding door’s threshold: the frame on a steel angle, a drainage channel and the floor finish meeting the sill.',
  'tile-board':
    'A sample board with six tiles: two greens, a terracotta, a white glaze, a speckled grey and a blue, each with a grout swatch.',
  moodboard:
    'A moodboard for the café: swatches of terracotta, sage and cream, a terrazzo sample, an oak strip, a brass bar and a pendant lamp.',
  'boiler-gauge':
    'A close view of the boiler’s pressure gauge, its needle just under 0.5 bar in the red zone.',
  'seating-chart':
    'A seating plan for the wedding reception: ten round tables around a dance floor and a long top table.',
  'marathon-route':
    'A route map of the marathon: one loop through a park and along a river, with the start, the finish and the water stations marked.',
} as const

/** The thread a visitor opens in the first minute. */
export const FIRST_MINUTE_ID = 'c-kitchen-drawings'

export const WORK_THREADS: readonly ThreadScript[] = [
  {
    id: FIRST_MINUTE_ID,
    account: 'work',
    subject: 'Kitchen extension: revised drawings',
    labels: ['clients'],
    last: { minutes: 14 },
    place: 'inbox',
    unread: 1,
    messages: [
      {
        from: 'tomasz',
        to: ['dana'],
        cc: ['me', 'marcus'],
        h: 0,
        text: [
          'Hi Dana, hi Marcus,',
          'Following our meeting on site, here is revision B of the kitchen layout. What has changed since rev A:',
          '- the island moves 300mm towards the garden, so the walkway past the hob is a comfortable 1100mm\n- the tall units go on the party wall, with the oven and the fridge side by side\n- the bins sit in a pull-out under the sink',
          'Two decisions we still need from you: gas or induction for the hob, and whether you want the pantry we talked about in the corner by the back door.',
          'Best,\nTomasz',
        ],
        attachments: [{ name: 'LG-201 rev B kitchen layout.pdf', kind: 'pdf', size: kb(864) }],
      },
      {
        from: 'dana',
        to: ['tomasz'],
        cc: ['me', 'marcus'],
        h: 21,
        text: [
          'Thanks Tomasz, this is so much better. Marcus and I sat with it over dinner.',
          'Induction, definitely. And yes please to the pantry, even a small one.',
          'One bigger thing: now that we can see the room, the doors to the garden feel narrow. Could they go the full width of the back wall? We keep coming back to the idea of opening the whole thing up in summer.',
          'Would that change the price or the dates? Be honest!',
          'Dana',
        ],
      },
      {
        from: 'me',
        to: ['dana'],
        cc: ['tomasz', 'marcus'],
        h: 26,
        text: [
          'Hi Dana,',
          'Honest answer: it can be done, but it touches three things.',
          '1. The steel over the opening gets longer, so Ingrid needs to check the beam and its padstones.\n2. Vantry already have the 2.4m sliding doors on order, so the glazing order changes.\n3. A wider opening loses some wall for the units on that side.',
          'Kenji is pricing it now and I will have a firm figure for you by the end of the week. As a rough guide, expect somewhere between £2,500 and £3,500 for the doors and the steel together.',
          '**Vantry need any change to the doors by the end of next week**, so a quick yes or no after you see the price would keep us on programme.',
          'Maya',
        ],
      },
      {
        from: 'tomasz',
        to: ['dana'],
        cc: ['me', 'marcus'],
        h: 74,
        text: [
          'Dana, Marcus,',
          'Revision C is attached, as a picture for a quick look and as the full PDF.',
          '- Sliding doors at 3.0m rather than the full 3.6m. Ingrid confirms the beam works at that span without a post, and it keeps a run of units on the left.\n- Pantry in the corner by the back door, with a hinged door.\n- Island at 2.4m with seating for three on the garden side.\n- The rooflight moves over the dining table, where it lights the room best.',
          'You can also see it in 3D here: [Larch Grove rev C model](https://share.haldenrowe.example/larch-grove/rev-c).',
          'Best,\nTomasz',
        ],
        attachments: [
          {
            name: 'Larch Grove kitchen plan rev C.png',
            kind: 'picture',
            size: mb(1.4),
            art: 'kitchen-plan',
            alt: PICTURE_ALT['kitchen-plan'],
          },
          { name: 'LG-201 rev C kitchen layout.pdf', kind: 'pdf', size: kb(912) },
        ],
      },
      {
        from: 'dana',
        to: ['tomasz', 'me'],
        cc: ['marcus'],
        h: 97,
        text: [
          'We love it. Three small questions before we say yes:',
          '- Will the rooflight make the table too hot in summer? We eat out there most evenings.\n- The pantry door looks like it swings right into the walkway. Is that going to be annoying?\n- Marcus wants to know if there can be sockets on the island for his laptop.',
          'Sorry, I know that is more than three. Dana',
        ],
      },
      {
        from: 'me',
        to: ['dana'],
        cc: ['tomasz', 'marcus'],
        h: 101,
        text: [
          'Not at all, these are exactly the right questions.',
          'The rooflight uses solar control glass, which keeps most of the heat out. If you want to be sure, a fitted blind is £640. The pantry door does swing into the walkway, and Tomasz is looking at a pocket door instead. Pop-up sockets on the island are easy and are already in Connor’s price.',
          'Where the price stands against the signed quote:',
          '- Wider sliding doors and the longer steel: + £2,850\n- Pantry: + £1,120\n- Rooflight blind, if you want it: + £640',
          '**If you can sign off rev C by the end of the week, Wrenfield can keep the kitchen’s slot in their workshop.**',
          'Maya',
        ],
      },
      {
        from: 'dana',
        to: ['me', 'tomasz'],
        cc: ['marcus'],
        h: 192,
        text: [
          'Hi both,',
          'Happy with rev C apart from one thing: can the pantry door be a pocket door, as you suggested? If it can, please take this as our sign-off. Marcus agrees, and we will have the blind too.',
          'Thank you for being so patient with us. It finally feels real.',
          'Dana',
        ],
      },
    ],
  },
  {
    id: 'c-glazing-delay',
    account: 'work',
    subject: 'Larch Grove glazing: delivery moved',
    labels: ['suppliers', 'site'],
    last: { days: 1, hour: 16 },
    place: 'inbox',
    starred: true,
    messages: [
      {
        from: 'nadia',
        to: ['me'],
        cc: ['aisha'],
        h: 0,
        text: [
          'Dear Maya,',
          'I am sorry to tell you that our factory has a backlog on large sliding units, and the Larch Grove doors will be two weeks later than the date we confirmed.',
          'The fixed panes and the rooflight are not affected. I am pushing the factory for anything sooner and will tell you the moment I hear.',
          'Kind regards,\nNadia Haddad\nVantry Glazing',
        ],
      },
      {
        from: 'me',
        to: ['nadia'],
        cc: ['aisha', 'tomasz'],
        h: 2,
        text: [
          'Hi Nadia,',
          'Thanks for telling us early. Two weeks hurts: Wrenfield cannot fit the kitchen until the extension is weathertight, and the client has planned around that date.',
          'Could the fixed panes and the rooflight still come on the original date? If they can, we can board the door opening and keep working inside.',
          'And I will need the new date and the reason in writing, please, so I can explain it to the client.',
          'Maya',
        ],
      },
      {
        from: 'aisha',
        to: ['me'],
        cc: ['nadia', 'tomasz'],
        h: 5,
        text: [
          'From the site side, if the fixed panes come on time:',
          '1. We board the opening with ply and a membrane the same day.\n2. Yusuf can plaster the extension the week after.\n3. The screed waits for the sliders, because the threshold sets the floor level.',
          'So we lose about a week overall, not two. Aisha',
        ],
      },
      {
        from: 'nadia',
        to: ['me'],
        cc: ['aisha', 'tomasz'],
        h: 27,
        text: [
          'Dear Maya,',
          'Good news on the fixed panes: they can come on the original date, and the rooflight with them. The sliders are still two weeks behind.',
          'While I had the factory on the phone, they also confirmed the threshold for the wider 3.0m doors. Because of the longer span, the frame now sits on a steel angle. A sketch of the detail and the revised order are attached for Tomasz to check.',
          'Kind regards,\nNadia',
        ],
        attachments: [
          {
            name: 'Threshold detail rev 2.png',
            kind: 'picture',
            size: kb(780),
            art: 'glazing-detail',
            alt: PICTURE_ALT['glazing-detail'],
          },
          { name: 'Vantry order 7731 rev 2.pdf', kind: 'pdf', size: kb(318) },
        ],
      },
      {
        from: 'tomasz',
        to: ['nadia'],
        cc: ['me', 'aisha'],
        h: 30,
        text: [
          'Thanks Nadia. The detail works. One comment: the drainage channel needs to run the full width of the threshold, not stop short at the fixed pane. Can the factory confirm that before they cut?',
          'Tomasz',
        ],
      },
      {
        from: 'me',
        to: ['nadia'],
        cc: ['aisha', 'tomasz'],
        h: 50,
        text: [
          'Hi Nadia,',
          'Thanks for your help on the phone just now. To confirm what we agreed:',
          '- fixed panes and the rooflight on the original date\n- sliding doors two weeks later, with the drainage channel run full width as Tomasz asked\n- your fitters to come back for the sliders at no extra charge',
          '**Please send me the new delivery date for the sliders in writing** so I can update the client and Wrenfield.',
          'Maya',
        ],
      },
    ],
  },
  {
    id: 'c-planning-conditions',
    account: 'work',
    subject: 'Alder Road: planning conditions',
    labels: ['planning', 'clients'],
    last: { days: 3, hour: 11 },
    place: 'inbox',
    starred: true,
    messages: [
      {
        from: 'harriet',
        to: ['me'],
        cc: ['tomasz'],
        h: 0,
        text: [
          'Dear Maya,',
          'The council has approved the amendment for the larger rear dormer at 27 Alder Road. The decision notice is attached. It carries six conditions, and three of them need something from us:',
          '1. Condition 3: samples of the dormer cladding must be approved before it goes up.\n2. Condition 4: the new side window must be obscure glazed and fixed shut below 1.7m.\n3. Condition 6: no work on site before 8am on weekdays, or at all on Sundays.',
          'The rest are standard and are met by the drawings as they stand.',
          'With best wishes,\nHarriet Vance',
        ],
        attachments: [{ name: 'Decision notice RD-24-0815.pdf', kind: 'pdf', size: kb(246) }],
      },
      {
        from: 'me',
        to: ['harriet'],
        cc: ['tomasz', 'anita'],
        h: 3,
        text: [
          'Thanks Harriet, that is a relief.',
          'How long does discharging condition 3 usually take? The cladding is due to go up in about five weeks, and I would rather not have the scaffold standing idle.',
          'Maya',
        ],
      },
      {
        from: 'harriet',
        to: ['me'],
        cc: ['tomasz', 'anita'],
        h: 7,
        text: [
          'Officially it is eight weeks. In practice this case officer is reasonable, and I will ask her for a quicker look given the scaffold.',
          'I need a photograph of the sample next to the existing brick, and the manufacturer’s sheet. You can follow the application here once it is in: [RD-24-0815 on the planning portal](https://planning.riverside-council.example/applications/RD-24-0815).',
          'Harriet',
        ],
      },
      {
        from: 'tomasz',
        to: ['harriet', 'me'],
        h: 24,
        text: [
          'Harriet, I have asked Rory at Northfold for two cladding samples, the charred larch and the natural. They should be on site later this week and I will photograph them against the brick.',
          'The side window is already specified as obscure and fixed below 1.7m, so condition 4 is covered by drawing A-104.',
          'Tomasz',
        ],
      },
      {
        from: 'anita',
        to: ['me', 'harriet'],
        h: 30,
        text: [
          'Hello both,',
          'Does any of this delay the work? We have family arriving in a few months and are counting on the loft being finished.',
          'Also, slightly awkward: the neighbour at number 25 mentioned that a van arrived at 7.30 one morning. I said I would pass it on.',
          'Anita',
        ],
      },
      {
        from: 'harriet',
        to: ['me'],
        cc: ['anita', 'tomasz'],
        h: 75,
        text: [
          'Dear Maya, dear Anita,',
          'The discharge application for condition 3 went in this morning with Tomasz’s photographs. The case officer expects to decide within three to four weeks, which should be ahead of the cladding.',
          'On the early van: condition 6 is enforceable, so please make sure nothing arrives before 8am, deliveries included. A neighbour’s complaint is the quickest way to an officer’s visit.',
          'With best wishes,\nHarriet',
        ],
      },
    ],
  },
  {
    id: 'c-worktop-change',
    account: 'work',
    subject: 'Teasel Café: counter worktop',
    labels: ['clients', 'suppliers'],
    last: { minutes: 170 },
    place: 'inbox',
    unread: 1,
    messages: [
      {
        from: 'elena',
        to: ['me'],
        cc: ['sofia'],
        h: 0,
        text: [
          'Maya, Sofia,',
          'Please do not hate me. I was at a friend’s café at the weekend and they have a terrazzo counter, and now the oak feels too safe. Is it too late to change the counter top to terrazzo?',
          'I know we signed everything off. I just keep thinking about it.',
          'Elena',
        ],
      },
      {
        from: 'sofia',
        to: ['elena'],
        cc: ['me'],
        h: 4,
        text: [
          'Elena, nobody hates you! It is a good instinct. Some things to weigh up before you decide:',
          '- terrazzo is heavy, so the counter frame needs more support\n- it marks with coffee and citrus unless it is sealed and resealed every year\n- the lead time is four to five weeks from templating',
          'A middle way: keep the oak top, which is warm to lean on, and face the front of the counter in terrazzo. You get the look from the door without the upkeep where cups go down.',
          'Sofia',
        ],
      },
      {
        from: 'me',
        to: ['owen'],
        cc: ['sofia'],
        h: 5,
        text: [
          'Hi Owen,',
          'Has the oak top for Teasel Café been cut yet? The client is thinking about terrazzo instead. If you could send me the cost of changing, and of a terrazzo front panel as the alternative, I can give her the full picture.',
          'Thanks,\nMaya',
        ],
      },
      {
        from: 'owen',
        to: ['me'],
        cc: ['sofia'],
        h: 22,
        text: [
          'Maya,',
          'The oak is cut, machined and has its first coat of oil, so it cannot go back to the yard. If she changes, the oak is still charged.',
          'Terrazzo top: £2,380 supplied and fitted, five weeks from template. Front panel only: £690, and we can do it in the original slot. Revised quote attached with both.',
          'Owen',
        ],
        attachments: [{ name: 'Wrenfield revised quote 6620-B.pdf', kind: 'pdf', size: kb(204) }],
      },
      {
        from: 'me',
        to: ['elena'],
        cc: ['sofia'],
        h: 26,
        text: [
          'Hi Elena,',
          'Here are your three options, with what each costs and what it does to the opening date:',
          '1. Keep the oak top as signed off: no change.\n2. Terrazzo top: £2,380, plus £1,140 for the oak already made, and the counter is four weeks later.\n3. Oak top with a terrazzo front panel: £690, and no delay.',
          'Sofia and I would both pick option 3. **If you want option 2, Wrenfield need to template by the end of next week.**',
          'Maya',
        ],
      },
      {
        from: 'sofia',
        to: ['elena'],
        cc: ['me'],
        h: 70,
        text: [
          'Elena, I left three terrazzo samples on the counter when I dropped by this morning: the pale one with the green chip, the darker one with the red, and a plain grey. Have a look at them in the café’s own light before you decide.',
          'Sofia',
        ],
      },
      {
        from: 'elena',
        to: ['me', 'sofia'],
        h: 75,
        text: [
          'Seen them in the morning light and again at closing. Option 3, with the darker sample, the red chip one. It looks like it has always been there.',
          'Please go ahead. And thank you for not letting me spend £3,500 on a whim.',
          'Elena',
        ],
      },
    ],
  },
  {
    id: 'c-alder-survey',
    account: 'work',
    subject: 'Site survey notes: Alder Road',
    labels: ['site'],
    last: { minutes: 95 },
    place: 'inbox',
    unread: 1,
    fails: true,
    messages: [
      {
        from: 'olu',
        to: ['me'],
        cc: ['tomasz', 'theo'],
        h: 0,
        text: [
          'Hi Maya,',
          'Theo and I were at Alder Road this morning after the strip-out. Notes below, and the full set with photographs is attached.',
          '- The chimney breast on the party wall has been removed below at some point and is sitting on two corbels. Ingrid should see it before we load anything near it.\n- The purlins are bigger than the survey drawings show, which is good news for the steel.\n- There is old woodworm in two rafters, inactive as far as we can tell.\n- The loft hatch position clashes with the new stair by about 200mm.',
          'Theo has measured the stair opening twice and his numbers agree with mine.',
          'Olu',
        ],
        attachments: [{ name: 'Alder Road survey notes.pdf', kind: 'pdf', size: mb(3.2) }],
      },
    ],
  },
  {
    id: 'c-payroll-changes',
    account: 'work',
    subject: 'Payroll changes for this month',
    labels: ['finance'],
    last: { days: 12, hour: 14 },
    place: 'archive',
    starred: true,
    messages: [
      {
        from: 'hannah',
        to: ['me'],
        h: 0,
        text: [
          'Hi Maya,',
          'Draft of this month’s payroll changes, for you to check before it goes to Ledgerline:',
          '- Theo Lindqvist starts, salary as per his offer letter\n- Dev: 14 hours overtime from the Larch Grove weekend\n- Sofia moves to four days a week from next month\n- Kenji joins the cycle-to-work scheme',
          'Hannah',
        ],
        attachments: [{ name: 'Payroll changes.xlsx', kind: 'sheet', size: kb(38) }],
      },
      {
        from: 'me',
        to: ['hannah'],
        h: 3,
        text: [
          'Thanks Hannah. Two corrections:',
          '- Theo’s first month is pro rata from his start date, not a full month.\n- Dev’s overtime is 12 hours. The other two were travel, which we pay at the flat rate.',
          'I have changed both in the sheet and will send it to Gwen now.',
          'Maya',
        ],
      },
      {
        from: 'me',
        to: ['gwen'],
        cc: ['hannah'],
        h: 4,
        text: [
          'Hi Gwen,',
          'This month’s changes for Halden & Rowe are attached, well **before the cut-off at noon on the 18th**. There is one new starter, one change of hours, one overtime claim and one salary sacrifice.',
          'Let me know if you need anything else.',
          'Maya',
        ],
        attachments: [{ name: 'Payroll changes (checked).xlsx', kind: 'sheet', size: kb(39) }],
      },
      {
        from: 'gwen',
        to: ['me'],
        cc: ['hannah'],
        h: 22,
        text: [
          'Dear Maya,',
          'Thank you, all clear apart from the new starter. We need Theo’s starter checklist, or his P45 from his last employer, to set his tax code. Without either he goes on an emergency code this month.',
          'Kind regards,\nGwen Morgan\nLedgerline Payroll',
        ],
      },
      {
        from: 'hannah',
        to: ['gwen'],
        cc: ['me'],
        h: 25,
        text: [
          'Hi Gwen, Theo’s starter checklist is attached. He brought it in this morning. Hannah',
        ],
        attachments: [{ name: 'Starter checklist T Lindqvist.pdf', kind: 'pdf', size: kb(112) }],
      },
      {
        from: 'gwen',
        to: ['me', 'hannah'],
        h: 27,
        text: [
          'Thank you both. Everything is in for this month, and payslips will be with your team on the 25th as usual.',
          'Gwen',
        ],
      },
    ],
  },
  {
    id: 'c-away-day',
    account: 'work',
    subject: 'Studio away day',
    labels: [],
    last: { minutes: 50 },
    place: 'inbox',
    starred: true,
    messages: [
      {
        from: 'ruth',
        to: ['me', 'callum', 'tomasz', 'aisha', 'kenji', 'sofia', 'dev', 'hannah', 'olu'],
        h: 0,
        text: [
          'Hello all,',
          'We have not had a day together away from drawings and sites since we moved into the studio. I would like to put that right next month.',
          'Maya has kindly agreed to organise it. My only requests: somewhere we can walk, a proper lunch, and an honest hour on how we price jobs, because we keep getting it wrong in the same places.',
          'Ruth',
        ],
      },
      {
        from: 'me',
        to: ['ruth', 'callum', 'tomasz', 'aisha', 'kenji', 'sofia', 'dev', 'hannah', 'olu'],
        h: 5,
        text: [
          'Hi everyone,',
          'Three places that can take twelve of us on a weekday:',
          '- Hollin Barn: a converted threshing barn on a working farm, with walks from the door\n- The print room at Weavers Yard arts centre, in town, so no coach\n- Brackenridge field centre by the reservoir, with a cook who does lunch',
          'Please vote here by the end of the week: [away day poll](https://poll.haldenrowe.example/away-day). The day itself will be the second Thursday of next month.',
          'Maya',
        ],
      },
      {
        from: 'dev',
        to: ['me'],
        h: 7,
        text: [
          'Barn, easily. Can the site lads come too, or does someone need to stay on Larch Grove?',
          'Dev',
        ],
      },
      {
        from: 'aisha',
        to: ['me', 'dev'],
        h: 9,
        text: [
          'If the clients get a month’s notice, we can close all the sites for the day. I would rather everyone came. Barn from me too.',
          'Aisha',
        ],
      },
      {
        from: 'kenji',
        to: ['me', 'ruth'],
        h: 26,
        text: [
          'Happy to run the pricing hour. I will need a screen or a projector, and I will bring three real jobs where we lost money, with the names taken off.',
          'Kenji',
        ],
      },
      {
        from: 'callum',
        to: ['me', 'ruth', 'kenji'],
        h: 30,
        text: [
          'Barn. Kenji, could one of your three be a two-storey extension like the Elm Court enquiry? That is the kind of job we are about to price.',
          'Also: Sofia is vegetarian and I am off dairy at the moment.',
          'Callum',
        ],
      },
      {
        from: 'hannah',
        to: ['me'],
        h: 48,
        text: [
          'Maya, I have collected dietary needs from everyone: three vegetarian, one dairy-free, one nut allergy (Olu). The barn can do all of it.',
          'Do you want me to book a minibus from the studio? Twelve seats is £340 for the day.',
          'Hannah',
        ],
      },
      {
        from: 'me',
        to: ['ruth', 'callum', 'tomasz', 'aisha', 'kenji', 'sofia', 'dev', 'hannah', 'olu'],
        h: 170,
        scheduled: true,
        text: [
          'Morning all,',
          'The barn won the vote, nine to two. Here is the plan for the second Thursday of next month:',
          '1. 8:45 Minibus leaves the studio.\n2. 10:00 Coffee, and the year in review with Ruth.\n3. 11:00 Pricing: three jobs that got away, with Kenji.\n4. 12:30 Lunch.\n5. 14:00 Walk up to the ridge and back, about 6km.\n6. 16:00 Next year’s plan, with Callum.\n7. 17:30 Minibus back.',
          '**The minibus leaves at 8:45 sharp.** Bring boots and a waterproof. Hannah has everyone’s dietary needs, so you only need to bring yourselves.',
          'Clients have been told the sites are closed for the day.',
          'Maya',
        ],
      },
    ],
  },
  {
    id: 'c-snag-list',
    account: 'work',
    subject: 'Quince Terrace: snag list',
    labels: ['clients', 'site'],
    last: { days: 1, hour: 9 },
    place: 'inbox',
    unread: 1,
    messages: [
      {
        from: 'aisha',
        to: ['beatrice'],
        cc: ['me'],
        h: 0,
        text: [
          'Dear Beatrice,',
          'Thank you for walking round with us. Here is our snag list from the visit, and the spreadsheet is attached so we can tick things off as they are done:',
          '1. Hairline cracks in the hallway ceiling.\n2. Bathroom door rubs on the frame.\n3. Paint missed behind the radiator in the back bedroom.\n4. Silicone round the bath to be redone.\n5. Basement light switch is not level.\n6. Skirting gap by the basement stairs.\n7. Two missing screw caps on the stair handrail.\n8. Scuff on the front door threshold.',
          'Yusuf is booked for the plaster items. Aisha',
        ],
        attachments: [{ name: 'Quince Terrace snags.xlsx', kind: 'sheet', size: kb(54) }],
      },
      {
        from: 'beatrice',
        to: ['aisha'],
        cc: ['me'],
        h: 20,
        text: [
          'Thank you Aisha. A few more now that I have lived with it for a few days:',
          '- the bathroom door catch does not hold\n- there is a haze on the floor tiles that will not wash off\n- a scratch on the basement window sill\n- the extractor fan in the shower room is very loud',
          'Beatrice',
        ],
      },
      {
        from: 'me',
        to: ['beatrice'],
        cc: ['aisha'],
        h: 23,
        text: [
          'Dear Beatrice,',
          'Thank you, those are all ours to fix and they are on the list. The haze is grout residue, which comes off with the right cleaner. On the fan, we will check whether it is the fan itself or the ducting before we change anything.',
          'We aim to finish every snag within two weeks. The retention is due a month after that, once you are happy.',
          'Maya',
        ],
      },
      {
        from: 'yusuf',
        to: ['aisha'],
        cc: ['me'],
        h: 46,
        text: [
          'Aisha, had a look at the photos. The hallway cracks are shrinkage, normal for new plaster over the first heating season. I will rake, fill and sand them, then the painter can go over. One day for me, with the bathroom reveal as well.',
          'Yusuf',
        ],
      },
      {
        from: 'aisha',
        to: ['beatrice'],
        cc: ['me', 'yusuf'],
        h: 50,
        text: [
          'Dear Beatrice,',
          'The plan: Yusuf comes first thing next week for the plaster, Connor’s electrician checks the fan the same day, and Dev does the doors, the sill and the handrail the day after.',
          'Would those days suit you? Aisha',
        ],
      },
      {
        from: 'beatrice',
        to: ['aisha', 'me'],
        h: 70,
        text: [
          'Those days are fine, I will be working from home.',
          'One thing that worries me more than the snags: the basement smelled damp after the heavy rain on the weekend. There is no water that I can see, just the smell. Should I be concerned?',
          'Beatrice',
        ],
      },
    ],
  },
  {
    id: 'c-invoice-dispute',
    account: 'work',
    subject: 'Invoice WE-2291: Larch Grove first fix',
    labels: ['suppliers', 'finance'],
    last: { days: 8, hour: 15 },
    place: 'archive',
    messages: [
      {
        from: 'hannah',
        to: ['me'],
        h: 0,
        text: [
          'Maya, Walsh Electrical’s invoice for the Larch Grove first fix has come in at £4,970. The quote was £3,620. He has added three days’ labour and some materials. I have not paid it. Invoice attached.',
          'Hannah',
        ],
        attachments: [{ name: 'WE-2291.pdf', kind: 'pdf', size: kb(96) }],
      },
      {
        from: 'me',
        to: ['connor'],
        cc: ['hannah'],
        h: 2,
        text: [
          'Hi Connor,',
          'Your invoice WE-2291 is £1,350 over the quote for the first fix. We did not agree any extra days. Can you send me a breakdown of what the extra covers?',
          'Thanks,\nMaya',
        ],
      },
      {
        from: 'connor',
        to: ['me'],
        h: 20,
        text: [
          'Maya, the quote was for the layout we were given. Since then:',
          '- the island moved, so the floor sockets moved with it: half a day and the extra cable\n- I lost a day when the plasterers were in and I could not get to the back wall\n- another day and a half finishing round the new steel',
          'I am not trying anything on. That is the time it took.',
          'Connor',
        ],
      },
      {
        from: 'me',
        to: ['aisha'],
        h: 21,
        text: [
          'Aisha, could you check the site diary for Connor’s days at Larch Grove? He says he lost a day to the plasterers, and another day and a half round the steel.',
          'Maya',
        ],
      },
      {
        from: 'aisha',
        to: ['me'],
        h: 26,
        text: [
          'Diary extract attached. Connor was on site for two of the three extra days he has claimed. The island change was real, about half a day. On the plaster day he was told the afternoon before not to come, and he did not.',
          'Aisha',
        ],
        attachments: [{ name: 'Site diary extract.pdf', kind: 'pdf', size: kb(140) }],
      },
      {
        from: 'me',
        to: ['connor'],
        cc: ['hannah'],
        h: 45,
        text: [
          'Hi Connor,',
          'I have been through the site diary with Aisha. We will pay for the island change and the extra cable, which comes to £410. The waiting day was notified the day before, and the diary shows one day round the steel, not a day and a half.',
          'Could you send a credit note for £940 against WE-2291? Hannah will pay the balance as soon as it arrives. We value your work, and I want this settled fairly.',
          'Maya',
        ],
      },
      {
        from: 'connor',
        to: ['me'],
        cc: ['hannah'],
        h: 70,
        text: [
          'Fair enough. Credit note CN-0412 for £940 is attached. Next time I will flag changes on the day rather than at the end.',
          'Connor',
        ],
        attachments: [{ name: 'CN-0412.pdf', kind: 'pdf', size: kb(61) }],
      },
    ],
  },
  {
    id: 'c-frame-up',
    account: 'work',
    subject: 'Mill Lane: the frame is up',
    labels: ['clients', 'site'],
    last: { days: 11, hour: 18 },
    place: 'archive',
    starred: true,
    messages: [
      {
        from: 'dev',
        to: ['gareth'],
        cc: ['me'],
        h: 0,
        text: [
          'Gareth,',
          'The frame went up today. Photo attached, taken from the bottom of the garden at about four. The roof joists went on in the afternoon, and we sheet the roof first thing tomorrow before the rain.',
          'Dev',
        ],
        attachments: [
          {
            name: 'Mill Lane frame.jpg',
            kind: 'picture',
            size: mb(2.6),
            art: 'timber-frame',
            alt: PICTURE_ALT['timber-frame'],
          },
        ],
      },
      {
        from: 'gareth',
        to: ['dev', 'me'],
        h: 3,
        text: [
          'That is brilliant. It is bigger than I pictured, in a good way. My daughter has already claimed a corner for her easel.',
          'Will the frame be all right in the rain tonight?',
          'Gareth',
        ],
      },
      {
        from: 'dev',
        to: ['gareth'],
        cc: ['me'],
        h: 4,
        text: [
          'It is treated timber and it is made to get wet for a day or two. The membrane goes on first thing, then the boards. Nothing to worry about.',
          'Dev',
        ],
      },
      {
        from: 'me',
        to: ['gareth'],
        cc: ['dev'],
        h: 20,
        text: [
          'Hi Gareth,',
          'Good to hear you are pleased. What happens next:',
          '- roof boards and membrane this week\n- windows and the door the week after\n- then the cladding, once the larch from Northfold arrives',
          'We are on programme for the handover date in your contract.',
          'Maya',
        ],
      },
    ],
  },
  {
    id: 'c-tile-samples',
    account: 'work',
    subject: 'Quince Terrace: tile samples',
    labels: ['suppliers', 'clients'],
    last: { days: 26, hour: 12 },
    place: 'archive',
    messages: [
      {
        from: 'lucia',
        to: ['me'],
        cc: ['sofia'],
        h: 0,
        text: [
          'Hello Maya,',
          'I have made up a sample board for Mrs Osei’s shower room from Sofia’s shortlist. All six are in stock, each shown with the grout we would suggest. Photo attached. I can courier the board to her if that helps.',
          'Un abrazo,\nLucía',
        ],
        attachments: [
          {
            name: 'Sample board.jpg',
            kind: 'picture',
            size: mb(2.1),
            art: 'tile-board',
            alt: PICTURE_ALT['tile-board'],
          },
        ],
      },
      {
        from: 'me',
        to: ['beatrice'],
        cc: ['sofia', 'lucia'],
        h: 4,
        text: [
          'Dear Beatrice, here is the tile board for the shower room. Lucía can send the real thing to you tomorrow if you would like to see them in your own light. Maya',
        ],
      },
      {
        from: 'beatrice',
        to: ['me'],
        cc: ['sofia', 'lucia'],
        h: 26,
        text: [
          'Yes please to the board. From the photo I like the sage green on the walls with the speckled grey on the floor. Is the grey too slippery for a shower floor?',
          'Beatrice',
        ],
      },
      {
        from: 'sofia',
        to: ['beatrice'],
        cc: ['me', 'lucia'],
        h: 28,
        text: [
          'That pairing is lovely. The speckled grey comes in a textured finish for floors, which is the one we would use in the shower. It looks the same and grips well when wet.',
          'Sofia',
        ],
      },
      {
        from: 'lucia',
        to: ['me'],
        cc: ['sofia', 'beatrice'],
        h: 75,
        text: [
          'Order KC-3317 is confirmed: sage green for the walls, the textured speckled grey for the floor, and warm grey grout. Delivery to site in ten working days.',
          'Lucía',
        ],
      },
    ],
  },
  {
    id: 'c-cafe-moodboard',
    account: 'work',
    subject: 'Teasel Café: refit moodboard',
    labels: ['clients'],
    last: { days: 34, hour: 16 },
    place: 'archive',
    messages: [
      {
        from: 'sofia',
        to: ['elena'],
        cc: ['me'],
        h: 0,
        text: [
          'Hi Elena,',
          'As promised, a moodboard for the refit. The idea is a room that feels like late afternoon all day: terracotta and sage on the walls, cream above the dado, an oak counter, brass for the rail and the lamps, and a touch of terrazzo.',
          'Have a look, and tell me what makes you happy and what makes you wince. Both are useful.',
          'Sofia',
        ],
        attachments: [
          {
            name: 'Teasel moodboard.png',
            kind: 'picture',
            size: mb(1.9),
            art: 'moodboard',
            alt: PICTURE_ALT.moodboard,
          },
        ],
      },
      {
        from: 'elena',
        to: ['sofia'],
        cc: ['me'],
        h: 5,
        text: [
          'Happy: all of it. Wince: nothing. Maybe the lamps are too many?',
          'My regulars are going to be so confused. Elena',
        ],
      },
      {
        from: 'me',
        to: ['elena', 'sofia'],
        h: 7,
        text: [
          'Lovely. One budget note: the brass rail is a big line, about £1,900 made to measure. Sofia, could you look at a brass-finish steel rail as an option? The rest sits comfortably inside the figure we agreed.',
          'Maya',
        ],
      },
      {
        from: 'sofia',
        to: ['me', 'elena'],
        h: 26,
        text: [
          'A brass-finish rail is £720 and from a metre away nobody can tell. I will put it in the schedule, and three lamps rather than five, Elena.',
          'Sofia',
        ],
      },
    ],
  },
  {
    id: 'c-building-control',
    account: 'work',
    subject: 'Larch Grove: building control inspection',
    labels: ['site', 'planning'],
    last: { days: 6, hour: 13 },
    place: 'archive',
    messages: [
      {
        from: 'me',
        to: ['buildingControl'],
        cc: ['aisha'],
        h: 0,
        text: [
          'Hello,',
          'Please could we book the pre-plaster inspection for 14 Larch Grove, application BC/24/1182? The site is ready from tomorrow. Aisha Bello will meet the inspector, on +44 7700 900214.',
          'Maya Okafor\nHalden & Rowe',
        ],
      },
      {
        from: 'buildingControl',
        to: ['me'],
        h: 4,
        text: [
          'Dear Ms Okafor,',
          'The pre-plaster inspection for 14 Larch Grove is booked for the morning after next, between 9am and 1pm. The inspector will call the site contact half an hour before arriving.',
          'Riverside Building Control',
        ],
      },
      {
        from: 'buildingControl',
        to: ['me'],
        cc: ['aisha'],
        h: 52,
        text: [
          'Dear Ms Okafor,',
          'The inspection report for 14 Larch Grove is attached. The work is satisfactory with one action: fire stopping is needed where the soil pipe passes through the first floor. Please send a photograph once it is done, and plastering can go ahead.',
          'Riverside Building Control',
        ],
        attachments: [{ name: 'Inspection report BC-24-1182.pdf', kind: 'pdf', size: kb(188) }],
      },
    ],
  },
  {
    id: 'c-kitchen-order',
    account: 'work',
    subject: 'Larch Grove kitchen: order confirmation',
    labels: ['suppliers'],
    last: { days: 20, hour: 10 },
    place: 'archive',
    messages: [
      {
        from: 'owen',
        to: ['me'],
        cc: ['dana'],
        h: 0,
        text: [
          'Maya,',
          'Order 6620 for the Larch Grove kitchen is confirmed. Lead time is six weeks from the deposit, with fitting to follow the week after delivery. The order and the deposit invoice are attached.',
          'Owen',
        ],
        attachments: [{ name: 'Wrenfield order 6620.pdf', kind: 'pdf', size: kb(342) }],
      },
      {
        from: 'me',
        to: ['owen'],
        cc: ['dana'],
        h: 5,
        text: [
          'Thanks Owen. Hannah paid the deposit this morning.',
          'A heads-up: the layout is still moving slightly. Tomasz is revising the island and the pantry, so please do not cut anything until you have rev C.',
          'Maya',
        ],
      },
      {
        from: 'owen',
        to: ['me'],
        h: 7,
        text: [
          'Understood. Nothing gets cut before we template on site anyway. Send rev C when you have it.',
          'Owen',
        ],
      },
    ],
  },
  {
    id: 'c-cladding-quote',
    account: 'work',
    subject: 'Quote: Mill Lane cladding',
    labels: ['suppliers'],
    last: { days: 40, hour: 15 },
    place: 'archive',
    messages: [
      {
        from: 'rory',
        to: ['me'],
        cc: ['kenji'],
        h: 0,
        text: [
          'Hi Maya,',
          'Quote for the Mill Lane cladding: 64 square metres of 20mm larch, featheredge, with battens, membrane and stainless fixings, comes to £4,416 plus VAT.',
          'I should be straight with you: larch has gone up about 6% since the last quarter, and the mill expects more of the same.',
          'Rory',
        ],
      },
      {
        from: 'me',
        to: ['rory'],
        cc: ['kenji'],
        h: 3,
        text: [
          'Thanks Rory. If we add the battens and the counter battens for the Alder Road dormer to the same order, can you do better on the price?',
          'Maya',
        ],
      },
      {
        from: 'rory',
        to: ['me'],
        cc: ['kenji'],
        h: 23,
        text: [
          'Together that is a decent order. I can do 4% off the lot and deliver both sites on one lorry at no charge. Revised total £5,890 plus VAT.',
          'Rory',
        ],
      },
      {
        from: 'me',
        to: ['rory'],
        cc: ['kenji'],
        h: 26,
        text: ['That works. Go ahead, and our PO follows today. Thanks Rory.', 'Maya'],
      },
    ],
  },
  {
    id: 'c-vat-return',
    account: 'work',
    subject: 'VAT return for the quarter',
    labels: ['finance'],
    last: { days: 23, hour: 16 },
    place: 'archive',
    messages: [
      {
        from: 'meilin',
        to: ['me'],
        cc: ['hannah'],
        h: 0,
        text: [
          'Dear Maya,',
          'The draft VAT return for the quarter is attached. Two questions before I submit it:',
          '1. There is a Tradeyard invoice for £3,812 with no VAT shown. Is that right, or a scanning error?\n2. Is the new van lease in the company’s name? If it is, we can reclaim half the VAT on the payments.',
          'Kind regards,\nMei Lin',
        ],
        attachments: [{ name: 'VAT workings.xlsx', kind: 'sheet', size: kb(72) }],
      },
      {
        from: 'hannah',
        to: ['meilin'],
        cc: ['me'],
        h: 4,
        text: [
          'Mei Lin, the Tradeyard invoice was a scanning error. The VAT is £635.33 and the corrected copy is in the shared folder. And yes, the van is leased by the company.',
          'Hannah',
        ],
      },
      {
        from: 'meilin',
        to: ['me'],
        cc: ['hannah'],
        h: 26,
        text: [
          'Thank you both. The return is submitted. The amount to pay is £8,214.60, and it must reach the tax office **by the 7th of next month**.',
          'Mei Lin',
        ],
      },
      {
        from: 'me',
        to: ['meilin'],
        cc: ['hannah'],
        h: 29,
        text: ['Paid this afternoon. Thanks for spotting the Tradeyard one, Mei Lin.', 'Maya'],
      },
    ],
  },
  {
    id: 'c-theo-first-week',
    account: 'work',
    subject: 'Theo’s first week',
    labels: [],
    last: { days: 30, hour: 11 },
    place: 'archive',
    messages: [
      {
        from: 'ruth',
        to: ['me', 'hannah', 'olu'],
        h: 0,
        text: [
          'Theo Lindqvist joins us on Monday as a junior project coordinator. Can we make sure his first week is better than mine was? He needs a desk, a laptop that works, site boots in a 44, and someone to have lunch with.',
          'Ruth',
        ],
      },
      {
        from: 'hannah',
        to: ['ruth', 'me', 'olu'],
        h: 2,
        text: [
          'Desk by the window is his, the laptop is ordered, and his email is set up. Boots are in the store cupboard. Hannah',
        ],
      },
      {
        from: 'olu',
        to: ['ruth', 'me', 'hannah'],
        h: 3,
        text: [
          'I will take him to Alder Road on his second day and to Quince Terrace later in the week. Lunch is on me on Monday.',
          'Olu',
        ],
      },
      {
        from: 'me',
        to: ['ruth', 'hannah', 'olu'],
        h: 5,
        text: [
          'Thank you all. I will spend the first morning with him on how we run a job, from enquiry to retention, and write him a short note of who is who.',
          'Maya',
        ],
      },
    ],
  },
  {
    id: 'c-van-lease',
    account: 'work',
    subject: 'Van lease renewal',
    labels: ['finance'],
    last: { days: 60, hour: 12 },
    place: 'archive',
    messages: [
      {
        from: 'callum',
        to: ['me'],
        h: 0,
        text: [
          'Maya, the lease on the big van ends in two months. Do we renew it, or is this the moment to go electric? Most of our sites are within ten miles. Callum',
        ],
      },
      {
        from: 'me',
        to: ['callum'],
        h: 26,
        text: [
          'I have priced both over four years:',
          '- same diesel van, renewed: £389 a month, about £210 a month in fuel\n- electric van of the same size: £468 a month, about £60 a month to charge at the studio',
          'So the electric one is about £70 a month cheaper to run, if a charger goes in at the studio. That is roughly £1,100 fitted.',
          'Maya',
        ],
      },
      {
        from: 'callum',
        to: ['me'],
        h: 29,
        text: [
          'Electric it is, as long as Dev can get a full day out of it. Can he try one first?',
        ],
      },
      {
        from: 'me',
        to: ['callum'],
        cc: ['dev'],
        h: 30,
        text: [
          'I will book Dev a two-day test drive and come back to you with what he thinks.',
          'Maya',
        ],
      },
    ],
  },
  {
    id: 'c-stage-payment',
    account: 'work',
    subject: 'Mill Lane: stage payment 2',
    labels: ['clients', 'finance'],
    last: { days: 15, hour: 10 },
    place: 'archive',
    messages: [
      {
        from: 'hannah',
        to: ['gareth'],
        cc: ['me'],
        h: 0,
        text: [
          'Dear Mr Lloyd,',
          'Please find attached invoice HR-1187 for the second stage payment on the garden studio, which covers the base and the frame materials. Payment is due within 14 days.',
          'Kind regards,\nHannah Price\nHalden & Rowe',
        ],
        attachments: [{ name: 'HR-1187.pdf', kind: 'pdf', size: kb(88) }],
      },
      {
        from: 'gareth',
        to: ['hannah'],
        cc: ['me'],
        h: 20,
        text: [
          'Thanks Hannah. Would it be all right to pay half now and half when the frame is up? A bonus I was counting on has moved by a few weeks.',
          'Gareth',
        ],
      },
      {
        from: 'me',
        to: ['gareth'],
        cc: ['hannah'],
        h: 23,
        text: [
          'Hi Gareth, that is fine. Half now and the rest when the frame is up. Hannah will send you two invoices so the paperwork matches. Maya',
        ],
      },
    ],
  },
  {
    id: 'c-alder-start',
    account: 'work',
    subject: 'Alder Road: start date',
    labels: ['clients'],
    last: { days: 44, hour: 19 },
    place: 'archive',
    messages: [
      {
        from: 'anita',
        to: ['me'],
        cc: ['rajesh'],
        h: 0,
        text: [
          'Hi Maya,',
          'Now that the contract is signed, do you have a start date for us? And how will it work with us living in the house? We both work from home two days a week.',
          'Anita',
        ],
      },
      {
        from: 'me',
        to: ['anita'],
        cc: ['rajesh'],
        h: 4,
        text: [
          'Hi Anita,',
          'We can start in three weeks’ time. The first fortnight is the noisiest: scaffold, strip-out and the steels. After that most of the work is in the loft and reached from the scaffold, so the house below stays yours.',
          'We will need the drive for a skip for about six weeks, and a parking suspension for the scaffold lorry on two mornings.',
          'Maya',
        ],
      },
      {
        from: 'rajesh',
        to: ['me'],
        cc: ['anita'],
        h: 7,
        text: [
          'Thanks Maya. Can the noisy days avoid Wednesdays? That is when we both have long calls. And where will your team use the toilet?',
          'Rajesh',
        ],
      },
      {
        from: 'anita',
        to: ['me'],
        cc: ['rajesh'],
        h: 8,
        text: [
          'Rajesh means: we are happy to share the downstairs loo, we just want to know. Anita',
        ],
      },
      {
        from: 'me',
        to: ['anita', 'rajesh'],
        h: 26,
        text: [
          'Both easy. Aisha will plan the drilling and the steels around Wednesdays, and we bring a site toilet for the drive, so your loo stays yours.',
          'I will send the programme next week with the start date in it.',
          'Maya',
        ],
      },
    ],
  },
  {
    id: 'c-skip-licence',
    account: 'work',
    subject: 'Skip licence for Alder Road',
    labels: ['site', 'planning'],
    last: { days: 2, hour: 11 },
    place: 'inbox',
    messages: [
      {
        from: 'olu',
        to: ['me'],
        h: 0,
        text: [
          'Maya, the skip licence at Alder Road runs out next week. Renewing it for four more weeks is £96 from the council. Shall I go ahead? We will need it at least until the dormer is weathertight.',
          'Olu',
        ],
      },
      {
        from: 'me',
        to: ['olu'],
        h: 2,
        text: [
          'Yes please, four weeks. And ask the skip company to swap it for an empty one on the same day, so we are not paying for two visits.',
          'Maya',
        ],
      },
    ],
  },
  {
    id: 'c-insurance-renewal',
    account: 'work',
    subject: 'Contractor’s all-risks renewal',
    labels: ['finance'],
    last: { days: 4, hour: 10 },
    place: 'inbox',
    snooze: 3,
    messages: [
      {
        from: 'wexcombe',
        to: ['me'],
        h: 0,
        text: [
          'Dear Maya,',
          'Your contractor’s all-risks policy is due for renewal next month. The insurer has quoted £6,742 for the year, up from £6,120, mostly because of the higher contract values you declared. The renewal schedule is attached.',
          'Kind regards,\nFelix Andersson\nWexcombe Brokers',
        ],
        attachments: [{ name: 'CAR renewal schedule.pdf', kind: 'pdf', size: kb(410) }],
      },
      {
        from: 'me',
        to: ['wexcombe'],
        h: 5,
        text: [
          'Hi Felix,',
          'Two changes before we renew: the old pickup was sold, so it can come off the plant list, and our largest single contract this year is £186,000, not £240,000.',
          'Maya',
        ],
      },
      {
        from: 'wexcombe',
        to: ['me'],
        h: 50,
        text: [
          'Dear Maya,',
          'With those changes the insurer has come down to £6,288. I need your instruction to renew **within 14 days**, so that cover carries on without a gap.',
          'Felix',
        ],
      },
    ],
  },
  {
    id: 'c-near-miss',
    account: 'work',
    subject: 'Near miss at Larch Grove',
    labels: ['site'],
    last: { days: 52, hour: 17 },
    place: 'archive',
    starred: true,
    messages: [
      {
        from: 'aisha',
        to: ['me'],
        cc: ['ruth'],
        h: 0,
        text: [
          'Maya, Ruth,',
          'A scaffold board slipped off the second lift this afternoon and landed in the garden. Nobody was underneath and nobody was hurt. What we have done already:',
          '- stopped work on the scaffold for the rest of the day\n- the scaffolder is coming at 7am to check every lift\n- toe boards and brick guards on the whole run before anyone goes back up',
          'I have written it up in the accident book. Aisha',
        ],
      },
      {
        from: 'ruth',
        to: ['aisha', 'me'],
        h: 2,
        text: [
          'Thank you for acting so quickly, Aisha. Please run a toolbox talk on it for everyone on site before work tomorrow, and the same on the other sites this week.',
          'Ruth',
        ],
      },
      {
        from: 'me',
        to: ['aisha', 'ruth'],
        h: 20,
        text: [
          'I have updated the risk assessment for working at height on all four sites and added a daily scaffold check to the site diary. The scaffolder’s inspection this morning found two more loose boards, now fixed.',
          'Maya',
        ],
      },
    ],
  },
  {
    id: 'c-elm-court',
    account: 'work',
    subject: 'Pricing the Elm Court enquiry',
    labels: ['clients'],
    last: { days: 1, hour: 16 },
    place: 'inbox',
    unread: 1,
    messages: [
      {
        from: 'callum',
        to: ['me', 'kenji'],
        h: 0,
        text: [
          'We have a good enquiry from a couple at 6 Elm Court: a two-storey side extension with a kitchen below and a bedroom and bathroom above. They would like a ballpark before they commit to drawings. Can we give them one this week?',
          'Callum',
        ],
      },
      {
        from: 'kenji',
        to: ['callum', 'me'],
        h: 3,
        text: [
          'I can do a range from the site photos and their sketch. Two-storey jobs have been coming out between £2,600 and £3,100 a square metre for us lately, before the kitchen itself.',
          'Kenji',
        ],
      },
      {
        from: 'me',
        to: ['callum', 'kenji'],
        h: 4,
        text: [
          'Before we send a number, the capacity question: with Larch Grove, Alder Road and the café, the earliest we could start is about four months away. Better to tell them that now than after they fall for the price.',
          'Maya',
        ],
      },
      {
        from: 'kenji',
        to: ['callum', 'me'],
        h: 29,
        text: [
          'Estimate attached. For about 38 square metres over two floors, I have:',
          '- shell, roof and windows: £74,000 to £82,000\n- fit-out, bathroom included: £28,000 to £33,000\n- kitchen: an allowance of £18,000',
          'So **£120,000 to £133,000 plus VAT**, assuming no surprises with the drains. I have listed the other assumptions on the second tab.',
          'Kenji',
        ],
        attachments: [{ name: 'Elm Court estimate v1.xlsx', kind: 'sheet', size: kb(61) }],
      },
    ],
  },
  {
    id: 'c-shutdown-cover',
    account: 'work',
    subject: 'Cover for the shutdown week',
    labels: [],
    last: { days: 2, hour: 15 },
    place: 'inbox',
    messages: [
      {
        from: 'hannah',
        to: ['me'],
        h: 0,
        text: [
          'Maya, the studio closes for a week soon and I need to tell the clients who to call if something goes wrong on a site. Who is on the emergency rota?',
          'Hannah',
        ],
      },
      {
        from: 'me',
        to: ['hannah'],
        h: 3,
        text: [
          'Thanks for chasing this. The rota:',
          '- first half of the week: Aisha, on +44 7700 900214\n- second half: Dev, on +44 7700 900231\n- for anything with money or insurance: me',
          'All four sites will be weathertight and locked, and the scaffolds alarmed. Can you add the rota to the client letters?',
          'Maya',
        ],
      },
    ],
  },
  {
    id: 'c-cafe-dates',
    account: 'work',
    subject: 'Teasel Café: dates for the refit',
    labels: ['clients'],
    last: { days: 90, hour: 14 },
    place: 'archive',
    messages: [
      {
        from: 'elena',
        to: ['me'],
        h: 0,
        text: [
          'Hi Maya,',
          'I can close the café for two weeks at most. Any longer and my regulars will find somewhere else, and I will not blame them. Can the whole refit fit inside two weeks?',
          'Elena',
        ],
      },
      {
        from: 'me',
        to: ['elena'],
        h: 5,
        text: [
          'Hi Elena,',
          'Yes, if we do the preparation before you close. The plan:',
          '1. Weeks before: Wrenfield make the counter and the shelving in their workshop.\n2. Closure week one: strip-out, electrics, plaster and the floor.\n3. Closure week two: counter in, decorating, lights, a deep clean.',
          'You would reopen on the Saturday at the end of week two.',
          'Maya',
        ],
      },
      {
        from: 'elena',
        to: ['me'],
        h: 26,
        text: [
          'Perfect. I will put a sign in the window and bake something special for the reopening. Thank you!',
          'Elena',
        ],
      },
    ],
  },
  {
    id: 'c-timesheets',
    account: 'work',
    subject: 'Timesheets: two missing',
    labels: ['finance'],
    last: { days: 7, hour: 9 },
    place: 'archive',
    messages: [
      {
        from: 'hannah',
        to: ['me'],
        h: 0,
        text: [
          'Morning Maya. I am still missing timesheets from Dev and Olu for last week, and I cannot invoice Larch Grove until I have Dev’s. Could you give them a nudge? Hannah',
        ],
      },
      {
        from: 'me',
        to: ['hannah'],
        h: 1,
        text: [
          'Both chased. Olu’s is in already, and Dev says his will be with you by lunch.',
          'Maya',
        ],
      },
    ],
  },
  {
    id: 'c-scaffold-alder',
    account: 'work',
    subject: 'Scaffold for Alder Road',
    labels: ['site'],
    last: { days: 27, hour: 10 },
    place: 'archive',
    messages: [
      {
        from: 'olu',
        to: ['me'],
        h: 0,
        text: [
          'Maya, two scaffold quotes for Alder Road:',
          '- Upright Access: £3,150 for eight weeks, £290 for each week after\n- Talbot Scaffolding: £2,780 for eight weeks, £340 for each week after',
          'Upright are dearer, but they put up Larch Grove with no trouble, and the dormer could easily run past eight weeks. I would go with them.',
          'Olu',
        ],
      },
      {
        from: 'me',
        to: ['olu'],
        h: 2,
        text: [
          'Agreed, Upright. Please book them for the start date and send me their insurance certificate.',
          'Maya',
        ],
      },
      {
        from: 'olu',
        to: ['me'],
        h: 5,
        text: [
          'Booked for the Monday of the start week, and their certificate is in the job folder. They need the parking suspension in place the day before.',
          'Olu',
        ],
      },
    ],
  },
  {
    id: 'c-shopfront-glazing',
    account: 'work',
    subject: 'Teasel Café: shopfront glazing',
    labels: ['suppliers'],
    last: { days: 75, hour: 11 },
    place: 'archive',
    messages: [
      {
        from: 'nadia',
        to: ['me'],
        h: 0,
        text: [
          'Dear Maya,',
          'Thank you for the enquiry. Our quote for the new shopfront at Teasel Café is attached: two fixed panes and a single door in a slim aluminium frame, in the dark bronze colour, at £7,960 fitted.',
          'Kind regards,\nNadia',
        ],
        attachments: [{ name: 'Vantry quote Q-5518.pdf', kind: 'pdf', size: kb(276) }],
      },
      {
        from: 'me',
        to: ['nadia'],
        h: 4,
        text: [
          'Thanks Nadia. Please could you requote with laminated glass on the fixed panes, since it faces the street, and a closer on the door that holds it open on warm days?',
          'Maya',
        ],
      },
      {
        from: 'nadia',
        to: ['me'],
        h: 28,
        text: [
          'Of course. With laminated glass and a hold-open closer, the price is £8,640 fitted. Lead time is five weeks from your order.',
          'Nadia',
        ],
      },
    ],
  },
  {
    id: 'c-engineer-fee',
    account: 'work',
    subject: 'Fee proposal: Quince Terrace basement',
    labels: ['suppliers'],
    last: { days: 110, hour: 9 },
    place: 'archive',
    messages: [
      {
        from: 'ingrid',
        to: ['me'],
        h: 0,
        text: [
          'Dear Maya,',
          'My fee proposal for the Quince Terrace basement is attached: underpinning design, the new opening in the spine wall, and two site visits, for a fixed £2,450. Calculations within three working days of complete drawings.',
          'Ingrid Solberg\nSolberg Fenn Engineering',
        ],
        attachments: [{ name: 'Fee proposal SF-311.pdf', kind: 'pdf', size: kb(132) }],
      },
      {
        from: 'me',
        to: ['ingrid'],
        h: 26,
        text: [
          'Thank you Ingrid, we accept. Tomasz will send the drawings by the end of the week.',
          'Maya',
        ],
      },
    ],
  },
  {
    id: 'c-mill-lane-pd',
    account: 'work',
    subject: 'Mill Lane: permitted development check',
    labels: ['planning'],
    last: { days: 140, hour: 15 },
    place: 'archive',
    messages: [
      {
        from: 'harriet',
        to: ['me'],
        cc: ['gareth'],
        h: 0,
        text: [
          'Dear Maya, dear Mr Lloyd,',
          'I have checked the garden studio against the permitted development rules. It does not need planning permission, provided that:',
          '- it stays under 2.5m high, because it is within 2m of the boundary\n- it covers less than half the garden\n- it is used for things that go with the house, not as a separate dwelling',
          'The drawings meet all three.',
          'Harriet Vance',
        ],
      },
      {
        from: 'gareth',
        to: ['harriet'],
        cc: ['me'],
        h: 5,
        text: [
          'Thank you. Would a small toilet in the studio change that? My mother might use it as a painting room.',
          'Gareth',
        ],
      },
      {
        from: 'harriet',
        to: ['gareth'],
        cc: ['me'],
        h: 24,
        text: [
          'A toilet on its own is fine. What would change it is a bedroom or a kitchen, which would make it look like somewhere to live. A painting room is exactly what the rules allow.',
          'Harriet',
        ],
      },
    ],
  },
  {
    id: 'c-leave-tomasz',
    account: 'work',
    subject: 'Leave request: Tomasz',
    labels: [],
    last: { days: 65, hour: 11 },
    place: 'archive',
    messages: [
      {
        from: 'tomasz',
        to: ['me'],
        h: 0,
        text: [
          'Hi Maya, could I take two weeks off to visit my family in Gdańsk? I would make sure Larch Grove has its drawings before I go, and Callum has said he will cover any queries.',
          'Tomasz',
        ],
      },
      {
        from: 'me',
        to: ['tomasz'],
        cc: ['callum'],
        h: 2,
        text: [
          'Of course, approved. It is in the leave calendar. Have a lovely time, and please leave Callum a short note of anything that is live.',
          'Maya',
        ],
      },
    ],
  },
  {
    id: 'c-neighbours-drive',
    account: 'work',
    subject: 'Larch Grove: the neighbours’ drive',
    labels: ['clients', 'site'],
    last: { days: 128, hour: 18 },
    place: 'archive',
    messages: [
      {
        from: 'dana',
        to: ['me'],
        h: 0,
        text: [
          'Hi Maya, a bit awkward: our neighbours at number 16 say the skip lorry blocked their drive this morning and they were late for the school run. They were nice about it, but I would like to keep it that way.',
          'Dana',
        ],
      },
      {
        from: 'me',
        to: ['dana'],
        h: 1,
        text: [
          'I am sorry, Dana. I have spoken to the skip company: from now on, collections are after 9:30, and the driver will knock at 16 if he needs to stop near their drive. I will drop a note through their door too.',
          'Maya',
        ],
      },
      {
        from: 'dana',
        to: ['me'],
        h: 20,
        text: [
          'They got your note and a box of biscuits from Aisha. All is well. Thank you!',
          'Dana',
        ],
      },
    ],
  },
  {
    id: 'c-alder-quotation',
    account: 'work',
    subject: 'Alder Road: our quotation',
    labels: ['clients'],
    last: { days: 120, hour: 16 },
    place: 'archive',
    messages: [
      {
        from: 'me',
        to: ['anita', 'rajesh'],
        h: 0,
        text: [
          'Dear Anita and Rajesh,',
          'Thank you for showing us round. Our quotation for the loft conversion is attached: the rear dormer, a new stair, a bedroom with a shower room, and the structure Ingrid has designed. The total is £68,450 plus VAT, with the payment stages set out on page four.',
          'Kind regards,\nMaya Okafor\nHalden & Rowe',
        ],
        attachments: [{ name: 'Halden & Rowe quotation Q-2231.pdf', kind: 'pdf', size: kb(724) }],
      },
      {
        from: 'rajesh',
        to: ['me'],
        cc: ['anita'],
        h: 50,
        text: [
          'Thanks Maya. Two questions. Does the price include building control fees? And can the shower room have underfloor heating?',
          'Rajesh',
        ],
      },
      {
        from: 'me',
        to: ['rajesh'],
        cc: ['anita'],
        h: 53,
        text: [
          'Hi Rajesh. Building control fees are included, as item 2.4. Electric underfloor heating in the shower room adds £780, and I would recommend it for a room in the roof.',
          'Maya',
        ],
      },
    ],
  },
  {
    id: 'c-steel-calc',
    account: 'work',
    subject: 'Alder Road: steel calculation query',
    labels: ['suppliers', 'site'],
    last: { days: 18, hour: 16 },
    place: 'archive',
    messages: [
      {
        from: 'tomasz',
        to: ['ingrid'],
        cc: ['me', 'kenji'],
        h: 0,
        text: [
          'Hi Ingrid,',
          'A query on the Alder Road calculations. The ridge beam bears on the party wall, and the padstone you show needs 215mm of solid brick. The wall is only 100mm thick at that point, because the chimney flue runs up behind it. Can the beam bear somewhere else?',
          'Tomasz',
        ],
      },
      {
        from: 'ingrid',
        to: ['tomasz'],
        cc: ['me', 'kenji'],
        h: 20,
        text: [
          'Hi Tomasz,',
          'Good catch. I have moved the bearing 600mm along the wall, clear of the flue, and changed the beam to a 152 UC so it carries the longer span. Revised calculations attached.',
          'Ingrid',
        ],
        attachments: [{ name: 'Alder Road calcs rev 2.pdf', kind: 'pdf', size: mb(1.1) }],
      },
      {
        from: 'kenji',
        to: ['me'],
        h: 23,
        text: [
          'The heavier section adds about £240 in steel and half a day of fitting. Not worth a variation for the client. We will absorb it.',
          'Kenji',
        ],
      },
      {
        from: 'tomasz',
        to: ['ingrid'],
        cc: ['me'],
        h: 26,
        text: ['That works with the drawings. Thank you, Ingrid. I will update A-201.', 'Tomasz'],
      },
      {
        from: 'me',
        to: ['ingrid', 'tomasz'],
        cc: ['kenji'],
        h: 28,
        text: [
          'Thanks both. I have sent rev 2 of the calculations to building control with the drawings, and ordered the steel on the new section.',
          'Maya',
        ],
      },
    ],
  },
]

/* -------------------------------------------------------------------------- */
/* Personal threads                                                           */
/* -------------------------------------------------------------------------- */

export const PERSONAL_THREADS: readonly ThreadScript[] = [
  {
    id: 'c-boiler',
    account: 'personal',
    subject: 'Boiler losing pressure again',
    labels: [],
    last: { minutes: 290 },
    place: 'inbox',
    starred: true,
    messages: [
      {
        from: 'me',
        to: ['kieran'],
        cc: ['repairs'],
        h: 0,
        text: [
          'Hi Kieran,',
          "The boiler at Flat 4 is losing pressure again. I top it up to 1.5 bar in the evening and by the next morning it's down to about 0.5, which is where it cuts out. I've been doing this every day since the weekend.",
          "There's no visible leak under the boiler or around the radiators that I can find. A photo of the gauge from this morning is attached.",
          'Could you arrange for someone to look at it this week, please? It was serviced in the spring and the engineer said the expansion vessel might need replacing.',
          'Thanks,\nMaya',
        ],
        attachments: [
          {
            name: 'Boiler gauge.jpg',
            kind: 'picture',
            size: mb(1.8),
            art: 'boiler-gauge',
            alt: PICTURE_ALT['boiler-gauge'],
          },
        ],
      },
      {
        from: 'repairs',
        to: ['me'],
        cc: ['kieran'],
        h: 4,
        text: [
          'Dear Ms Okafor,',
          'Thank you for reporting this. We have logged it as a repair under reference **HF-20417**. Please quote this reference in any further correspondence.',
          'Your property manager will be in touch to arrange access with our heating contractor.',
          'Kind regards,\nRepairs desk\nHolloway & Finch Lettings',
        ],
      },
      {
        from: 'kieran',
        to: ['me'],
        cc: ['repairs'],
        h: 52,
        text: [
          'Hi Maya,',
          "Sorry for the slow reply, it's been a busy few days here. I've spoken to the landlord and he's happy for the contractor to go ahead. Their engineer can come next week, in the morning between 8 and 12.",
          "If you can't be in, we can use the office keys. Just let me know which you'd prefer.",
          'Best,\nKieran',
        ],
      },
      {
        from: 'me',
        to: ['kieran'],
        cc: ['repairs'],
        h: 220,
        text: [
          'Hi Kieran,',
          "I took this morning off work to be in for the engineer and nobody came. I waited until half twelve and nobody called either. I rang your office at eleven and was told someone would ring me back, but they didn't.",
          'The boiler is still dropping to 0.5 bar overnight. Could you find out what happened and give me a new time, please? I would rather not lose another morning.',
          'Maya',
        ],
      },
      {
        from: 'kieran',
        to: ['me'],
        cc: ['repairs'],
        h: 245,
        text: [
          'Hi Maya,',
          "I'm really sorry about this morning. The contractor had the job in their diary for a different day, and nobody on their side picked it up. That's not good enough and I've told them so.",
          "I've asked them to call you directly to rebook, and to put you first on the list. In the meantime please keep topping it up as you have been.",
          'Apologies again,\nKieran',
        ],
      },
      {
        from: 'repairs',
        to: ['me'],
        cc: ['kieran'],
        h: 268,
        text: [
          'Dear Ms Okafor,',
          'Further to Kieran’s email, our heating contractor has been asked to contact you to arrange a new appointment under reference HF-20417.',
          'Kind regards,\nRepairs desk\nHolloway & Finch Lettings',
        ],
      },
      {
        from: 'me',
        to: ['kieran'],
        cc: ['repairs'],
        h: 290,
        text: [
          'Hi Kieran,',
          'Nobody from the contractor has called. This morning the boiler had dropped below 0.5 bar and cut out, so there was no hot water before work and the flat was cold.',
          "I appreciate this isn't your fault, but it has now been nearly two weeks. Could you please send me **a confirmed date and time in writing** by the end of tomorrow? If the contractor can't manage that, I'd ask that the landlord uses another one.",
          'Thanks,\nMaya',
        ],
      },
    ],
  },
  {
    id: 'c-wedding-seating',
    account: 'personal',
    subject: 'Wedding: seating plan',
    labels: ['family'],
    last: { days: 1, hour: 20 },
    place: 'inbox',
    starred: true,
    unread: 1,
    messages: [
      {
        from: 'ada',
        to: ['me', 'grace', 'jonas'],
        h: 0,
        text: [
          'Hello all,',
          "The venue wants a seating plan with the final numbers, so this is me asking for help before I lose my mind. We're at 104 guests. The barn takes ten round tables of ten plus the top table.",
          'What I need from you:',
          "- Mum: which of the church lot can sit together, and who absolutely can't\n- Jonas: your family and friends, and who needs to be near whom\n- Maya: be the sensible one, as usual",
          "I'll do a first version once I've heard from everyone.",
          'Ada x',
        ],
      },
      {
        from: 'grace',
        to: ['ada', 'me', 'jonas'],
        h: 5,
        text: [
          'My darling,',
          'The most important thing: Auntie Ngozi and Uncle Femi must not be at the same table. Not next to each other, not opposite. You know why and I will not write it down.',
          'Mrs Adebayo and the choir ladies can sit together, they will be happy. Put Pastor John near the front because his hearing is not good.',
          'Love,\nMum',
        ],
      },
      {
        from: 'me',
        to: ['ada', 'grace', 'jonas'],
        h: 20,
        text: [
          'Some thoughts from the sensible one:',
          "- Put Ngozi on a table near the dance floor and Femi near the garden doors. They won't cross paths until the dancing, and by then nobody minds.\n- Keep the cousins together on one table. They'll be loud anyway, so let them be loud in one place.\n- Uncle Femi's knee: an end seat with room for his stick.\n- Don't seat Jonas's friends on one island. Mix a couple of ours in so the tables talk to each other.",
          "Happy to draw it up if that helps, Ada. I've done this for site layouts, it can't be harder than that.",
          'Maya',
        ],
      },
      {
        from: 'jonas',
        to: ['ada', 'me', 'grace'],
        h: 46,
        text: [
          'Hi everyone,',
          "My side is 22 people, most of them flying in from Hamburg. A few of my aunts don't speak much English, so it would be good if they sat with my cousins Lukas and Mira, who can translate (and will happily translate the speeches, with commentary).",
          'Oma uses a wheelchair, so she needs a table close to the top table with no steps on the way. My friends from university can go anywhere. I agree with Maya, mix them in.',
          'Danke for organising all this,\nJonas',
        ],
      },
      {
        from: 'ada',
        to: ['me', 'grace', 'jonas'],
        h: 70,
        text: [
          "Okay. Version three is attached, with everyone's notes in it.",
          "Ngozi is on table 2 and Femi on table 9, which is about as far apart as the barn allows. Oma is on table 1 with Lukas and Mira, right by the top table. The cousins have table 6 and I've given them the table nearest the bar, which may be a mistake.",
          "Tell me what's wrong with it. Something will be.",
          'Ada x',
        ],
        attachments: [
          {
            name: 'Seating plan v3.png',
            kind: 'picture',
            size: mb(1.2),
            art: 'seating-chart',
            alt: PICTURE_ALT['seating-chart'],
          },
        ],
      },
      {
        from: 'grace',
        to: ['ada', 'me', 'jonas'],
        h: 100,
        text: [
          'It is very good. But where are the children? There are eleven of them under ten and they cannot all sit with their parents, there will be no room for plates.',
          'Love,\nMum',
        ],
      },
      {
        from: 'me',
        to: ['ada', 'grace', 'jonas'],
        h: 130,
        text: [
          'Mum has a point. What about a kids’ table by the garden doors, with the parents on the two tables either side? They can see them and the children can get out to the lawn without walking across the dance floor.',
          "I'll make up activity packs for it: colouring, a quiz about the two of you, some sweets that don't stain. Chidi said he'd help, which means I'll do it and he'll eat the sweets.",
          'Maya',
        ],
      },
      {
        from: 'jonas',
        to: ['ada', 'me', 'grace'],
        h: 190,
        text: [
          "I love the kids' table. One small change from me: can we swap tables 4 and 7? My boss is on 4 and he'd be much happier near the people from my football team than near my old teachers.",
          'Otherwise I think v3 is nearly there.',
          'Jonas',
        ],
      },
      {
        from: 'ada',
        to: ['me', 'grace', 'jonas'],
        h: 240,
        text: [
          "Done: kids' table by the garden doors, tables 4 and 7 swapped, and Pastor John moved one table closer, as requested by Mum twice on the phone.",
          "I'm sending it to the venue at the end of the week, so this is your last chance for complaints. After that anyone who moves a place card answers to me.",
          'Thank you all. I genuinely could not have done it without you, especially the sensible one.',
          'Ada x',
        ],
      },
    ],
  },
  {
    id: 'c-marathon-block',
    account: 'personal',
    subject: 'Spring marathon: training block',
    labels: ['running'],
    last: { days: 2, hour: 19 },
    place: 'inbox',
    starred: true,
    unread: 1,
    messages: [
      {
        from: 'lena',
        to: ['me'],
        cc: ['bridget'],
        h: 0,
        text: [
          'Hi Maya,',
          "Here's my idea for the sixteen weeks before Harbourside. Bridget, I've copied you so the club knows we're both after places.",
          '1. Weeks 1 to 4, base: 35 to 45 km a week, all easy, one set of strides\n2. Weeks 5 to 8, strength: 45 to 55 km, hill reps on the track night\n3. Weeks 9 to 13, marathon pace: 55 to 70 km, long runs with blocks at goal pace\n4. Weeks 14 to 16, taper: back down to 35 km by race week',
          '**Long runs on Sunday mornings, 8:00 from the clubhouse.** We can take turns choosing the route.',
          'What do you think? Too much, too little?',
          'Lena',
        ],
      },
      {
        from: 'me',
        to: ['lena'],
        h: 5,
        text: [
          'Love it. The mileage looks right for me, maybe a touch high in the marathon pace block given work, but let’s see how I feel.',
          "What paces are you thinking? I'd like to go under 3:45 this time, which is about 5:20 per km. Easy runs closer to 6:30.",
          'Maya',
        ],
      },
      {
        from: 'lena',
        to: ['me'],
        h: 26,
        text: [
          "3:45 is very doable for you. I'm aiming for 3:40, so we can share most long runs and I'll drift ahead on the pace blocks.",
          "I've attached the course map. It's one big loop: through the park, along the river path, back over the bridge. Flat apart from the climb out of the underpass around 30 km, which we should practise. The organisers' page has the water stations: [course and water stations](https://harboursidemarathon.example/course).",
          'Lena',
        ],
        attachments: [
          {
            name: 'Harbourside route.png',
            kind: 'picture',
            size: kb(940),
            art: 'marathon-route',
            alt: PICTURE_ALT['marathon-route'],
          },
        ],
      },
      {
        from: 'me',
        to: ['lena'],
        h: 30,
        text: [
          "Perfect. We'll find an underpass hill near the club. The ramp up from the canal towpath is about the same length.",
          'Agreed on paces. I’ll put the plan into my calendar tonight.',
        ],
      },
      {
        from: 'me',
        to: ['lena'],
        h: 31,
        text: [
          'Forgot to ask: should we do a tune-up half somewhere around week 10? It would tell us if the goal times are honest.',
        ],
      },
      {
        from: 'lena',
        to: ['me'],
        h: 52,
        text: [
          'Yes, good idea. The Riverside Half falls in week 10 exactly, and it’s flat. Entries close soon, so I’d sign up this week.',
          "Plan: run it at goal half pace, not flat out, then an easy 5 km the day after. If we're both comfortably under 1:45, the marathon times stand.",
          "See you at the clubhouse. I'll bring the gels I keep threatening you with.",
          'Lena',
        ],
      },
    ],
  },
  {
    id: 'c-book-club',
    account: 'personal',
    subject: "Book club: next month's book",
    labels: [],
    last: { days: 1, hour: 21 },
    place: 'inbox',
    unread: 2,
    messages: [
      {
        from: 'zainab',
        to: ['me', 'priya', 'matteo', 'freya'],
        h: 0,
        text: [
          'Hello lovely readers,',
          'Time to pick the next one. The shortlist from last time:',
          '- Whatever the Tide Leaves, Tunde Ashiru: a fishing family over three generations, short and sad\n- Nine Winters at Kessel Point, Margit Holm: a lighthouse keeper and a missing letter, a bit of a mystery\n- The Lamplighter’s Ledger, Odile Ferrant: long, funny, a con artist in a seaside town',
          'Vote by replying. Also, I hosted the last two, so I’d love someone else to take it this time.',
          'Z x',
        ],
      },
      {
        from: 'priya',
        to: ['zainab', 'me', 'matteo', 'freya'],
        h: 3,
        text: [
          "Kessel Point for me, I love a lighthouse. I can't host though, the kitchen is currently a hole in the floor.",
          'P',
        ],
      },
      {
        from: 'matteo',
        to: ['zainab', 'me', 'priya', 'freya'],
        h: 5,
        text: [
          "Whatever the Tide Leaves. The Lamplighter one is 600 pages and we all know I won't finish it, I'll just turn up and agree with Freya.",
          'M',
        ],
      },
      {
        from: 'me',
        to: ['zainab', 'priya', 'matteo', 'freya'],
        h: 8,
        text: [
          "Tide Leaves for me too. My mum keeps telling me to read it, so I'd get credit at home as well.",
          "I'd offer my flat, but the boiler is in a mood and I can't promise anyone hot water or a warm room. I'll bring food wherever we end up.",
          'Maya',
        ],
      },
      {
        from: 'freya',
        to: ['zainab', 'me', 'priya', 'matteo'],
        h: 22,
        text: [
          "Tide Leaves, and I'll host! The sofa is new and the cat has mostly accepted it. Usual start time, and I'll do drinks.",
          'Freya',
        ],
      },
      {
        from: 'zainab',
        to: ['me', 'priya', 'matteo', 'freya'],
        h: 26,
        text: [
          "That's three for Whatever the Tide Leaves, so it wins. Freya is hosting, thank you!",
          'Food sign-up so we don’t end up with five bags of crisps again: Maya said food, so Maya, could you do a main? Everyone else, reply with what you’re bringing.',
          'Z x',
        ],
      },
      {
        from: 'priya',
        to: ['zainab', 'me', 'matteo', 'freya'],
        h: 40,
        text: [
          "I'll bring my dal and some rice. Maya, if you're doing a main, shall I make it a side instead so we don't have two curries?",
          'P',
        ],
      },
      {
        from: 'matteo',
        to: ['zainab', 'me', 'priya', 'freya'],
        h: 45,
        text: [
          "Dessert from me. My nonna's tiramisu, which is the only thing I can make, so you'll get it every time.",
          "Also I've started the book and it's already made me sad on a bus. Good choice.",
          'M',
        ],
      },
    ],
  },
  {
    id: 'c-dentist',
    account: 'personal',
    subject: 'Your appointment at Larkspur Dental',
    labels: [],
    last: { days: 3, hour: 9 },
    place: 'inbox',
    snooze: 1,
    messages: [
      {
        from: 'carys',
        to: ['me'],
        h: 0,
        text: [
          'Dear Maya,',
          'This is a reminder that your six-monthly check-up with Dr Aziz is booked for next week at 3:40pm.',
          'If you need to change it, please let us know at least 24 hours before so we can offer the time to someone else.',
          'Kind regards,\nCarys\nReception, Larkspur Dental',
        ],
      },
      {
        from: 'me',
        to: ['carys'],
        h: 2,
        text: [
          'Hi Carys,',
          "Thanks for the reminder. The afternoon is hard for me with work. Is there anything earlier the same day, ideally before 9? I'd also like to book a hygienist appointment while I'm there if there's room.",
          'Many thanks,\nMaya Okafor',
        ],
      },
      {
        from: 'carys',
        to: ['me'],
        h: 24,
        text: [
          'Dear Maya,',
          "I've moved your check-up to **8:10am** the same day with Dr Aziz, and booked you in with our hygienist straight after at 8:40. You should be away by quarter past nine.",
          'Please arrive five minutes early so we can update your medical history.',
          'Kind regards,\nCarys',
        ],
      },
    ],
  },
  {
    id: 'c-mum-60th',
    account: 'personal',
    subject: "Mum's 60th",
    labels: ['family'],
    last: { days: 31, hour: 20 },
    place: 'archive',
    messages: [
      {
        from: 'chidi',
        to: ['ada', 'me'],
        h: 0,
        text: [
          'Sisters,',
          "Mum is 60 soon, in case either of you forgot (Ada, I'm looking at you). I think we should do a surprise lunch. Not a party, she'd hate a party. A long lunch somewhere nice with family and her closest friends.",
          "I've started a guest list, attached. About 25 people. Add anyone I've missed and DO NOT reply to Mum's email address by accident.",
          'Chidi',
        ],
        attachments: [{ name: 'Mum 60th guest list.docx', kind: 'document', size: kb(46) }],
      },
      {
        from: 'ada',
        to: ['chidi', 'me'],
        h: 3,
        text: [
          "Rude, I did not forget. I love this. She'd cry, in a good way.",
          "What about Oriel's, the place by the river she went to for Dad's birthday? She hasn't stopped talking about their fish. We should split the costs three ways.",
          'Ada x',
        ],
      },
      {
        from: 'me',
        to: ['chidi', 'ada'],
        h: 6,
        text: [
          "Count me in. Oriel's is a lovely idea. I'll call them in the morning and ask about a private room. Things we need to sort:",
          '- The room and a set menu\n- Someone to get Mum there without her guessing (Dad?)\n- A cake\n- A photo board, which I can do if you both send me pictures',
          "I added Mrs Adebayo and Auntie Bisi to the list, they'd never forgive us.",
          'Maya',
        ],
      },
      {
        from: 'chidi',
        to: ['ada', 'me'],
        h: 26,
        text: [
          "Dad is in. He's going to tell her he's taking her out for lunch, just the two of them, which is apparently suspicious enough that he's practising his face.",
          "Maya, did Oriel's get back to you?",
        ],
      },
      {
        from: 'ada',
        to: ['chidi', 'me'],
        h: 30,
        text: [
          "Cake sorted: Auntie Ngozi's friend Folake makes them, she'll do two tiers with Mum's favourite lemon. She has sworn to tell no one, which with that side of the family means about a week.",
          'Ada x',
        ],
      },
      {
        from: 'me',
        to: ['chidi', 'ada'],
        h: 50,
        text: [
          "Booked. Oriel's upstairs room holds 30, set menu with the fish and a vegetarian option, and they'll keep the room until five so nobody has to rush.",
          'I paid the £250 deposit. With the menu, the cake and the flowers, it comes to about **£85 each** for the three of us. Send it whenever, no rush.',
          'I’ll start the photo board this weekend. Send me your embarrassing ones.',
          'Maya x',
        ],
      },
    ],
  },
  {
    id: 'c-relay-team',
    account: 'personal',
    subject: 'Relay team for the winter series',
    labels: ['running'],
    last: { days: 16, hour: 18 },
    place: 'archive',
    messages: [
      {
        from: 'bridget',
        to: ['me', 'lena', 'kofi'],
        h: 0,
        text: [
          'Hi all,',
          "The winter series relay is back and the club would like to enter a mixed team of four. Each leg is about 5 km on the park course, cross-country shoes advised as it's usually mud by the second lap.",
          "You three plus me would make a strong team. Can you let me know by the end of next week if you're in?",
          'Bridget\nFernhill Harriers',
        ],
      },
      {
        from: 'me',
        to: ['bridget', 'lena', 'kofi'],
        h: 2,
        text: [
          "I'm in. I'll happily take the first leg so I can spend the rest of the morning cheering with a coffee.",
          'Maya',
        ],
      },
      {
        from: 'lena',
        to: ['bridget', 'me', 'kofi'],
        h: 5,
        text: ["In! I'll take leg 3, the one with the hill. Someone has to.", 'Lena'],
      },
      {
        from: 'kofi',
        to: ['bridget', 'me', 'lena'],
        h: 20,
        text: [
          'Hi Bridget, thanks for thinking of me. Small problem: I’m not actually a member yet. Maya keeps dragging me along on Tuesdays. Am I allowed to run, or should I join first?',
          'Kofi',
        ],
      },
      {
        from: 'bridget',
        to: ['me', 'lena', 'kofi'],
        h: 26,
        text: [
          'Kofi, you need to be a member to run in a club team, but you can join online in two minutes and the first year is half price. Do it before the entries close and you’re fine.',
          'So the team is:',
          '1. Maya\n2. Kofi\n3. Lena\n4. Me, bringing it home',
          "I'll send the entry in once Kofi's membership shows up. Wear club vests please.",
          'Bridget',
        ],
      },
    ],
  },
  {
    id: 'c-weekend-away',
    account: 'personal',
    subject: 'Weekend away in March?',
    labels: [],
    last: { days: 38, hour: 21 },
    place: 'archive',
    messages: [
      {
        from: 'kofi',
        to: ['freya', 'me'],
        h: 0,
        text: [
          "Right, we've talked about this for two years. Let's actually do it.",
          "I found a converted barn that sleeps six, with a wood burner and a long walk from the door to a pub: [Heron Barn](https://stonecroftcottages.example/heron-barn). It's free for a weekend in March and it's about £110 each for two nights if four of us go.",
          'Who’s in?',
          'K',
        ],
      },
      {
        from: 'freya',
        to: ['kofi', 'me'],
        h: 2,
        text: [
          "Yes yes yes. I'll bring Tom if that's okay, which makes four. I'm also bringing board games and you can't stop me.",
          'F x',
        ],
      },
      {
        from: 'me',
        to: ['kofi', 'freya'],
        h: 4,
        text: [
          "I'm in. One condition: it's a few weeks before my marathon, so I'll need to do a long run on the Sunday morning. I'll be back for a late breakfast, and I'll cook it.",
          "Kofi, if you book I'll send you my share straight away.",
          'Maya',
        ],
      },
      {
        from: 'kofi',
        to: ['freya', 'me'],
        h: 26,
        text: [
          "Booked! Confirmation is in my inbox, I'll forward it. It's £108.50 each in the end, the cleaning fee was less than I thought.",
          "Maya, there's a lane along the river from the barn that goes for miles. Long run sorted. Breakfast very much accepted.",
          'K',
        ],
      },
    ],
  },
  {
    id: 'c-jollof',
    account: 'personal',
    subject: "Your grandmother's jollof",
    labels: ['family'],
    last: { days: 57, hour: 12 },
    place: 'archive',
    messages: [
      {
        from: 'grace',
        to: ['me'],
        h: 0,
        text: [
          'My darling,',
          'You asked me on the phone, so here it is. Your grandmother never wrote it down so this is how I make it. Measure with your eyes, like she did.',
          '1. Blend 4 tomatoes, 2 red peppers, 1 scotch bonnet and half an onion until smooth\n2. Fry the other half of the onion in oil until soft, then add 2 tablespoons of tomato purée and fry it until it darkens\n3. Pour in the blended mix and cook it down for 30 minutes, stirring, until the oil comes to the top\n4. Add thyme, curry powder, 2 bay leaves, a stock cube and salt\n5. Wash 3 cups of rice well and stir it in, with enough stock to just cover it\n6. Cover with foil and the lid and cook on very low heat. Do not keep opening it!\n7. When the rice is soft, turn up the heat for 5 minutes for the bottom pot',
          "The bottom pot is the best part. Don't let Chidi tell you otherwise, he has always eaten it first.",
          'Love,\nMum',
        ],
      },
      {
        from: 'me',
        to: ['grace'],
        h: 3,
        text: [
          "Thank you Mum! I'm printing this and sticking it inside the cupboard door. I'll make it this weekend and send you a photo so you can tell me what I did wrong.",
          'Maya x',
        ],
      },
    ],
  },
  {
    id: 'c-moving-help',
    account: 'personal',
    subject: 'Help moving on Saturday?',
    labels: [],
    last: { days: 80, hour: 19 },
    place: 'archive',
    messages: [
      {
        from: 'matteo',
        to: ['me'],
        h: 0,
        text: [
          'Ciao Maya,',
          "I finally have the keys to the new place! I'm moving on Saturday and I could really use another pair of hands. I've got a van from 9 until 4 and it's mostly boxes, a sofa and the bookcase you already know too well.",
          'Pizza and beer provided, obviously.',
          'Matteo',
        ],
      },
      {
        from: 'matteo',
        to: ['me'],
        h: 1,
        text: [
          'Also, in the spirit of honesty before you say yes: the lift in the new building is out of order. It’s the third floor.',
        ],
      },
      {
        from: 'me',
        to: ['matteo'],
        h: 3,
        text: [
          "Congratulations! Third floor and no lift is a test of friendship, and I accept. I'll come straight from my run, so I'll be with you by about 10. I'll bring my trolley from work, it'll save your back on the boxes.",
          'Please tell me the bookcase comes apart this time.',
          'Maya',
        ],
      },
    ],
  },
  {
    id: 'c-rent-review',
    account: 'personal',
    subject: 'Rent review',
    labels: [],
    last: { days: 47, hour: 11 },
    place: 'archive',
    messages: [
      {
        from: 'kieran',
        to: ['me'],
        h: 0,
        text: [
          'Hi Maya,',
          'As your tenancy is coming up for renewal, the landlord has reviewed the rent in line with the local market. The new rent would be £1,575 a month from the renewal date, up from £1,450. The formal notice is attached.',
          'If you have any questions, do get in touch.',
          'Best,\nKieran',
        ],
        attachments: [{ name: 'Rent review notice.pdf', kind: 'pdf', size: kb(212) }],
      },
      {
        from: 'me',
        to: ['kieran'],
        h: 50,
        text: [
          'Hi Kieran,',
          "Thanks for this. I'd like to stay, but I can't agree to an 8.6% rise. Two things I'd ask the landlord to weigh:",
          "- The boiler has lost pressure on and off for months and still hasn't been properly fixed\n- The damp patch in the bathroom ceiling was reported last winter and has come back",
          "Similar two-bed flats on the street are listed at around £1,500. I'd be happy to sign for another year at **£1,500 a month**, with the damp looked at before the renewal.",
          'Thanks,\nMaya',
        ],
      },
      {
        from: 'kieran',
        to: ['me'],
        h: 98,
        text: [
          'Hi Maya,',
          "Good news: the landlord has agreed to £1,500 a month for the next twelve months. He's also asked us to send someone to look at the bathroom ceiling, and I'll be in touch with a date.",
          "I'll send the renewal over for signing this week.",
          'Best,\nKieran',
        ],
      },
    ],
  },
  {
    id: 'c-deposit',
    account: 'personal',
    subject: 'Deposit protection certificate',
    labels: [],
    last: { days: 138, hour: 10 },
    place: 'archive',
    messages: [
      {
        from: 'kieran',
        to: ['me'],
        h: 0,
        text: [
          'Hi Maya,',
          'As required, your deposit of £1,673 remains protected with the tenancy deposit scheme. The updated certificate and the scheme’s information leaflet are attached. Please keep them somewhere safe.',
          'Best,\nKieran',
        ],
        attachments: [{ name: 'Deposit certificate.pdf', kind: 'pdf', size: kb(158) }],
      },
      {
        from: 'me',
        to: ['kieran'],
        h: 2,
        text: ['Thanks Kieran, received and saved.', 'Maya'],
      },
    ],
  },
  {
    id: 'c-race-entry',
    account: 'personal',
    subject: 'Club entries: Harbourside Marathon',
    labels: ['running'],
    last: { days: 66, hour: 19 },
    place: 'archive',
    messages: [
      {
        from: 'bridget',
        to: ['me'],
        h: 0,
        text: [
          'Hi Maya,',
          "As an affiliated club we have eight guaranteed places for the Harbourside Marathon in the spring. Lena mentioned you might want one. They go to members who've raced for the club this season, which you have.",
          "Let me know if you'd like a place. The entry fee is £58, paid to the club account, and I need to send the names to the organisers by the end of the month.",
          'Bridget',
        ],
      },
      {
        from: 'me',
        to: ['bridget'],
        h: 3,
        text: [
          "Yes please! I've been hoping for a place since I missed out in the ballot. I'll transfer the £58 tonight with my name as the reference.",
          'Thank you for sorting these every year.',
          'Maya',
        ],
      },
      {
        from: 'bridget',
        to: ['me'],
        h: 27,
        text: [
          "Payment received, thanks. You're on the club list. The organisers will email you an entry code in a few weeks, and you'll use it to register your details and choose your start wave.",
          'Bridget',
        ],
      },
    ],
  },
  {
    id: 'c-bridesmaid-dresses',
    account: 'personal',
    subject: 'Bridesmaid dresses',
    labels: ['family'],
    last: { days: 20, hour: 21 },
    place: 'archive',
    messages: [
      {
        from: 'ada',
        to: ['me'],
        cc: ['grace'],
        h: 0,
        text: [
          'Chief bridesmaid, I need your opinion.',
          "I've decided on sage green for the bridesmaids. I've found three styles I like: a wrap dress, a long one with thin straps, and a shorter one with sleeves. I'd like you all in the same colour but you can each choose a style.",
          "Can you go to the shop with me next week? They'll keep the samples for us if I ring ahead.",
          'Ada x',
        ],
      },
      {
        from: 'me',
        to: ['ada'],
        cc: ['grace'],
        h: 3,
        text: [
          "Sage is beautiful and it'll look lovely against the barn. Yes to the shop. I can do any evening after six.",
          "I'm leaning towards the wrap dress. Something I can dance in, and something with pockets if such a thing exists.",
          'Maya x',
        ],
      },
      {
        from: 'grace',
        to: ['ada', 'me'],
        h: 8,
        text: [
          'Sage is very nice. Please not the thin straps for everyone, some of the girls will be cold in the evening. I will come to the shop too, I want to see.',
          'Love,\nMum',
        ],
      },
      {
        from: 'ada',
        to: ['me', 'grace'],
        h: 26,
        text: [
          "Booked for the evening after next, at half six. Mum is coming, which means we'll be there for three hours. Maya, I've asked about pockets. They said yes, which made my day.",
          'Ada x',
        ],
      },
    ],
  },
  {
    id: 'c-chidi-news',
    account: 'personal',
    subject: 'Some news',
    labels: ['family'],
    last: { days: 95, hour: 20 },
    place: 'archive',
    messages: [
      {
        from: 'chidi',
        to: ['me'],
        h: 0,
        text: [
          'Hey sis,',
          'Wanted to tell you before Mum does, because she will, loudly. I got the head of maths job at the school in Leeds. I start after the Easter holidays.',
          "I'm excited and terrified in equal measure. It means moving up there, and further from you all. Can I call you this weekend to talk it through?",
          'C',
        ],
      },
      {
        from: 'me',
        to: ['chidi'],
        h: 1,
        text: [
          "Chidi!! That's brilliant, congratulations. You've worked so hard for this and they're lucky to have you.",
          "Of course, call me any time. And Leeds is two hours on the train, I'll be up so often you'll be sick of me. I'll help you look at flats if you like. I know a thing or two about boilers now.",
          'So proud of you,\nMaya x',
        ],
      },
      {
        from: 'chidi',
        to: ['me'],
        h: 4,
        text: [
          "Thanks, that means a lot. I'll ring on the weekend. And yes please on the flats, you're much better at asking awkward questions than I am.",
          'C',
        ],
      },
    ],
  },
]

/* -------------------------------------------------------------------------- */
/* Templates: the mail that recurs                                            */
/* -------------------------------------------------------------------------- */

type Site = 'Larch Grove' | 'Mill Lane' | 'Quince Terrace' | 'Alder Road'

const SITES: readonly Site[] = ['Larch Grove', 'Mill Lane', 'Quince Terrace', 'Alder Road']

const SITE_ADDRESSES: Record<Site, string> = {
  'Larch Grove': '14 Larch Grove',
  'Mill Lane': '3 Mill Lane',
  'Quince Terrace': '9 Quince Terrace',
  'Alder Road': '27 Alder Road',
}

const CAFE_ADDRESS = 'Teasel Café, 41 Linden Street'

/** The item for this instance's point in its run: the first for the oldest, the last for the newest. */
function stageOf<T>(slots: Slots, stages: readonly [T, ...T[]]): T {
  const index = Math.floor((slots.n / Math.max(1, slots.of)) * stages.length)
  return stages[Math.min(stages.length - 1, index)] ?? stages[0]
}

/** The item at `n`, counting round the list again after its end. */
function nthOf<T>(items: readonly [T, ...T[]], n: number): T {
  return items[n % items.length] ?? items[0]
}

/** `count` different items, in the order drawn. */
function someOf<T>(slots: Slots, items: readonly T[], count: number): T[] {
  const pool = [...items]
  const out: T[] = []
  while (out.length < count && pool.length > 0) {
    const [item] = pool.splice(slots.int(0, pool.length - 1), 1)
    if (item !== undefined) out.push(item)
  }
  return out
}

/** A sum with pence, from `min` to `max` pounds. */
const sumOf = (slots: Slots, min: number, max: number): number =>
  slots.int(min * 100, max * 100) / 100

/** Lines as one bulleted block. */
const bulletLines = (lines: readonly string[]): string =>
  lines.map((line) => `- ${line}`).join('\n')

/** Lines as one numbered block. */
const numberedLines = (lines: readonly string[]): string =>
  lines.map((line, index) => `${index + 1}. ${line}`).join('\n')

/** A clock time: "08:05". */
const clockOf = (hour: number, minute: number): string =>
  `${String(hour % 24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`

/** "Dev", "Dev and Olu", "Dev, Olu and Kenji". */
function namesOf(names: readonly string[]): string {
  if (names.length < 2) return names.join('')
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1] ?? ''}`
}

/** The first weekday on or after the day `days` after `date`. */
function workingDayAfter(date: Date, days: number): Date {
  let day = plusDays(date, days)
  while (day.getUTCDay() === 0 || day.getUTCDay() === 6) day = plusDays(day, 1)
  return day
}

const REFERENCE_CHARACTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

/** A booking reference of letters and digits that cannot be misread for each other. */
function referenceOf(slots: Slots, length: number): string {
  let out = ''
  for (let index = 0; index < length; index += 1) {
    out += REFERENCE_CHARACTERS.charAt(slots.int(0, REFERENCE_CHARACTERS.length - 1))
  }
  return out
}

/* Site reports ------------------------------------------------------------- */

interface SitePhase {
  done: readonly string[]
  next: readonly string[]
  decide: readonly string[]
  /** A sentence that opens every report in this phase. */
  note?: string
}

const LARCH_PHASES: readonly [SitePhase, ...SitePhase[]] = [
  {
    done: [
      'Footing trenches dug along the new rear wall',
      'Building control passed the trenches',
      'Spoil cleared from the side return',
      'Old drain found and capped where the extension crosses it',
    ],
    next: [
      'Pour the footings once the concrete is confirmed',
      'Blockwork up to damp-proof course',
      'New inspection chamber by the back door',
    ],
    decide: [
      'whether Dana and Marcus want the outside tap moved now or at second fix',
      'the plinth brick. The sample is by the gate',
    ],
  },
  {
    done: [
      'Footings poured and left to cure',
      'Blockwork up to damp-proof course on all three sides',
      'New drainage run laid and passed its air test',
    ],
    next: [
      'Hardcore and blinding for the slab',
      'Slab insulation and the membrane',
      'Book the slab pour',
    ],
    decide: ['where the underfloor heating manifold goes, before the slab is poured'],
  },
  {
    done: [
      'Slab poured and power floated',
      'Inner leaf up to the first lift',
      'Cavity trays in over the side window',
    ],
    next: [
      'Outer leaf up to the wall plate',
      'Lintels over the side window and the door',
      'Padstones ready for the steel',
    ],
    decide: ['the rooflight size. Tomasz has two options on the drawing'],
  },
  {
    done: [
      'Steel beam lifted in over the opening, padstones grouted',
      'Temporary props out, and no movement on the tell-tales',
      'Wall plate bedded and strapped',
    ],
    next: ['Roof joists and the rooflight upstand', 'Firrings to fall', 'Fascia and soffit'],
    decide: ['the fascia colour, anthracite or black'],
  },
  {
    done: [
      'Roof deck and membrane on, rooflight upstand formed',
      'Gutters and downpipe fitted',
      'Temporary boarding across the garden opening',
    ],
    next: [
      'Knock through to the existing kitchen',
      'Strip out the old units',
      'First fix electrics and plumbing',
    ],
    decide: ['where the dust screen goes, so the family can still use the hall'],
  },
  {
    done: [
      'Electrical first fix finished in the extension',
      'Plumbing first fix for the sink and the island',
      'Extract duct run to the outside wall',
    ],
    next: [
      'Plasterboard and skim',
      'Screed over the underfloor heating',
      'Building control pre-plaster inspection',
    ],
    decide: ['the pendant positions over the island, so Connor can fix the boxes'],
  },
  {
    done: [
      'Walls and ceiling skimmed',
      'Screed down and drying, heaters on low',
      'Window reveals finished',
    ],
    next: [
      'Glazing, once Vantry confirm the new date',
      'Mist coat on the new plaster',
      'Templates for the kitchen fit',
    ],
    decide: ['whether we wait for the glazing or start the kitchen fit first'],
  },
]

const MILL_PHASES: readonly [SitePhase, ...SitePhase[]] = [
  {
    done: [
      'Old shed taken down and the ground cleared',
      'Levels taken for the base',
      'Cable route from the house marked out',
    ],
    next: ['Ground screws in', 'Trench for the armoured cable'],
    decide: ['whether Gareth keeps the apple tree. It sits on the cable route'],
  },
  {
    done: [
      'Ground screws in and level',
      'Timber base frame bolted down',
      'Armoured cable laid and the trench backfilled',
    ],
    next: ['Floor deck and insulation', 'Confirm the frame delivery'],
    decide: ['the floor finish. Gareth is between oak and cork'],
  },
  {
    done: [
      'Floor deck down and sheeted over',
      'Insulation between the floor joists',
      'Door and window openings checked against the drawings',
    ],
    next: ['Cut the wall panels in the workshop', 'Order the roof membrane'],
    decide: [],
  },
  {
    done: [
      'Wall panels cut and numbered in the workshop',
      'Sole plates fixed to the deck',
      'Roof membrane and battens in stock',
    ],
    next: ['Frame up, weather permitting', 'Roof joists on the same day if we can'],
    decide: ['hidden or exposed fixings for the cladding'],
  },
  {
    done: ['Frame up, braced and square', 'Roof joists on', 'Door opening trimmed'],
    next: ['Roof deck and membrane', 'Breather membrane on the walls'],
    decide: ['the door colour, so we can order it this week'],
  },
  {
    done: [
      'Roof deck and membrane on',
      'Breather membrane on all four walls',
      'Battens up for the cladding',
    ],
    next: ['Cladding, starting at the back wall', 'Windows in'],
    decide: ['whether Gareth wants the gutter on the back or a drip edge only'],
  },
]

const QUINCE_PHASES: readonly [SitePhase, ...SitePhase[]] = [
  {
    done: [
      'Bathroom stripped back to the joists',
      'Basement cleared and the old lining taken off',
      'Asbestos check came back clear',
    ],
    next: ['Break out the basement floor', 'Temporary toilet in the utility room'],
    decide: ['the bath or a walk-in shower. Beatrice was leaning towards the shower'],
  },
  {
    done: [
      'Basement floor broken out and the dig started',
      'Spoil out through the front light well',
      'Bathroom joists checked. Two need sistering',
    ],
    next: ['Sump and pump chamber', 'Cavity drain membrane on the walls'],
    decide: [],
  },
  {
    done: [
      'Sump and pump in and tested with the hose',
      'Membrane on the basement walls',
      'Two bathroom joists sistered',
    ],
    next: ['New basement slab', 'Overboard the bathroom floor'],
    decide: ['skirting or a shadow gap in the basement'],
  },
  {
    done: ['New basement slab poured', 'Bathroom floor overboarded', 'Waste run for the new basin'],
    next: ['First fix plumbing and electrics', 'Stud wall for the shower'],
    decide: ['the towel rail height'],
  },
  {
    done: ['First fix signed off', 'Boards up in the basement', 'Shower tray former in and tanked'],
    next: ['Plaster in the basement', 'Tile backer boards in the bathroom'],
    decide: ['ceiling or wall extractor in the bathroom'],
  },
  {
    done: [
      'Shower walls tiled',
      'Basement walls plastered',
      'Floor levelled for the bathroom tiles',
    ],
    next: ['Floor tiles and grout', 'Second fix plumbing'],
    decide: ['the grout colour, light grey or warm white'],
  },
  {
    done: [
      'Second fix in the bathroom',
      'Basement decorated, first coat',
      'Snag walk with Beatrice',
    ],
    next: ['Work through the snag list', 'Final clean and handover'],
    decide: [],
  },
]

const ALDER_PHASES: readonly [SitePhase, ...SitePhase[]] = [
  {
    note: 'No structural work yet: the roof stays shut until the planning conditions are cleared.',
    done: [
      'Scaffold up and its handover certificate on file',
      'Loft cleared with Anita and Rajesh',
      'Old water tank checked for asbestos. Clear',
    ],
    next: ['Measured survey of the roof timbers', 'Skip licence application'],
    decide: [],
  },
  {
    note: 'Still waiting on the planning conditions, so this was another set-up week.',
    done: [
      'Measured survey of the roof with Olu',
      'Water tank drained and taken out',
      'Roof tiles checked. About a fifth need replacing',
    ],
    next: ['Temporary roof over the scaffold', 'Steel order ready to place'],
    decide: ['whether the Mehtas keep the chimney breast in the loft'],
  },
  {
    done: [
      'Temporary roof sheeted over the scaffold',
      'Steel order placed, to deliver once the calcs are signed',
      'Neighbours at 25 and 29 told about the start',
    ],
    next: ['Strip the rear slope once we have the go-ahead', 'Skip delivered'],
    decide: ['the rooflight model for the stairwell'],
  },
  {
    done: [
      'Skip in place under the licence',
      'Survey notes written up and sent round',
      'Stair position marked out on the landing',
    ],
    next: ['Strip the rear slope', 'Floor joists in'],
    decide: [],
  },
]

function siteReport(
  slots: Slots,
  site: Site,
  week: number,
  phases: readonly [SitePhase, ...SitePhase[]],
  signer: string,
): TemplateMail {
  const { int, pick } = slots
  const phase = stageOf(slots, phases)
  const lost = int(0, 9) < 6 ? 0 : int(1, 2)
  const weather =
    lost === 0
      ? pick([
          'No days lost to the weather.',
          'Dry enough all week, so no time lost.',
          'The weather was kind: no days lost.',
        ])
      : lost === 1
        ? pick([
            'One day lost to rain.',
            'We lost a morning to rain, and a wet afternoon after it.',
          ])
        : 'Two days lost to rain, so next week is tight.'
  const opening = pick([
    `Here is ${site} for week ${week}.`,
    `Week ${week} at ${site}, in short.`,
    `${site}, week ${week}. ${pick(['A steady week.', 'A good week.', 'Slower than I wanted, but moving.'])}`,
  ])
  const decision = phase.decide.length > 0 && int(0, 2) === 0 ? pick(phase.decide) : undefined
  const photos =
    int(0, 2) === 0
      ? [
          `Photos are in the [project folder](https://files.haldenrowe.example/${site.toLowerCase().replace(' ', '-')}/photos).`,
        ]
      : []
  return {
    subject: `Site report: ${site}, week ${week}`,
    text: [
      pick(['Hi Maya,', 'Afternoon Maya,', 'Maya,']),
      phase.note === undefined ? opening : `${opening} ${phase.note}`,
      'Done this week:',
      bulletLines(someOf(slots, phase.done, int(2, 3))),
      'Next week:',
      bulletLines(someOf(slots, phase.next, 2)),
      `${weather} ${int(2, 5)} of us on site most days. ${pick(['No accidents or near misses.', 'Site diary is up to date.', 'Nothing to report on safety.'])}`,
      ...(decision === undefined ? [] : [`**Needs a decision:** ${decision}.`]),
      ...photos,
      pick([signer, `Thanks,\n${signer}`]),
    ],
  }
}

/* Supplier statements ------------------------------------------------------ */

interface StatementWriter {
  company: string
  prefix: string
  base: number
  min: number
  max: number
  projects: readonly string[]
  signer: string
}

function statement(slots: Slots, writer: StatementWriter, attach: boolean): TemplateMail {
  const { n, at, int, pick } = slots
  const month = monthOf(plusDays(at, -5))
  const ages = Array.from({ length: int(2, 4) }, () => int(2, 28)).sort((a, b) => b - a)
  const invoices = ages.map((age, index) => {
    const amount = sumOf(slots, writer.min, writer.max)
    return {
      amount,
      line: `${writer.prefix}${writer.base + n * 10 + index}, ${dayMonth(plusDays(at, -age))}, ${pick(writer.projects)}: ${pounds(amount)}`,
    }
  })
  const total = invoices.reduce((all, invoice) => all + invoice.amount, 0)
  return {
    subject: `Statement for ${month}: ${writer.company}`,
    text: [
      pick(['Dear Maya,', 'Hello Maya,', 'Good morning,']),
      `Here is your statement for ${month}${attach ? ', with a copy attached' : ''}. Invoices raised in the month:`,
      bulletLines(invoices.map((invoice) => invoice.line)),
      `**Total due: ${pounds(total)}**`,
      pick([
        'Payment is due 30 days from each invoice date.',
        'Our terms are 30 days from the invoice date. Please quote the invoice numbers with your payment.',
        'Please pay within 30 days of each invoice, and let us know if any line is queried.',
      ]),
      writer.signer,
    ],
    ...(attach
      ? {
          attachments: [
            {
              name: `Statement ${writer.prefix}${2200 + n}.pdf`,
              kind: 'pdf' as const,
              size: kb(int(84, 210)),
            },
          ],
        }
      : {}),
  }
}

/* Purchase orders ---------------------------------------------------------- */

interface PurchaseSupplier {
  to: Handle
  greeting: string
  places: readonly string[]
  lines: readonly string[]
}

const PURCHASE_SUPPLIERS: readonly PurchaseSupplier[] = [
  {
    to: 'rory',
    greeting: 'Hi Rory,',
    places: Object.values(SITE_ADDRESSES),
    lines: [
      '24 × C24 47 x 150 mm, 4.8 m',
      '30 × OSB3 18 mm sheets, 2440 x 1220',
      '60 × treated battens 50 x 25 mm, 4.8 m',
      '40 × C16 47 x 100 mm, 3.0 m',
      '12 × structural ply 18 mm',
      '18 × C24 47 x 200 mm, 4.2 m',
      '90 × larch cladding boards 25 x 150 mm, 3.6 m',
    ],
  },
  {
    to: 'owen',
    greeting: 'Hi Owen,',
    places: ['14 Larch Grove', CAFE_ADDRESS],
    lines: [
      '1 × base unit 600 mm to match the existing run',
      '2 × end panels in the agreed finish',
      '1 × plinth, 3.2 m',
      '1 × tall larder housing',
      '1 × counter carcass as drawing TC-12',
      '4 × shelves in solid oak, 900 mm',
    ],
  },
  {
    to: 'lucia',
    greeting: 'Hi Lucía,',
    places: ['9 Quince Terrace', CAFE_ADDRESS],
    lines: [
      '14 m² handmade wall tile in sage, from one batch',
      '9 m² porcelain floor tile 600 x 600, stone grey',
      '6 × flexible tile adhesive, 20 kg',
      '4 × grout in warm white, 5 kg',
      '1 × levelling clip kit',
      '6 × brushed brass edge trim, 2.5 m',
    ],
  },
  {
    to: 'nadia',
    greeting: 'Hi Nadia,',
    places: ['14 Larch Grove', '27 Alder Road'],
    lines: [
      '1 × replacement sealed unit for the side window, toughened',
      '2 × trickle vents in white',
      '1 × rooflight blind in white',
      '1 × threshold drainage channel, 3.4 m',
      '1 × conservation rooflight 780 x 980 mm',
    ],
  },
  {
    to: 'tradeyard',
    greeting: 'Hello,',
    places: ['the studio, 2 Cooper’s Yard', ...Object.values(SITE_ADDRESSES)],
    lines: [
      '4 × boxes of wood screws 5 x 70, 200 per box',
      '6 × low-modulus silicone, clear',
      '2 × dust sheets, packs of three',
      '1 × PVA adhesive, 5 litres',
      '10 × builder’s bags',
      '3 × expanding foam, gun grade',
      '2 × boxes of plasterboard screws 3.5 x 32',
    ],
  },
]

/* Week ahead --------------------------------------------------------------- */

const WEEK_REMINDERS = [
  'Timesheets by Friday, please.',
  'The van is in for its service on Wednesday, so book the pool car if you need wheels.',
  'Please log any near miss in the site diary on the day it happens.',
  'Fire alarm test on Thursday at 11:00. No need to leave the building.',
  'Kenji needs this month’s variations by Thursday so he can price them.',
  'Studio lunch on Friday. Hannah is taking orders until Wednesday.',
  'Please keep the meeting room clear on Thursday afternoon for the client review.',
  'Expenses for last month to Hannah by Wednesday, receipts attached.',
] as const

const WEEK_DELIVERIES = [
  'timber to Larch Grove on Tuesday morning',
  'tiles to Quince Terrace on Wednesday',
  'plasterboard to Larch Grove on Thursday',
  'the skip swap at Quince Terrace on Monday afternoon',
  'Wrenfield’s samples to the studio on Thursday',
  'the steel for Larch Grove on Wednesday, with the crane booked',
] as const

const WEEK_VISITS = [
  'Dana and Marcus at Larch Grove on Thursday at 10:00, with Tomasz',
  'Beatrice at Quince Terrace on Wednesday afternoon',
  'Elena at the café on Monday, while it is closed',
  'building control at Larch Grove on Tuesday morning',
  'Gareth at Mill Lane on Friday after work',
  'Harriet in the studio on Wednesday to go through Alder Road',
] as const

/* Calendar ----------------------------------------------------------------- */

interface Meeting {
  title: string
  organiser: string
  where: string
  who: string
  hour: number
  minute: number
  /** Minutes. */
  length: number
}

const MEETINGS: readonly [Meeting, ...Meeting[]] = [
  {
    title: 'Client review, Larch Grove',
    organiser: 'Tomasz Wierzbicki',
    where: '14 Larch Grove',
    who: 'Dana Whitfield, Marcus Whitfield, Tomasz Wierzbicki, Maya Okafor',
    hour: 10,
    minute: 0,
    length: 60,
  },
  {
    title: 'Studio meeting',
    organiser: 'Ruth Halden',
    where: 'The studio, big table',
    who: 'Everyone at Halden & Rowe',
    hour: 9,
    minute: 0,
    length: 45,
  },
  {
    title: 'Supplier review with Northfold Timber',
    organiser: 'Kenji Morita',
    where: 'Meeting room',
    who: 'Rory Dunmore, Kenji Morita, Maya Okafor',
    hour: 14,
    minute: 0,
    length: 60,
  },
  {
    title: 'Site walk, Quince Terrace',
    organiser: 'Aisha Bello',
    where: '9 Quince Terrace',
    who: 'Beatrice Osei, Aisha Bello, Maya Okafor',
    hour: 16,
    minute: 0,
    length: 45,
  },
  {
    title: 'Design review, Alder Road loft',
    organiser: 'Tomasz Wierzbicki',
    where: 'Meeting room',
    who: 'Tomasz Wierzbicki, Olu Adeyemi, Kenji Morita, Maya Okafor',
    hour: 11,
    minute: 30,
    length: 90,
  },
  {
    title: 'Monthly accounts with Mei Lin',
    organiser: 'Hannah Price',
    where: 'Video call, link in the invitation',
    who: 'Mei Lin Tan, Hannah Price, Maya Okafor',
    hour: 15,
    minute: 0,
    length: 60,
  },
  {
    title: 'Teasel Café counter sign-off',
    organiser: 'Sofia Marchetti',
    where: CAFE_ADDRESS,
    who: 'Elena Kovač, Sofia Marchetti, Owen Pryce, Maya Okafor',
    hour: 9,
    minute: 30,
    length: 60,
  },
  {
    title: 'Health and safety refresher',
    organiser: 'Aisha Bello',
    where: 'The studio',
    who: 'Site team, Maya Okafor',
    hour: 8,
    minute: 0,
    length: 60,
  },
]

/* Trade newsletter --------------------------------------------------------- */

const JOINERY_HEADLINES: readonly [string, ...string[]] = [
  'why timber prices eased this autumn',
  'scarf joints, revisited',
  'what a moisture meter is really telling you',
  'a workshop that runs on its offcuts',
  'getting sign-off on a bespoke staircase',
  'five ways to keep a winter site dry',
  'pricing joinery when lead times move',
  'the apprentice gap, in numbers',
  'finishing oak without the yellow',
  'shopfronts built to last fifty years',
  'hand tools worth repairing',
  'sash windows and the draught question',
]

const JOINERY_STORIES = [
  'A merchant’s view of the next six months of softwood prices',
  'How one small firm cut its waste skip to one a month',
  'Reader question: oil or lacquer on a kitchen worktop?',
  'The case for drawing every stair by hand first',
  'Dust extraction that fits in a van',
  'Six questions to ask before quoting for a listed building',
  'Why clients now ask for the carbon in their kitchen',
  'Glue-ups that fail, and what they have in common',
  'A day with a cooper, the last in the county',
  'Insurance for tools left on site overnight',
  'Templating curved worktops without a laser',
  'Letters: on charging for site visits',
] as const

/* Bank, shops and services ------------------------------------------------- */

interface Payer {
  name: string
  reference: string
  min: number
  max: number
}

const CLIENT_PAYERS: readonly Payer[] = [
  { name: 'D WHITFIELD', reference: 'LARCH GROVE STAGE', min: 6000, max: 18000 },
  { name: 'G LLOYD', reference: 'MILL LANE STAGE', min: 3500, max: 9000 },
  { name: 'TEASEL CAFE LTD', reference: 'CAFE REFIT INV', min: 2000, max: 7500 },
  { name: 'B OSEI', reference: 'QUINCE TCE STAGE', min: 4000, max: 12000 },
  { name: 'A MEHTA', reference: 'ALDER RD DEPOSIT', min: 5000, max: 5000 },
]

const SUPPLIER_PAYEES = [
  'NORTHFOLD TIMBER',
  'VANTRY GLAZING',
  'WALSH ELECTRICAL',
  'DEMIR PLASTERING',
  'KILN AND CLAY',
  'SOLBERG FENN ENG',
  'WRENFIELD KITCHENS',
] as const

const TRADEYARD_ITEMS: readonly (readonly [string, number])[] = [
  ['Wood screws 5 x 70, box of 200', 6.48],
  ['Low-modulus silicone, clear', 7.95],
  ['Dust sheets, pack of three', 12.4],
  ['Decorator’s caulk', 2.85],
  ['Masking tape 50 mm, six rolls', 14.2],
  ['PVA adhesive, 5 litres', 16.75],
  ['Cut-resistant gloves, size 9', 5.6],
  ['Multi-tool blades, pack of five', 22.9],
  ['Builder’s bags, pack of ten', 9.99],
  ['Expanding foam, gun grade', 8.45],
  ['Plasterboard screws 3.5 x 32, box of 1000', 11.3],
]

const TRACK_SETS: readonly [readonly string[], ...(readonly string[])[]] = [
  [
    '2 km easy and drills',
    '6 × 800 m at 10k pace, 90 seconds jog between',
    '4 × 200 m relaxed and quick',
    '1 km cool-down',
  ],
  [
    'Warm-up and strides',
    '3 sets of 1200 m, 800 m, 400 m, with 2 minutes between reps and 4 between sets',
    'Cool-down jog',
  ],
  [
    'Warm-up',
    '10 × 400 m at 5k pace, 60 seconds standing',
    'Cool-down and stretch in the clubhouse',
  ],
  ['Warm-up', '20 minutes of 1 minute on, 1 minute off', '4 × 100 m strides', 'Cool-down'],
  ['Warm-up and drills', '5 × 1 km at threshold, 2 minutes jog', 'Cool-down'],
  [
    'Warm-up',
    'Pyramid: 200, 400, 600, 800, 600, 400, 200 m, with half the distance as jog recovery',
    'Cool-down',
  ],
]

const HARRIERS_NEWS = [
  'Club championship standings are on the website, with two races left to count.',
  'The winter kit order closes at the end of the month. Sample sizes are in the clubhouse.',
  'We need six marshals for the Fernhill 10k. Reply to me if you can help.',
  'Cross-country fixtures for the season are now in the club calendar.',
  'Tickets for the annual dinner are on sale at £32 a head.',
  'Track nights carry on every Tuesday at 7pm, with a steadier group at 6:45.',
  'Well done to everyone who ran a personal best at the autumn half.',
  'The Sunday long run leaves the clubhouse at 8:30. Routes go on the website the night before.',
  'Membership renewals are due. The fee stays at £45, or £25 for students.',
  'Thank you to the volunteers who repainted the changing rooms.',
] as const

interface Race {
  name: string
  distance: string
  slug: string
  /** Seconds. */
  fastest: number
  slowest: number
}

const RACES: readonly [Race, ...Race[]] = [
  {
    name: 'Brackenhill Cross-Country',
    distance: '8 km',
    slug: 'brackenhill',
    fastest: 29 * 60,
    slowest: 41 * 60,
  },
  {
    name: 'Fernhill 10k',
    distance: '10 km',
    slug: 'fernhill-10k',
    fastest: 34 * 60,
    slowest: 47 * 60,
  },
  {
    name: 'Riverside Five',
    distance: '5 miles',
    slug: 'riverside-five',
    fastest: 27 * 60,
    slowest: 38 * 60,
  },
  {
    name: 'Winter Handicap',
    distance: '6 km',
    slug: 'winter-handicap',
    fastest: 20 * 60,
    slowest: 28 * 60,
  },
]

const CLUB_RUNNERS = [
  'Lena Fischer',
  'Tom Ashworth',
  'Priti Shah',
  'Owain Rees',
  'Gemma Hart',
  'Kwame Asante',
  'Ruairi Byrne',
  'Hana Kobayashi',
] as const

interface Journey {
  to: string
  /** Minutes. */
  length: number
  hours: readonly [number, number]
  min: number
  max: number
  returns: boolean
}

const JOURNEYS: readonly Journey[] = [
  { to: 'Calderbridge', length: 155, hours: [7, 10], min: 38, max: 72, returns: true },
  { to: 'Kingsmere', length: 95, hours: [8, 17], min: 24, max: 46, returns: true },
  { to: 'Saltmarsh Quay', length: 130, hours: [8, 11], min: 31, max: 58, returns: true },
  { to: 'Harbourside Central', length: 185, hours: [6, 9], min: 44, max: 96, returns: false },
  { to: 'Ashby Vale', length: 70, hours: [9, 18], min: 16, max: 29, returns: true },
]

const RUNNING_KIT: readonly (readonly [string, number])[] = [
  ['Trail shoes, women’s UK 6.5', 118],
  ['Long-sleeve running top, small', 42],
  ['Energy gels, box of 12', 21.6],
  ['Running socks, three pairs', 18],
  ['Head torch, 400 lumens', 39.95],
  ['Waterproof running jacket, small', 89],
  ['Road shoes, women’s UK 6.5', 125],
  ['Anti-chafe balm', 8.5],
]

const BOOKS: readonly (readonly [string, string, number])[] = [
  ['The Salt Orchard', 'Imogen Avery', 9.99],
  ['Nine Bridges', 'Tomas Ekwueme', 12.99],
  ['A Small Weather', 'Ruth Calloway', 8.99],
  ['Under the Linden Clock', 'Petra Holm', 10.99],
  ['What the River Kept', 'Sunil Mathers', 16.99],
  ['The Lighthouse Accounts', 'Mairi Dunlop', 9.99],
  ['Field Notes on Leaving', 'Ana Ibarra', 14.99],
  ['Running in the Dark', 'Femi Adeleke', 11.99],
  ['A House for Every Season', 'Hollis Grant', 22],
]

const PRODUCE = [
  'Leeks',
  'Purple sprouting broccoli',
  'Clementines',
  'Sourdough loaf',
  'Six free-range eggs',
  'Oat milk',
  'Chickpeas, two tins',
  'Spinach',
  'Sweet potatoes',
  'Apples',
  'Mushrooms',
  'Red onions',
  'Greek-style yoghurt',
  'Carrots with their tops',
  'Pearl barley',
] as const

const CARD_SHOPS = [
  'Hearth & Crumb Bakery',
  'Fernhill Leisure Centre',
  'Moss Street Pharmacy',
  'Lantern Cinema',
  'Saltmarsh Fish Bar',
  'Kittle Market',
] as const

const LIBRARY_EVENTS = [
  'A repair café on the first Saturday: bring a lamp, a jumper or a bike',
  'Author talk: Ruth Calloway on writing weather',
  'Rhyme time for under-fives, Tuesdays and Fridays at 10:30',
  'Free help with the council’s online forms, Wednesday mornings',
  'A seed swap in the reading garden',
  'Chess club for all ages, Thursdays at 4pm',
  'Family history drop-in with the local archive',
  'Quiet study tables bookable over the exam season',
] as const

/* The templates ------------------------------------------------------------ */

export const TEMPLATES: readonly Template[] = [
  /* Work: site reports */
  {
    id: 't-site-larch',
    account: 'work',
    from: 'aisha',
    cc: ['tomasz'],
    labels: ['site'],
    schedule: { every: 'week', weekday: 5, hour: 15 },
    write: (slots) => siteReport(slots, 'Larch Grove', slots.n + 3, LARCH_PHASES, 'Aisha'),
  },
  {
    id: 't-site-mill',
    account: 'work',
    from: 'dev',
    cc: ['aisha'],
    labels: ['site'],
    schedule: { every: 'week', weekday: 5, hour: 15, from: 75, to: 0 },
    write: (slots) => siteReport(slots, 'Mill Lane', slots.n + 1, MILL_PHASES, 'Dev'),
  },
  {
    id: 't-site-quince',
    account: 'work',
    from: 'aisha',
    labels: ['site'],
    schedule: { every: 'week', weekday: 5, hour: 16, from: 100, to: 0 },
    write: (slots) => siteReport(slots, 'Quince Terrace', slots.n + 1, QUINCE_PHASES, 'Aisha'),
  },
  {
    id: 't-site-alder',
    account: 'work',
    from: 'aisha',
    cc: ['olu'],
    labels: ['site'],
    schedule: { every: 'week', weekday: 5, hour: 16, from: 24, to: 0 },
    write: (slots) => siteReport(slots, 'Alder Road', slots.n + 1, ALDER_PHASES, 'Aisha'),
  },

  /* Work: supplier statements */
  {
    id: 't-statement-northfold',
    account: 'work',
    from: 'northfoldAccounts',
    labels: ['suppliers', 'finance'],
    schedule: { every: 'month', day: 1, hour: 9 },
    write: (slots) =>
      statement(
        slots,
        {
          company: 'Northfold Timber',
          prefix: 'NT-',
          base: 41200,
          min: 180,
          max: 2600,
          projects: ['Larch Grove', 'Mill Lane', 'Quince Terrace', 'Alder Road'],
          signer: 'Northfold Timber accounts',
        },
        true,
      ),
  },
  {
    id: 't-statement-vantry',
    account: 'work',
    from: 'vantryAccounts',
    labels: ['suppliers', 'finance'],
    schedule: { every: 'month', day: 2, hour: 9 },
    write: (slots) =>
      statement(
        slots,
        {
          company: 'Vantry Glazing',
          prefix: 'VG-',
          base: 7700,
          min: 240,
          max: 4800,
          projects: ['Larch Grove', 'Teasel Café', 'Alder Road'],
          signer: 'Accounts team\nVantry Glazing',
        },
        false,
      ),
  },
  {
    id: 't-statement-wrenfield',
    account: 'work',
    from: 'wrenfieldAccounts',
    labels: ['suppliers', 'finance'],
    schedule: { every: 'month', day: 3, hour: 9 },
    write: (slots) => {
      if (slots.int(0, 3) === 0) {
        const month = monthOf(plusDays(slots.at, -5))
        return {
          subject: `Statement for ${month}: Wrenfield Kitchens`,
          text: [
            'Dear Maya,',
            `There were no new invoices on your account in ${month}, and nothing is outstanding. Thank you for paying so promptly.`,
            'Wrenfield Kitchens accounts',
          ],
        }
      }
      return statement(
        slots,
        {
          company: 'Wrenfield Kitchens',
          prefix: 'WK-',
          base: 6610,
          min: 900,
          max: 8400,
          projects: ['Larch Grove', 'Teasel Café'],
          signer: 'Wrenfield Kitchens accounts',
        },
        false,
      )
    },
  },
  {
    id: 't-statement-kiln',
    account: 'work',
    from: 'kilnAccounts',
    labels: ['suppliers', 'finance'],
    schedule: { every: 'month', day: 5, hour: 9 },
    write: (slots) =>
      statement(
        slots,
        {
          company: 'Kiln & Clay',
          prefix: 'KC-',
          base: 3150,
          min: 60,
          max: 1400,
          projects: ['Quince Terrace', 'Teasel Café', 'Larch Grove'],
          signer: 'With thanks,\nThe ledger at Kiln & Clay',
        },
        false,
      ),
  },
  {
    id: 't-statement-tradeyard',
    account: 'work',
    from: 'tradeyard',
    labels: ['suppliers', 'finance'],
    schedule: { every: 'month', day: 1, hour: 7 },
    write: ({ at, int, pick }) => {
      const month = monthOf(plusDays(at, -5))
      const purchases = int(6, 19)
      const balance = int(18000, 96000) / 100
      return {
        subject: `Trade account statement for ${month}: Tradeyard`,
        text: [
          'Hello Halden & Rowe,',
          `Your trade account had ${purchases} purchases in ${month}, most of them at our ${pick(['Riverside', 'Northgate', 'Kingsmere Road'])} branch.`,
          `**Balance due by ${dayMonth(plusDays(at, 29))}: ${pounds(balance)}**`,
          'Every receipt is listed in your account online, and you can download the statement as a spreadsheet there. [View your account](https://tradeyard.example/trade/account)',
          'Tradeyard trade accounts',
        ],
      }
    },
  },

  /* Work: payroll and the office */
  {
    id: 't-payslip',
    account: 'work',
    from: 'payslips',
    labels: ['finance'],
    schedule: { every: 'month', day: 25, hour: 17 },
    write: ({ at, int, pick }) => {
      const month = monthOf(at)
      const year = at.getUTCFullYear()
      return {
        subject: `Your payslip for ${month} is ready`,
        text: [
          'Hello Maya,',
          `Your payslip for ${month} ${year} from Halden & Rowe is attached. Your pay reaches your account on ${longDay(workingDayAfter(at, 3))}.`,
          'The file is protected. Its password is your date of birth as eight digits, day first.',
          pick([
            'If something looks wrong, speak to Hannah Price at Halden & Rowe, who will pass it to us.',
            'Questions about your pay go to your employer first, and they will bring us in.',
          ]),
          'Ledgerline Payroll',
        ],
        attachments: [{ name: `Payslip ${month} ${year}.pdf`, kind: 'pdf', size: kb(int(58, 71)) }],
      }
    },
  },
  {
    id: 't-payroll-cutoff',
    account: 'work',
    from: 'gwen',
    labels: ['finance'],
    schedule: { every: 'month', day: 14, hour: 9 },
    write: ({ at, pick }) => {
      const month = monthOf(at)
      return {
        subject: `${month} payroll: changes by the 18th`,
        text: [
          'Hi Maya,',
          pick([
            `A reminder that changes for ${month} payroll need to reach me by **noon on the 18th**.`,
            `The ${month} payroll cut-off is **noon on the 18th**, this ${weekdayOf(plusDays(at, 4))}.`,
            `Just a nudge: anything for ${month} payroll by **noon on the 18th**, please.`,
          ]),
          'That covers:',
          bulletLines([
            'new starters and leavers',
            'overtime and expenses paid through payroll',
            'unpaid leave and sickness',
            'changes to hours or bank details',
          ]),
          pick([
            'Anything after that goes into next month.',
            'Anything later rolls into next month, as usual.',
          ]),
          'Payslips go out on the 25th.',
          'Thanks,\nGwen',
        ],
      }
    },
  },
  {
    id: 't-timesheets',
    account: 'work',
    from: 'hannah',
    labels: ['finance'],
    schedule: { every: 'month', day: 27, hour: 10 },
    write: (slots) => {
      const { at, int, pick } = slots
      const missing = someOf(slots, ['Dev', 'Aisha', 'Olu', 'Kenji', 'Sofia', 'Tomasz'], int(1, 2))
      return {
        subject: `Timesheets for ${monthOf(at)}`,
        text: [
          'Hi Maya,',
          `${monthOf(at)} timesheets are due by ${longDay(workingDayAfter(at, 2))}, so I can check them against the site diaries before the month closes.`,
          `I'm still missing last week's from ${namesOf(missing)}. ${pick(['Could you nudge them when you see them?', 'Would you mind reminding them at the studio meeting?'])}`,
          'Thanks,\nHannah',
        ],
      }
    },
  },

  /* Work: deliveries and orders */
  {
    id: 't-delivery-northfold',
    account: 'work',
    from: 'northfoldDeliveries',
    labels: ['suppliers', 'site'],
    schedule: { count: 14, hours: [6, 9], weekdays: true },
    write: (slots) => {
      const { n, at, int, pick } = slots
      const site = pick(SITES)
      const day = workingDayAfter(at, int(1, 2))
      const start = int(7, 10)
      const loads: Record<Site, readonly string[]> = {
        'Larch Grove': [
          '24 lengths of C24 47 x 150 mm, 4.8 m',
          '30 sheets of OSB3 18 mm',
          '40 lengths of C16 47 x 100 mm',
          '60 treated battens 50 x 25 mm',
        ],
        'Mill Lane': [
          '90 larch cladding boards 25 x 150 mm',
          '16 lengths of C24 47 x 150 mm, 3.6 m',
          '12 sheets of structural ply 18 mm',
          '4 rolls of breather membrane',
        ],
        'Quince Terrace': [
          '20 treated sole plates 75 x 50 mm',
          '6 sheets of marine ply 18 mm',
          '30 lengths of primed skirting, 4.2 m',
          '12 lengths of C24 47 x 150 mm, 3.0 m',
        ],
        'Alder Road': [
          '18 lengths of C24 47 x 200 mm, 4.2 m',
          '24 lengths of C24 47 x 150 mm, 4.8 m',
          '40 sheets of OSB3 18 mm',
          '8 rolls of breather membrane',
        ],
      }
      return {
        subject: `Delivery for ${site} on ${longDay(day)}`,
        text: [
          'Good morning,',
          `Order SO-${51800 + n * 23 + int(0, 20)} is booked for delivery to ${SITE_ADDRESSES[site]} on ${longDay(day)}, between ${clockOf(start, 0)} and ${clockOf(start + 3, 0)}.`,
          'On the lorry:',
          bulletLines(someOf(slots, loads[site], int(2, 4))),
          `${pick(['Pete', 'Marek', 'Sandeep', 'Gav', 'Tunde', 'Lewis'])} will ring about half an hour before arriving. The lorry has a crane and needs about three metres clear to unload.`,
          pick([
            'Reply to this email if the time does not suit.',
            'If the site is closed that day, let us know by 3pm the day before and we will move it.',
          ]),
          'Northfold Timber deliveries',
        ],
      }
    },
  },
  {
    id: 't-purchase-order',
    account: 'work',
    from: 'me',
    to: ['rory'],
    labels: ['suppliers'],
    schedule: { count: 12, hours: [8, 17], weekdays: true },
    write: (slots) => {
      const { n, int, pick } = slots
      const supplier = pick(PURCHASE_SUPPLIERS)
      const place = pick(supplier.places)
      const order = `HR-${4120 + n * 9 + int(0, 8)}`
      return {
        to: [supplier.to],
        subject: `PO ${order}: ${place}`,
        text: [
          supplier.greeting,
          pick([
            `Please supply the following against PO **${order}**, for delivery to ${place}.`,
            `Our order is below: PO **${order}**, delivering to ${place}.`,
          ]),
          numberedLines(someOf(slots, supplier.lines, int(2, 4))),
          pick([
            'Please confirm the delivery date and send the invoice to Hannah, quoting the PO number.',
            'Could you confirm the delivery date? Invoices to Hannah as usual, with the PO number on them.',
          ]),
          pick(['Thanks,\nMaya', 'Many thanks,\nMaya']),
        ],
      }
    },
  },
  {
    id: 't-week-ahead',
    account: 'work',
    from: 'me',
    to: ['ruth', 'callum', 'tomasz', 'aisha', 'kenji', 'sofia', 'dev', 'hannah', 'olu'],
    labels: [],
    schedule: { every: 'week', weekday: 1, hour: 8, from: 90, to: 0 },
    write: (slots) => {
      const { n, of, at, pick } = slots
      const late = n / Math.max(1, of - 1)
      const where = [
        `Aisha: Larch Grove${late > 0.17 ? pick([', and Quince Terrace on Wednesday', ', with a morning at Quince Terrace']) : ' all week'}`,
        late > 0.4
          ? `Dev: Mill Lane ${pick(['all week', 'until Thursday, then the workshop'])}`
          : `Dev: ${pick(['the workshop', 'Larch Grove with Aisha'])}`,
        `Tomasz: ${pick(['the studio, with a Larch Grove visit on Thursday', 'the studio all week', 'Alder Road on Tuesday, the studio otherwise'])}`,
        `Olu: ${late > 0.8 ? 'Alder Road set-up' : pick(['the studio', 'Quince Terrace on Tuesday'])}`,
        ...(n >= of - 3
          ? [
              `Theo: ${pick(['with Olu on Alder Road', 'with Olu, and a site induction with Aisha on Tuesday'])}`,
            ]
          : []),
        `Me: ${pick(['the studio, with supplier calls on Wednesday', 'Larch Grove on Monday, the studio after', 'the studio, out on Friday afternoon'])}`,
      ]
      return {
        subject: `Week ahead: ${dayMonth(at)}`,
        text: [
          pick(['Morning all,', 'Hi all,', 'Morning everyone,']),
          pick(['Here is the week.', 'The week ahead, in one place.', 'A short one this week.']),
          'Who is where:',
          bulletLines(where),
          `Deliveries: ${namesOf(someOf(slots, WEEK_DELIVERIES, 2))}.`,
          `Visits: ${namesOf(someOf(slots, WEEK_VISITS, 2))}.`,
          pick(WEEK_REMINDERS),
          'Maya',
        ],
      }
    },
  },
  {
    id: 't-calendar',
    account: 'work',
    from: 'studioCalendar',
    labels: [],
    schedule: { count: 6, hours: [8, 16], weekdays: true },
    write: ({ n, at, int, pick }) => {
      const meeting = nthOf(MEETINGS, n)
      const day = workingDayAfter(at, int(1, 6))
      const updated = pick([false, false, true])
      const start = meeting.hour * 60 + meeting.minute
      const end = start + meeting.length
      const when = `${weekdayOf(day)} ${dayMonth(day)} ${clockOf(meeting.hour, meeting.minute)}`
      return {
        subject: `${updated ? 'Updated invitation' : 'Invitation'}: ${meeting.title} @ ${when}`,
        text: [
          updated
            ? `${meeting.organiser} has changed this event.`
            : `${meeting.organiser} has invited you to this event.`,
          `When: ${longDay(day)}, ${clockOf(meeting.hour, meeting.minute)} to ${clockOf(Math.floor(end / 60), end % 60)}\nWhere: ${meeting.where}\nWho: ${meeting.who}`,
          'Accept, decline or suggest another time from the attached invitation.',
          'Studio calendar',
        ],
        attachments: [{ name: 'invite.ics', kind: 'calendar', size: kb(int(2, 4)) }],
      }
    },
  },

  /* Work: newsletters, the bank and the merchant */
  {
    id: 't-joinery-review',
    account: 'work',
    from: 'joineryReview',
    labels: [],
    disposable: true,
    schedule: { every: 'week', weekday: 3, hour: 7, step: 2 },
    write: (slots) => {
      const { n, pick } = slots
      const issue = 214 + n
      return {
        subject: `The Joinery Review newsletter: ${nthOf(JOINERY_HEADLINES, n)}`,
        text: [
          `Issue ${issue}. ${pick(['In this issue:', 'This fortnight:', 'Inside:'])}`,
          bulletLines(someOf(slots, JOINERY_STORIES, 3)),
          `[Read the full issue online](https://joineryreview.example/issues/${issue})`,
          'You are getting this because you subscribed at joineryreview.example. [Unsubscribe](https://joineryreview.example/unsubscribe)',
        ],
      }
    },
  },
  {
    id: 't-joinery-events',
    account: 'work',
    from: 'joineryReview',
    labels: [],
    disposable: true,
    schedule: { count: 2, hours: [9, 12] },
    write: ({ n, at }) => {
      const day = workingDayAfter(at, 16)
      return n % 2 === 0
        ? {
            subject: 'You are invited: the winter workshop open evening',
            text: [
              'Hello,',
              `Our winter open evening is on ${longDay(day)} from 6pm, at the Riverside workshops. Three makers will show work in progress, and there is a short talk on pricing bespoke pieces.`,
              'Places are free for subscribers. [Book a place](https://joineryreview.example/events/winter-open-evening)',
              'The Joinery Review',
            ],
          }
        : {
            subject: 'Last places: a morning on sharpening and hand tools',
            text: [
              'Hello,',
              `A few places are left on our sharpening morning on ${longDay(day)}. Bring two chisels and a plane iron; we provide the stones.`,
              'Tickets are £25, with coffee. [Book a place](https://joineryreview.example/events/sharpening)',
              'The Joinery Review',
            ],
          }
    },
  },
  {
    id: 't-copperleaf',
    account: 'work',
    from: 'copperleaf',
    labels: ['finance'],
    schedule: { count: 14, hours: [7, 18] },
    write: (slots) => {
      const { n, at, int, pick } = slots
      const footer =
        'You can see the details in online banking. We will never ask for your passcode by email.'
      if (int(0, 9) < 5) {
        const payer = pick(CLIENT_PAYERS)
        const amount = payer.min === payer.max ? payer.min : int(payer.min, payer.max)
        return {
          subject: `Payment received: ${pounds(amount)} from ${payer.name}`,
          text: [
            'Hello Halden & Rowe,',
            'A payment has reached your business current account ending 4417.',
            `Amount: ${pounds(amount)}\nFrom: ${payer.name}\nReference: ${payer.reference} ${int(1, 4)}\nDate: ${dayMonth(at)}`,
            footer,
            'Copperleaf Business Banking',
          ],
        }
      }
      const payee = pick(SUPPLIER_PAYEES)
      const amount = sumOf(slots, 240, 6800)
      return {
        subject: `Payment sent: ${pounds(amount)} to ${payee}`,
        text: [
          'Hello Halden & Rowe,',
          'A payment has left your business current account ending 4417.',
          `Amount: ${pounds(amount)}\nTo: ${payee}\nReference: HR PAYMENT RUN ${300 + n}\nDate: ${dayMonth(at)}`,
          footer,
          'Copperleaf Business Banking',
        ],
      }
    },
  },
  {
    id: 't-tradeyard-receipt',
    account: 'work',
    from: 'tradeyard',
    labels: ['receipts'],
    schedule: { count: 7, hours: [7, 16] },
    write: (slots) => {
      const { at, int, pick } = slots
      const items = someOf(slots, TRADEYARD_ITEMS, int(3, 5)).map(([name, price]) => {
        const quantity = int(1, 4)
        return {
          line: `${quantity} × ${name}: ${pounds(quantity * price)}`,
          cost: quantity * price,
        }
      })
      const total = items.reduce((all, item) => all + item.cost, 0)
      const number = `TY-${int(100000, 999999)}`
      return {
        subject: `Your Tradeyard receipt ${number}`,
        text: [
          'Thanks for shopping with us.',
          `Branch: ${pick(['Riverside', 'Northgate', 'Kingsmere Road'])}\nDate: ${dayMonth(at)}, ${clockOf(at.getUTCHours(), int(0, 59))}\nCharged to: Halden & Rowe trade account`,
          bulletLines(items.map((item) => item.line)),
          `Total including VAT: ${pounds(total)}`,
          'Keep this email as your receipt. We accept returns within 30 days with the receipt number.',
          'Tradeyard',
        ],
      }
    },
  },

  /* Work: building control and IT */
  {
    id: 't-building-control',
    account: 'work',
    from: 'buildingControl',
    labels: ['site', 'planning'],
    schedule: { count: 3, hours: [9, 15], weekdays: true },
    write: ({ at, int, pick }) => {
      const site = pick(['14 Larch Grove', '9 Quince Terrace'])
      const reference = `BC-${int(3100, 3999)}`
      const stage = pick(['pre-plaster', 'drainage', 'structural steel', 'insulation'])
      if (int(0, 1) === 0) {
        return {
          subject: `Inspection booked: ${site}, ${reference}`,
          text: [
            'Dear Ms Okafor,',
            `We have booked a ${stage} inspection at ${site} for ${longDay(workingDayAfter(at, int(2, 5)))}, between 9:00 and 13:00.`,
            'Please make sure the work is visible and someone is on site to let the inspector in.',
            `Quote ${reference} if you need to change the booking.`,
            'Riverside Building Control',
          ],
        }
      }
      return {
        subject: `Inspection result: ${site}, ${reference}`,
        text: [
          'Dear Ms Okafor,',
          `The ${stage} inspection at ${site} on ${dayMonth(plusDays(at, -1))} was satisfactory, and the work can now be covered up.`,
          'The completion certificate follows the final inspection. Please book it at least five working days ahead.',
          'Riverside Building Control',
        ],
      }
    },
  },
  {
    id: 't-studio-it',
    account: 'work',
    from: 'studioIt',
    labels: [],
    schedule: { count: 3, hours: [8, 18], weekdays: true },
    write: ({ n }) =>
      nthOf<TemplateMail>(
        [
          {
            subject: 'Backups now run at 8pm',
            text: [
              'Hello everyone,',
              'From tonight the studio server backs up at 8pm instead of midnight, so the day’s drawings are copied before the overnight jobs start.',
              'Please close drawing files before you leave. A file left open is skipped and caught the following night.',
              'Halden & Rowe IT',
            ],
          },
          {
            subject: 'Passwords: a longer minimum from next month',
            text: [
              'Hello everyone,',
              'From the first of next month a studio password needs at least 14 characters. Three or four unrelated words work well, and are easier to remember than symbols.',
              'You will be asked to change yours the next time it expires. Nobody from IT will ever ask you for it.',
              'Halden & Rowe IT',
            ],
          },
          {
            subject: 'The big printer is fixed',
            text: [
              'Hello everyone,',
              'The A1 plotter is back with a new roller. Large prints queue as before.',
              'If a print comes out with a streak down the left, cancel it and tell us rather than sending it again.',
              'Halden & Rowe IT',
            ],
          },
        ],
        n,
      ),
  },

  /* Personal: the running club */
  {
    id: 't-harriers-newsletter',
    account: 'personal',
    from: 'harriersNews',
    labels: ['running'],
    disposable: true,
    schedule: { every: 'month', day: 1, hour: 18 },
    write: (slots) => ({
      subject: `Fernhill Harriers newsletter: ${monthOf(slots.at)}`,
      text: [
        'Hello Harriers,',
        slots.pick([
          'A busy month ahead. The short version:',
          'Here is what is happening at the club this month.',
          'Lots on, so here are the headlines.',
        ]),
        bulletLines(someOf(slots, HARRIERS_NEWS, 4)),
        '[Read more on the club website](https://fernhillharriers.example/news)',
        'See you on the track,\nBridget Kearney, club secretary',
      ],
    }),
  },
  {
    id: 't-harriers-track',
    account: 'personal',
    from: 'bridget',
    labels: ['running'],
    schedule: { every: 'week', weekday: 0, hour: 18, step: 2 },
    write: ({ n, at, pick }) => ({
      subject: `Tuesday track session, ${dayMonth(plusDays(at, 2))}`,
      text: [
        'Evening all,',
        pick([
          'Here is Tuesday’s session. Warm-up from 6:45, first rep at 7.',
          'Tuesday at the track as usual: warm-up at 6:45, first rep at 7.',
        ]),
        numberedLines(nthOf(TRACK_SETS, n)),
        pick([
          'Bring a head torch for the warm-up loop. The floodlights only cover the track.',
          'Groups by 5k time as before. If you are new, find me at the gate.',
          'If it is icy we will use the road loop instead, and I will post here by 5pm.',
        ]),
        'Bridget',
      ],
    }),
  },
  {
    id: 't-harriers-results',
    account: 'personal',
    from: 'harriersNews',
    labels: ['running'],
    schedule: { count: 3, hours: [17, 20] },
    write: (slots) => {
      const { n, int, pick } = slots
      const race = nthOf(RACES, n)
      const runners = [...someOf(slots, CLUB_RUNNERS, 5), 'Maya Okafor']
      const times = runners.map(() => int(race.fastest, race.slowest)).sort((a, b) => a - b)
      const order = someOf(slots, runners, runners.length)
      const results = order.map((name, index) => {
        const seconds = times[index] ?? race.slowest
        return `${name}, ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
      })
      return {
        subject: `Results: ${race.name}`,
        text: [
          'Hello Harriers,',
          `Results from the ${race.name}, ${race.distance}. ${pick(['Muddy but quick.', 'A cold one, and a great turnout.', 'Thank you to everyone who marshalled.'])}`,
          'First Harriers home:',
          numberedLines(results),
          `[Full results on the website](https://fernhillharriers.example/results/${race.slug})`,
          'Bridget',
        ],
      }
    },
  },
  {
    id: 't-harbourside',
    account: 'personal',
    from: 'harbourside',
    labels: ['running'],
    schedule: { count: 2, hours: [10, 19] },
    write: ({ n, int }) =>
      n % 2 === 0
        ? {
            subject: 'Your Harbourside Marathon entry is confirmed',
            text: [
              'Hello Maya,',
              `Your entry is confirmed, and your race number is **${int(2000, 8999)}**.`,
              'Your start pen depends on the finish time you gave. You can change it from your entry page until a month before the race.',
              '[Manage your entry](https://harboursidemarathon.example/entry)',
              'Harbourside Marathon',
            ],
          }
        : {
            subject: 'Your training notes: the long run',
            text: [
              'Hello Maya,',
              'This month’s notes are about the long run, the session most people get wrong.',
              bulletLines([
                'Run it slower than feels right. You should be able to talk in full sentences.',
                'Add no more than a couple of kilometres a week.',
                'Practise race-day breakfast and gels on your long runs, not on the day.',
              ]),
              '[Read the full notes](https://harboursidemarathon.example/training/long-run)',
              'Harbourside Marathon',
            ],
          },
  },

  /* Personal: travel and shops */
  {
    id: 't-westmark-booking',
    account: 'personal',
    from: 'westmark',
    labels: ['receipts'],
    schedule: { count: 8, hours: [7, 22] },
    write: (slots) => {
      const { at, int, pick } = slots
      const journey = pick(JOURNEYS)
      const reference = referenceOf(slots, 7)
      const out = plusDays(at, int(3, 24))
      const leave = int(journey.hours[0], journey.hours[1]) * 60 + pick([2, 12, 17, 32, 42, 47])
      const back = plusDays(out, int(1, 3))
      const home = int(15, 19) * 60 + pick([5, 20, 35, 50])
      const price = sumOf(slots, journey.min, journey.max) * (journey.returns ? 1.8 : 1)
      const leg = (from: string, to: string, start: number): string =>
        `${from} ${clockOf(Math.floor(start / 60), start % 60)} to ${to} ${clockOf(Math.floor((start + journey.length) / 60), (start + journey.length) % 60)}, coach ${pick(['A', 'B', 'C', 'D', 'F'])}, seat ${int(3, 72)}`
      return {
        subject: `Booking confirmed: Fernhill to ${journey.to}, ${dayMonth(out)}`,
        text: [
          'Hello Maya,',
          `Your booking is confirmed. Booking reference: **${reference}**`,
          `Outward, ${longDay(out)}:\n${leg('Fernhill', journey.to, leave)}`,
          ...(journey.returns
            ? [`Return, ${longDay(back)}:\n${leg(journey.to, 'Fernhill', home)}`]
            : []),
          `Total paid: ${pounds(Math.round(price * 100) / 100)} with the card ending 2291.`,
          'Your e-ticket is attached. Show it on your phone or print it, and keep it until you leave the station at the end of your journey.',
          'Westmark Rail',
        ],
        attachments: [{ name: `E-ticket ${reference}.pdf`, kind: 'pdf', size: kb(int(96, 140)) }],
      }
    },
  },
  {
    id: 't-westmark-delay',
    account: 'personal',
    from: 'westmark',
    labels: ['receipts'],
    schedule: { count: 2, hours: [9, 17] },
    write: (slots) => {
      const { at, int, pick } = slots
      return {
        subject: `Your delay compensation claim ${referenceOf(slots, 6)}`,
        text: [
          'Hello Maya,',
          `Your claim for the ${clockOf(int(7, 18), pick([12, 32, 47]))} from Fernhill to ${pick(['Kingsmere', 'Calderbridge', 'Ashby Vale'])} on ${dayMonth(plusDays(at, -int(4, 12)))}, which arrived ${int(31, 58)} minutes late, has been approved.`,
          `We will refund ${pounds(sumOf(slots, 6, 24))} to the card ending 2291 within five working days.`,
          'We are sorry your journey was delayed.',
          'Westmark Rail',
        ],
      }
    },
  },
  {
    id: 't-stridelab',
    account: 'personal',
    from: 'stridelab',
    labels: ['receipts'],
    schedule: { count: 3, hours: [19, 22] },
    write: (slots) => {
      const { int } = slots
      const items = someOf(slots, RUNNING_KIT, int(1, 3))
      const total = items.reduce((all, [, price]) => all + price, 0)
      return {
        subject: `Thanks for your order SL-${int(20000, 29999)}`,
        text: [
          'Hi Maya,',
          'Thanks for shopping with Stride Lab. Here is what you ordered:',
          bulletLines(items.map(([name, price]) => `${name}: ${pounds(price)}`)),
          `Delivery: free\nTotal: ${pounds(total)}`,
          'We will email again when it ships, usually within two working days. [Track or change your order](https://stridelab.example/orders)',
          'Stride Lab',
        ],
      }
    },
  },
  {
    id: 't-pallet-books',
    account: 'personal',
    from: 'palletBooks',
    labels: ['receipts'],
    schedule: { count: 4, hours: [12, 23] },
    write: (slots) => {
      const { int } = slots
      const books = someOf(slots, BOOKS, int(1, 2))
      const postage = books.length > 1 ? 0 : 2.99
      const total = books.reduce((all, [, , price]) => all + price, 0) + postage
      return {
        subject: `Your Pallet Books order PB-${int(300000, 399999)}`,
        text: [
          'Hello Maya,',
          'Thank you for your order. It is being packed now.',
          bulletLines(
            books.map(([title, author, price]) => `${title}, ${author}: ${pounds(price)}`),
          ),
          `Postage: ${postage === 0 ? 'free' : pounds(postage)}\nTotal: ${pounds(total)}`,
          'Happy reading,\nPallet Books',
        ],
      }
    },
  },
  {
    id: 't-larder-box',
    account: 'personal',
    from: 'larderBox',
    labels: ['receipts'],
    disposable: true,
    schedule: { every: 'week', weekday: 6, hour: 10, step: 2 },
    write: (slots) => {
      const day = plusDays(slots.at, 2)
      return {
        subject: `What's in your box on ${dayMonth(day)}`,
        text: [
          'Hi Maya,',
          `Your next box arrives on ${longDay(day)}, between 7am and 11am. Here is what is in it:`,
          bulletLines(someOf(slots, PRODUCE, 7)),
          `Total: ${pounds(sumOf(slots, 24, 38))}, taken from your card the day before delivery.`,
          '[Change or skip this box](https://larderbox.example/account/boxes)',
          'The Larder Box kitchen',
        ],
      }
    },
  },
  {
    id: 't-parcelway',
    account: 'personal',
    from: 'parcelway',
    labels: [],
    disposable: true,
    schedule: { count: 9, hours: [7, 19] },
    write: ({ at, int, pick }) => {
      const shop = pick(['Pallet Books', 'Stride Lab', 'Hearthware', 'Kittle Market'])
      const tracking = `PW${int(10000000, 99999999)}`
      const state = int(0, 2)
      if (state === 0) {
        return {
          subject: `Your parcel from ${shop} is on its way`,
          text: [
            'Hello Maya,',
            `Your parcel from ${shop} will arrive on ${longDay(workingDayAfter(at, 1))}, between ${pick(['9am and 1pm', '11am and 3pm', '2pm and 6pm'])}.`,
            `Tracking number: ${tracking}`,
            '[Change the day or choose a safe place](https://parcelway.example/track)',
            'Parcelway',
          ],
        }
      }
      if (state === 1) {
        return {
          subject: `Your parcel from ${shop} has been delivered`,
          text: [
            'Hello Maya,',
            `We delivered your parcel at ${clockOf(at.getUTCHours(), int(0, 59))} and left it ${pick(['with your neighbour at number 12', 'in your safe place behind the bin store gate', 'in the building’s post room'])}.`,
            `Tracking number: ${tracking}`,
            'Parcelway',
          ],
        }
      }
      return {
        subject: `We missed you: your parcel from ${shop}`,
        text: [
          'Hello Maya,',
          'We tried to deliver your parcel today, but nobody was in and there was no safe place to leave it.',
          `We will try again on ${longDay(workingDayAfter(at, 1))}. Or collect it from the Parcelway point at ${pick(['Moss Street Pharmacy', 'the Fernhill post office', 'the corner shop on Brook Road'])} after 4pm tomorrow.`,
          `Tracking number: ${tracking}`,
          'Parcelway',
        ],
      }
    },
  },

  /* Personal: bank and bills */
  {
    id: 't-thistle-statement',
    account: 'personal',
    from: 'thistle',
    labels: [],
    schedule: { every: 'month', day: 3, hour: 6 },
    write: ({ at }) => {
      const month = monthOf(plusDays(at, -5))
      return {
        subject: `Your ${month} statement is ready`,
        text: [
          'Hello Maya,',
          `Your statement for the current account ending 6604 is ready, covering ${month}.`,
          'You can read it in the app or in online banking. We do not attach statements to emails, to keep your details safe.',
          'Thistle Bank',
        ],
      }
    },
  },
  {
    id: 't-thistle-card',
    account: 'personal',
    from: 'thistle',
    labels: [],
    disposable: true,
    schedule: { count: 5, hours: [8, 22] },
    write: (slots) => {
      const { at, int, pick } = slots
      const amount = sumOf(slots, 8, 140)
      return {
        subject: `Card payment of ${pounds(amount)}`,
        text: [
          'Hello Maya,',
          `A payment of ${pounds(amount)} was made with your debit card ending 2291 at ${pick(CARD_SHOPS)} on ${dayMonth(at)} at ${clockOf(at.getUTCHours(), int(0, 59))}.`,
          'If you do not recognise it, call us on the number on the back of your card. We will never ask for your PIN.',
          'Thistle Bank',
        ],
      }
    },
  },
  {
    id: 't-kettlewell-bill',
    account: 'personal',
    from: 'kettlewell',
    labels: [],
    schedule: { every: 'month', day: 8, hour: 7 },
    write: (slots) => {
      const { at, int } = slots
      const month = monthOf(plusDays(at, -10))
      return {
        subject: `Your energy bill for ${month}`,
        text: [
          'Hello Maya,',
          `Your bill for ${month} is ready. Account KE-4402187.`,
          `Electricity: ${int(140, 230)} kWh\nGas: ${int(380, 960)} kWh\n**Amount: ${pounds(sumOf(slots, 54, 118))}**`,
          `We will take it by direct debit on ${longDay(plusDays(at, 14))}. Nothing else for you to do.`,
          '[See your bill and usage](https://kettlewellenergy.example/account)',
          'Kettlewell Energy',
        ],
      }
    },
  },
  {
    id: 't-kettlewell-meter',
    account: 'personal',
    from: 'kettlewell',
    labels: [],
    disposable: true,
    schedule: { count: 2, hours: [9, 18] },
    write: ({ at }) => ({
      subject: 'Time for a meter reading',
      text: [
        'Hello Maya,',
        `Could you send us your gas and electricity readings by ${longDay(plusDays(at, 5))}? It keeps your next bill accurate, and takes about a minute.`,
        '[Send your readings](https://kettlewellenergy.example/readings)',
        'Kettlewell Energy',
      ],
    }),
  },
  {
    id: 't-brightwire-bill',
    account: 'personal',
    from: 'brightwire',
    labels: [],
    disposable: true,
    schedule: { every: 'month', day: 12, hour: 7 },
    write: (slots) => {
      const { at, int } = slots
      const amount = sumOf(slots, 14, 19.5)
      return {
        subject: `Your Brightwire bill: ${pounds(amount)}`,
        text: [
          'Hi Maya,',
          `Your bill for ${monthOf(plusDays(at, -14))} is ready.`,
          `Plan: 30 GB, unlimited calls and texts\nData used: ${int(9, 27)} GB\nTotal: ${pounds(amount)}`,
          `We will collect it on ${dayMonth(plusDays(at, 10))}.`,
          'Brightwire Mobile',
        ],
      }
    },
  },

  /* Personal: the library and the dentist */
  {
    id: 't-library-newsletter',
    account: 'personal',
    from: 'library',
    labels: [],
    disposable: true,
    schedule: { every: 'month', day: 20, hour: 12 },
    write: (slots) => {
      const month = monthOf(plusDays(slots.at, 15))
      return {
        subject: `Riverside Libraries newsletter: what's on in ${month}`,
        text: [
          'Hello,',
          `Here is what is happening at your library in ${month}.`,
          bulletLines(someOf(slots, LIBRARY_EVENTS, 3)),
          'Everything is free unless we say otherwise. [See the full programme](https://riverside-libraries.example/events)',
          'Riverside Libraries',
        ],
      }
    },
  },
  {
    id: 't-library-reservation',
    account: 'personal',
    from: 'library',
    labels: [],
    schedule: { count: 2, hours: [10, 16] },
    write: ({ at, pick }) => {
      const [title, author] = pick(BOOKS)
      return {
        subject: 'Your reservation is ready to collect',
        text: [
          'Hello Maya,',
          `${title} by ${author} is waiting for you at Fernhill Library. We will hold it until ${longDay(plusDays(at, 7))}.`,
          'Bring your library card or the app. The desk is open until 7pm on weekdays.',
          'Riverside Libraries',
        ],
      }
    },
  },
  {
    id: 't-dental-reminder',
    account: 'personal',
    from: 'carys',
    labels: [],
    schedule: { count: 2, hours: [9, 17] },
    write: ({ at, int, pick }) => ({
      subject: 'Reminder: your hygienist appointment',
      text: [
        'Dear Maya,',
        `This is a reminder of your appointment with our hygienist, Leah, on ${longDay(workingDayAfter(at, int(6, 12)))} at ${pick(['08:40', '12:20', '17:10'])}.`,
        'If you need to move it, please let us know at least 24 hours ahead so we can offer the time to someone else.',
        'Kind regards,\nCarys\nLarkspur Dental',
      ],
    }),
  },
]

/* -------------------------------------------------------------------------- */
/* Everything else the seed needs                                             */
/* -------------------------------------------------------------------------- */

/** Every written thread of the first persona. */
export const THREADS: readonly ThreadScript[] = [...WORK_THREADS, ...PERSONAL_THREADS]

/** The second persona's whole mailbox: a new joiner's first three messages. */
export const THEO_THREADS: readonly ThreadScript[] = [
  {
    id: 'c-welcome',
    account: 'personal',
    subject: 'Welcome to Sorrel',
    labels: [],
    last: { minutes: 40 },
    place: 'inbox',
    messages: [
      {
        from: 'sorrelTeam',
        to: ['me'],
        h: 0,
        text: [
          'Hello Theo,',
          'Welcome to Sorrel. Your work and personal mail now live in one place, and nothing here goes anywhere you did not send it.',
          'A few keys that save time:',
          '- **c** writes a new message\n- **j** and **k** move through your mail\n- **e** archives, **#** deletes, and **z** undoes either\n- **/** searches everything\n- **?** shows every shortcut',
          'Your inbox is quiet for now. It will not stay that way.',
          'The Sorrel team',
        ],
      },
    ],
  },
  {
    id: 'c-maya-welcome',
    account: 'work',
    subject: 'Who’s who, and your first fortnight',
    labels: [],
    last: { days: 3, hour: 10 },
    place: 'inbox',
    unread: 1,
    messages: [
      {
        from: 'maya',
        to: ['me'],
        h: 0,
        text: [
          'Hi Theo,',
          'Welcome to Halden & Rowe. As promised, the short version of who does what:',
          '- Ruth and Callum run the studio. Ruth signs off spending, Callum leads design.\n- Tomasz is the project architect on Larch Grove and Alder Road.\n- Aisha runs the sites. If she says stop, stop.\n- Kenji prices everything, Sofia does interiors, and Dev leads the carpentry.\n- Hannah keeps the accounts and knows where everything is.\n- Olu is your guide for the first month.',
          'For the first fortnight you are with Olu on Alder Road. **Your site induction with Aisha comes before any site visit on your own.**',
          'My door is open, and so is my calendar.',
          'Maya',
        ],
      },
    ],
  },
  {
    id: 'c-it-setup',
    account: 'work',
    subject: 'Your laptop and accounts',
    labels: [],
    last: { days: 3, hour: 9 },
    place: 'inbox',
    unread: 1,
    messages: [
      {
        from: 'studioIt',
        to: ['me'],
        h: 0,
        text: [
          'Hello Theo,',
          'Your laptop is on your desk by the window. To get set up:',
          '1. Sign in with the temporary password Hannah gave you, then choose your own of at least 14 characters.\n2. Open the drawing software once, so it can fetch your licence.\n3. Add the studio printer from the settings. It is called Plotter A1.\n4. Install the authenticator app on your phone and scan the code on the welcome card.',
          'The shared drive has a folder for each project. Please keep drawings there and not on the laptop.',
          'Halden & Rowe IT',
        ],
      },
    ],
  },
]

/** A message that arrives during the session, as it was written. */
export interface ArrivalScript {
  /** The written thread it answers. Absent for a new conversation. */
  conversationId?: string
  account: AccountId
  subject: string
  from: Exclude<Handle, 'me'>
  text: readonly string[]
  attachments?: readonly AttachmentScript[]
  labels: readonly LabelId[]
}

/**
 * The first persona's arrivals, in the order they come. The first two answer threads in the inbox.
 * The payroll and site-report ones carry no label, because the seeded filters give them theirs.
 */
export const ARRIVALS: readonly ArrivalScript[] = [
  {
    conversationId: 'c-glazing-delay',
    account: 'work',
    subject: 'Larch Grove glazing: delivery moved',
    from: 'nadia',
    labels: ['suppliers', 'site'],
    text: [
      'Dear Maya,',
      'As promised, in writing:',
      '- the fixed panes and the rooflight arrive on the original date, between 8 and 10am\n- the sliding doors arrive two weeks later, on the same time slot\n- our fitters return for the sliders at no charge',
      'The factory has also confirmed the drainage channel runs the full width of the threshold, as Tomasz asked.',
      'Kind regards,\nNadia',
    ],
  },
  {
    conversationId: 'c-boiler',
    account: 'personal',
    subject: 'Boiler losing pressure again',
    from: 'kieran',
    labels: [],
    text: [
      'Hi Maya,',
      'The contractor has confirmed an engineer for tomorrow morning, between 8 and 10. He will bring a new expansion vessel with him in case that is the fault, so it should be a single visit.',
      'I am sorry this has taken so long. If he is not with you by 10:15, call me on my mobile and I will chase him myself.',
      'Kieran',
    ],
  },
  {
    account: 'work',
    subject: 'Payroll: one question about the overtime',
    from: 'gwen',
    labels: [],
    text: [
      'Dear Maya,',
      'A quick one before I run this month’s payroll. Dev’s overtime shows 12 hours on your sheet and 14 on his own timesheet. Which should I pay?',
      'If I hear nothing before the cut-off, I will pay the 12 on your sheet.',
      'Gwen',
    ],
  },
  {
    account: 'work',
    subject: 'Site report: Larch Grove, glazing day',
    from: 'aisha',
    labels: [],
    text: [
      'Maya,',
      'The fixed panes and the rooflight are in, and the extension is weathertight for the first time. The door opening is boarded until the sliders come.',
      '- Vantry’s fitters were on site at 8:10 and done by 2\n- no damage, and the frames are square\n- Yusuf starts plastering the extension tomorrow',
      'Dana came out with tea and took photos of everything.',
      'Aisha',
    ],
  },
  {
    account: 'personal',
    subject: 'Booking confirmed: Fernhill to Kingsmere',
    from: 'westmark',
    labels: [],
    text: [
      'Hello Maya,',
      'Your booking is confirmed. Booking reference: **KQ7MRT4**',
      'Outward: Fernhill 09:12 to Kingsmere 10:47, coach C, seat 41\nReturn: Kingsmere 17:35 to Fernhill 19:10, coach B, seat 12',
      'Total paid: £52.60 with the card ending 2291. Your e-ticket is attached.',
      'Westmark Rail',
    ],
    attachments: [{ name: 'E-ticket KQ7MRT4.pdf', kind: 'pdf', size: kb(118) }],
  },
  {
    account: 'personal',
    subject: 'Fernhill Harriers newsletter: relay special',
    from: 'harriersNews',
    labels: ['running'],
    text: [
      'Hello Harriers,',
      'A short extra this week, because the relay was too good to wait for the monthly newsletter.',
      '- The mixed team finished fourth of nineteen, our best result in years.\n- Lena ran the fastest third leg of the day, hill and all.\n- Photos are up on the [club website](https://fernhillharriers.example/news/relay).',
      'See you on the track,\nBridget',
    ],
  },
  {
    account: 'work',
    subject: 'Teasel Café: lights over the menu board',
    from: 'elena',
    labels: ['clients'],
    text: [
      'Hi Maya,',
      'Now that the counter is settled, one small thing: could we add two little spotlights over the menu board? In the late afternoon nobody can read it, and people just point at the cakes.',
      'If it is a fuss, tell me and I will buy a lamp.',
      'Elena',
    ],
  },
  {
    account: 'personal',
    subject: 'Wedding: cake tasting',
    from: 'ada',
    labels: ['family'],
    text: [
      'Maya!',
      'The baker can do a tasting on the weekend after next. Four flavours, and Jonas has already voted for all of them. Can you come and be the deciding vote? Mum says she will come "only to watch", which we both know is not true.',
      'Ada x',
    ],
  },
]

/** The second persona's arrivals. */
export const THEO_ARRIVALS: readonly ArrivalScript[] = [
  {
    account: 'work',
    subject: 'Your site induction',
    from: 'aisha',
    labels: ['site'],
    text: [
      'Hi Theo,',
      'Before you go to Alder Road without Olu, I need to give you a site induction. It takes half an hour at the studio. Can you do any morning this week before 9?',
      'Bring your boots, so we can check they fit before you need them.',
      'Aisha',
    ],
  },
  {
    account: 'work',
    subject: 'Your bank details for payroll',
    from: 'hannah',
    labels: ['finance'],
    text: [
      'Hi Theo,',
      'Ledgerline need your bank details confirmed before the payroll cut-off on the 18th. The form is in the shared drive under Staff, then New starters.',
      'If it is easier, drop by my desk and we can do it together in five minutes.',
      'Hannah',
    ],
  },
]

/** A draft as it was left: half written, or ready and not yet sent. */
export interface DraftScript {
  id: string
  mode: DraftMode
  /** The written thread a reply or a forward belongs to. It answers or forwards that thread's last message. */
  conversationId?: string
  account: AccountId
  to: readonly Handle[]
  cc?: readonly Handle[]
  subject: string
  text: readonly string[]
  /** A forward carries the attachments of the message it forwards. */
  forwardsAttachments?: boolean
  /** Minutes before the seed's instant that the draft was last saved. */
  saved: number
}

/** The first persona's drafts: a new message, a reply and a forward. */
export const DRAFTS: readonly DraftScript[] = [
  {
    id: 'd-supplier-review',
    mode: 'new',
    account: 'work',
    to: ['kenji'],
    cc: ['ruth'],
    subject: 'Supplier review: what I would change',
    saved: 125,
    text: [
      'Hi Kenji,',
      'Before the supplier review, here is where I think we stand with the main four:',
      '- Northfold: good prices and reliable deliveries, but the statements arrive late\n- Vantry: a lovely product, and the second delay this year\n- Wrenfield: no complaints, and Owen answers the phone\n- Kiln & Clay: small orders, always right',
      'For Vantry, I would like us to ask for',
    ],
  },
  {
    id: 'd-planning-reply',
    mode: 'reply',
    conversationId: 'c-planning-conditions',
    account: 'work',
    to: ['harriet'],
    cc: ['anita', 'tomasz'],
    subject: 'Re: Alder Road: planning conditions',
    saved: 340,
    text: [
      'Thanks Harriet, that is quicker than I feared.',
      'I have told Aisha that nothing arrives at Alder Road before 8am, deliveries included, and she is putting a note on the',
    ],
  },
  {
    id: 'd-elm-court-forward',
    mode: 'forward',
    conversationId: 'c-elm-court',
    account: 'work',
    to: ['ruth'],
    subject: 'Fwd: Pricing the Elm Court enquiry',
    forwardsAttachments: true,
    saved: 900,
    text: [
      'Ruth,',
      'Kenji’s first figures for Elm Court, for a look before Callum sends anything. I think the range is right. The start date is the harder conversation, because we cannot begin for about four months.',
      'Maya',
    ],
  },
]

/** Lines a scripted correspondent answers with. They read well after any message. */
export const REPLIES: readonly string[] = [
  'Thanks Maya, that works. I’ll confirm with the site team in the morning.',
  'Perfect, thank you. That’s exactly what I needed.',
  'Got it. I’ll come back to you by the end of the day.',
  'Thanks for the quick reply. Let’s go with that.',
  'Lovely, thank you. I’ll put it in the diary.',
  'That makes sense. I’ll let the others know.',
  'Thank you! One less thing to worry about.',
  'Noted, and thanks for being so clear about it.',
  'Brilliant. I’ll send the details over shortly.',
  'Thanks Maya. I’ll check and confirm tomorrow.',
  'Great, that suits us. Speak soon.',
  'Received, thank you. I’ll keep you posted.',
]

/** The signature under each account's mail. */
export const SIGNATURES = {
  maya: {
    work: ['Maya Okafor\nOperations lead, Halden & Rowe\n+44 20 7946 0110'],
    personal: ['Maya'],
  },
  theo: {
    work: ['Theo Lindqvist\nJunior project coordinator, Halden & Rowe\n+44 20 7946 0124'],
    personal: ['Theo'],
  },
} as const
