import 'virtual:polymorph/theme'
import { Badge, Button, Dialog, Inline, Stack } from '@polymorph/react-ui'
import { createRoot } from 'react-dom/client'

createRoot(document.getElementById('root')!).render(
  <Stack gap={4}>
    <Inline gap={2}>
      <Badge tone="accent">Open</Badge>
      <Badge tone="danger">Urgent</Badge>
      <Badge>Billing</Badge>
    </Inline>
    <Dialog
      title="Delete ticket"
      description="This cannot be undone."
      trigger={<Button label="Delete" tone="danger" />}
      footer={<Button label="Delete" tone="danger" />}
    >
      The ticket and its replies are removed.
    </Dialog>
  </Stack>,
)
