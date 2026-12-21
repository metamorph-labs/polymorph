import type { Project } from '@polymorph/project'
import { describe, expect, it } from 'vitest'

import { REGISTRY } from '../../registry'
import { START } from '../state/view-store'
import { smallProject } from '../storage/project.fixture'
import { loadStarter } from '../starter/starter'
import { healthCount, healthReport, pairingsInUse, viewFor, type HealthSection } from './health'

/** The health report's sections and lines, read from projects built here and the starter project. */

const section = (sections: HealthSection[], id: HealthSection['id']) =>
  sections.find((each) => each.id === id) as HealthSection

/** The small project with a second screen, a one-off at each rung, and data its state leaves out. */
function busyProject(): Project {
  const project = smallProject()
  const welcome = project.screens['scr_welcome0'] as Project['screens'][string]
  project.screens['scr_welcome0'] = {
    ...welcome,
    inputs: [
      ...welcome.inputs,
      { name: 'greeting', type: 'string' },
      { name: 'count', type: 'number' },
    ],
    states: [{ id: 'st_default0', name: 'Default', data: { greeting: 'Hello' } }],
    root: {
      id: 'n_stack000',
      component: 'Stack',
      children: [
        {
          id: 'n_dense000',
          component: 'DensityScope',
          props: { value: 'compact' },
          exception: { rung: 2, because: 'The list is long on a phone.' },
          children: [{ id: 'n_hello000', component: 'Text', children: [{ $: 'greeting' }] }],
        },
        {
          id: 'n_card0000',
          component: 'Card',
          props: { patch: { $object: { radius: 'lg' } } },
          exception: { rung: 3, because: 'The welcome card is softer than the rest.' },
          children: [
            {
              id: 'n_start000',
              component: 'Button',
              props: { label: 'Start', onClick: { $: 'onStart' } },
            },
          ],
        },
      ],
    },
  }
  project.screens['scr_second00'] = {
    spec: welcome.spec,
    id: 'scr_second00',
    name: 'Second',
    purpose: 'The next step.',
    inputs: [{ name: 'rows', type: 'string[]' }],
    root: { id: 'n_second00', component: 'Text', children: ['Next'] },
  }
  project.manifest.screens.push('scr_second00')
  project.canvas.frames.push({
    id: 'frm_second00',
    screen: 'scr_second00',
    x: 500,
    y: 0,
    width: 390,
    height: 844,
  })
  project.canvas.arrows.push({
    id: 'arw_start000',
    from: { screen: 'scr_welcome0', element: 'n_start000' },
    to: { screen: 'scr_second00' },
  })
  return project
}

describe('the health report', () => {
  it('finds nothing to fix in a project of one plain screen', () => {
    const sections = healthReport(smallProject(), REGISTRY)
    expect(sections.map((each) => each.id)).toEqual([
      'problems',
      'readability',
      'oneoffs',
      'ladder',
      'states',
      'flows',
    ])
    expect(healthCount(sections)).toBe(0)
  })

  it('lists one-offs and members outside the system apart, each with its reason', () => {
    const sections = healthReport(busyProject(), REGISTRY)
    expect(section(sections, 'problems').lines).toEqual([])
    const oneoffs = section(sections, 'oneoffs').lines
    expect(oneoffs.map((line) => line.title)).toEqual(['Text: compact density'])
    expect(oneoffs[0]?.detail).toBe('On “Welcome view”. Because: The list is long on a phone.')
    expect(oneoffs[0]?.target).toEqual({
      kind: 'screen',
      screen: 'scr_welcome0',
      selection: ['n_dense000'],
    })
    const ladder = section(sections, 'ladder').lines
    expect(ladder.map((line) => line.title)).toEqual(['Card: large corners'])
    expect(ladder[0]?.detail).toContain('Because: The welcome card is softer than the rest.')
  })

  it('names a screen with data and no state, and a state that leaves data out', () => {
    const lines = section(healthReport(busyProject(), REGISTRY), 'states').lines
    expect(lines.map((line) => line.title)).toEqual([
      '“Welcome view”, “Default”: no data for count',
      '“Second” has no states',
    ])
    expect(lines[0]?.target).toEqual({
      kind: 'screen',
      screen: 'scr_welcome0',
      state: 'st_default0',
    })
  })

  it('names screens no arrow leads to or from, but not the first screen’s way in', () => {
    const project = busyProject()
    const lines = section(healthReport(project, REGISTRY), 'flows').lines
    expect(lines.map((line) => line.title)).toEqual(['No arrow leads on from “Second”'])
    project.canvas.arrows = []
    expect(
      section(healthReport(project, REGISTRY), 'flows').lines.map((line) => line.title),
    ).toEqual(['No arrows yet'])
  })

  it('lists a comment that lost its place, and opens it in Comments', () => {
    const project = smallProject()
    project.comments.push({
      id: 'thr_gone0000',
      on: { screen: 'scr_welcome0', element: 'n_gone0000' },
      resolved: false,
      comments: [
        { id: 'cmt_gone0000', author: 'Bo', at: '2026-12-21T08:00:00.000Z', text: 'Here?' },
      ],
    })
    const lines = section(healthReport(project, REGISTRY), 'problems').lines
    expect(lines).toEqual([
      {
        key: 'lost thr_gone0000',
        title: 'A comment on “Welcome view” lost its place',
        detail: 'The element it was on is gone. Pin it again in Comments.',
        target: { kind: 'thread', thread: 'thr_gone0000' },
      },
    ])
  })

  it('reads every pairing a screen or a frame wears', () => {
    const project = smallProject()
    project.canvas.frames.push({
      id: 'frm_dark00000',
      screen: 'scr_welcome0',
      x: 0,
      y: 0,
      width: 390,
      height: 844,
      theme: { system: 'plain', palette: 'other' },
    })
    expect(pairingsInUse(project)).toEqual([
      { system: 'plain', palette: 'neutral' },
      { system: 'plain', palette: 'other' },
    ])
  })

  it('reads the starter project', async () => {
    const sections = healthReport(await loadStarter(), REGISTRY)
    expect(section(sections, 'problems').lines).toEqual([])
    expect(section(sections, 'readability').lines).toEqual([])
    for (const each of sections) {
      for (const line of each.lines) expect(line.title.length).toBeGreaterThan(0)
    }
  })
})

describe('showing a line', () => {
  it('shows a screen in its state with the element selected, and its frame on the canvas', () => {
    const project = busyProject()
    expect(
      viewFor(project, START, {
        kind: 'screen',
        screen: 'scr_second00',
        selection: ['n_second00'],
      }),
    ).toEqual({
      area: 'screens',
      screen: 'scr_second00',
      state: null,
      selection: ['n_second00'],
      canvasSelection: ['frm_second00'],
    })
  })

  it('opens the system in the design panel', () => {
    const pairing = { system: 'plain', palette: 'neutral' }
    expect(viewFor(smallProject(), START, { kind: 'system', pairing })).toEqual({
      pairing,
      start: 'system',
      panels: { ...START.panels, design: true },
    })
    expect(viewFor(smallProject(), START, { kind: 'thread', thread: 'thr_x' })).toBeNull()
  })
})
