import type { Expr } from './dsl'

/**
 * A figure's fit, for the descriptions that draw one (Stat's value,
 * DonutChart's centre): `design/components/README.md` §14. A figure is one line
 * that never breaks inside itself; it is drawn at the first step of its ladder
 * at which its text is no wider than its box. When none is, a part that gives
 * way to it (a Stat's spark) is marked `data-yielded`, which its recipe reads
 * to draw nothing, and the ladder is tried again in the room that leaves. When
 * still none is, it is drawn at the last step scaled down to the box's width,
 * measured again until it fits.
 *
 * The React members call `packages/react-ui/src/structure/figure.ts`, which is
 * the same function; neither package exports it, because the fit is the
 * members' decision and not an application's. The laws
 * `@polymorph/conformance/stat` and `@polymorph/conformance/donut-centre` hold
 * every renderer to the same step for the same box.
 *
 * `observeFigure` is a derived value of the member: a function that fits the
 * figure now, again in the next frame after its box changes size or a web font
 * finishes loading, and returns the release that stops both. The figure writes
 * its step as `data-fit`, which the recipe reads, and only at the last step a
 * pixel font size. It writes an attribute only when its value differs, so the
 * framework that patches the element's other attributes leaves this one alone.
 * The part that gives way is drawn while the figure is measured beside it, so
 * a box that widens gets it back, and it is drawn while there is no figure.
 */
const FIT: Expr = [
  '(figureElement: HTMLElement, figureLadder: readonly string[], figureYielding: HTMLElement | null | undefined = null): void => {',
  'if (figureLadder.length === 0) return;',
  "if (figureElement.style.fontSize !== '') figureElement.style.fontSize = '';",
  "if (figureYielding !== null && figureYielding !== undefined && figureYielding.dataset['yielded'] !== undefined) delete figureYielding.dataset['yielded'];",
  'const figureStepDown = (): boolean => {',
  'for (const figureStep of figureLadder) {',
  "if (figureElement.dataset['fit'] !== figureStep) figureElement.dataset['fit'] = figureStep;",
  'if (figureElement.scrollWidth <= figureElement.clientWidth) return true',
  '}',
  'return false',
  '};',
  'if (figureStepDown()) return;',
  'if (figureYielding !== null && figureYielding !== undefined) {',
  "figureYielding.dataset['yielded'] = '';",
  'if (figureStepDown()) return',
  '}',
  'let figureSize = Number.parseFloat(getComputedStyle(figureElement).fontSize);',
  'for (let figureTry = 0; figureTry < 4; figureTry += 1) {',
  'const figureRoom = figureElement.clientWidth; const figureText = figureElement.scrollWidth;',
  'if (figureText <= figureRoom || figureRoom <= 0 || figureText <= 0 || !Number.isFinite(figureSize)) return;',
  'figureSize = Math.floor(((figureSize * figureRoom) / figureText) * 100) / 100;',
  "figureElement.style.fontSize = figureSize + 'px'",
  '}',
  '}',
].join(' ')

/**
 * The derived values a description that draws a figure declares. Every name
 * inside them starts with `figure`, because a description's expressions are
 * rewritten against the member's scope, and a local that shared a name with a
 * prop, a state or a ref (`size`, `box`, `frame`) would be read as that.
 */
export const FIGURE_DERIVED: Readonly<Record<string, Expr>> = {
  fitFigure: FIT,
  observeFigure: [
    '(figureElement: HTMLElement | null | undefined, figureLadder: readonly string[], figureYielding: HTMLElement | null | undefined = null): (() => void) => {',
    "if (figureElement === null || figureElement === undefined) { if (figureYielding !== null && figureYielding !== undefined && figureYielding.dataset['yielded'] !== undefined) delete figureYielding.dataset['yielded']; return () => undefined }",
    'const figureFixed: HTMLElement = figureElement;',
    'fitFigure(figureFixed, figureLadder, figureYielding);',
    'let figureFrame: number | null = null;',
    'const figureRefit = () => { if (figureFrame !== null) return; figureFrame = requestAnimationFrame(() => { figureFrame = null; if (figureFixed.isConnected) fitFigure(figureFixed, figureLadder, figureYielding) }) };',
    "const figureObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(figureRefit);",
    'const figureBox = figureFixed.parentElement;',
    'if (figureObserver !== null && figureBox !== null) figureObserver.observe(figureBox);',
    "const figureFonts = typeof document === 'undefined' ? undefined : document.fonts;",
    "figureFonts?.addEventListener('loadingdone', figureRefit);",
    "return () => { figureObserver?.disconnect(); figureFonts?.removeEventListener('loadingdone', figureRefit); if (figureFrame !== null) cancelAnimationFrame(figureFrame); figureFrame = null }",
    '}',
  ].join(' '),
}
