'use client'

/**
 * A figure: a number a member draws as its main fact, a Stat's value or the
 * total in a DonutChart's centre (`design/components/README.md` §14). A figure
 * is one line and never breaks inside itself, whatever its box, its currency
 * or the reader's text size. When it is wider than its box at its step, it is
 * drawn at the next smaller step of its ladder. When even the last step is too
 * wide, a part that gives way to it (a Stat's spark) is not drawn, and the
 * figure is fitted again in the room that leaves. When even then the last
 * step is too wide, it is drawn at the last step, scaled down to the width the
 * box has.
 *
 * Stat and DonutChart call these, and the package does not export them: the
 * fit is the members' decision, not an application's. The generated members
 * write the same steps from `packages/shells/src/figure.ts`, and the laws
 * `@polymorph/conformance/stat` and `@polymorph/conformance/donut-centre` hold
 * every renderer to the same step for the same box.
 */

/**
 * Fits `figure` to its own box: writes the step it is drawn at as its
 * `data-fit`, which the member's recipe reads to set the step's type, the
 * first step of `ladder` at which the figure's text is no wider than its box.
 * When none is and the member names a part that gives way (`yielding`), the
 * part is marked `data-yielded`, which its recipe reads to draw nothing, and
 * the ladder is tried again in the room the part leaves. A part that gives way
 * is therefore drawn whenever the last step fits beside it, and the figure is
 * never scaled below the last step while the part could make room. When no
 * step fits, it writes the last step and a pixel font size: the last step's
 * size scaled by the box's width over the text's, measured again until the
 * text fits.
 *
 * The figure is a block (a flex item counts) whose width is set by its
 * container and not by its text, with `white-space: nowrap` and
 * `min-inline-size: 0` in its recipe, so its `clientWidth` is the room and its
 * `scrollWidth` the text's width on one line. The recipe keeps one line height
 * at every step, so a step changes the figure's width and never its box's
 * height. The pixel size is geometry read from the box, which no token can
 * hold, as the engine's `fitTextarea` writes a height.
 *
 * It writes an attribute only when its value differs, so a framework that
 * patches the element's other attributes leaves this one alone, and a
 * repeated fit changes nothing.
 */
export function fitFigure(
  figure: HTMLElement,
  ladder: readonly string[],
  yielding: HTMLElement | null = null,
): void {
  if (ladder.length === 0) return
  if (figure.style.fontSize !== '') figure.style.fontSize = ''
  // The part is drawn while the figure is measured beside it, so a box that widened gets it back.
  if (yielding !== null && yielding.dataset['yielded'] !== undefined) {
    delete yielding.dataset['yielded']
  }
  if (stepDown(figure, ladder)) return
  if (yielding !== null) {
    yielding.dataset['yielded'] = ''
    if (stepDown(figure, ladder)) return
  }
  // The last step, scaled by the room over the text's width. A text's width is not quite in
  // proportion to its size (a tracking or a glyph's advance rounds), so the scale is measured
  // again and taken again, a few times at most, until the text fits.
  let size = Number.parseFloat(getComputedStyle(figure).fontSize)
  for (let tries = 0; tries < SCALE_TRIES; tries += 1) {
    const room = figure.clientWidth
    const text = figure.scrollWidth
    if (text <= room || room <= 0 || text <= 0 || !Number.isFinite(size)) return
    // Rounded down to a hundredth of a pixel, so each try is smaller than the last.
    size = Math.floor(((size * room) / text) * 100) / 100
    figure.style.fontSize = `${size}px`
  }
}

/**
 * Writes each step of `ladder` in turn as the figure's `data-fit` until its
 * text is no wider than its box, and says whether one was. The last step stays
 * written when none is.
 */
function stepDown(figure: HTMLElement, ladder: readonly string[]): boolean {
  for (const step of ladder) {
    if (figure.dataset['fit'] !== step) figure.dataset['fit'] = step
    if (figure.scrollWidth <= figure.clientWidth) return true
  }
  return false
}

/** How many times the last step's scale is measured and taken before the fit settles. */
const SCALE_TRIES = 4

/**
 * Fits `figure` now, and again whenever its box changes size or a web font
 * finishes loading (a font changes the text's width and not the box's).
 * Returns the release that stops both. `null` fits nothing: the member draws
 * no figure while it loads, and a part that gives way to the figure is drawn
 * meanwhile, as it is in a box with room for both.
 *
 * A refit after a change waits for the next frame. A fit inside the
 * `ResizeObserver`'s callback could change the size of a box the observer
 * watches, which the browser reports as an error, and the frame's wait costs
 * nothing a reader sees, because the figure never wraps meanwhile.
 */
export function observeFigure(
  figure: HTMLElement | null,
  ladder: readonly string[],
  yielding: HTMLElement | null = null,
): () => void {
  if (figure === null) {
    if (yielding !== null && yielding.dataset['yielded'] !== undefined) {
      delete yielding.dataset['yielded']
    }
    return () => undefined
  }
  fitFigure(figure, ladder, yielding)

  let frame: number | null = null
  const refit = () => {
    if (frame !== null) return
    frame = requestAnimationFrame(() => {
      frame = null
      if (figure.isConnected) fitFigure(figure, ladder, yielding)
    })
  }

  const box = figure.parentElement
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(refit)
  if (observer !== null && box !== null) observer.observe(box)
  const fonts = typeof document === 'undefined' ? undefined : document.fonts
  fonts?.addEventListener('loadingdone', refit)

  return () => {
    observer?.disconnect()
    fonts?.removeEventListener('loadingdone', refit)
    if (frame !== null) cancelAnimationFrame(frame)
    frame = null
  }
}
