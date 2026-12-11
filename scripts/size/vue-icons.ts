import 'virtual:polymorph/theme'
import { Icon, type IconRole } from '@polymorph/vue'
import { createApp, h } from 'vue'

// The second role arrives in the address, so no module names it.
const late = new URLSearchParams(location.search).get('role') as IconRole

createApp({
  render: () => [
    h(Icon, { name: 'search', label: 'Named' }),
    h(Icon, { name: late, label: 'Late' }),
  ],
}).mount('#root')
