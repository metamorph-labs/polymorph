import 'virtual:polymorph/theme'
import {
  Accordion,
  Button,
  Checkbox,
  Combobox,
  Dialog,
  Input,
  Link,
  Menu,
  RadioGroup,
  Select,
  Slider,
  Switch,
  Tabs,
  Textarea,
} from '@polymorph/react-ui'
import { createRoot } from 'react-dom/client'

// Fourteen members that compose from the same conventions, kept in the bundle by this list.
const members = [
  Accordion,
  Button,
  Checkbox,
  Combobox,
  Dialog,
  Input,
  Link,
  Menu,
  RadioGroup,
  Select,
  Slider,
  Switch,
  Tabs,
  Textarea,
]

createRoot(document.getElementById('root')!).render(
  <Button label="Save" count={{ value: members.length, label: 'Members' }} />,
)
