import { useState } from 'react'

import { Badge, Button, Inline } from '@polymorph/react-ui'

/** The page's island: the page renders it with `client:load`, and it hydrates the server's HTML. */
export function Counter() {
  const [count, setCount] = useState(0)
  return (
    <Inline gap={3}>
      <Button variant="solid" tone="accent" label="Add one" onClick={() => setCount(count + 1)} />
      <Badge>{`${count} added`}</Badge>
    </Inline>
  )
}
