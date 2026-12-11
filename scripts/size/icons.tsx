import 'virtual:polymorph/theme'
import { Icon, type IconRole } from '@polymorph/react'
import { createRoot } from 'react-dom/client'

// The second role arrives in the address, so no module names it.
const late = new URLSearchParams(location.search).get('role') as IconRole

createRoot(document.getElementById('root')!).render(
  <>
    <Icon name="search" label="Named" />
    <Icon name={late} label="Late" />
  </>,
)
