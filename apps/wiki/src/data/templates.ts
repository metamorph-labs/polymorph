import { doc } from './markup'
import type { Template } from './types'

/** The pages a new page can start as. Each is a title to finish and headings to fill. */
const SPECS: (Omit<Template, 'body'> & { text: string })[] = [
  {
    id: 'meeting',
    name: 'Meeting notes',
    summary: 'Who was there, what was decided and who does what next.',
    icon: 'calendar',
    outline: ['Attendees', 'Decisions', 'Actions'],
    title: 'Meeting: ',
    text: `
**When:** the date. **Where:** the room or the call.

# Attendees

- Who was there

# Decisions

1. What we decided, in a sentence each

# Actions

- Who does what, by when
`,
  },
  {
    id: 'decision',
    name: 'Decision',
    summary: 'One screen that asks for a decision and records the answer.',
    icon: 'confirm',
    outline: ['What we need to decide', 'What we could do', 'What I would do, and why', 'By when'],
    title: 'Decision: ',
    text: `
# What we need to decide

One sentence.

# What we could do

1. The first real choice
2. The second. "Do nothing" counts.

# What I would do, and why

Your recommendation, and what it costs.

# By when

The date, and what happens if nobody answers.
`,
  },
  {
    id: 'runbook',
    name: 'Runbook',
    summary: 'What to do when one alert fires, written for three in the morning.',
    icon: 'terminal',
    outline: ['First, check', 'Fix', 'Afterwards'],
    title: 'Runbook: ',
    text: `
**Alert:** the alert's name and its condition.

# First, check

What to look at to tell which case this is.

# Fix

1. The first step, with the command

> Warning: The one thing that makes it worse.

# Afterwards

- What to confirm before closing
- Who to tell
`,
  },
  {
    id: 'spec',
    name: 'Product spec',
    summary: 'The problem, who has it, what we will build and what done means.',
    icon: 'briefing',
    outline: [
      'The problem',
      'Who it is for',
      'What we will build',
      'What we will not build',
      'Done means',
    ],
    title: 'Spec: ',
    text: `
**Owner:** who. **Status:** discovery.

# The problem

What goes wrong today, for whom, and how often.

# Who it is for

The scheduler, the dispatcher, or someone else.

# What we will build

1. What the person does, step by step

# What we will not build

- What is out, and why

# Done means

- A test a person could run
`,
  },
  {
    id: 'postmortem',
    name: 'Postmortem',
    summary: 'What happened, what the system allowed, and what we changed.',
    icon: 'warning',
    outline: ['Summary', 'Timeline', 'What the system allowed', 'What we changed'],
    title: 'Postmortem: ',
    text: `
**Severity:** Sev 2. **Duration:** how long. **Author:** who.

# Summary

Two or three sentences a depot manager could read.

# Timeline

\`\`\`table
Time | What happened
00:00 | The first sign
\`\`\`

# What the system allowed

- What made this possible. Not who.

# What we changed

1. The change, with a link
`,
  },
  {
    id: 'howto',
    name: 'How-to',
    summary: 'Steps for one task, with what to do when a step fails.',
    icon: 'help',
    outline: ['Before you start', 'Steps', 'If it does not work'],
    title: 'How to ',
    text: `
The answer in one sentence, for the reader who only needs that.

# Before you start

What you need: access, tools, time.

# Steps

1. The first step

# If it does not work

- What usually went wrong, and the fix
`,
  },
]

export const TEMPLATES: Template[] = SPECS.map(({ text, ...template }) => ({
  ...template,
  body: doc(text),
}))
