import { createElement, type ReactElement, type SVGProps } from 'react'

/** A drawing as a gateway holds it: the brand set's, or the house table's. */
export type Drawing = readonly (readonly [
  string,
  Readonly<Record<string, string | number | undefined>>,
])[]

/**
 * The `<svg>` around a drawing's elements. lucide's presentation attributes are
 * the fallback, and the Icon recipe's tokens override width, height and stroke
 * width. It takes no hook, so both gateways draw with it: `GlyphSvg`, which
 * renders in a server component too, and `LateGlyph`.
 */
export function drawGlyph(
  drawing: Drawing,
  props: Omit<SVGProps<SVGSVGElement>, 'children'>,
): ReactElement {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={24}
      height={24}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable={false}
      {...props}
    >
      {drawing.map(([tag, attributes], index) =>
        createElement(tag, { key: index, ...svgProps(attributes) }),
      )}
    </svg>
  )
}

/** SVG attribute names as React takes them: `stroke-width` becomes `strokeWidth`. */
function svgProps(
  attributes: Readonly<Record<string, string | number | undefined>>,
): Record<string, string | number> {
  const props: Record<string, string | number> = {}
  for (const [name, value] of Object.entries(attributes)) {
    if (value === undefined) continue
    props[name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())] = value
  }
  return props
}
