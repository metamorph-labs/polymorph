import { LOCAL_FONT_METRICS, WEB_FONT_METRICS } from './font-metrics.gen'
import { LOCAL_FALLBACK_FONTS, type FallbackClass, type FontMetrics, type FontSpec } from './seeds'

/**
 * A fallback face: a local font scaled to a web font's metrics, which the font stack lists right
 * after the web font. Text laid out before the web font arrives is laid out in it, at the web
 * font's mean advance and line metrics, so it keeps its width and its line breaks when the web
 * font swaps in.
 *
 * The face draws one local font for every weight and style. A bold or italic run is synthesized
 * from it and keeps the regular weight's advances, so a heading drawn at a heavy weight still
 * moves a little when its web font arrives.
 */
export interface FallbackFace {
  /** The family the stack names: the web font's, then the local font's in parentheses. */
  readonly family: string
  /** The local font it draws, by its full name. */
  readonly local: string
  /** `size-adjust`, in percent: the web font's mean advance over the local font's. */
  readonly sizeAdjust: number
  /** `ascent-override`, in percent of the adjusted size. */
  readonly ascentOverride: number
  /** `descent-override`, in percent of the adjusted size. */
  readonly descentOverride: number
  /** `line-gap-override`, in percent of the adjusted size. */
  readonly lineGapOverride: number
}

const percent = (value: number): number => Math.round(value * 10_000) / 100

/** A family's metrics: the slot's own, else the catalogue's row for the family. */
function metricsOf(spec: FontSpec): FontMetrics | undefined {
  if (spec.metrics !== undefined) return spec.metrics
  return Object.hasOwn(WEB_FONT_METRICS, spec.family) ? WEB_FONT_METRICS[spec.family] : undefined
}

/**
 * The fallback face for a slot's family over its class's local font, or `undefined` for a family
 * with no metrics, which the stack leaves as it is.
 *
 * `size-adjust` matches the mean advance, which decides where lines break. The three overrides
 * then match the web font's ascent, descent and line gap at the adjusted size, which a browser
 * multiplies by `size-adjust`, so each is divided by it here, as Capsize and Next.js divide them.
 */
export function fallbackFace(spec: FontSpec, fallback: FallbackClass): FallbackFace | undefined {
  const web = metricsOf(spec)
  const local = LOCAL_FALLBACK_FONTS[fallback]
  const base = LOCAL_FONT_METRICS[local]
  if (web === undefined || base === undefined) return undefined
  const scale = web.xWidthAvg / web.unitsPerEm / (base.xWidthAvg / base.unitsPerEm)
  const adjusted = (value: number): number => percent(value / web.unitsPerEm / scale)
  return {
    family: `${spec.family} (${local})`,
    local,
    sizeAdjust: percent(scale),
    ascentOverride: adjusted(web.ascent),
    descentOverride: adjusted(Math.abs(web.descent)),
    lineGapOverride: adjusted(web.lineGap),
  }
}
