<!--
  Motion written in a zone, in a Vue template. In the first zone a literal
  duration and easing are reported by `bespoke-motion-tokens`; the second reads
  the motion tokens and passes; outside a zone `no-raw-styles` reports the
  `style` and the motion rule says nothing (docs/rules.md).
-->
<script setup lang="ts">
import { Bespoke } from '@polymorph/vue-ui'
</script>

<template>
  <Bespoke reason="launch banner: a sweep the vocabulary has no member for">
    <div style="transition: opacity 300ms ease-in-out" :style="{ animationDuration: '1.2s' }" />
  </Bespoke>
  <Bespoke reason="launch banner: the same sweep on the theme's motion">
    <div
      style="
        transition: opacity var(--pm-motion-duration-surface) var(--pm-motion-easing-enter) 40ms;
      "
      :style="{ animationDuration: '0s' }"
    />
  </Bespoke>
  <div style="transition: opacity 200ms ease" />
</template>
