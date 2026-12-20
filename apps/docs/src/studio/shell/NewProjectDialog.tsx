import {
  Button,
  ChoiceCard,
  Dialog,
  FormField,
  Inline,
  Input,
  Select,
  Stack,
  Text,
} from '@polymorph/react-ui'
import { useState } from 'react'

import { useProjectState, useSession } from '../state/context'
import { DEFAULT_LOOK, HOUSE_PALETTES, HOUSE_SYSTEMS, productName, themeName } from '../state/looks'

/**
 * New: the product's name, and where its look starts. One of the house looks is a house system and
 * palette copied into the project under the product's name, so the look is the product's own from
 * the first change. The starter project is a few screens to try a system on, offered where the
 * page has it.
 */

const title = (name: string) => `${name.charAt(0).toUpperCase()}${name.slice(1)}`

const SYSTEM_OPTIONS = HOUSE_SYSTEMS.map((system) => ({
  value: system.name,
  label: title(system.name),
}))
const PALETTE_OPTIONS = HOUSE_PALETTES.map((palette) => ({
  value: palette.name,
  label: title(palette.name),
}))

export interface NewProjectDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function NewProjectDialog({ open, onOpenChange }: NewProjectDialogProps) {
  const session = useSession()
  const { project } = useProjectState()
  const [name, setName] = useState('')
  const [from, setFrom] = useState<'look' | 'starter'>('look')
  const [system, setSystem] = useState<string>(DEFAULT_LOOK.system)
  const [palette, setPalette] = useState<string>(DEFAULT_LOOK.palette)
  const [error, setError] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)

  function close() {
    setName('')
    setError(undefined)
    onOpenChange(false)
  }

  async function start() {
    const checked = productName(name)
    if ('fault' in checked) {
      setError(checked.fault)
      return
    }
    setBusy(true)
    const started = await session.newProject(
      from === 'starter'
        ? { kind: 'starter', name: checked.name }
        : { kind: 'look', name: checked.name, system, palette },
    )
    setBusy(false)
    if (started) close()
  }

  const named = productName(name)
  const theme = 'name' in named ? themeName(named.name) : null

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      title="Start a new project"
      description="Name your product and pick where its look starts. You can change all of it later."
      footer={
        <>
          <Button variant="outline" tone="neutral" label="Cancel" onClick={close} />
          <Button variant="solid" label="Start" loading={busy} onClick={() => void start()} />
        </>
      }
    >
      <Stack gap={5}>
        <FormField
          label="Your product’s name"
          required
          error={error}
          description={
            theme === null ? undefined : `Your system and palette will be called “${theme}”.`
          }
        >
          <Input
            value={name}
            autoComplete="off"
            maxLength={80}
            onChange={(value) => {
              setName(value)
              setError(undefined)
            }}
          />
        </FormField>
        {session.hasStarter ? (
          <ChoiceCard
            mode="single"
            label="Start from"
            columns={2}
            value={from}
            onChange={(value) => setFrom(value === 'starter' ? 'starter' : 'look')}
            options={[
              {
                value: 'look',
                label: 'One of our looks',
                description:
                  'Pick a system and a palette. Studio copies them into your project, so they’re yours to change.',
              },
              {
                value: 'starter',
                label: 'The starter project',
                description: 'A few ready-made screens to try your system on.',
              },
            ]}
          />
        ) : null}
        {from === 'look' ? (
          <Inline gap={4} wrap>
            <FormField label="System" description="Shape, type, spacing and motion.">
              <Select
                options={SYSTEM_OPTIONS}
                value={system}
                onChange={(value) => {
                  if (value === null) return
                  setSystem(value)
                  const chosen = HOUSE_SYSTEMS.find((candidate) => candidate.name === value)
                  if (chosen !== undefined) setPalette(chosen.defaultPalette)
                }}
              />
            </FormField>
            <FormField label="Palette" description="The colours it wears.">
              <Select
                options={PALETTE_OPTIONS}
                value={palette}
                onChange={(value) => {
                  if (value !== null) setPalette(value)
                }}
              />
            </FormField>
          </Inline>
        ) : null}
        {project === null ? null : (
          <Text size="sm" tone="secondary">
            {`“${project.manifest.name}” stays saved in this browser. You can reopen it from Open.`}
          </Text>
        )}
      </Stack>
    </Dialog>
  )
}
