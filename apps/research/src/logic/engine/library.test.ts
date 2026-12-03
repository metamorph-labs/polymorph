import { describe, expect, it } from 'vitest'

import { playbookOf } from '../../data/playbooks'
import { DEFAULT_PREFERENCES } from '../../data/seed'
import type { Artifact } from '../../data/types'
import { seed } from '../../test/fixtures'
import { readSheet } from '../text'
import { unroll } from './events'
import { intentOf, scriptFor, type Ask } from './library'
import { revise } from './revise'

function ask(prompt: string, more: Partial<Ask> = {}): Ask {
  const { projects, sources } = seed()
  const project = projects.find(({ id }) => id === (more.project?.id ?? 'night-buses'))!
  return {
    prompt,
    project,
    sources: sources.filter((source) => source.projectId === project.id),
    playbook: playbookOf(project.id),
    preferences: DEFAULT_PREFERENCES,
    attachments: [],
    ...more,
  }
}

const said = (held: Ask) =>
  unroll(scriptFor(held))
    .map((event) => (event.type === 'text' ? event.text : ''))
    .join('')

const artifact = (kind: Artifact['kind']) => seed().artifacts.find((held) => held.kind === kind)!

describe('what a prompt asks for', () => {
  it.each([
    ['Draft a brief for the council from these sources', 'brief'],
    ['What do the sources say riders want most?', 'summary'],
    ['Compare the three fare options in a table', 'table'],
    ['Chart boardings by hour of the night', 'chart'],
    ['Write a script that finds the long gaps', 'code'],
    ['Draw a short survey form', 'screen'],
    ['Send a summary to the committee', 'send'],
    ['Fetch https://example.org/timetable', 'fetch'],
    ['What can you do?', 'help'],
    ['How much does a solar column cost?', 'search'],
  ])('%s is the %s turn', (prompt, intent) => {
    expect(intentOf(ask(prompt))).toBe(intent)
  })

  it('reads a request as a change only while an artifact is open', () => {
    expect(intentOf(ask('Make it shorter'))).toBe('search')
    expect(intentOf(ask('Make it shorter', { open: artifact('document') }))).toBe('change')
    expect(intentOf(ask('What is the average wait?', { open: artifact('document') }))).toBe(
      'search',
    )
    expect(intentOf(ask('anything at all', { open: artifact('document'), change: true }))).toBe(
      'change',
    )
  })
})

describe('the general answer', () => {
  it('quotes the passages that match and cites each', () => {
    const script = scriptFor(ask('How much does a solar column cost?'))
    const cites = unroll(script).find((event) => event.type === 'sources')
    expect(cites?.type === 'sources' && cites.cites[0]).toEqual({
      sourceId: 'stop-audit',
      paragraph: 3,
    })
    expect(said(ask('How much does a solar column cost?'))).toContain('£2,400')
  })

  it('says plainly when the library holds nothing on the question', () => {
    const text = said(ask('Who won the chess championship?'))
    expect(text).toContain('could not find that')
    expect(text).toContain('follow a script')
    const events = unroll(scriptFor(ask('Who won the chess championship?')))
    expect(events.some((event) => event.type === 'sources')).toBe(false)
  })

  it('answers a project with no sources without inventing any', () => {
    const empty = ask('Summarise the sources', { sources: [], playbook: undefined })
    expect(said(empty)).toContain('no sources yet')
  })

  it('writes from the sources alone in a project with no playbook', () => {
    const events = unroll(scriptFor(ask('Draft a brief', { playbook: undefined })))
    const opened = events.find((event) => event.type === 'artifact')
    expect(opened?.type === 'artifact' && opened.kind).toBe('document')
    const text = events.map((event) => (event.type === 'artifactText' ? event.text : '')).join('')
    expect(text).toContain('## Late-night rider survey: findings')
  })

  it('fails the fetch tool and answers from the library', () => {
    const events = unroll(scriptFor(ask('Fetch the latest fare policy from https://example.org')))
    const tool = events.find((event) => event.type === 'tooled')
    expect(tool?.type === 'tooled' && tool.status).toBe('error')
    expect(events.at(-1)?.type).toBe('done')
  })
})

describe('a change to an artifact', () => {
  it('shortens a document and keeps its headings', () => {
    const held = artifact('document')
    const from = held.versions[0]!
    const made = revise(held, from, 'Make it shorter', playbookOf(held.projectId))!
    expect(made.text.length).toBeLessThan(from.text.length)
    expect(made.text.match(/^## /gm)).toEqual(from.text.match(/^## /gm))
  })

  it('sorts a table by the column it is asked to', () => {
    const held = artifact('table')
    const made = revise(held, held.versions[0]!, 'Sort it by cost a year', undefined)!
    const costs = readSheet(made.text).rows.map((row) => Number(row[2]))
    expect(costs).toEqual([...costs].sort((first, second) => second - first))
    expect(made.note).toBe('Sorted by cost a year')
  })

  it('redraws a chart as lines without touching its numbers', () => {
    const held = artifact('chart')
    const from = held.versions[0]!
    const made = revise(held, from, 'Switch it to lines', undefined)!
    expect(made.meta.form).toBe('line')
    expect(made.text).toBe(from.text)
  })

  it('adds a field to a screen before its button, and keeps the spec whole', () => {
    const held = artifact('screen')
    const made = revise(held, held.versions[0]!, 'Add a rating', undefined)!
    const spec = JSON.parse(made.text) as {
      root: { children: { children: { component: string }[] }[] }
    }
    const fields = spec.root.children[0]!.children
    expect(fields.at(-1)?.component).toBe('Button')
    expect(made.text).toContain('"name": "rating"')
  })

  it('always makes a version that differs, whatever the words', () => {
    for (const kind of ['document', 'code', 'table', 'chart', 'screen'] as const) {
      const held = artifact(kind)
      let from = held.versions[0]!
      for (let round = 0; round < 3; round += 1) {
        const made = revise(held, from, 'do something to it', playbookOf(held.projectId))
        expect(made, `${kind} round ${round}`).not.toBeNull()
        expect(made!.text !== from.text || made!.meta.form !== from.meta.form).toBe(true)
        from = { ...from, text: made!.text, meta: made!.meta }
      }
    }
  })
})
