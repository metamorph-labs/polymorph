import { parsePalette, parseSystem } from '@polymorph/engine'
import { PROJECT_FORMAT, SCREEN_FORMAT, type Frame, type Project } from '@polymorph/project'
import { describe, expect, it } from 'vitest'

import neutral from '../../../../../design/palettes/neutral.json'
import plain from '../../../../../design/systems/plain.json'
import { frameRequests } from '../canvas/requests'
import { VIEW_COMMANDS } from './commands'
import { NO_VIEWS, frameViews, measuresFit, viewsOn, withoutView, type ScreenViews } from './views'

/**
 * The views as Studio holds them: what a frame is sent, the words for each view that is on, and the
 * commands that step through them.
 */

const ALL: ScreenViews = {
  vision: 'deuteranopia',
  textSize: 200,
  reducedMotion: true,
  forcedColors: true,
  language: 'thai',
}

const command = (id: string) => VIEW_COMMANDS.find((each) => each.id === id)!

describe('the views', () => {
  it('sends a frame nothing while every view is off, and only the views that are on', () => {
    expect(frameViews(undefined)).toBeUndefined()
    expect(frameViews(NO_VIEWS)).toBeUndefined()
    expect(frameViews({ ...NO_VIEWS, language: 'longer' })).toEqual({ language: 'longer' })
    expect(frameViews(ALL)).toEqual({
      vision: 'deuteranopia',
      textSize: 200,
      reducedMotion: true,
      forcedColors: true,
      language: 'thai',
    })
  })

  it('says, for each view that is on, what it shows and what it cannot', () => {
    expect(viewsOn(NO_VIEWS)).toEqual([])
    const on = viewsOn(ALL)
    expect(on.map((view) => view.kind)).toEqual([
      'vision',
      'textSize',
      'reducedMotion',
      'forcedColors',
      'language',
    ])
    for (const view of on) {
      expect(view.name).not.toBe('')
      expect(view.shows.length).toBeGreaterThan(40)
      expect(view.cannot.length).toBeGreaterThan(40)
    }
    expect(on[0]!.name).toBe('Green-blind (deuteranopia)')
  })

  it('turns one view off and leaves the others', () => {
    expect(withoutView(ALL, 'textSize')).toEqual({ ...ALL, textSize: 100 })
    expect(withoutView(ALL, 'language')).toEqual({ ...ALL, language: 'written' })
  })

  it('measures fit only while text is larger or words are longer', () => {
    expect(measuresFit(NO_VIEWS)).toBe(false)
    expect(measuresFit({ ...NO_VIEWS, vision: 'tritanopia', forcedColors: true })).toBe(false)
    expect(measuresFit({ ...NO_VIEWS, textSize: 200 })).toBe(true)
    expect(measuresFit({ ...NO_VIEWS, language: 'longer' })).toBe(true)
  })
})

describe('the view commands', () => {
  it('steps through every colour vision and back to typical', () => {
    const seen: string[] = []
    let views = NO_VIEWS
    for (let step = 0; step < 5; step += 1) {
      views = command('view-vision').next(views)
      seen.push(views.vision)
    }
    expect(seen).toEqual(['protanopia', 'deuteranopia', 'tritanopia', 'achromatopsia', 'typical'])
  })

  it('steps through the languages, toggles the others, and turns every view off', () => {
    const longer = command('view-language').next(NO_VIEWS)
    expect(longer.language).toBe('longer')
    expect(command('view-language').next(longer).language).toBe('thai')
    expect(command('view-text-size').next(NO_VIEWS).textSize).toBe(200)
    expect(command('view-text-size').pressed({ ...NO_VIEWS, textSize: 200 })).toBe(true)
    expect(command('view-reduced-motion').next(NO_VIEWS).reducedMotion).toBe(true)
    expect(command('view-forced-colors').next(NO_VIEWS).forcedColors).toBe(true)
    expect(command('view-off').next(ALL)).toEqual(NO_VIEWS)
  })

  it('names each command once, and gives keys only to the two that step', () => {
    const ids = VIEW_COMMANDS.map((each) => each.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(
      VIEW_COMMANDS.filter((each) => each.keys !== undefined).map((each) => each.keys),
    ).toEqual(['Shift with V', 'Shift with L'])
  })
})

describe('the views on the canvas', () => {
  const frame: Frame = {
    id: 'frm_hello000',
    screen: 'scr_hello000',
    x: 0,
    y: 0,
    width: 390,
    height: 844,
  }
  const project: Project = {
    manifest: {
      format: PROJECT_FORMAT,
      polymorph: '1.0.30',
      name: 'Hello',
      main: { system: 'plain', palette: 'neutral' },
      screens: ['scr_hello000'],
      blocks: [],
    },
    systems: { plain: parseSystem(plain) },
    palettes: { neutral: parsePalette(neutral) },
    screens: {
      scr_hello000: {
        spec: SCREEN_FORMAT,
        id: 'scr_hello000',
        name: 'Hello',
        purpose: 'Greets a person.',
        inputs: [],
        root: { id: 'n_hellhead', component: 'Heading', children: ['Hello'] },
      } as Project['screens'][string],
    },
    blocks: {},
    assets: {},
    files: {},
    canvas: { frames: [frame], groups: [], arrows: [], notes: [] },
    comments: [],
  }

  it('sends every frame the views, and keeps its request while the views are the same', () => {
    const keeper = frameRequests()
    const plainRequest = keeper.of(project, [frame]).get(frame.id)
    expect(plainRequest).not.toBeNull()
    expect(plainRequest).not.toHaveProperty('views')
    const thai = keeper.of(project, [frame], frameViews({ ...NO_VIEWS, language: 'thai' }))
    expect(thai.get(frame.id)?.views).toEqual({ language: 'thai' })
    // The same views again, in a new object, keep the request, so the frame draws nothing again.
    const again = keeper.of(project, [frame], frameViews({ ...NO_VIEWS, language: 'thai' }))
    expect(again.get(frame.id)).toBe(thai.get(frame.id))
    expect(keeper.of(project, [frame]).get(frame.id)).not.toHaveProperty('views')
  })
})
