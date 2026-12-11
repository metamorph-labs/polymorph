import 'virtual:polymorph/theme'
import { Icon, type IconRole } from '@polymorph/solid'
import { createComponent } from 'solid-js'
import { render } from 'solid-js/web'

// The second role arrives in the address, so no module names it.
const late = new URLSearchParams(location.search).get('role') as IconRole

render(
  () => [
    createComponent(Icon, { name: 'search', label: 'Named' }),
    createComponent(Icon, { name: late, label: 'Late' }),
  ],
  document.getElementById('root') as HTMLElement,
)
