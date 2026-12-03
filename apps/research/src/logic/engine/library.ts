import type { IconRole } from '@polymorph/react-ui'

import type { Playbook } from '../../data/playbooks'
import type {
  Artifact,
  ArtifactKind,
  ArtifactMeta,
  Attachment,
  Cite,
  Preferences,
  Project,
  Source,
} from '../../data/types'
import { passages } from '../search'
import { clip, sentences, tokens, wordCount, writeSheet } from '../text'
import type { Script, Timed, TurnEvent } from './events'
import { revise } from './revise'

/**
 * The scripted assistant's library. `scriptFor` reads what a person asked, picks the turn that
 * fits by its words, and writes that turn as timed events from the project's playbook and
 * sources. It calls nothing: every answer here is made of text that is already in the workspace.
 */

export type Intent =
  | 'answers'
  | 'voice'
  | 'change'
  | 'attachment'
  | 'mentioned'
  | 'send'
  | 'fetch'
  | 'screen'
  | 'chart'
  | 'table'
  | 'code'
  | 'brief'
  | 'summary'
  | 'help'
  | 'search'

export interface Ask {
  prompt: string
  project: Project
  /** The project's sources. */
  sources: Source[]
  playbook: Playbook | undefined
  preferences: Preferences
  /** What the person attached to the prompt. */
  attachments: Attachment[]
  /** The artifact a change is asked of: the one open beside the conversation. */
  open?: Artifact
  /** The prompt came from the artifact pane's own field, so it is a change whatever its words. */
  change?: boolean
  /** The sources the prompt names with `@`. */
  mentioned?: string[]
  /** How many answers this prompt has had before. A later one is worded differently. */
  attempt?: number
}

const CHANGE_VERB =
  /^(please\s+)?(make|add|remove|drop|change|switch|rewrite|shorten|tighten|trim|sort|order|rank|rename|turn|convert|draw|cut)\b/i

/** The turn a prompt asks for. The first rule that fits wins, so the order is the precedence. */
export function intentOf(ask: Ask): Intent {
  const prompt = ask.prompt.trim()
  if (/^Form answers\b/i.test(prompt)) return 'answers'
  if (ask.open !== undefined && (ask.change === true || CHANGE_VERB.test(prompt))) return 'change'
  if (ask.attachments.some((file) => file.sourceId !== undefined)) return 'attachment'
  if (ask.attachments.some((file) => file.voice !== undefined) && prompt === '') return 'voice'
  if (ask.attachments.length > 0 && prompt === '') return 'attachment'
  if (
    /\b(send|email|e-mail|post|share)\b.*\b(summary|update|digest|team|council|committee|leads|them|it)\b/i.test(
      prompt,
    )
  )
    return 'send'
  if (
    /(https?:\/\/|\bwww\.)|\b(fetch|browse|online|internet|the web|latest news|look up|google)\b/i.test(
      prompt,
    )
  )
    return 'fetch'
  if (/\b(form|survey|screen|prototype|mock-?up|questionnaire|screener|checklist)\b/i.test(prompt))
    return 'screen'
  if (/\b(chart|plot|graph|visuali[sz]e|funnel chart)\b/i.test(prompt)) return 'chart'
  if (/\b(table|compare|comparison|side by side|versus|vs\.?)\b/i.test(prompt)) return 'table'
  if (/\b(code|script|python|sql|query|function|program)\b/i.test(prompt)) return 'code'
  if (/\b(draft|write|brief|memo|report|plan|one-pager|document)\b/i.test(prompt)) return 'brief'
  if ((ask.mentioned ?? []).length > 0) return 'mentioned'
  if (
    /\b(summari[sz]e|summary|overview|key (points|findings)|takeaways?|main (points|findings)|tl;?dr|what do the sources say|what did we (learn|find)|drop off|which liner)\b/i.test(
      prompt,
    )
  )
    return 'summary'
  if (
    /^(hi|hello|hey|thanks|thank you|help)\b|\b(what can you do|who are you|are you (real|an ai|a model|a bot)|how do you work)\b/i.test(
      prompt,
    )
  )
    return 'help'
  return 'search'
}

// --- writing a script -------------------------------------------------------------------------

const PACE = {
  /** Between two words of reasoning. */
  thought: 18,
  /** Between two words of an answer. */
  word: 26,
  /** Between two pieces of an artifact. */
  piece: 16,
  /** Before a tool call starts, and a row of a table. */
  beat: 260,
  /** How long a tool runs. */
  tool: 820,
}

interface Writer {
  steps: Timed[]
  at: (wait: number, event: TurnEvent) => void
  reason: (text: string, seconds: number) => void
  say: (text: string) => void
  tool: (call: ToolCallSpec) => void
  artifact: (
    open: Extract<TurnEvent, { type: 'artifact' }>,
    text: string,
    pieces?: string[],
  ) => void
}

interface ToolCallSpec {
  id: string
  name: string
  summary: string
  icon?: IconRole
  input?: unknown
  output?: string
  duration: string
  status?: 'done' | 'error'
  message?: string
}

function writer(): Writer {
  const steps: Timed[] = []
  const at = (wait: number, event: TurnEvent) => {
    steps.push({ wait, event })
  }
  return {
    steps,
    at,
    reason(text, seconds) {
      tokens(text).forEach((token, index) =>
        at(index === 0 ? 320 : PACE.thought, { type: 'reasoning', text: token }),
      )
      at(180, { type: 'reasoned', seconds })
    },
    say(text) {
      tokens(text).forEach((token, index) =>
        at(index === 0 ? PACE.beat : PACE.word, { type: 'text', text: token }),
      )
    },
    tool({ id, name, summary, icon, input, output, duration, status = 'done', message }) {
      at(PACE.beat, {
        type: 'tool',
        id,
        name,
        summary,
        ...(icon === undefined ? {} : { icon }),
        ...(input === undefined ? {} : { input }),
      })
      at(PACE.tool, {
        type: 'tooled',
        id,
        status,
        duration,
        ...(output === undefined ? {} : { output }),
        ...(message === undefined ? {} : { message }),
      })
    },
    artifact(open, text, pieces) {
      at(PACE.beat, open)
      const parts = pieces ?? tokens(text)
      for (const piece of parts)
        at(pieces === undefined ? PACE.piece : PACE.beat / 2, { type: 'artifactText', text: piece })
      at(120, { type: 'artifactDone' })
    },
  }
}

const done = (write: Writer, intent: Intent, after?: Script['after']): Script => {
  if (after === undefined) write.at(140, { type: 'done' })
  return { intent, steps: write.steps, ...(after === undefined ? {} : { after }) }
}

/** A text cut into pieces of a few characters, for a screen spec, whose words are short. */
const chunks = (text: string, size: number): string[] =>
  text.match(new RegExp(`[\\s\\S]{1,${size}}`, 'g')) ?? []

const lines = (text: string): string[] => text.match(/[^\n]*\n|[^\n]+$/g) ?? []

// --- the reply's voice ------------------------------------------------------------------------

const OPENERS: Record<Preferences['tone'], string[]> = {
  plain: ['', '', ''],
  warm: ['Happy to. ', 'Good question. ', 'Here is another way to put it. '],
  formal: ['', 'Further to your question: ', 'Restated: '],
}

const CLOSERS: Record<Preferences['tone'], string> = {
  plain: '',
  warm: '\n\nTell me if you want me to go deeper on any of it.',
  formal: '\n\nPlease say if further detail is required.',
}

/** A reply in the person's chosen tone and length. `more` is what a thorough reply adds. */
function voiced(ask: Ask, text: string, more?: string): string {
  const { tone, length } = ask.preferences
  const attempt = ask.attempt ?? 0
  const opener = OPENERS[tone][Math.min(attempt, 2)] ?? ''
  let body = text
  if (length === 'brief') {
    const first = text.split('\n\n')[0] ?? text
    body = sentences(first).slice(0, 2).join(' ')
    // A list has no sentences to cut. Its first lines are kept.
    if (/^[-\d]/m.test(first) && first.includes('\n'))
      body = first.split('\n').slice(0, 4).join('\n')
  } else if (length === 'thorough' && more !== undefined) body = `${text}\n\n${more}`
  return `${opener}${body}${CLOSERS[tone]}`
}

function reasoning(ask: Ask, intent: Intent, thought: string): string {
  const note =
    ask.preferences.instructions.trim() === ''
      ? ''
      : ` The workspace's instructions say: "${clip(ask.preferences.instructions.trim(), 140)}" I will keep to them.`
  const again =
    (ask.attempt ?? 0) > 0
      ? ' This is another answer to the same prompt, so I will word it differently.'
      : ''
  return `${thought}${note}${again} This is the scripted "${intent}" turn: no model is called.`
}

const more = (playbook: Playbook | undefined): string | undefined =>
  playbook === undefined
    ? undefined
    : `**What I would check next**\n\n${playbook.brief.questions.map((line) => `- ${line}`).join('\n')}`

// --- sources as a reply reads them ------------------------------------------------------------

const sourceOf = (ask: Ask, id: string) => ask.sources.find((source) => source.id === id)

function readTool(write: Writer, ask: Ask, id: string, cite: Cite): void {
  const source = sourceOf(ask, cite.sourceId)
  if (source === undefined) return
  write.tool({
    id,
    name: 'read_source',
    summary: source.title,
    icon: 'document',
    input: { source: source.id, paragraph: cite.paragraph + 1 },
    output: source.paragraphs[cite.paragraph] ?? '',
    duration: '0.4s',
  })
}

function searchTool(write: Writer, ask: Ask, id: string, query: string, hits: Cite[]): void {
  write.tool({
    id,
    name: 'search_sources',
    summary: clip(query, 60),
    icon: 'search',
    input: { query, project: ask.project.name, sources: ask.sources.length },
    output:
      hits.length === 0
        ? 'No passage matched.'
        : hits
            .map(
              (hit, index) =>
                `${index + 1}. ${sourceOf(ask, hit.sourceId)?.title ?? hit.sourceId}, paragraph ${hit.paragraph + 1}`,
            )
            .join('\n'),
    duration: '0.6s',
  })
}

// --- the turns --------------------------------------------------------------------------------

function noSources(ask: Ask, intent: Intent): Script {
  const write = writer()
  write.reason(
    reasoning(ask, intent, `"${ask.project.name}" has no sources, so there is nothing to read.`),
    1,
  )
  write.say(
    `This project has no sources yet, so I have nothing to read. Add a file in the project's library, or attach one to your next message, and ask again. I only work from what is in the library: I follow a script and no model is called.`,
  )
  return done(write, intent)
}

function summary(ask: Ask, playbook: Playbook): Script {
  const write = writer()
  const { length } = ask.preferences
  const attempt = ask.attempt ?? 0
  const count = length === 'brief' ? 3 : length === 'thorough' ? 5 : 4
  // A later answer leads with a different point.
  const rotated = [
    ...playbook.summary.points.slice(attempt % 2),
    ...playbook.summary.points.slice(0, attempt % 2),
  ]
  const points = rotated.slice(0, count)
  const cites = points.map((point) => point.cite)

  write.reason(
    reasoning(
      ask,
      'summary',
      `The question is about what the sources say as a whole. I should search them, read the passages that carry numbers, and lead with the point most sources agree on.`,
    ),
    4,
  )
  write.at(PACE.beat, {
    type: 'plan',
    steps: [
      { id: 'search', title: "Search the project's sources" },
      { id: 'read', title: 'Read the strongest passages' },
      { id: 'write', title: 'Write the answer with its citations' },
    ],
  })
  write.at(120, { type: 'step', id: 'search', status: 'running' })
  searchTool(write, ask, 't1', ask.prompt, cites)
  write.at(80, {
    type: 'step',
    id: 'search',
    status: 'done',
    description: `${cites.length} passages in ${new Set(cites.map((cite) => cite.sourceId)).size} sources`,
  })
  write.at(120, { type: 'step', id: 'read', status: 'running' })
  cites.slice(0, 2).forEach((cite, index) => readTool(write, ask, `t${index + 2}`, cite))
  write.at(80, { type: 'step', id: 'read', status: 'done' })
  write.at(120, { type: 'step', id: 'write', status: 'running' })
  write.at(60, { type: 'sources', cites })
  const body = `${playbook.summary.lead}\n\n${points.map((point, index) => `- **${point.label}** ${point.text} [${index + 1}]`).join('\n')}${length === 'brief' ? '' : `\n\n${playbook.summary.close}`}`
  const opener = OPENERS[ask.preferences.tone][Math.min(attempt, 2)] ?? ''
  write.say(
    `${opener}${body}${length === 'thorough' ? `\n\n${more(playbook) ?? ''}` : ''}${CLOSERS[ask.preferences.tone]}`,
  )
  write.at(80, { type: 'step', id: 'write', status: 'done' })
  return done(write, 'summary')
}

interface Made {
  title: string
  kind: ArtifactKind
  meta?: ArtifactMeta
  text: string
  pieces?: string[]
  cites: Cite[]
  reply: string
  thought: string
  outline: string[]
}

function make(ask: Ask, intent: Intent, made: Made): Script {
  const write = writer()
  write.reason(reasoning(ask, intent, made.thought), 5)
  write.at(PACE.beat, {
    type: 'plan',
    steps: made.outline.map((title, index) => ({ id: `s${index}`, title })),
  })
  write.at(120, { type: 'step', id: 's0', status: 'running' })
  made.cites.slice(0, 2).forEach((cite, index) => readTool(write, ask, `t${index + 1}`, cite))
  const read = new Set(made.cites.map((cite) => cite.sourceId)).size
  write.at(made.cites.length === 0 ? 500 : 80, {
    type: 'step',
    id: 's0',
    status: 'done',
    ...(read === 0 ? {} : { description: `${read} ${read === 1 ? 'source' : 'sources'} read` }),
  })
  write.at(120, { type: 'step', id: 's1', status: 'running' })
  write.artifact(
    {
      type: 'artifact',
      title: made.title,
      kind: made.kind,
      note: 'First version',
      ...(made.meta === undefined ? {} : { meta: made.meta }),
    },
    made.text,
    made.pieces,
  )
  write.at(80, { type: 'step', id: 's1', status: 'done' })
  if (made.outline.length > 2) write.at(120, { type: 'step', id: 's2', status: 'running' })
  write.at(60, { type: 'sources', cites: made.cites })
  write.say(voiced(ask, made.reply, more(ask.playbook)))
  if (made.outline.length > 2) write.at(80, { type: 'step', id: 's2', status: 'done' })
  return done(write, intent)
}

/** A document, a table, a chart, a script and a screen for a project that has no playbook. */
function improvised(ask: Ask): Playbook {
  const { project, sources } = ask
  const cites = sources.slice(0, 4).map((source) => ({ sourceId: source.id, paragraph: 0 }))
  const first = (source: Source, index: number) =>
    sentences(source.paragraphs[index] ?? '')[0] ?? ''
  const marks = cites.map((_, index) => `[${index + 1}]`).join('')
  return {
    projectId: project.id,
    prompts: [],
    summary: {
      lead: `Here is what the ${sources.length === 1 ? 'one source' : `${sources.length} sources`} in "${project.name}" open with.`,
      points: sources.slice(0, 5).map((source) => ({
        label: `${source.title}.`,
        text: first(source, 0),
        cite: { sourceId: source.id, paragraph: 0 },
      })),
      close:
        'I have no prepared reading of this project, so this is the first line of each source and not a judgement.',
    },
    brief: {
      title: `Notes on ${project.name}`,
      cites,
      reply: `I wrote a set of notes from the project's sources and opened it beside the conversation ${marks}. It has a section for each source with its opening lines. I have no prepared reading of this project, so the notes are an outline to edit and not an argument.`,
      questions: [
        'Which of these sources would you trust most, and why?',
        'What is missing from the library?',
        'Who is the reader of these notes?',
      ],
      markdown: `# Notes on ${project.name}\n\n${project.summary}\n\n${sources
        .slice(0, 6)
        .map(
          (source) =>
            `## ${source.title}\n\n${[first(source, 0), first(source, 1)].filter(Boolean).join(' ')}`,
        )
        .join('\n\n')}\n`,
    },
    table: {
      title: `Sources in ${project.name}`,
      columns: ['Source', 'Kind', 'Author', 'Paragraphs', 'Words'],
      rows: sources.map((source) => [
        source.title,
        source.kind,
        source.author,
        source.paragraphs.length,
        wordCount(source.paragraphs.join(' ')),
      ]),
      cites,
      reply: `The table lists every source in the project with its size ${marks}. Ask me to sort it by words to see where most of the reading is.`,
    },
    chart: {
      title: `Words per source in ${project.name}`,
      form: 'bar',
      unit: 'words',
      columns: ['Source', 'Words'],
      rows: sources.map((source) => [
        clip(source.title, 24),
        wordCount(source.paragraphs.join(' ')),
      ]),
      table: 'library',
      query: `SELECT title, word_count\nFROM library\nWHERE project = '${project.id}'\nORDER BY added_at;`,
      cites,
      reply: `The chart shows how long each source is ${marks}. It is the only number I can count in a project I have no prepared reading of.`,
    },
    code: {
      title: 'word_counts.py',
      language: 'python',
      reply:
        'Here is a short script that counts the words in each text file in a folder. It reads local files and prints a table.',
      text: `import pathlib\nimport sys\n\n\ndef count_words(path):\n    return len(path.read_text(encoding="utf-8").split())\n\n\ndef main(folder):\n    for path in sorted(pathlib.Path(folder).glob("*.txt")):\n        print(f"{count_words(path):>8}  {path.name}")\n\n\nif __name__ == "__main__":\n    main(sys.argv[1] if len(sys.argv) > 1 else ".")\n`,
      test: `\n\ndef test_count_words(tmp_path):\n    file = tmp_path / "a.txt"\n    file.write_text("one two three")\n    assert count_words(file) == 3\n`,
    },
    screen: {
      title: 'Source intake form',
      reply:
        'I drew a short form for logging a new source. It is live: fill it in and press the button, and the values come back here.',
      spec: {
        spec: 'polymorph-screen/1',
        name: 'SourceIntake',
        purpose: 'Records a source someone wants added to the project.',
        inputs: [{ name: 'onSubmit', type: '() => void' }],
        root: {
          component: 'Card',
          props: { title: 'Suggest a source' },
          children: [
            {
              component: 'Stack',
              props: { gap: 4 },
              children: [
                {
                  component: 'FormField',
                  props: { label: 'Title' },
                  children: [{ component: 'Input', props: { name: 'title' } }],
                },
                {
                  component: 'FormField',
                  props: { label: 'Why it matters' },
                  children: [{ component: 'Textarea', props: { name: 'why', rows: 3 } }],
                },
                {
                  component: 'Button',
                  props: { label: 'Suggest it', icon: 'confirm', onClick: { $: 'onSubmit' } },
                },
              ],
            },
          ],
        },
      },
    },
    send: {
      to: 'team@understory.example',
      subject: `${project.name}: where we are`,
      body: `The project has ${sources.length} sources so far. ${first(sources[0] ?? ({ paragraphs: [] } as unknown as Source), 0)}`,
    },
  }
}

function chart(ask: Ask, playbook: Playbook): Script {
  const write = writer()
  const { chart: held } = playbook
  write.reason(
    reasoning(
      ask,
      'chart',
      `A chart needs numbers by category, and the notes on the data describe a file I can query. Running a query is an action, so I should show it and ask first.`,
    ),
    4,
  )
  write.say(
    `To draw this I need to run one query against \`${held.table}\`. It only reads. Here it is before I run it.`,
  )
  write.at(PACE.beat, {
    type: 'tool',
    id: 't1',
    name: 'run_query',
    summary: held.table,
    icon: 'terminal',
    input: held.query,
    approval: true,
  })
  write.at(200, {
    type: 'approval',
    id: 'a1',
    title: `Run this query on ${held.table}?`,
    description: `Fern will run one read-only query against the file in this project's library. Nothing is written, and nothing leaves your browser.`,
    detail: held.query,
    tone: 'neutral',
    approveLabel: 'Run the query',
    denyLabel: "Don't run it",
  })

  const yes = writer()
  yes.at(120, { type: 'tooled', id: 't1', status: 'running' })
  yes.at(1400, {
    type: 'tooled',
    id: 't1',
    status: 'done',
    duration: '1.4s',
    output: writeSheet(held.columns, held.rows),
  })
  yes.artifact(
    {
      type: 'artifact',
      title: held.title,
      kind: 'chart',
      note: 'First version',
      meta: { form: held.form, unit: held.unit },
    },
    '',
    lines(writeSheet(held.columns, held.rows)),
  )
  yes.at(60, { type: 'sources', cites: held.cites })
  yes.say(voiced(ask, held.reply, more(ask.playbook)))
  yes.at(140, { type: 'done' })

  const no = writer()
  no.at(120, {
    type: 'tooled',
    id: 't1',
    status: 'denied',
    message: 'You chose not to run this query.',
  })
  no.at(60, { type: 'sources', cites: held.cites.slice(0, 1) })
  no.say(
    `I did not run the query, so there is no chart. The notes on the data already give the headline numbers [1], and I can answer from those. If you change your mind, ask for the chart again and I will show you the query once more.`,
  )
  no.at(140, { type: 'done' })

  return done(write, 'chart', { approved: yes.steps, denied: no.steps })
}

function send(ask: Ask, playbook: Playbook): Script {
  const write = writer()
  const { to, subject, body } = playbook.send
  write.reason(
    reasoning(
      ask,
      'send',
      `Sending anything on the person's behalf needs their yes. I should write the message, show exactly who gets it and what it says, and wait.`,
    ),
    3,
  )
  write.say(
    `Here is the summary I would send. It goes nowhere until you allow it.\n\n> **${subject}**\n>\n> ${body}`,
  )
  write.at(PACE.beat, {
    type: 'tool',
    id: 't1',
    name: 'send_summary',
    summary: to,
    icon: 'mail',
    input: { to, subject },
    approval: true,
  })
  write.at(200, {
    type: 'approval',
    id: 'a1',
    title: 'Send this summary?',
    description: `One message goes to the address below, from your account. This demo has no mail server: allowing it records the summary as sent and sends nothing.`,
    detail: `To: ${to}\nSubject: ${subject}\n\n${body}`,
    tone: 'warning',
    approveLabel: 'Send it',
    denyLabel: "Don't send",
  })

  const yes = writer()
  yes.at(120, { type: 'tooled', id: 't1', status: 'running' })
  yes.at(1100, {
    type: 'tooled',
    id: 't1',
    status: 'done',
    duration: '1.1s',
    output: `Recorded as sent to ${to}.\nNothing left your browser.`,
  })
  yes.say(
    `Done. The summary is recorded as sent to ${to}. The record stays on this turn, with what was sent and when.`,
  )
  yes.at(140, { type: 'done' })

  const no = writer()
  no.at(120, { type: 'tooled', id: 't1', status: 'denied', message: 'You chose not to send it.' })
  no.say(
    `Not sent. The draft stays above if you want to copy it, and you can ask me to change the wording and try again.`,
  )
  no.at(140, { type: 'done' })

  return done(write, 'send', { approved: yes.steps, denied: no.steps })
}

function change(ask: Ask, artifact: Artifact): Script {
  const write = writer()
  const from = artifact.versions[artifact.versions.length - 1]
  const revision = from === undefined ? null : revise(artifact, from, ask.prompt, ask.playbook)
  write.reason(
    reasoning(
      ask,
      'change',
      `The request is a change to "${artifact.title}", which is open beside the conversation. I should write a new version and leave the old ones as they are.`,
    ),
    2,
  )
  if (from === undefined || revision === null) {
    write.say(
      `I do not know a change that would alter "${artifact.title}" from here. I follow a script, and for this kind of artifact I can ${KNOWN[artifact.kind]}.`,
    )
    return done(write, 'change')
  }
  const text = revision.text
  write.artifact(
    {
      type: 'artifact',
      artifactId: artifact.id,
      title: artifact.title,
      kind: artifact.kind,
      meta: revision.meta,
      note: revision.note,
    },
    text,
    artifact.kind === 'table' || artifact.kind === 'chart'
      ? lines(text)
      : artifact.kind === 'screen'
        ? chunks(text, 48)
        : undefined,
  )
  write.say(
    voiced(
      ask,
      `Version ${from.number + 1} of "${artifact.title}" is ready. ${revision.note}. The earlier versions are still there, and Compare shows what changed.`,
    ),
  )
  return done(write, 'change')
}

const KNOWN: Record<ArtifactKind, string> = {
  document: 'shorten it, add a summary, add open questions or add next steps',
  code: 'add a test or add a header',
  table: 'sort it by a column or add a total row',
  chart: 'switch between bars and lines, sort it or add a total',
  screen: 'add a notes field, a consent checkbox, a rating or a field for who filled it in',
}

function attachment(ask: Ask): Script {
  const write = writer()
  const read = ask.attachments.filter((file) => file.sourceId !== undefined)
  const unread = ask.attachments.filter(
    (file) => file.sourceId === undefined && file.voice === undefined,
  )
  write.reason(
    reasoning(
      ask,
      'attachment',
      `The person attached ${ask.attachments.length === 1 ? 'a file' : `${ask.attachments.length} files`}. I should read what can be read and say plainly what cannot.`,
    ),
    2,
  )
  const cites: Cite[] = []
  read.forEach((file, index) => {
    const source = sourceOf(ask, file.sourceId ?? '')
    if (source === undefined) return
    cites.push({ sourceId: source.id, paragraph: 0 })
    write.tool({
      id: `t${index + 1}`,
      name: 'read_attachment',
      summary: file.name,
      icon: 'attach',
      input: { file: file.name, bytes: file.size },
      output: clip(source.paragraphs[0] ?? '', 320),
      duration: '0.3s',
    })
  })
  const told: string[] = []
  read.forEach((file, index) => {
    const source = sourceOf(ask, file.sourceId ?? '')
    if (source === undefined) return
    const all = source.paragraphs.join(' ')
    told.push(
      `I read **${file.name}**: ${wordCount(all)} words in ${source.paragraphs.length} ${source.paragraphs.length === 1 ? 'paragraph' : 'paragraphs'}. It opens: "${clip(sentences(source.paragraphs[0] ?? '')[0] ?? '', 160)}" [${index + 1}]`,
    )
  })
  if (read.length > 0)
    told.push(
      `${read.length === 1 ? 'It is' : 'They are'} in this project's library now, so I can cite ${read.length === 1 ? 'it' : 'them'} in later answers.`,
    )
  for (const file of unread)
    told.push(
      `I could not read **${file.name}**. This demo reads text files in the browser and nothing else.`,
    )

  // A question beside the files is answered from the files first.
  const asked = ask.prompt.trim()
  if (asked !== '' && read.length > 0) {
    const mine = ask.sources.filter((source) => read.some((file) => file.sourceId === source.id))
    // A file's first paragraph is quoted above already, so it is not quoted again as an answer.
    const hits = passages(mine, asked, 3)
      .filter((hit) => hit.paragraph !== 0)
      .slice(0, 2)
    hits.forEach((hit) => {
      cites.push({ sourceId: hit.sourceId, paragraph: hit.paragraph })
      const source = sourceOf(ask, hit.sourceId)
      told.push(
        `On your question: "${clip(source?.paragraphs[hit.paragraph] ?? '', 220)}" [${cites.length}]`,
      )
    })
    if (hits.length === 0)
      told.push(
        `I searched the ${read.length === 1 ? 'file' : 'files'} for your question and found no passage that matches its words.`,
      )
  }
  write.at(60, { type: 'sources', cites })
  write.say(told.join('\n\n'))
  return done(write, 'attachment')
}

function search(ask: Ask, intent: Intent, within: Source[]): Script {
  const write = writer()
  const { length } = ask.preferences
  const attempt = ask.attempt ?? 0
  const wanted = length === 'brief' ? 2 : length === 'thorough' ? 4 : 3
  const found = passages(within, ask.prompt, wanted + attempt)
  const hits = found.length > wanted ? found.slice(attempt, attempt + wanted) : found
  write.reason(
    reasoning(
      ask,
      intent,
      `I have no prepared answer for this, so I should search the project's sources for passages that share its words and quote what I find.`,
    ),
    3,
  )
  searchTool(write, ask, 't1', ask.prompt, hits)
  if (hits.length === 0) {
    write.say(
      `I could not find that in ${within.length === 1 ? 'the one source' : `the ${within.length} sources`} of "${ask.project.name}". I follow a script and search only what is in the library, so I cannot answer from general knowledge.\n\nHere is what I can do in this project:\n\n- summarise what the sources say\n- draft a brief or a memo\n- compare options in a table\n- chart the data, after asking to run a query\n- write a script\n- draw a form as a live screen\n\nTry one of those, or add a source that covers your question.`,
    )
    return done(write, intent)
  }
  readTool(write, ask, 't2', hits[0] as Cite)
  write.at(60, {
    type: 'sources',
    cites: hits.map(({ sourceId, paragraph }) => ({ sourceId, paragraph })),
  })
  const opener = OPENERS[ask.preferences.tone][Math.min(attempt, 2)] ?? ''
  const quoted = hits
    .map((hit, index) => {
      const source = sourceOf(ask, hit.sourceId)
      const paragraph = source?.paragraphs[hit.paragraph] ?? ''
      const said = length === 'thorough' ? paragraph : sentences(paragraph).slice(0, 2).join(' ')
      return `- **${source?.title ?? 'A source'}:** ${said} [${index + 1}]`
    })
    .join('\n')
  write.say(
    `${opener}Here is what the project's sources say about that.\n\n${quoted}${length === 'brief' ? '' : `\n\nThese are the passages that share the most words with your question. I searched and quoted: I did not weigh them against each other.`}${CLOSERS[ask.preferences.tone]}`,
  )
  return done(write, intent)
}

function fetchTurn(ask: Ask): Script {
  const write = writer()
  const url = /https?:\/\/\S+/.exec(ask.prompt)?.[0] ?? 'the open web'
  write.reason(
    reasoning(
      ask,
      'fetch',
      `This asks for something outside the library. I can try the fetch tool, but this workspace has no network.`,
    ),
    2,
  )
  write.tool({
    id: 't1',
    name: 'fetch_url',
    summary: clip(url, 60),
    icon: 'network',
    input: { url },
    status: 'error',
    duration: '0.2s',
    message: 'No network. This workspace reads only what is in its library.',
  })
  const hits = passages(ask.sources, ask.prompt, 2)
  if (hits.length > 0) {
    write.at(60, {
      type: 'sources',
      cites: hits.map(({ sourceId, paragraph }) => ({ sourceId, paragraph })),
    })
    write.say(
      `I could not fetch that. Nothing in Understory leaves your browser, so there is no web to read.\n\nThe library does have something close:\n\n${hits
        .map(
          (hit, index) =>
            `- ${sentences(sourceOf(ask, hit.sourceId)?.paragraphs[hit.paragraph] ?? '')
              .slice(0, 2)
              .join(' ')} [${index + 1}]`,
        )
        .join('\n')}\n\nIf you have the page as a text file, attach it and I will read it here.`,
    )
  } else {
    write.say(
      `I could not fetch that. Nothing in Understory leaves your browser, so there is no web to read. If you have the page as a text file, attach it and I will read it here.`,
    )
  }
  return done(write, 'fetch')
}

function help(ask: Ask): Script {
  const write = writer()
  write.reason(
    reasoning(ask, 'help', 'The person is asking what I am. I should be plain about it.'),
    1,
  )
  write.say(
    `I am Fern, and I am scripted. No model is called and nothing leaves your browser. I match your words to a set of prepared turns and build each answer from the ${ask.sources.length} sources in "${ask.project.name}".\n\nI can:\n\n- **Summarise** what the sources say, with citations you can open\n- **Draft** a brief or a memo beside the conversation\n- **Compare** options in a table\n- **Chart** the data, after asking to run a query\n- **Write** a script\n- **Draw** a form as a live screen\n- **Send** a summary, after asking\n\nAnything else gets a search of the library, with the passages quoted.`,
  )
  return done(write, 'help')
}

function answers(ask: Ask): Script {
  const write = writer()
  const json = ask.prompt.slice(ask.prompt.indexOf('{'))
  let values: Record<string, unknown> = {}
  let changed: string[] = []
  try {
    const parsed = JSON.parse(json) as { values?: Record<string, unknown>; changed?: string[] }
    values = parsed.values ?? {}
    changed = parsed.changed ?? []
  } catch {
    // The words after "Form answers" were not the screen's data. The reply says what arrived.
  }
  const names = Object.keys(values)
  write.reason(
    reasoning(
      ask,
      'answers',
      'The screen sent its values as data. I should read them back so the person can see what a host is told.',
    ),
    1,
  )
  write.tool({
    id: 't1',
    name: 'record_answers',
    summary: `${names.length} fields`,
    icon: 'ledger',
    input: values,
    output: 'Kept on this turn only.',
    duration: '0.1s',
  })
  write.say(
    names.length === 0
      ? 'The screen sent no named values.'
      : `The screen sent ${names.length} values. ${changed.length === 0 ? 'None of them was changed from what the screen started with' : `You changed ${changed.map((name) => `\`${name}\``).join(', ')}`}, and the rest are the defaults I wrote.\n\n${names
          .map((name) => `- \`${name}\`: ${JSON.stringify(values[name])}`)
          .join(
            '\n',
          )}\n\nA real assistant would act on these. I only read them back, and they are kept on this turn.`,
  )
  return done(write, 'answers')
}

function voice(ask: Ask): Script {
  const write = writer()
  write.reason(
    reasoning(ask, 'voice', 'The message is a voice note with no words. I cannot hear it.'),
    1,
  )
  write.say(
    `I cannot listen to the note. Understory records it and keeps it on your message so you can play it back, but turning speech into words needs a speech service, and nothing here leaves your browser. Type the question and I will take it from there.`,
  )
  return done(write, 'voice')
}

/** The turn that answers a prompt, as timed events. */
export function scriptFor(ask: Ask): Script {
  const intent = intentOf(ask)
  switch (intent) {
    case 'answers':
      return answers(ask)
    case 'voice':
      return voice(ask)
    case 'help':
      return help(ask)
    case 'change':
      return change(ask, ask.open as Artifact)
    case 'attachment':
      return attachment(ask)
    case 'fetch':
      return fetchTurn(ask)
    default:
  }
  if (ask.sources.length === 0) return noSources(ask, intent)
  const playbook = ask.playbook ?? improvised(ask)
  switch (intent) {
    case 'summary':
      return summary(ask, playbook)
    case 'mentioned': {
      const named = ask.sources.filter((source) => (ask.mentioned ?? []).includes(source.id))
      return search(ask, intent, named.length === 0 ? ask.sources : named)
    }
    case 'brief':
      return make(ask, intent, {
        title: playbook.brief.title,
        kind: 'document',
        text: playbook.brief.markdown,
        cites: playbook.brief.cites,
        reply: playbook.brief.reply,
        thought:
          'A document for someone else to read should lead with what it asks for. I should read the sources that carry the numbers, outline, and write it beside the conversation so it can be edited.',
        outline: [
          'Read the sources that carry the numbers',
          'Write the document',
          'Check each figure against its passage',
        ],
      })
    case 'table':
      return make(ask, intent, {
        title: playbook.table.title,
        kind: 'table',
        text: writeSheet(playbook.table.columns, playbook.table.rows),
        pieces: lines(writeSheet(playbook.table.columns, playbook.table.rows)),
        cites: playbook.table.cites,
        reply: playbook.table.reply,
        thought:
          'A comparison reads best as rows against the same columns. I should take each figure from the passage that states it and leave a cell empty where no source says.',
        outline: ['Find the figures in the sources', 'Build the table'],
      })
    case 'code':
      return make(ask, intent, {
        title: playbook.code.title,
        kind: 'code',
        meta: { language: playbook.code.language },
        text: playbook.code.text,
        cites: [],
        reply: playbook.code.reply,
        thought:
          'The script should read a local file, do one thing and print a table. I cannot run it here, so I should say that.',
        outline: ['Decide what the file looks like', 'Write the script'],
      })
    case 'screen': {
      const text = `${JSON.stringify(playbook.screen.spec, null, 2)}\n`
      return make(ask, intent, {
        title: playbook.screen.title,
        kind: 'screen',
        text,
        pieces: chunks(text, 48),
        cites: [],
        reply: playbook.screen.reply,
        thought:
          'A form is better drawn than described. I should write it as a screen spec, which the page draws with its own members while it arrives, and bind one action so the answers come back as data.',
        outline: ['Choose the questions', 'Write the screen spec'],
      })
    }
    case 'chart':
      return chart(ask, playbook)
    case 'send':
      return send(ask, playbook)
    default:
      return search(ask, intent, ask.sources)
  }
}
