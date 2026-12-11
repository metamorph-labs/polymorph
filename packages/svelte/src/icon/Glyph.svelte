<script module lang="ts">
  /**
   * `process.env.NODE_ENV` is the bare member expression an application's bundler replaces, so a
   * production build drops the gateway's warning and its message. It is declared here, because
   * this package compiles with no ambient environment types.
   */
  declare const process: { env: { NODE_ENV?: string } }

  /**
   * Subscribes the glyph that calls it to the icon set: a brand set registered (`defineIcons`),
   * or the drawings a build left out of the table fetched (`leftOutIcons`). A glyph drawn before
   * its drawing arrived draws again when it does.
   */
  const iconSets = createSubscriber((update) => subscribeIcons(update))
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
   * library runs in the application and a remapped role changes no member. A
   * build may keep in the table only the roles the application names
   * (`@polymorph/engine/vite`); a role it left out draws when its drawing has
   * been fetched. The presentation attributes
   * are the fallback; the Icon recipe's tokens override width, height and
   * stroke width. Every other attribute (`class`, `data-*`, `aria-*`, `role`)
   * is the member's that draws it, set on the `<svg>`.
   *
   * A name that is not a role reaches it only around the types. It draws the
   * `<svg>` with nothing in it rather than throwing, which would take the page
   * around it down, and a development build says so once for the name.
   */
  import { createSubscriber } from 'svelte/reactivity'

  import {
    devWarning,
    iconDrawing,
    sayUnknownGlyph,
    subscribeIcons,
    type IconRole,
  } from '@polymorph/engine'

  import { GLYPHS } from './glyphs'

  let { glyph, ...rest }: { glyph: IconRole; [attribute: string]: unknown } = $props()

  const drawing = $derived.by(() => {
    iconSets()
    return iconDrawing(glyph, GLYPHS)
  })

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
