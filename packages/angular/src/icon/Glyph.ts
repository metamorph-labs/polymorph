import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  ViewEncapsulation,
} from '@angular/core'

import { brandIcon, sayUnknownGlyph, type HouseIconRole, type IconRole } from '@polymorph/engine'

import { devWarning } from '../conventions/dev'

import { Spread } from '../zag/spread'
import { GLYPHS } from './glyphs'

/** Angular's development flag, which the Angular CLI defines as `false` in a production build. */
declare const ngDevMode: unknown

/**
 * Draws a role's glyph inside its `<svg>` (`design/components/icon.md`):
 * `<svg [pmGlyph]="'add'">`.
 *
 * The Angular foundation's icon gateway, the counterpart of the React
 * foundation's `GlyphSvg`. A member names a role and this draws it. It is a
 * component on the `<svg>` element itself, so the member's attributes (`class`,
 * `data-*`, `aria-*`, `role`) are written on the `<svg>` the member's template
 * names, and no element of Angular's own sits around it. The drawing comes
 * from the product's brand set where it holds one for the name
 * (`defineIcons`), and otherwise from `glyphs.ts`, which `pnpm shells` writes
 * from `design/icons.json`'s roles through the engine's role data, so no icon
 * library runs in the application and a remapped role changes no member. The
 * brand set is read when the glyph is drawn, so it is registered before the
 * application bootstraps, as the module `polymorph icons` writes is when the
 * entry imports it first. The presentation attributes are the
 * fallback; the Icon recipe's tokens override width, height and stroke width.
 * `focusable="false"` keeps an inline SVG out of an old browser's tab order,
 * as the React gateway writes it.
 *
 * A name that is not a role reaches it only around the types. It draws the
 * `<svg>` with nothing in it rather than throwing, which would take the page
 * around it down, and a development build says so once for the name.
 */
@Component({
  selector: 'svg[pmGlyph]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  imports: [Spread],
  host: {
    xmlns: 'http://www.w3.org/2000/svg',
    width: '24',
    height: '24',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    focusable: 'false',
  },
  // prettier-ignore
  template: `@for (part of drawing(); track $index) {@switch (part[0]) {@case ('circle') {<svg:circle [pmSpread]="part[1]" />}@case ('line') {<svg:line [pmSpread]="part[1]" />}@case ('polyline') {<svg:polyline [pmSpread]="part[1]" />}@case ('polygon') {<svg:polygon [pmSpread]="part[1]" />}@case ('rect') {<svg:rect [pmSpread]="part[1]" />}@case ('ellipse') {<svg:ellipse [pmSpread]="part[1]" />}@default {<svg:path [pmSpread]="part[1]" />}}}`,
})
export class Glyph {
  /** The role to draw. */
  readonly pmGlyph = input.required<IconRole>()
  protected readonly drawing = computed(() => {
    const glyph = this.pmGlyph()
    return brandIcon(glyph) ?? (Object.hasOwn(GLYPHS, glyph) ? GLYPHS[glyph as HouseIconRole] : [])
  })

  constructor() {
    // A production build says nothing, so it creates no effect, and Angular's `effect` and the
    // message stay out of a page whose other members use neither.
    if (typeof ngDevMode === 'undefined' || ngDevMode)
      effect(() => sayUnknownGlyph(this.pmGlyph(), GLYPHS, devWarning))
  }
}
