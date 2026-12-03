import type { Playbook } from '../../data/playbooks'
import type { Artifact, ArtifactMeta, Version } from '../../data/types'
import { readSheet, sentences, writeSheet } from '../text'

/**
 * A change to an artifact, as the scripted assistant makes one. Each kind has a few changes it
 * knows by the words that ask for them, and one it makes when it knows none. A change that would
 * leave the text as it is gives way to the next, so a request always makes a new version.
 */

export interface Revision {
  text: string
  meta: ArtifactMeta
  /** What changed, in a line, as the version's note. */
  note: string
}

type Change = {
  asks: RegExp | null
  note: string
  make: (text: string, meta: ArtifactMeta) => Omit<Revision, 'note'> | null
}

const same = (text: string, meta: ArtifactMeta) => ({ text, meta })

// --- documents --------------------------------------------------------------------------------

function shorten(markdown: string): string {
  const blocks = markdown.trim().split(/\n{2,}/)
  return `${blocks
    .map((block) => {
      if (block.startsWith('#') || block.startsWith('```')) return block
      const lines = block.split('\n')
      if (lines.every((line) => /^([-*] |\d+[.)] )/.test(line))) return lines.slice(0, 2).join('\n')
      return sentences(block.replace(/\n/g, ' '))[0] ?? block
    })
    .join('\n\n')}\n`
}

function inShort(markdown: string): string {
  const blocks = markdown.trim().split(/\n{2,}/)
  const firsts: string[] = []
  blocks.forEach((block, index) => {
    if (!block.startsWith('## ')) return
    const next = blocks[index + 1]
    if (next === undefined || next.startsWith('#') || /^([-*] |\d+[.)] )/.test(next)) return
    const first = sentences(next.replace(/\n/g, ' '))[0]
    if (first !== undefined) firsts.push(first)
  })
  const at = blocks.findIndex((block) => block.startsWith('# '))
  const lines = `## In short\n\n${firsts
    .slice(0, 3)
    .map((line) => `- ${line}`)
    .join('\n')}`
  return `${[...blocks.slice(0, at + 1), lines, ...blocks.slice(at + 1)].join('\n\n')}\n`
}

function documentChanges(playbook: Playbook | undefined): Change[] {
  const questions = playbook?.brief.questions ?? [
    'Which of these claims rests on a single source?',
    'What would change the conclusion if it turned out to be wrong?',
    'Who has to agree before this goes any further?',
  ]
  return [
    {
      asks: /\b(short|shorter|shorten|brief|briefer|tight|tighten|trim|concise|cut)\b/i,
      note: 'Shortened: one sentence for each paragraph',
      make: (text, meta) => same(shorten(text), meta),
    },
    {
      asks: /\b(question|questions|unknown|unknowns|risk|risks|open)\b/i,
      note: 'Added a section of open questions',
      make: (text, meta) =>
        text.includes('## Open questions')
          ? null
          : same(
              `${text.trimEnd()}\n\n## Open questions\n\n${questions.map((line) => `- ${line}`).join('\n')}\n`,
              meta,
            ),
    },
    {
      asks: /\b(summary|summarise|summarize|tl;?dr|in short|key points|at the top)\b/i,
      note: 'Added a short summary under the title',
      make: (text, meta) => (text.includes('## In short') ? null : same(inShort(text), meta)),
    },
    {
      asks: null,
      note: 'Added next steps',
      make: (text, meta) => {
        if (text.includes('## Next steps')) return null
        const headings = [...text.matchAll(/^## (.+)$/gm)]
          .map((match) => match[1] ?? '')
          .slice(0, 3)
        const steps = headings.map(
          (heading, index) =>
            `${index + 1}. Check the figures in "${heading}" against their sources.`,
        )
        return same(
          `${text.trimEnd()}\n\n## Next steps\n\n${steps.join('\n')}\n${steps.length + 1}. Share the draft with one reader who has not seen the sources.\n`,
          meta,
        )
      },
    },
    {
      asks: null,
      note: 'Shortened: one sentence for each paragraph',
      make: (text, meta) => same(shorten(text), meta),
    },
    {
      asks: null,
      note: 'Added a line on when this was last revised',
      make: (text, meta) =>
        same(`${text.trimEnd()}\n\n*Revised again at the reader's request.*\n`, meta),
    },
  ]
}

// --- code -------------------------------------------------------------------------------------

function codeChanges(playbook: Playbook | undefined, title: string): Change[] {
  const comment = (language: string | undefined) =>
    language === 'sql' ? '--' : language === 'python' ? '#' : '//'
  return [
    {
      asks: /\b(test|tests|check|checks|assert)\b/i,
      note: 'Added a test',
      make: (text, meta) => {
        const test =
          playbook?.code.test ??
          `\n\n${comment(meta.language)} Check: run this on a file you know the answer for before you trust it.\n`
        return text.includes(test.trim()) ? null : same(`${text.trimEnd()}\n${test}`, meta)
      },
    },
    {
      asks: null,
      note: 'Added a header that says what the file does and how to run it',
      make: (text, meta) => {
        const mark = comment(meta.language)
        const header = `${mark} ${title}\n${mark} Reads a local file and prints a table. It sends nothing anywhere.\n${mark} Written by Fern, a scripted assistant: read it before you run it.\n\n`
        return text.startsWith(header) ? null : same(header + text, meta)
      },
    },
    {
      asks: null,
      note: 'Added a test',
      make: (text, meta) => {
        const test =
          playbook?.code.test ??
          `\n\n${comment(meta.language)} Check: run this on a file you know the answer for before you trust it.\n`
        return text.includes(test.trim()) ? null : same(`${text.trimEnd()}\n${test}`, meta)
      },
    },
    {
      asks: null,
      note: 'Added a closing note',
      make: (text, meta) =>
        same(
          `${text.trimEnd()}\n\n${comment(meta.language)} Revised again at the reader's request.\n`,
          meta,
        ),
    },
  ]
}

// --- tables and charts ------------------------------------------------------------------------

function sortSheet(text: string, wanted: string | null): { text: string; column: string } | null {
  const sheet = readSheet(text)
  let index =
    wanted === null
      ? -1
      : sheet.columns.findIndex((column) => column.toLowerCase().includes(wanted))
  if (index < 0) index = sheet.numeric.findIndex(Boolean)
  if (index < 0) return null
  const numeric = sheet.numeric[index] === true
  const rows = [...sheet.rows].sort((first, second) => {
    const a = first[index] ?? ''
    const b = second[index] ?? ''
    return numeric ? Number(b) - Number(a) : a.localeCompare(b)
  })
  return { text: writeSheet(sheet.columns, rows), column: sheet.columns[index] ?? '' }
}

function withTotal(text: string, across: boolean): string | null {
  const sheet = readSheet(text)
  if (across) {
    if (sheet.columns.includes('Total')) return null
    const numeric = sheet.numeric.map((is, index) => is && index > 0)
    if (!numeric.some(Boolean)) return null
    return writeSheet(
      [...sheet.columns, 'Total'],
      sheet.rows.map((row) => [
        ...row,
        row.reduce((sum, cell, index) => (numeric[index] === true ? sum + Number(cell) : sum), 0),
      ]),
    )
  }
  if (sheet.rows.some((row) => row[0] === 'Total') || !sheet.numeric.some(Boolean)) return null
  const total = sheet.columns.map((_, index) => {
    if (index === 0) return 'Total'
    if (sheet.numeric[index] !== true) return ''
    const sum = sheet.rows.reduce((held, row) => held + Number(row[index]), 0)
    return Math.round(sum * 100) / 100
  })
  return writeSheet(sheet.columns, [...sheet.rows, total])
}

function sheetChanges(prompt: string, chart: boolean): Change[] {
  const named =
    /\b(?:sort|order|rank)(?:ed)?\b.*?\bby\s+(?:the\s+)?([\p{L}\p{N}%£ ]+?)\s*(?:column)?[.?!]?$/iu.exec(
      prompt,
    )
  const wanted = named?.[1]?.trim().toLowerCase() ?? null
  const sorted = (text: string) => sortSheet(text, wanted)
  const changes: Change[] = []
  if (chart) {
    changes.push(
      {
        asks: /\blines?\b/i,
        note: 'Drawn as lines',
        make: (text, meta) =>
          meta.form === 'line' ? null : { text, meta: { ...meta, form: 'line' } },
      },
      {
        asks: /\bbars?\b/i,
        note: 'Drawn as bars',
        make: (text, meta) =>
          meta.form === 'bar' ? null : { text, meta: { ...meta, form: 'bar' } },
      },
    )
  }
  changes.push(
    {
      asks: /\b(sort|sorted|order|ordered|rank|ranked)\b/i,
      note: `Sorted by ${wanted ?? 'the first number'}`,
      make: (text, meta) => {
        const next = sorted(text)
        return next === null || next.text === text ? null : same(next.text, meta)
      },
    },
    {
      asks: /\b(total|totals|sum|combined|overall)\b/i,
      note: chart ? 'Added a total series' : 'Added a total row',
      make: (text, meta) => {
        const next = withTotal(text, chart)
        return next === null ? null : same(next, meta)
      },
    },
  )
  if (chart) {
    changes.push({
      asks: null,
      note: 'Drawn the other way',
      make: (text, meta) => ({
        text,
        meta: { ...meta, form: meta.form === 'line' ? 'bar' : 'line' },
      }),
    })
  } else {
    changes.push(
      {
        asks: null,
        note: 'Sorted by the first number, largest first',
        make: (text, meta) => {
          const next = sortSheet(text, null)
          return next === null || next.text === text ? null : same(next.text, meta)
        },
      },
      {
        asks: null,
        note: 'Added a total row',
        make: (text, meta) => {
          const next = withTotal(text, false)
          return next === null ? null : same(next, meta)
        },
      },
      {
        asks: null,
        note: 'Put the rows in the opposite order',
        make: (text, meta) => {
          const sheet = readSheet(text)
          return same(writeSheet(sheet.columns, [...sheet.rows].reverse()), meta)
        },
      },
    )
  }
  return changes
}

// --- screens ----------------------------------------------------------------------------------

interface Element {
  component: string
  props?: Record<string, unknown>
  children?: (Element | string)[]
}

/** The list a screen's fields are in: the first list of children that ends with a Button. */
function fieldsOf(node: Element | string | undefined): (Element | string)[] | null {
  if (node === undefined || typeof node === 'string') return null
  const children = node.children
  if (children === undefined) return null
  const last = children[children.length - 1]
  if (typeof last === 'object' && last.component === 'Button') return children
  for (const child of children) {
    const found = fieldsOf(child)
    if (found !== null) return found
  }
  return null
}

function withField(text: string, name: string, field: Element): string | null {
  let spec: { root?: Element }
  try {
    spec = JSON.parse(text) as { root?: Element }
  } catch {
    return null
  }
  if (text.includes(`"name": "${name}"`)) return null
  const fields = fieldsOf(spec.root)
  if (fields === null) return null
  fields.splice(fields.length - 1, 0, field)
  return `${JSON.stringify(spec, null, 2)}\n`
}

const SCREEN_FIELDS: { asks: RegExp | null; note: string; name: string; field: Element }[] = [
  {
    asks: /\b(consent|agree|permission|allow)\b/i,
    note: 'Added a consent checkbox',
    name: 'consent',
    field: {
      component: 'Checkbox',
      props: { name: 'consent', label: 'They agreed to their answers being kept' },
    },
  },
  {
    asks: /\b(name|contact|email|who)\b/i,
    note: 'Added a field for who filled it in',
    name: 'filledBy',
    field: {
      component: 'FormField',
      props: { label: 'Filled in by' },
      children: [{ component: 'Input', props: { name: 'filledBy', placeholder: 'Your name' } }],
    },
  },
  {
    asks: /\b(note|notes|comment|comments|anything else|free text)\b/i,
    note: 'Added a field for anything else',
    name: 'anythingElse',
    field: {
      component: 'FormField',
      props: { label: 'Anything else?' },
      children: [{ component: 'Textarea', props: { name: 'anythingElse', rows: 2 } }],
    },
  },
  {
    asks: /\b(rating|rate|score|stars|satisf)/i,
    note: 'Added a rating',
    name: 'rating',
    field: {
      component: 'FormField',
      props: { label: 'Overall, how did it go?' },
      children: [
        {
          component: 'Rating',
          props: { name: 'rating', label: 'Overall, how did it go?', defaultValue: 4 },
        },
      ],
    },
  },
]

function screenChanges(): Change[] {
  const make =
    (entry: (typeof SCREEN_FIELDS)[number]): Change['make'] =>
    (text, meta) => {
      const next = withField(text, entry.name, entry.field)
      return next === null ? null : same(next, meta)
    }
  return [
    ...SCREEN_FIELDS.map((entry) => ({ asks: entry.asks, note: entry.note, make: make(entry) })),
    ...SCREEN_FIELDS.map((entry) => ({ asks: null, note: entry.note, make: make(entry) })),
  ]
}

/**
 * The next version of an artifact for a request, or null when the assistant knows no change that
 * would alter it.
 */
export function revise(
  artifact: Artifact,
  from: Version,
  prompt: string,
  playbook: Playbook | undefined,
): Revision | null {
  const changes: Change[] =
    artifact.kind === 'document'
      ? documentChanges(playbook)
      : artifact.kind === 'code'
        ? codeChanges(playbook, artifact.title)
        : artifact.kind === 'screen'
          ? screenChanges()
          : sheetChanges(prompt, artifact.kind === 'chart')
  const asked = changes.filter((change) => change.asks !== null && change.asks.test(prompt))
  const fallback = changes.filter((change) => change.asks === null)
  for (const change of [...asked, ...fallback]) {
    const made = change.make(from.text, from.meta)
    if (made === null) continue
    if (made.text === from.text && JSON.stringify(made.meta) === JSON.stringify(from.meta)) continue
    return { ...made, note: change.note }
  }
  return null
}
