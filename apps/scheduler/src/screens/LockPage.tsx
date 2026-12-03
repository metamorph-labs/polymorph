import { useState } from 'react'

import {
  AuthPage,
  Badge,
  Button,
  FormField,
  PasswordInput,
  Stack,
  toast,
} from '@polymorph/react-ui'

import { firstName } from '../format'
import { SEEDED_PIN } from '../state/reduce'
import { useApp } from '../state/store'
import { WORDS } from '../words'

/**
 * The locked desk. The person stays signed in and their work is kept, and no page is drawn until
 * they enter their own PIN. Signing out is the other way on, for a desk somebody else takes over.
 */
export function LockPage() {
  const { state, dispatch, me } = useApp()
  const words = WORDS.lock
  const held = state.pins[me.id] ?? SEEDED_PIN
  const [pin, setPin] = useState('')
  const [tried, setTried] = useState(false)
  const error = pin === '' ? words.required : pin !== held ? words.wrong : undefined

  return (
    <AuthPage
      brand={
        <Badge variant="solid" tone="accent">
          {WORDS.product.name}
        </Badge>
      }
      title={words.title(firstName(me.name))}
      description={words.description}
      onSubmit={() => {
        if (error !== undefined) {
          setTried(true)
          return
        }
        dispatch({ type: 'lock', locked: false })
        toast.success(words.unlocked)
      }}
    >
      <FormField
        label={words.pin}
        description={held === SEEDED_PIN ? words.hint(SEEDED_PIN) : undefined}
        required
        error={tried ? error : undefined}
      >
        <PasswordInput
          autoComplete="current-password"
          toggleLabel={words.show}
          value={pin}
          onChange={(value) => {
            setPin(value)
            setTried(false)
          }}
        />
      </FormField>
      <Stack gap={3}>
        <Button type="submit" label={words.submit} icon="unlocked" />
        <Button
          variant="ghost"
          tone="neutral"
          label={words.signOut}
          onClick={() => dispatch({ type: 'signOut' })}
        />
      </Stack>
    </AuthPage>
  )
}
