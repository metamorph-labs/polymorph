import { FORCED_ATTRIBUTE, forcedSheet } from './forced'
import {
  answerMatchMedia,
  answerSheets,
  NOT_SIMULATED,
  type AnsweredMedia,
  type Simulated,
} from './media'
import type { FrameLanguage, FrameMode, FrameViews } from './protocol'
import { visionFilterId, visionFilters, VISION_MATRICES } from './vision'
import { longerWords, thaiWords } from './words'

/**
 * The views a frame shows its screen through (`FrameViews` in `protocol.ts`). Each changes how
 * the page is drawn and nothing Studio sent: the screen, its data and its system are as they were,
 * and turning a view off draws the page as it was.
 *
 * - Colour vision: an SVG colour matrix over the whole page (`vision.ts`), on the page's root, so
 *   what a member draws outside its place, such as an open menu, is seen through it too.
 * - Text size: the root's font size, which every size of the system's type is a multiple of. Space,
 *   controls and icons keep their size, as they do when a person sets a larger text size in their
 *   browser.
 * - Reduced motion and forced colours: the frame answers the person's settings itself (`media.ts`),
 *   and forced colours put system colours in place of the theme's (`forced.ts`).
 * - Longer words and Thai: each text the page draws is written again as that view writes it
 *   (`words.ts`), each time a member draws or changes one, and given back when the view is off.
 *
 * The root's attributes say which views are on, and the frame's own stylesheet acts on them, so a
 * still picture of the page (`snapshot.ts`), which copies both, shows the views too.
 */

const VIEWS_SHEET = 'pm-views'
const VIEWS_FILTERS = 'pm-view-filters'

/** What a frame does with views. */
export interface Views {
  /** Puts on `views` for the look worn now, and takes off those it leaves out. */
  wear(views: FrameViews | undefined, look: { themeCSS: string; mode: FrameMode }): void
  /** Writes the answers of the views on into the rules of a stylesheet that arrived since. */
  refresh(): void
  /** Whether a view is on that makes text larger or longer, whose fit the frame measures. */
  readonly measuring: boolean
  /** Shows the words as written, while a person edits one where it is drawn, until `resume`. */
  pauseWords(): { resume(): void }
}

const set = (name: string, value: string | null) => {
  const root = document.documentElement
  if (value === null) root.removeAttribute(name)
  else root.setAttribute(name, value)
}

/** The texts and placeholders a words view has written, with what each said before. */
interface Written {
  before: string
  now: string
}

/** Text in these is left as it is: code, what a person types, and what is never drawn. */
const UNWRITTEN =
  'script, style, noscript, template, textarea, code, pre, kbd, samp, [contenteditable], [translate="no"]'

/** A words view: each text the page draws, written again while it is on. */
function wordsView() {
  const texts = new Map<Text, Written>()
  const placeholders = new Map<Element, Written>()
  let write: ((text: string) => string) | null = null

  const rewrite = (node: Text) => {
    if (write === null || node.parentElement?.closest(UNWRITTEN) != null) return
    const held = texts.get(node)
    if (held !== undefined && node.data === held.now) return
    const now = write(node.data)
    if (now === node.data) {
      texts.delete(node)
      return
    }
    texts.set(node, { before: node.data, now })
    node.data = now
  }

  const rewritePlaceholder = (element: Element) => {
    const value = element.getAttribute('placeholder')
    if (write === null || value === null) return
    const held = placeholders.get(element)
    if (held !== undefined && value === held.now) return
    const now = write(value)
    if (now === value) return
    placeholders.set(element, { before: value, now })
    element.setAttribute('placeholder', now)
  }

  const rewriteAll = (root: Node) => {
    if (root instanceof Text) {
      rewrite(root)
      return
    }
    if (!(root instanceof Element)) return
    if (root.hasAttribute('placeholder')) rewritePlaceholder(root)
    for (const element of root.querySelectorAll('[placeholder]')) rewritePlaceholder(element)
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      rewrite(node as Text)
    }
  }

  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'characterData' && record.target instanceof Text) rewrite(record.target)
      else if (record.type === 'attributes' && record.target instanceof Element) {
        rewritePlaceholder(record.target)
      } else for (const node of record.addedNodes) rewriteAll(node)
    }
    // Text a member took out of the page is let go of.
    if (texts.size > 2000) {
      for (const node of texts.keys()) if (!node.isConnected) texts.delete(node)
    }
  })

  /** Gives every text back what it said before, where nothing has changed it since. */
  const giveBack = () => {
    observer.disconnect()
    for (const [node, held] of texts) if (node.data === held.now) node.data = held.before
    for (const [element, held] of placeholders) {
      if (element.getAttribute('placeholder') === held.now) {
        element.setAttribute('placeholder', held.before)
      }
    }
    texts.clear()
    placeholders.clear()
  }

  const start = () => {
    if (write === null) return
    rewriteAll(document.body)
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['placeholder'],
    })
  }

  return {
    set(language: FrameLanguage | null) {
      const next = language === 'longer' ? longerWords : language === 'thai' ? thaiWords : null
      if (next === write) return
      giveBack()
      write = next
      start()
    },
    pause: () => {
      giveBack()
      return { resume: start }
    },
  }
}

export function startViews(): Views {
  const media: AnsweredMedia = answerMatchMedia()
  const words = wordsView()
  let answered: Simulated = NOT_SIMULATED
  // Whether a rule may still hold a view's answer, which turning the view off gives back.
  let answering = false
  let measuring = false
  let forced: { key: string; css: string } | null = null
  // The page's own language, which the Thai view replaces while it is on.
  const ownLanguage = document.documentElement.lang

  const sheet = document.createElement('style')
  sheet.id = VIEWS_SHEET
  document.head.append(sheet)
  // The filters are in the body, which a still picture copies, so the picture finds them. They
  // take no room and are not hidden, because an engine applies no filter from a hidden drawing.
  const filters = document.createElement('div')
  filters.id = VIEWS_FILTERS
  filters.innerHTML = visionFilters()
  document.body.append(filters)

  const answer = () => {
    if (!answering && answered === NOT_SIMULATED) return
    answerSheets(answered)
    answering = answered !== NOT_SIMULATED
  }

  return {
    get measuring() {
      return measuring
    },
    wear(views = {}, look) {
      const vision = views.vision ?? null
      set('data-pm-vision', vision)

      // The size is a multiple of the root's own, read with no view on it.
      const textSize =
        views.textSize !== undefined && views.textSize !== 100 ? views.textSize : null
      set('data-pm-text-size', null)
      const own = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
      const textRule =
        textSize === null
          ? ''
          : `html[data-pm-text-size] { font-size: ${String((own * textSize) / 100)}px !important; }`
      set('data-pm-text-size', textSize === null ? null : String(textSize))

      const forcing = views.forcedColors === true
      if (forcing) {
        const key = `${look.mode}\u0000${look.themeCSS}`
        if (forced?.key !== key) forced = { key, css: forcedSheet(look.themeCSS, look.mode) }
      }
      set(FORCED_ATTRIBUTE, forcing ? 'forced' : null)

      const visionRules = (Object.keys(VISION_MATRICES) as (keyof typeof VISION_MATRICES)[])
        .map(
          (kind) => `html[data-pm-vision="${kind}"] { filter: url("#${visionFilterId(kind)}"); }`,
        )
        .join('\n')
      sheet.textContent = [visionRules, textRule, forcing && forced !== null ? forced.css : '']
        .filter((part) => part !== '')
        .join('\n')

      const reducedMotion = views.reducedMotion === true
      set('data-pm-motion', reducedMotion ? 'reduce' : null)
      answered =
        !reducedMotion && !forcing ? NOT_SIMULATED : { reducedMotion, forcedColors: forcing }
      media.set(answered)
      answer()

      const language = views.language ?? null
      set('data-pm-language', language)
      document.documentElement.lang = language === 'thai' ? 'th' : ownLanguage
      words.set(language)

      measuring = textSize !== null || language !== null
    },
    refresh: answer,
    pauseWords: () => words.pause(),
  }
}
