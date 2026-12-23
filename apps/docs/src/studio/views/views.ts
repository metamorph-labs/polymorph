import type { FrameLanguage, FrameViews, FrameVision } from '../../screen/protocol'

/**
 * The views a designer looks at a screen through: as a person with colour blindness sees it, with
 * text at twice its size, with reduced motion asked for, in forced colours, with its words longer
 * or in Thai. They are Studio's view state, like the device and the mode: no view changes the
 * project, its files or its history. The frame draws each (`screen/views.ts`), in the preview, in
 * the canvas's frames and in Play.
 *
 * Each view's words say what it shows and what it cannot, in the switches and in the guide
 * (`docs/studio-internals.md`).
 */

export type VisionView = 'typical' | FrameVision
export type LanguageView = 'written' | FrameLanguage

export interface ScreenViews {
  vision: VisionView
  /** The size of text, as a percentage: 100 as the system sets it, 200 twice that. */
  textSize: 100 | 200
  reducedMotion: boolean
  forcedColors: boolean
  language: LanguageView
}

/** No view: the screen as it is drawn. */
export const NO_VIEWS: ScreenViews = {
  vision: 'typical',
  textSize: 100,
  reducedMotion: false,
  forcedColors: false,
  language: 'written',
}

/** The views as a frame is sent them, or nothing while every view is off. */
export function frameViews(views: ScreenViews | undefined): FrameViews | undefined {
  if (views === undefined) return undefined
  const sent: FrameViews = {}
  if (views.vision !== 'typical') sent.vision = views.vision
  if (views.textSize !== 100) sent.textSize = views.textSize
  if (views.reducedMotion) sent.reducedMotion = true
  if (views.forcedColors) sent.forcedColors = true
  if (views.language !== 'written') sent.language = views.language
  return Object.keys(sent).length === 0 ? undefined : sent
}

/** One kind of view, by what it changes. */
export type ViewKind = 'vision' | 'textSize' | 'reducedMotion' | 'forcedColors' | 'language'

/** A view that is on: its kind, its name, what it shows. */
export interface ViewOn {
  kind: ViewKind
  name: string
  shows: string
}

/** The kinds of colour vision, with their names in the switch and the notice. */
export const VISION_NAMES: Record<VisionView, string> = {
  typical: 'Typical',
  protanopia: 'Red-blind (protanopia)',
  deuteranopia: 'Green-blind (deuteranopia)',
  tritanopia: 'Blue-blind (tritanopia)',
  achromatopsia: 'No colour (achromatopsia)',
}

export const LANGUAGE_NAMES: Record<LanguageView, string> = {
  written: 'As written',
  longer: 'Longer text',
  thai: 'Thai script',
}

const VISION_SHOWS: Record<FrameVision, string> = {
  protanopia: 'Reds look dark. Red and green look alike.',
  deuteranopia: 'Red and green look alike. The most common kind.',
  tritanopia: 'Blue and green look alike. Rare.',
  achromatopsia: 'Shows if anything relies on colour alone.',
}

const LANGUAGE_SHOWS: Record<FrameLanguage, string> = {
  longer: 'Text about 40% longer, like German or French.',
  thai: 'Stand-in Thai text: tall letters and no spaces.',
}

/** Each view that is on, in the order the switches list them. */
export function viewsOn(views: ScreenViews): ViewOn[] {
  const on: ViewOn[] = []
  if (views.vision !== 'typical') {
    on.push({
      kind: 'vision',
      name: VISION_NAMES[views.vision],
      shows: VISION_SHOWS[views.vision],
    })
  }
  if (views.textSize !== 100) {
    on.push({
      kind: 'textSize',
      name: `Text at ${String(views.textSize)}%`,
      shows: 'For people who set larger text in their browser.',
    })
  }
  if (views.reducedMotion) {
    on.push({
      kind: 'reducedMotion',
      name: 'Reduced motion',
      shows: 'Things fade or appear at once instead of moving.',
    })
  }
  if (views.forcedColors) {
    on.push({
      kind: 'forcedColors',
      name: 'Forced colours',
      shows: 'Like Windows high contrast. Check that borders and focus still show.',
    })
  }
  if (views.language !== 'written') {
    on.push({
      kind: 'language',
      name: LANGUAGE_NAMES[views.language],
      shows: LANGUAGE_SHOWS[views.language],
    })
  }
  return on
}

/** The views with one kind turned off. */
export function withoutView(views: ScreenViews, kind: ViewKind): ScreenViews {
  return { ...views, [kind]: NO_VIEWS[kind] }
}

/** Whether a view that changes the size or the length of text is on, so the frame measures fit. */
export const measuresFit = (views: ScreenViews): boolean =>
  views.textSize !== 100 || views.language !== 'written'
