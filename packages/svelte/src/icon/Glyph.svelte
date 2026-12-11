<script module lang="ts">
  /**
   * `process.env.NODE_ENV` is the bare member expression an application's bundler replaces, so a
   * production build drops the gateway's warning and its message. It is declared here, because
   * this package compiles with no ambient environment types.
   */
  declare const process: { env: { NODE_ENV?: string } }
</script>

<script lang="ts">
  /**
   * Draws a role's glyph: the `<svg>` around its elements
   * (`design/components/icon.md`).
   *
   * The Svelte foundation's icon gateway, the counterpart of the React
   * foundation's `GlyphSvg`. A member names a role and this draws it. The
   * drawing comes from the product's brand set where it holds one for the name
   * (`defineIcons`), and otherwise from `glyphs.ts`, which `pnpm shells` writes
   * from `design/icons.json`'s roles through the engine's role data, so no icon
   * library runs in the application and a remapped role changes no member. The
   * brand set is read when the glyph is drawn, so it is registered before the
   * app mounts, as the Vite plugin's theme module and the module
   * `polymorph icons` writes both do as they load. The presentation attributes
   * are the fallback; the Icon recipe's tokens override width, height and
   * stroke width. Every other attribute (`class`, `data-*`, `aria-*`, `role`)
   * is the member's that draws it, set on the `<svg>`.
   *
   * A name that is not a role reaches it only around the types. It draws the
   * `<svg>` with nothing in it rather than throwing, which would take the page
   * around it down, and a development build says so once for the name.
   */
  import {
    brandIcon,
    devWarning,
    sayUnknownGlyph,
    type HouseIconRole,
    type IconRole,
  } from '@polymorph/engine'

  import { GLYPHS } from './glyphs'

  let { glyph, ...rest }: { glyph: IconRole; [attribute: string]: unknown } = $props()

  const drawing = $derived(
    brandIcon(glyph) ?? (Object.hasOwn(GLYPHS, glyph) ? GLYPHS[glyph as HouseIconRole] : []),
  )

  if (process.env.NODE_ENV !== 'production')
    $effect(() => sayUnknownGlyph(glyph, GLYPHS, devWarning))
</script>

<svg
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
  focusable="false"
  {...rest}
  >{#each drawing as [tag, attributes], at (at)
    }<svelte:element this={tag} xmlns="http://www.w3.org/2000/svg" {...attributes}
    ></svelte:element
  >{/each
}</svg>
