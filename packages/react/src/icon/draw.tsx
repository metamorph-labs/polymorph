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
      key="drawn"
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

/**
 * One object for every render. React sets an element's markup again when a render passes a new
 * object, which would empty the `<svg>` on the first render after the hydration.
 */
const AS_IT_IS = { __html: '' }

/**
 * The same `<svg>` with whatever the document already holds inside it.
 *
 * A server's table holds every role, and a build's may not, so the markup being hydrated can
 * hold a drawing this page has yet to fetch. React compares an element's children with the
 * markup and replaces what differs, and it leaves the inside of an element alone where the
 * element sets its own markup and says the difference is expected. So the server's drawing
 * stays, with no mismatch reported, until `LateGlyph` has the drawing and draws it. Mounted
 * with no markup to hydrate, it is the `<svg>` with nothing in it. Its key differs from the
 * drawn `<svg>`'s, so the drawn one replaces the element and its inside together.
 */
export function keptGlyph(props: Omit<SVGProps<SVGSVGElement>, 'children'>): ReactElement {
  return (
    <svg
      key="kept"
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
      suppressHydrationWarning
      dangerouslySetInnerHTML={AS_IT_IS}
    />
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
