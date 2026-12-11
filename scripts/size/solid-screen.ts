import 'virtual:polymorph/theme'
import { Badge, Button, Dialog, Inline, Stack } from '@polymorph/solid-ui'
import { createComponent } from 'solid-js'
import { render } from 'solid-js/web'

render(
  () =>
    createComponent(Stack, {
      gap: 4,
      get children() {
        return [
          createComponent(Inline, {
            gap: 2,
            get children() {
              return [
                createComponent(Badge, { label: 'Open', tone: 'accent' }),
                createComponent(Badge, { label: 'Urgent', tone: 'danger' }),
                createComponent(Badge, { label: 'Billing' }),
              ]
            },
          }),
          createComponent(Dialog, {
            title: 'Delete ticket',
            description: 'This cannot be undone.',
            get trigger() {
              return createComponent(Button, { label: 'Delete', tone: 'danger' })
            },
            get footer() {
              return createComponent(Button, { label: 'Delete', tone: 'danger' })
            },
            get children() {
              return 'The ticket and its replies are removed.'
            },
          }),
        ]
      },
    }),
  document.getElementById('root') as HTMLElement,
)
