<script lang="ts">
  /**
   * A Grid of three Cards, the second wrapped in a ContextMenu, for
   * `overlays/context-menu.test.ts`.
   */
  import Grid from '../layout/Grid.svelte'
  import ContextMenu from '../overlays/ContextMenu.svelte'
  import Card from '../structure/Card.svelte'

  const entries = [{ label: 'Assign to me', onSelect: () => {} }]
</script>

<Grid columns={3}>
  <Card>One</Card>
  <ContextMenu {entries}><Card>Two</Card></ContextMenu>
  <Card>Three</Card>
</Grid>
