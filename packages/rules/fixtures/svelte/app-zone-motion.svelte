<!--
  Motion written in a zone, in Svelte markup. In the first zone a literal
  duration and easing are reported by `bespoke-motion-tokens`; the second reads
  the motion tokens and passes; outside a zone `no-raw-styles` reports the
  `style` and the motion rule says nothing (docs/rules.md).
-->
<script lang="ts">
  import { Bespoke } from '@polymorph/svelte-ui'
</script>

<Bespoke reason="launch banner: a sweep the vocabulary has no member for">
  <div style="transition: opacity 300ms ease-in-out" style:animation-duration="1.2s"></div>
</Bespoke>
<Bespoke reason="launch banner: the same sweep on the theme's motion">
  <div
    style="transition: opacity var(--pm-motion-duration-surface) var(--pm-motion-easing-enter) 40ms"
    style:animation-duration="0s"
  ></div>
</Bespoke>
<div style="transition: opacity 200ms ease"></div>
