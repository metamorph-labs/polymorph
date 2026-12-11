<script lang="ts">
import { Badge, Button, Dialog, Inline, Stack } from '@polymorph/svelte-ui'
</script>

<Stack gap={4}>
  <Inline gap={2}>
    <Badge label="Open" tone="accent" />
    <Badge label="Urgent" tone="danger" />
    <Badge label="Billing" />
  </Inline>
  <Dialog title="Delete ticket" description="This cannot be undone.">
    {#snippet trigger()}<Button label="Delete" tone="danger" />{/snippet}
    {#snippet footer()}<Button label="Delete" tone="danger" />{/snippet}
    The ticket and its replies are removed.
  </Dialog>
</Stack>
