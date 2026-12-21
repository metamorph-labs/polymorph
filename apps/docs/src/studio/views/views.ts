import type { FrameLanguage, FrameViews, FrameVision } from '../../screen/protocol'

/**
 * The views a designer looks at a screen through: as a person with colour blindness sees it, with
 * text at twice its size, with reduced motion asked for, in forced colours, with its words longer
 * or in Thai. They are Studio's view state, like the device and the mode: no view changes the
 * project, its files or its history. The frame draws each (`screen/views.ts`), in the preview, in
 * the canvas's frames and in Play.
 *
 * Each view's words say what it shows and what it cannot, in the switches and in the guide
 * (`docs/studio.md`).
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

/** A view that is on: its kind, its name, what it shows and what it cannot. */
export interface ViewOn {
  kind: ViewKind
  name: string
  shows: string
  cannot: string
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
  protanopia:
    'Colours as a person with no red-sensitive cones sees them: reds look dark, and red and green look alike.',
  deuteranopia:
    'Colours as a person with no green-sensitive cones sees them: red and green look alike. Red and green are the colours most people with colour blindness confuse, about 1 in 12 men.',
  tritanopia:
    'Colours as a person with no blue-sensitive cones sees them: blue and green, and yellow and pink, look alike. It is rare.',
  achromatopsia:
    'No colour at all, only light and dark. It shows whether anything on the screen is told by colour alone.',
}

const VISION_CANNOT =
  'It shows colour blindness at its strongest, and most colour-blind people see more colour than this. No simulation shows exactly how one person sees, and it works on the colours of your own display.'

const LANGUAGE_SHOWS: Record<FrameLanguage, string> = {
  longer:
    'Every text about 40% longer, as English grows in German, French or Finnish, with accents and a bracket at each end. A text missing its closing bracket has been cut.',
  thai: 'Every text in Thai, which has marks above and below its letters and no spaces between words. Your system’s fonts have no Thai letters, so the device’s own Thai font draws them, as it would for a person reading your product in Thai.',
}

const LANGUAGE_CANNOT: Record<FrameLanguage, string> = {
  longer:
    'It isn’t a translation: languages grow by different amounts, and a short label can double. What a person types, code, addresses, links and numbers with units stay as they are.',
  thai: 'The words stand in for a translation and don’t mean what yours do. The Thai font differs from one device to the next, and a line breaks where the browser finds the end of a word.',
}

/** Each view that is on, in the order the switches list them. */
export function viewsOn(views: ScreenViews): ViewOn[] {
  const on: ViewOn[] = []
  if (views.vision !== 'typical') {
    on.push({
      kind: 'vision',
      name: VISION_NAMES[views.vision],
      shows: VISION_SHOWS[views.vision],
      cannot: VISION_CANNOT,
    })
  }
  if (views.textSize !== 100) {
    on.push({
      kind: 'textSize',
      name: `Text at ${String(views.textSize)}%`,
      shows:
        'Text at twice its size, as when a person sets a larger text size in their browser. Space, controls and icons keep their size, so it shows where text no longer fits.',
      cannot:
        'Zooming the whole page is different: everything grows, which is the same as a narrower screen, so look at that on a phone or a tablet. A phone’s own text size reaches only native apps.',
    })
  }
  if (views.reducedMotion) {
    on.push({
      kind: 'reducedMotion',
      name: 'Reduced motion',
      shows:
        'The screen as a person who asks for less motion gets it: what moves fades or appears at once, as your system decides. Motion happens when something opens or changes, so try the screen or play it to see it.',
      cannot:
        'It changes only the motion your system defines. A video or an animated picture plays as it would.',
    })
  }
  if (views.forcedColors) {
    on.push({
      kind: 'forcedColors',
      name: 'Forced colours',
      shows:
        'A high-contrast look like Windows’ contrast themes: a few system colours in place of yours, no shadows, and every border drawn. It shows whether edges, states and focus still show.',
      cannot:
        'Studio imitates it as far as a page can. The real setting uses the person’s own colours, and the browser applies it, which differs in details such as how pictures are drawn.',
    })
  }
  if (views.language !== 'written') {
    on.push({
      kind: 'language',
      name: LANGUAGE_NAMES[views.language],
      shows: LANGUAGE_SHOWS[views.language],
      cannot: LANGUAGE_CANNOT[views.language],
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
