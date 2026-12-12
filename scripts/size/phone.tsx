import 'virtual:polymorph/theme'
import { PhoneInput } from '@polymorph/react-ui'
import { createRoot } from 'react-dom/client'

createRoot(document.getElementById('root')!).render(<PhoneInput defaultCountry="IN" />)
