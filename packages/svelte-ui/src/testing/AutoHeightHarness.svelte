<script lang="ts">
  /**
   * An AutoHeight holding the content `@polymorph/conformance/auto-height` names, for
   * `layout/auto-height.test.ts`: a button, then a row of each height in `rows`.
   */
  import AutoHeight from '../layout/AutoHeight.svelte'

  let { when, rows }: { when: string; rows: readonly number[] } = $props()
</script>

<AutoHeight {when}>
  <button type="button">Press</button>
  {#each rows as height, index (index)}
    <div data-row="" style:height="{height}px"></div>
  {/each}
</AutoHeight>
