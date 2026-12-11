<script lang="ts">
import { Button, Dialog } from '@polymorph/svelte-ui'
</script>

<Dialog title="Delete ticket">
  {#snippet trigger()}<Button label="Delete" tone="danger" variant="solid" />{/snippet}
  This cannot be undone.
</Dialog>
