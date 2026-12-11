/**
 * The SVG attributes whose DOM name is not their React name in lower case, by their React name:
 * the camelCase names SVG keeps (`viewBox`), and the presentation attributes whose DOM name is
 * hyphenated (`strokeWidth` is `stroke-width`).
 *
 * A machine's prop getters (Zag) name attributes as React does, and a renderer whose elements
 * take DOM names lower-cases every other name (`tabIndex` is `tabindex`). The Svelte and Angular
 * normalisers read this one table, so a camelCase SVG name reaches the element as SVG reads it,
 * and the shells' law holds every camelCase SVG attribute a description writes to it. An
 * attribute in the SVG namespace is matched by its exact case, so `viewbox` and `strokeWidth`
 * draw nothing.
 */
export const SVG_ATTRIBUTES: Readonly<Record<string, string>> = {
  // Names SVG keeps in camelCase.
  viewBox: 'viewBox',
  preserveAspectRatio: 'preserveAspectRatio',
  pathLength: 'pathLength',
  gradientUnits: 'gradientUnits',
  gradientTransform: 'gradientTransform',
  spreadMethod: 'spreadMethod',
  patternUnits: 'patternUnits',
  patternContentUnits: 'patternContentUnits',
  patternTransform: 'patternTransform',
  clipPathUnits: 'clipPathUnits',
  maskUnits: 'maskUnits',
  maskContentUnits: 'maskContentUnits',
  markerUnits: 'markerUnits',
  markerWidth: 'markerWidth',
  markerHeight: 'markerHeight',
  refX: 'refX',
  refY: 'refY',
  textLength: 'textLength',
  lengthAdjust: 'lengthAdjust',
  startOffset: 'startOffset',
  stdDeviation: 'stdDeviation',
  // Presentation attributes, hyphenated in the DOM.
  clipPath: 'clip-path',
  clipRule: 'clip-rule',
  fillOpacity: 'fill-opacity',
  fillRule: 'fill-rule',
  strokeDasharray: 'stroke-dasharray',
  strokeDashoffset: 'stroke-dashoffset',
  strokeLinecap: 'stroke-linecap',
  strokeLinejoin: 'stroke-linejoin',
  strokeMiterlimit: 'stroke-miterlimit',
  strokeOpacity: 'stroke-opacity',
  strokeWidth: 'stroke-width',
  stopColor: 'stop-color',
  stopOpacity: 'stop-opacity',
  textAnchor: 'text-anchor',
  dominantBaseline: 'dominant-baseline',
  shapeRendering: 'shape-rendering',
  vectorEffect: 'vector-effect',
  markerStart: 'marker-start',
  markerMid: 'marker-mid',
  markerEnd: 'marker-end',
}

/**
 * The DOM name of the SVG attribute React names `name`, or `undefined` when its DOM name is its
 * lower case and the table does not list it.
 */
export function svgAttributeName(name: string): string | undefined {
  return Object.hasOwn(SVG_ATTRIBUTES, name) ? SVG_ATTRIBUTES[name] : undefined
}
