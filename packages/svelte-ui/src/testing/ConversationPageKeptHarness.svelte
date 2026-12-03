<script lang="ts">
  /**
   * A ConversationPage titled "Chat" in a box `width` pixels wide and 480px
   * high, for `archetypes/conversation-page.test.ts`, as
   * `@polymorph/conformance/conversation-page` describes its mount. The thread
   * is a log that scrolls, the composer a field whose value the harness does
   * not hold, and with `aside` the page also has an aside named "Artifact".
   */
  import ConversationPage from '../archetypes/ConversationPage.svelte'

  let { width, aside }: { width: number; aside: boolean } = $props()
</script>

{#snippet thread()}
  <div role="log" aria-label="Turns" tabindex="0" style="block-size: 100%; overflow-y: auto">
    <div style="block-size: 2000px"></div>
  </div>
{/snippet}
{#snippet composer()}<textarea aria-label="Message"></textarea>{/snippet}
{#snippet artifact()}<p>artifact</p>{/snippet}

<div style:inline-size="{width}px" style:block-size="480px">
  <ConversationPage
    title="Chat"
    asideLabel={aside ? 'Artifact' : undefined}
    {thread}
    {composer}
    aside={aside ? artifact : undefined}
  />
</div>
