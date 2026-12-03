import { Icon } from '@polymorph/react'
import { FormField, Inline, PasswordInput, Progress, Stack, Text } from '@polymorph/react-ui'

import { strengthOf } from '../logic/password'
import { ENTRY } from '../words/entry'

export interface PasswordFieldProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
}

const HINTS = ['length', 'mixed', 'digit', 'symbol'] as const

/**
 * A field for a new password: the input with its reveal toggle, how strong the password is, and
 * what would make it stronger. The strength is a bar with its level in words, never colour alone.
 */
export function PasswordField({ id, label, value, onChange, error }: PasswordFieldProps) {
  const words = ENTRY.password
  const strength = strengthOf(value)
  const level = words.strength.levels[strength.score]
  return (
    <Stack gap={3}>
      <FormField id={id} label={label} required error={error}>
        <PasswordInput
          name="new-password"
          autoComplete="new-password"
          toggleLabel={words.show}
          value={value}
          onChange={onChange}
        />
      </FormField>
      <Stack gap={2}>
        <Progress
          value={strength.score * 25}
          label={words.strength.says(level)}
          tone={strength.score === 1 ? 'danger' : 'accent'}
        />
        <Text size="sm" tone="secondary">
          {words.strength.says(level)}
        </Text>
        <Stack as="ul" gap={1}>
          {HINTS.map((hint) => (
            <li key={hint}>
              <Inline gap={2} align="center">
                <Icon
                  name={strength.met[hint] ? 'confirm' : 'indeterminate'}
                  size="sm"
                  label={strength.met[hint] ? words.met : words.open}
                />
                <Text size="sm" tone={strength.met[hint] ? 'primary' : 'secondary'}>
                  {words.hints[hint]}
                </Text>
              </Inline>
            </li>
          ))}
        </Stack>
      </Stack>
    </Stack>
  )
}
