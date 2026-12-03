<script lang="ts">
  /**
   * One case of `@polymorph/conformance/card-warnings`, as an application
   * writes it, for `structure/card.test.ts`.
   */
  import type { CardWarningCase } from '@polymorph/conformance/card-warnings'

  import Card from '../structure/Card.svelte'

  let { kind }: { kind: CardWarningCase } = $props()
</script>

{#if kind === 'covered'}
  <Card href="#card" label="Open card"><button type="button">Edit</button></Card>
{:else if kind === 'linked'}
  <Card href="#card" label="Open card"><p>Body</p></Card>
{:else if kind === 'nested'}
  <Card><Card><p>Body</p></Card></Card>
{:else}
  <div data-body={kind === 'bare' ? 'bare' : 'panel'}>
    <div data-list-page-part="body"><Card><p>Body</p></Card></div>
  </div>
{/if}
