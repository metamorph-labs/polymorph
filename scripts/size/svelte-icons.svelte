<script lang="ts">
import { Icon, type IconRole } from '@polymorph/svelte'

// The second role arrives in the address, so no module names it.
const late = new URLSearchParams(location.search).get('role') as IconRole
</script>

<Icon name="search" label="Named" />
<Icon name={late} label="Late" />
