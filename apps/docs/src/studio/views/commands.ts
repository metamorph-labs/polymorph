import { toast } from '@polymorph/react-ui'

import type { KeyCommand } from '../shell/commands'
import { typingIn, type Keys } from '../shell/keys'
import {
  LANGUAGE_NAMES,
  NO_VIEWS,
  VISION_NAMES,
  viewsOn,
  type LanguageView,
  type ScreenViews,
  type VisionView,
} from './views'

/**
 * The commands that turn the views on and off, each with its name and, for two of them, its key:
 * Shift with V steps through the kinds of colour vision, and Shift with L through the languages.
 * Each command changes Studio's view, never the project, so it works in a project that is open to
 * read only. A key says the view it turned on in a toast, because the switches it changes may be
 * folded away or not on the page, as on the canvas.
 *
 * `VIEW_KEYS` is the key command for `PAGE_COMMANDS` and `CANVAS_COMMANDS`. `VIEW_COMMANDS` is the
 * list a command search and a list of keys read.
 */

/** A command that changes the views. */
export interface ViewCommand {
  /** A name for the command, unique in the list. */
  id: string
  /** What the command does, in a designer's words. */
  label: string
  /** The key that runs it, in words, when it has one. */
  keys?: string
  /** Whether the view the command turns on is on now. */
  pressed: (views: ScreenViews) => boolean
  /** The views after the command. */
  next: (views: ScreenViews) => ScreenViews
}

const VISIONS = Object.keys(VISION_NAMES) as VisionView[]
const LANGUAGES = Object.keys(LANGUAGE_NAMES) as LanguageView[]

/** The value after `value` in `values`, from the last back to the first. */
const after = <T>(values: readonly T[], value: T): T =>
  values[(values.indexOf(value) + 1) % values.length] ?? values[0]!

export const VIEW_COMMANDS: readonly ViewCommand[] = [
  {
    id: 'view-vision',
    label: 'Step through colour vision',
    keys: 'Shift with V',
    pressed: (views) => views.vision !== 'typical',
    next: (views) => ({ ...views, vision: after(VISIONS, views.vision) }),
  },
  {
    id: 'view-language',
    label: 'Step through longer text and Thai',
    keys: 'Shift with L',
    pressed: (views) => views.language !== 'written',
    next: (views) => ({ ...views, language: after(LANGUAGES, views.language) }),
  },
  {
    id: 'view-text-size',
    label: 'Text at 200%',
    pressed: (views) => views.textSize === 200,
    next: (views) => ({ ...views, textSize: views.textSize === 200 ? 100 : 200 }),
  },
  {
    id: 'view-reduced-motion',
    label: 'Reduced motion',
    pressed: (views) => views.reducedMotion,
    next: (views) => ({ ...views, reducedMotion: !views.reducedMotion }),
  },
  {
    id: 'view-forced-colors',
    label: 'Forced colours',
    pressed: (views) => views.forcedColors,
    next: (views) => ({ ...views, forcedColors: !views.forcedColors }),
  },
  {
    id: 'view-off',
    label: 'Turn every view off',
    pressed: () => false,
    next: () => NO_VIEWS,
  },
]

/** The words a toast says after a key changed the views. */
export const viewsSaid = (kind: 'vision' | 'language', views: ScreenViews): string =>
  kind === 'vision'
    ? `Colour vision: ${VISION_NAMES[views.vision]}`
    : `Language: ${LANGUAGE_NAMES[views.language]}`

/** The command `keys` ask for: Shift with V or L, with no other modifier. */
function commandFor(keys: Keys): ViewCommand | undefined {
  if (keys.metaKey || keys.ctrlKey || keys.altKey || !keys.shiftKey) return undefined
  const key = keys.key.toLowerCase()
  const id = key === 'v' ? 'view-vision' : key === 'l' ? 'view-language' : undefined
  return VIEW_COMMANDS.find((command) => command.id === id)
}

/** Shift with V or L, while the person is not typing: the next colour vision or language. */
export const VIEW_KEYS: KeyCommand = {
  id: 'views',
  run(keys, target, slot) {
    const command = commandFor(keys)
    if (command === undefined || typingIn(target)) return false
    const next = command.next(slot.view.views)
    slot.setView({ views: next })
    const kind = command.id === 'view-vision' ? 'vision' : 'language'
    const on = viewsOn(next).length
    toast({
      id: 'studio-views',
      tone: 'info',
      title: viewsSaid(kind, next),
      ...(on === 0
        ? {}
        : { description: on === 1 ? 'One view is on.' : `${String(on)} views are on.` }),
    })
    return true
  },
}
