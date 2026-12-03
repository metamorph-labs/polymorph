/**
 * What the seed knows about each page beside its words: where it sits, who wrote it and when, what
 * it cites and how it changed. The words are in the text files beside this one, by id. Every age
 * is in days before today.
 */

/** One change in a page's history. `undo` turns the text it published back into the text before. */
export interface ChangeSpec {
  by: string
  ago: number
  note: string
  undo: Undo[]
}

export type Undo =
  /** Puts the old words back in place of the new ones. */
  | [now: string, before: string]
  /** Removes a section the change added: its heading line and everything to the next heading of that level. */
  | { section: string }
  /** Removes a block the change added, named by the words it starts with. */
  | { block: string }

export interface SourceSpec {
  id: string
  title: string
  origin: string
  snippet: string
  href?: string
}

export interface PageSpec {
  id: string
  space: string
  parent?: string
  title: string
  by: string
  created: number
  /** Changes after the first version, the newest first. */
  changes?: ChangeSpec[]
  sources?: SourceSpec[]
  /** Days since someone confirmed the page. Absent, it was confirmed when it last changed, or within the year. */
  reviewed?: number
  /** Days since it was archived. */
  archived?: number
  flaky?: boolean
}

const handbook: PageSpec[] = [
  { id: 'hb-welcome', space: 'handbook', title: 'Welcome to Marlow', by: 'mireille', created: 820 },
  {
    id: 'hb-first-week',
    space: 'handbook',
    parent: 'hb-welcome',
    title: 'Your first week',
    by: 'hana',
    created: 520,
    changes: [
      {
        by: 'ines',
        ago: 1,
        note: 'The screen by the kitchen is the one that works. Found out the hard way.',
        undo: [['the one by the kitchen, yes', 'the one by the stairs, yes']],
      },
      {
        by: 'abena',
        ago: 75,
        note: 'The scheduler session moved to Wednesday afternoons.',
        undo: [['on Wednesday afternoons', 'on Tuesday mornings']],
      },
      {
        by: 'jun',
        ago: 240,
        note: 'Added what a new joiner can ignore for now.',
        undo: [{ section: '# Things you can ignore for now' }],
      },
    ],
  },
  {
    id: 'hb-how',
    space: 'handbook',
    title: 'How we work',
    by: 'mireille',
    created: 800,
    reviewed: 40,
  },
  {
    id: 'hb-writing',
    space: 'handbook',
    parent: 'hb-how',
    title: 'Writing things down',
    by: 'hana',
    created: 96,
  },
  {
    id: 'hb-meetings',
    space: 'handbook',
    parent: 'hb-how',
    title: 'Meetings',
    by: 'hana',
    created: 310,
  },
  {
    id: 'hb-decisions',
    space: 'handbook',
    parent: 'hb-how',
    title: 'How decisions get made',
    by: 'mireille',
    created: 275,
  },
  {
    id: 'hb-people',
    space: 'handbook',
    title: 'People policies',
    by: 'hana',
    created: 700,
    reviewed: 60,
  },
  {
    id: 'hb-time-off',
    space: 'handbook',
    parent: 'hb-people',
    title: 'Time off and holidays',
    by: 'hana',
    created: 700,
    sources: [
      {
        id: 'sick-policy',
        title: 'Sick pay: guidance for employers',
        origin: 'People drive, printed government guidance',
        snippet:
          'An employee can certify their own sickness for the first seven days of an absence.',
      },
    ],
    changes: [
      {
        by: 'hana',
        ago: 4,
        note: 'The on-call payment is now £350 a week, agreed at the November review.',
        undo: [['£350', '£300']],
      },
      {
        by: 'hana',
        ago: 60,
        note: 'Added the winter break, so nobody has to ask whether it comes out of their 28 days.',
        undo: [{ section: '# The winter break' }],
      },
      {
        by: 'eamon',
        ago: 210,
        note: 'Carry over is five days now, to be used by the end of March.',
        undo: [
          [
            'Carry over | Up to 5 days | Use them by the end of March',
            'Carry over | Up to 3 days | Use them by the end of January',
          ],
        ],
      },
      {
        by: 'hana',
        ago: 400,
        note: 'Said plainly what happens to holiday when someone leaves.',
        undo: [{ section: '# Leaving with holiday left' }],
      },
    ],
  },
  {
    id: 'hb-expenses',
    space: 'handbook',
    parent: 'hb-people',
    title: 'Expenses',
    by: 'eamon',
    created: 650,
    changes: [
      {
        by: 'eamon',
        ago: 30,
        note: 'Raised the hotel limits. The old ones no longer bought a room in Leeds.',
        undo: [['£140 a night, £190 in London', '£120 a night, £160 in London']],
      },
      {
        by: 'eamon',
        ago: 310,
        note: 'Added company cards for people who travel every month.',
        undo: [{ section: '# Company card' }],
      },
    ],
  },
  {
    id: 'hb-equipment',
    space: 'handbook',
    parent: 'hb-people',
    title: 'Equipment and home office',
    by: 'eamon',
    created: 540,
    reviewed: 540,
  },
  {
    id: 'hb-parental',
    space: 'handbook',
    parent: 'hb-people',
    title: 'Parental leave',
    by: 'hana',
    created: 430,
    reviewed: 90,
  },
  {
    id: 'hb-remote',
    space: 'handbook',
    parent: 'hb-people',
    title: 'Where we work',
    by: 'hana',
    created: 180,
  },
  {
    id: 'hb-learning',
    space: 'handbook',
    parent: 'hb-people',
    title: 'Learning budget',
    by: 'hana',
    created: 250,
  },
  {
    id: 'hb-security',
    space: 'handbook',
    title: 'Security basics',
    by: 'noor',
    created: 390,
    reviewed: 20,
  },
  {
    id: 'hb-company',
    space: 'handbook',
    title: 'Company',
    by: 'eamon',
    created: 600,
    reviewed: 120,
  },
  {
    id: 'hb-org',
    space: 'handbook',
    parent: 'hb-company',
    title: 'Who does what',
    by: 'hana',
    created: 44,
  },
  {
    id: 'hb-glossary',
    space: 'handbook',
    parent: 'hb-company',
    title: 'Glossary',
    by: 'tomas',
    created: 470,
    reviewed: 470,
  },
  {
    id: 'hb-vendors',
    space: 'handbook',
    parent: 'hb-company',
    title: 'Vendor contracts',
    by: 'eamon',
    created: 130,
    flaky: true,
  },
  {
    id: 'hb-office-2024',
    space: 'handbook',
    parent: 'hb-company',
    title: 'Office move',
    by: 'eamon',
    created: 760,
    archived: 380,
  },
]

const engineering: PageSpec[] = [
  {
    id: 'eng-start',
    space: 'engineering',
    title: 'Engineering at Marlow',
    by: 'priya',
    created: 610,
    reviewed: 35,
  },
  {
    id: 'eng-setup',
    space: 'engineering',
    parent: 'eng-start',
    title: 'Local setup',
    by: 'jun',
    created: 85,
  },
  {
    id: 'eng-arch',
    space: 'engineering',
    title: 'Architecture overview',
    by: 'priya',
    created: 600,
    sources: [
      {
        id: 'adr7',
        title: 'ADR 7: One Postgres cluster per region',
        origin: 'Engineering',
        snippet:
          'One cluster per region, with every operator a tenant inside it, separated by row-level security on operator_id.',
        href: '/pages/eng-adr-7',
      },
    ],
    changes: [
      {
        by: 'priya',
        ago: 12,
        note: 'A publish takes ninety seconds for a mid-sized operator since the pruning work.',
        undo: [['takes ninety seconds end to end', 'takes about four minutes end to end']],
      },
      {
        by: 'noor',
        ago: 200,
        note: 'Added what breaks and where to look, with links to the runbooks.',
        undo: [{ section: '# What breaks, and where to look' }],
      },
    ],
  },
  {
    id: 'eng-solver',
    space: 'engineering',
    parent: 'eng-arch',
    title: 'Timetable solver',
    by: 'priya',
    created: 500,
    sources: [
      {
        id: 'solverbench',
        title: 'Solver benchmark, November run',
        origin: 'Platform dashboards',
        snippet:
          'Largest operator: 3,400 trips a day, 118,000 edges kept, peak memory 5.5 GB, solve time 140 s.',
      },
    ],
    changes: [
      {
        by: 'priya',
        ago: 9,
        note: 'New timings after the pruning change. The largest operator is under two and a half minutes.',
        undo: [
          ['Large | 2,000 | 61,000 | 48 s', 'Large | 2,000 | 240,000 | 71 s'],
          ['Largest today | 3,400 | 118,000 | 140 s', 'Largest today | 3,400 | 610,000 | 205 s'],
          ['about sixty thousand useful ones', 'about a quarter of a million we used to keep'],
        ],
      },
      {
        by: 'jun',
        ago: 90,
        note: 'How to run it locally, and what --explain is for.',
        undo: [{ section: '# Running it locally' }],
      },
      {
        by: 'priya',
        ago: 300,
        note: 'A warning: never re-run the solver on a published version.',
        undo: [{ block: '> Warning: The solver is deterministic' }],
      },
    ],
  },
  {
    id: 'eng-realtime',
    space: 'engineering',
    parent: 'eng-arch',
    title: 'Real-time vehicle feed',
    by: 'noor',
    created: 320,
  },
  {
    id: 'eng-data',
    space: 'engineering',
    parent: 'eng-arch',
    title: 'Routes, trips and blocks',
    by: 'jun',
    created: 455,
    reviewed: 455,
  },
  {
    id: 'eng-ops',
    space: 'engineering',
    title: 'Operations',
    by: 'noor',
    created: 430,
    reviewed: 50,
  },
  {
    id: 'eng-incident',
    space: 'engineering',
    parent: 'eng-ops',
    title: 'Incident response',
    by: 'noor',
    created: 420,
    sources: [
      {
        id: 'pm-march',
        title: 'Postmortem: timetable export outage',
        origin: 'Engineering',
        snippet:
          'Forty minutes passed between the first report and the declaration, because the editor and Dispatch were both healthy and nobody was sure it counted.',
        href: '/pages/eng-pm-export',
      },
    ],
    changes: [
      {
        by: 'noor',
        ago: 2,
        note: 'The first status update is due within ten minutes, not twenty.',
        undo: [
          [
            'within ten minutes of a Sev 1 being declared',
            'within twenty minutes of a Sev 1 being declared',
          ],
        ],
      },
      {
        by: 'priya',
        ago: 38,
        note: 'Declare early: if you are wondering whether it is an incident, it is. From the export postmortem.',
        undo: [
          [
            "If you are wondering whether something is an incident, it is. Declare it in the incidents channel with one line that says what you see. Declaring costs nothing. Waiting has cost us an operator's morning peak twice.^{pm-march}",
            "Declare an incident in the incidents channel when an operator's service is affected.",
          ],
        ],
      },
      {
        by: 'tomas',
        ago: 120,
        note: 'Support takes the scribe role. Added who keeps the list of trained scribes.',
        undo: [
          [
            ' Support usually takes this role, and @{tomas} keeps the list of who has done the training.',
            '',
          ],
        ],
      },
      {
        by: 'dev',
        ago: 260,
        note: 'One person changes production at a time.',
        undo: [{ block: '> Important: One person changes production' }],
      },
    ],
  },
  {
    id: 'eng-oncall',
    space: 'engineering',
    parent: 'eng-ops',
    title: 'On-call rota',
    by: 'dev',
    created: 380,
    changes: [
      {
        by: 'dev',
        ago: 6,
        note: 'The rota for the next four weeks, and two more people on it.',
        undo: [
          ['This week | Noor Haddad | Priya Raman', 'This week | Lukas Brandt | Dev Menon'],
          ['There are eleven people', 'There are nine people'],
          ['once every eleven weeks', 'once every nine weeks'],
        ],
      },
      {
        by: 'hana',
        ago: 150,
        note: 'On-call pay lives in the handbook now. Linked it instead of repeating the number.',
        undo: [
          [
            'The amounts are in the handbook under [Time off and holidays](/pages/hb-time-off).',
            'The payment is £300 for the week.',
          ],
        ],
      },
    ],
  },
  {
    id: 'eng-runbook-feed',
    space: 'engineering',
    parent: 'eng-ops',
    title: 'Runbook: vehicle feed is stale',
    by: 'noor',
    created: 17,
  },
  {
    id: 'eng-runbook-db',
    space: 'engineering',
    parent: 'eng-ops',
    title: 'Runbook: database failover',
    by: 'noor',
    created: 205,
  },
  {
    id: 'eng-deploy',
    space: 'engineering',
    parent: 'eng-ops',
    title: 'Deploying',
    by: 'noor',
    created: 340,
    changes: [
      {
        by: 'noor',
        ago: 22,
        note: 'The deploy tool holds by itself on Friday afternoons and service change weekends.',
        undo: [{ block: '> Note: We do not deploy on Friday' }],
      },
    ],
  },
  {
    id: 'eng-postmortems',
    space: 'engineering',
    title: 'Postmortems',
    by: 'priya',
    created: 290,
    reviewed: 30,
  },
  {
    id: 'eng-pm-export',
    space: 'engineering',
    parent: 'eng-postmortems',
    title: 'Postmortem: timetable export outage',
    by: 'priya',
    created: 41,
  },
  {
    id: 'eng-pm-alerts',
    space: 'engineering',
    parent: 'eng-postmortems',
    title: 'Postmortem: duplicate dispatch alerts',
    by: 'dev',
    created: 162,
  },
  {
    id: 'eng-practices',
    space: 'engineering',
    title: 'Practices',
    by: 'priya',
    created: 480,
    reviewed: 70,
  },
  {
    id: 'eng-review',
    space: 'engineering',
    parent: 'eng-practices',
    title: 'Code review',
    by: 'priya',
    created: 480,
    changes: [
      {
        by: 'jun',
        ago: 50,
        note: 'The nit: prefix for comments the author may ignore.',
        undo: [
          [
            'We prefix a small preference with `nit:` and the author may ignore it.',
            'Say so in the comment.',
          ],
        ],
      },
      {
        by: 'dev',
        ago: 230,
        note: 'The fourth-reply rule: stop typing and talk.',
        undo: [{ block: '> Tip: When a thread reaches' }],
      },
    ],
  },
  {
    id: 'eng-testing',
    space: 'engineering',
    parent: 'eng-practices',
    title: 'Testing',
    by: 'jun',
    created: 222,
  },
  {
    id: 'eng-api',
    space: 'engineering',
    parent: 'eng-practices',
    title: 'API conventions',
    by: 'jun',
    created: 505,
    reviewed: 505,
  },
  {
    id: 'eng-flags',
    space: 'engineering',
    parent: 'eng-practices',
    title: 'Feature flags',
    by: 'jun',
    created: 64,
  },
  {
    id: 'eng-adr',
    space: 'engineering',
    title: 'Decision records',
    by: 'priya',
    created: 560,
    reviewed: 100,
  },
  {
    id: 'eng-adr-7',
    space: 'engineering',
    parent: 'eng-adr',
    title: 'ADR 7: One Postgres cluster per region',
    by: 'priya',
    created: 555,
    reviewed: 110,
  },
  {
    id: 'eng-adr-9',
    space: 'engineering',
    parent: 'eng-adr',
    title: 'ADR 9: GTFS as the interchange format',
    by: 'jun',
    created: 345,
    reviewed: 330,
  },
  {
    id: 'eng-jenkins',
    space: 'engineering',
    parent: 'eng-ops',
    title: 'Jenkins pipelines',
    by: 'noor',
    created: 900,
    archived: 330,
  },
]

const product: PageSpec[] = [
  {
    id: 'prod-strategy',
    space: 'product',
    title: 'Product strategy',
    by: 'mireille',
    created: 190,
    sources: [
      {
        id: 'renewals',
        title: 'Board paper: renewals and expansion',
        origin: 'Finance drive',
        snippet:
          'Operators on both products renewed at 98 percent over the last eight quarters. Operators on Timetable alone renewed at 86 percent.',
      },
    ],
    changes: [
      {
        by: 'callum',
        ago: 15,
        note: "The measures, with October's numbers. Four more operators since the summer.",
        undo: [
          ['Operators using both products | 19 | 32', 'Operators using both products | 16 | 32'],
          ['Fifty-five are customers today.', 'Fifty-one are customers today.'],
        ],
      },
      {
        by: 'mireille',
        ago: 110,
        note: 'Wrote down what we are not doing, because we are asked every month.',
        undo: [{ section: '# What we are not doing' }],
      },
    ],
  },
  { id: 'prod-roadmap', space: 'product', title: 'Roadmap', by: 'callum', created: 27 },
  {
    id: 'prod-personas',
    space: 'product',
    title: 'Who we build for',
    by: 'sofia',
    created: 400,
    reviewed: 80,
  },
  {
    id: 'prod-scheduler',
    space: 'product',
    parent: 'prod-personas',
    title: 'The scheduler',
    by: 'sofia',
    created: 398,
    reviewed: 80,
  },
  {
    id: 'prod-dispatcher',
    space: 'product',
    parent: 'prod-personas',
    title: 'The dispatcher',
    by: 'sofia',
    created: 156,
  },
  { id: 'prod-specs', space: 'product', title: 'Specs', by: 'callum', created: 350, reviewed: 45 },
  {
    id: 'prod-spec-holidays',
    space: 'product',
    parent: 'prod-specs',
    title: 'Spec: holiday timetables',
    by: 'callum',
    created: 70,
    sources: [
      {
        id: 'holiday-calls',
        title: 'Support contacts about bank holidays, last twelve months',
        origin: 'Support desk report',
        snippet:
          'Thirty-one operators made 74 contacts. Four published a timetable for the wrong day type.',
      },
    ],
    changes: [
      {
        by: 'callum',
        ago: 2,
        note: 'Added "thin out" after the session with Harbourline\'s schedulers.',
        undo: [['\nThin out | Keeps every nth trip on a route | Every other trip on route 36', '']],
      },
      {
        by: 'sofia',
        ago: 20,
        note: 'The result is shown beside the base timetable, with every difference marked.',
        undo: [
          [
            '4. The editor shows the resulting timetable beside the base one, with every difference marked.',
            '4. The editor shows the resulting timetable.',
          ],
        ],
      },
      {
        by: 'jun',
        ago: 45,
        note: 'Open questions, and what happens when a base day type is deleted.',
        undo: [{ section: '# Open questions' }],
      },
    ],
  },
  {
    id: 'prod-spec-disruptions',
    space: 'product',
    parent: 'prod-specs',
    title: 'Spec: disruption messages',
    by: 'callum',
    created: 33,
  },
  {
    id: 'prod-spec-handover',
    space: 'product',
    parent: 'prod-specs',
    title: 'Spec: driver hand-over notes',
    by: 'dev',
    created: 11,
  },
  {
    id: 'prod-research',
    space: 'product',
    title: 'Research',
    by: 'sofia',
    created: 280,
    reviewed: 55,
  },
  {
    id: 'prod-res-depots',
    space: 'product',
    parent: 'prod-research',
    title: 'Depot visits, autumn',
    by: 'abena',
    created: 47,
  },
  {
    id: 'prod-res-survey',
    space: 'product',
    parent: 'prod-research',
    title: 'Operator survey results',
    by: 'callum',
    created: 68,
  },
  {
    id: 'prod-pricing',
    space: 'product',
    title: 'Pricing and plans',
    by: 'mireille',
    created: 245,
  },
  {
    id: 'prod-release',
    space: 'product',
    title: 'Release notes',
    by: 'callum',
    created: 365,
    reviewed: 28,
  },
  {
    id: 'prod-rel-nov',
    space: 'product',
    parent: 'prod-release',
    title: 'November release',
    by: 'callum',
    created: 16,
  },
  {
    id: 'prod-rel-oct',
    space: 'product',
    parent: 'prod-release',
    title: 'October release',
    by: 'callum',
    created: 51,
  },
  {
    id: 'prod-spec-roster',
    space: 'product',
    parent: 'prod-specs',
    title: 'Spec: printable roster',
    by: 'callum',
    created: 300,
    archived: 215,
  },
]

const support: PageSpec[] = [
  {
    id: 'sup-start',
    space: 'support',
    title: 'Support handbook',
    by: 'tomas',
    created: 360,
    reviewed: 25,
  },
  {
    id: 'sup-tone',
    space: 'support',
    parent: 'sup-start',
    title: 'Tone of voice',
    by: 'tomas',
    created: 215,
  },
  {
    id: 'sup-sla',
    space: 'support',
    parent: 'sup-start',
    title: 'Response times',
    by: 'tomas',
    created: 300,
    sources: [
      {
        id: 'sla-report',
        title: 'Support report, last quarter',
        origin: 'Support desk report',
        snippet:
          'Urgent contacts: 61. Median first reply 3 minutes. Inside the five-minute target: 96 percent.',
      },
    ],
    changes: [
      {
        by: 'tomas',
        ago: 8,
        note: "Last quarter's numbers.",
        undo: [['three minutes, and 96 percent', 'four minutes, and 93 percent']],
      },
      {
        by: 'abena',
        ago: 100,
        note: 'A phone call during the run-out is Urgent until we know otherwise.',
        undo: [{ block: 'Anything that arrives by phone' }],
      },
    ],
  },
  {
    id: 'sup-escalation',
    space: 'support',
    parent: 'sup-start',
    title: 'Escalating to engineering',
    by: 'tomas',
    created: 330,
    changes: [
      {
        by: 'tomas',
        ago: 5,
        note: 'Two operators reporting the same thing within an hour is an incident.',
        undo: [{ block: '{{t-esc-1|If two operators report' }],
      },
      {
        by: 'noor',
        ago: 140,
        note: 'What support does during an incident: the scribe role.',
        undo: [{ section: '# During an incident' }],
      },
    ],
  },
  {
    id: 'sup-macros',
    space: 'support',
    parent: 'sup-start',
    title: 'Saved replies',
    by: 'tomas',
    created: 198,
  },
  {
    id: 'sup-faq',
    space: 'support',
    title: 'Known questions',
    by: 'tomas',
    created: 340,
    reviewed: 14,
  },
  {
    id: 'sup-faq-import',
    space: 'support',
    parent: 'sup-faq',
    title: 'Importing a timetable from a spreadsheet',
    by: 'abena',
    created: 121,
  },
  {
    id: 'sup-faq-sso',
    space: 'support',
    parent: 'sup-faq',
    title: 'Single sign-on setup',
    by: 'tomas',
    created: 410,
    reviewed: 410,
  },
  {
    id: 'sup-faq-holiday',
    space: 'support',
    parent: 'sup-faq',
    title: 'Why is my holiday service missing?',
    by: 'abena',
    created: 13,
  },
  {
    id: 'sup-weekly',
    space: 'support',
    title: 'Weekly notes',
    by: 'tomas',
    created: 355,
    reviewed: 7,
  },
  {
    id: 'sup-wk-48',
    space: 'support',
    parent: 'sup-weekly',
    title: 'Week 48',
    by: 'tomas',
    created: 5,
  },
  {
    id: 'sup-wk-47',
    space: 'support',
    parent: 'sup-weekly',
    title: 'Week 47',
    by: 'abena',
    created: 12,
  },
  {
    id: 'sup-wk-46',
    space: 'support',
    parent: 'sup-weekly',
    title: 'Week 46',
    by: 'tomas',
    created: 19,
  },
  {
    id: 'sup-customers',
    space: 'support',
    title: 'Operator notes',
    by: 'abena',
    created: 260,
    reviewed: 60,
  },
  {
    id: 'sup-op-dalesway',
    space: 'support',
    parent: 'sup-customers',
    title: 'Dalesway Buses',
    by: 'abena',
    created: 258,
    reviewed: 60,
  },
  {
    id: 'sup-op-harbourline',
    space: 'support',
    parent: 'sup-customers',
    title: 'Harbourline',
    by: 'abena',
    created: 24,
  },
  {
    id: 'sup-old-macros',
    space: 'support',
    parent: 'sup-start',
    title: 'Saved replies, the old set',
    by: 'tomas',
    created: 690,
    archived: 200,
  },
]

const design: PageSpec[] = [
  {
    id: 'des-principles',
    space: 'design',
    title: 'Design principles',
    by: 'sofia',
    created: 450,
    changes: [
      {
        by: 'sofia',
        ago: 25,
        note: 'How we use the principles in critique and in specs.',
        undo: [{ section: '# How we use them' }],
      },
      {
        by: 'sofia',
        ago: 280,
        note: 'A sixth principle, about colour, after the map work.',
        undo: [{ section: '# 6. Colour means something or it is not there' }],
      },
    ],
  },
  { id: 'des-language', space: 'design', title: 'Interface language', by: 'sofia', created: 36 },
  { id: 'des-maps', space: 'design', title: 'Maps and colour', by: 'sofia', created: 270 },
  {
    id: 'des-accessibility',
    space: 'design',
    title: 'Accessibility checklist',
    by: 'sofia',
    created: 144,
  },
  {
    id: 'des-critique',
    space: 'design',
    title: 'Critique: how it runs',
    by: 'sofia',
    created: 330,
    reviewed: 65,
  },
  {
    id: 'des-usability',
    space: 'design',
    title: 'Running a usability session',
    by: 'abena',
    created: 112,
  },
  {
    id: 'des-icons',
    space: 'design',
    title: 'Icons and route symbols',
    by: 'sofia',
    created: 520,
    reviewed: 520,
  },
  { id: 'des-print', space: 'design', title: 'Printed timetables', by: 'sofia', created: 232 },
]

export const PAGE_SPECS: PageSpec[] = [
  ...handbook,
  ...engineering,
  ...product,
  ...support,
  ...design,
]

/** One comment of a seeded thread. `ago` is in hours before today. */
export interface CommentSpec {
  by: string
  ago: number
  text: string
  edited?: boolean
}

export interface ThreadSpec {
  id: string
  page: string
  comments: CommentSpec[]
  /** Who resolved it, and how many hours ago. */
  resolved?: { by: string; ago: number }
}

export const THREAD_SPECS: ThreadSpec[] = [
  {
    id: 't-inc-1',
    page: 'eng-incident',
    comments: [
      {
        by: 'jun',
        ago: 30,
        text: 'Is five minutes realistic on the night bus home? I was at seven last Tuesday and felt guilty about it.',
      },
      {
        by: 'noor',
        ago: 28,
        text: 'Five is the target, the backup is paged at ten. Seven with a reason is fine. @{dev} do we want to say that here?',
      },
      {
        by: 'dev',
        ago: 26,
        text: 'Yes. I would rather the page said "five, and the backup covers you at ten" than have people skip the bus.',
      },
    ],
  },
  {
    id: 't-inc-2',
    page: 'eng-incident',
    comments: [
      {
        by: 'tomas',
        ago: 400,
        text: 'Could we link the status page admin here? New scribes never find it.',
      },
      {
        by: 'noor',
        ago: 396,
        text: 'It is in the saved replies page now, with the sign-in. Linking it from two places means one goes stale.',
      },
    ],
    resolved: { by: 'tomas', ago: 390 },
  },
  {
    id: 't-inc-3',
    page: 'eng-incident',
    comments: [
      {
        by: 'abena',
        ago: 20,
        text: 'Ten minutes is tight when the scribe is also on the phones at 06:00. Who posts if support is two people that morning?',
      },
    ],
  },
  {
    id: 't-oncall-1',
    page: 'eng-oncall',
    comments: [
      {
        by: 'lukas',
        ago: 70,
        text: 'With two people on holiday in December it is closer to every eight for the rest of us. Worth saying it varies?',
      },
      {
        by: 'dev',
        ago: 66,
        text: 'Fair. I will add the December rota when it is settled, probably Thursday.',
      },
    ],
  },
  {
    id: 't-arch-1',
    page: 'eng-arch',
    comments: [
      {
        by: 'lukas',
        ago: 200,
        text: 'Ten seconds for Ticketer, but the older units are once a minute. Should the overview say "as often as the vehicle reports"?',
      },
      {
        by: 'priya',
        ago: 190,
        text: 'The comparison runs every ten seconds whatever the source does. The feed page has the per-source intervals. I will make that clearer.',
      },
    ],
  },
  {
    id: 't-sol-1',
    page: 'eng-solver',
    comments: [
      {
        by: 'jun',
        ago: 300,
        text: 'Harbourline has a depot fourteen kilometres from the nearest terminus. Does twelve not cut their first trips?',
      },
      {
        by: 'priya',
        ago: 296,
        text: 'It did. Their operator settings widen it to twenty, which is what "unless the operator\'s settings widen either" is covering. Good catch at the time.',
        edited: true,
      },
    ],
    resolved: { by: 'jun', ago: 290 },
  },
  {
    id: 't-rev-1',
    page: 'eng-review',
    comments: [
      { by: 'lukas', ago: 900, text: 'One working day in whose time zone?' },
      {
        by: 'priya',
        ago: 890,
        text: "The reviewer's. If you ask at five on a Friday in Hamburg, Monday is fine.",
      },
    ],
    resolved: { by: 'lukas', ago: 880 },
  },
  {
    id: 't-week-1',
    page: 'hb-first-week',
    comments: [
      {
        by: 'ines',
        ago: 22,
        text: 'Doing this tomorrow. Is correcting this page allowed to count? Because I have already found something.',
      },
      { by: 'hana', ago: 21, text: 'It counts double. Welcome, @{ines}.' },
    ],
  },
  {
    id: 't-off-1',
    page: 'hb-time-off',
    comments: [
      {
        by: 'callum',
        ago: 52,
        text: 'Does "five consecutive days" include a bank holiday in the middle? Asking for the week after Easter.',
      },
      {
        by: 'hana',
        ago: 50,
        text: 'Five days of your own holiday. A bank holiday in the middle does not count toward the five. I will reword it.',
      },
      {
        by: 'callum',
        ago: 49,
        text: 'Thanks. That makes the Easter week four, which is what I hoped.',
      },
    ],
  },
  {
    id: 't-off-2',
    page: 'hb-time-off',
    comments: [
      {
        by: 'noor',
        ago: 1500,
        text: 'Can we say who decides what "rough" means? People will not take it unless it is clearly theirs to take.',
      },
      {
        by: 'hana',
        ago: 1490,
        text: 'You decide. Added "nobody is keeping score" so it reads that way.',
      },
    ],
    resolved: { by: 'noor', ago: 1480 },
  },
  {
    id: 't-exp-1',
    page: 'hb-expenses',
    comments: [
      {
        by: 'abena',
        ago: 700,
        text: 'Depot cafés do not give receipts. Is a photo of the till screen enough?',
      },
      {
        by: 'eamon',
        ago: 695,
        text: 'Yes. Under ten pounds you do not need one at all, and above that a photo of anything with the amount on it is fine.',
      },
    ],
    resolved: { by: 'abena', ago: 690 },
  },
  {
    id: 't-str-1',
    page: 'prod-strategy',
    comments: [
      {
        by: 'abena',
        ago: 96,
        text: 'Three of the operators I visited last month would have signed for Dispatch first if the night controller could learn it in one shift. That is the real barrier, more than features.',
      },
      {
        by: 'callum',
        ago: 90,
        text: 'Agreed, and it is in the survey too. I think it belongs in this page as a fourth item. @{mireille} would you object?',
      },
      {
        by: 'mireille',
        ago: 80,
        text: 'No objection. Write it as a measure first, so we know what "learn it in a shift" means.',
      },
    ],
  },
  {
    id: 't-hol-1',
    page: 'prod-spec-holidays',
    comments: [
      {
        by: 'tomas',
        ago: 44,
        text: 'Schedulers say "runs a Sunday service from 08:00", not "start two hours later". Could the adjustment take a time instead of an offset?',
      },
      {
        by: 'callum',
        ago: 40,
        text: 'Good point. The table already says "no trips before 08:00". The sentence here is the odd one out. Will fix.',
      },
    ],
  },
  {
    id: 't-hol-2',
    page: 'prod-spec-holidays',
    comments: [
      {
        by: 'dev',
        ago: 36,
        text: 'Two operators pay drivers by the timetable day type. If Boxing Day is "Sunday with rules", what does payroll see?',
      },
    ],
  },
  {
    id: 't-hol-3',
    page: 'prod-spec-holidays',
    comments: [
      {
        by: 'priya',
        ago: 240,
        text: 'The count check compares against the service version. A holiday rule has no rows of its own. I need to expand rules before counting.',
      },
      {
        by: 'jun',
        ago: 236,
        text: 'Expanded at publish, stored on the version. The exporter sees ordinary calendar exceptions and the check works unchanged.',
      },
      { by: 'priya', ago: 230, text: 'That works. Resolving.' },
    ],
    resolved: { by: 'priya', ago: 230 },
  },
  {
    id: 't-sla-1',
    page: 'sup-sla',
    comments: [
      {
        by: 'abena',
        ago: 60,
        text: "Should this be 05:30? Harbourline's run-out starts before six and Gwen rings at ten to.",
      },
      {
        by: 'tomas',
        ago: 55,
        text: 'The phones open at six, but the on-call number covers before that. I would rather fix the hours than the rule. Raising it on Monday.',
      },
    ],
  },
  {
    id: 't-esc-1',
    page: 'sup-escalation',
    comments: [
      {
        by: 'noor',
        ago: 100,
        text: 'Yes please. This would have saved forty minutes in the export outage. Can it say "declare it yourself, do not wait for engineering"?',
      },
      { by: 'tomas', ago: 98, text: 'Added to the section above: do not diagnose first.' },
    ],
  },
  {
    id: 't-des-1',
    page: 'des-principles',
    comments: [
      {
        by: 'ines',
        ago: 18,
        text: 'Is two seconds measured, or a figure of speech? I would like to use it as a pass mark for the disruption panel.',
      },
      {
        by: 'sofia',
        ago: 16,
        text: 'Measured. Median glance across six control rooms was 1.8 seconds. The recordings are in the research drive, and yes, use it as the pass mark.',
      },
    ],
  },
  {
    id: 't-a11y-1',
    page: 'des-accessibility',
    comments: [
      {
        by: 'jun',
        ago: 130,
        text: 'The amber vehicle on the grey map is 2.9 to 1. Is the tail enough to count as "not colour alone"?',
      },
      {
        by: 'sofia',
        ago: 124,
        text: 'The tail carries it for meaning. The edge still needs 3 to 1 against the map, so I am darkening the amber by one step.',
      },
    ],
  },
]
