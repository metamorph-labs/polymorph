import 'virtual:polymorph/theme'
import { Select } from '@polymorph/react-ui'
import { createRoot } from 'react-dom/client'

createRoot(document.getElementById('root')!).render(
  <Select options={[{ value: 'a', label: 'A' }]} />,
)
