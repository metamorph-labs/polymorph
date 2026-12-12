import 'virtual:polymorph/theme'
import { createScreenMembers, SelectiveScreenView } from '@polymorph/react/screen'
import {
  Button as ScreenButton,
  Heading as ScreenHeading,
  Stack as ScreenStack,
} from '@polymorph/react-ui/screen'
import { createRoot } from 'react-dom/client'

const members = createScreenMembers({
  Stack: ScreenStack,
  Heading: ScreenHeading,
  Button: ScreenButton,
})

const spec = {
  spec: 'polymorph-screen/1' as const,
  name: 'SelectiveScreen',
  purpose: 'Measures a selective run-time screen.',
  inputs: [{ name: 'save', type: '() => void' }],
  root: {
    component: 'Stack',
    props: { gap: 4 },
    children: [
      { component: 'Heading', children: ['A selective screen'] },
      { component: 'Button', props: { label: 'Save', onClick: { $: 'save' } } },
    ],
  },
}

createRoot(document.getElementById('root')!).render(
  <SelectiveScreenView document={spec} members={members} onAction={() => undefined} />,
)
