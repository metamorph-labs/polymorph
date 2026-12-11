import 'virtual:polymorph/theme'
import { Badge, Button, Dialog, Inline, Stack } from '@polymorph/vue-ui'
import { createApp, h } from 'vue'

createApp({
  render: () =>
    h(
      Stack,
      { gap: 4 },
      {
        default: () => [
          h(
            Inline,
            { gap: 2 },
            {
              default: () => [
                h(Badge, { label: 'Open', tone: 'accent' }),
                h(Badge, { label: 'Urgent', tone: 'danger' }),
                h(Badge, { label: 'Billing' }),
              ],
            },
          ),
          h(
            Dialog,
            { title: 'Delete ticket', description: 'This cannot be undone.' },
            {
              trigger: () => [h(Button, { label: 'Delete', tone: 'danger' })],
              footer: () => [h(Button, { label: 'Delete', tone: 'danger' })],
              default: () => 'The ticket and its replies are removed.',
            },
          ),
        ],
      },
    ),
}).mount('#root')
