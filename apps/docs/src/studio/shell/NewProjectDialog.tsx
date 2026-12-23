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
import { useState, type FormEvent } from 'react'

import { LookSample } from '../design/Samples'
import { useProjectState, useSession } from '../state/context'
import { DEFAULT_LOOK, HOUSE_PALETTES, HOUSE_SYSTEMS, productName, themeName } from '../state/looks'

/**
 * New: the product's name, and what it starts with. Sample screens are the starter project, offered
 * first where the page has it, because a first look is quicker to understand on real screens than
 * on none. An empty project starts from a house look, a system and a palette copied into the
 * project under the product's name, so the look is the product's own from the first change. The
 * dialog draws the look chosen, so nobody picks by a name alone.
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
  const [from, setFrom] = useState<'look' | 'starter'>(session.hasStarter ? 'starter' : 'look')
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
  const chosen = {
    system: HOUSE_SYSTEMS.find((each) => each.name === system),
    palette: HOUSE_PALETTES.find((each) => each.name === palette),
  }
  const look =
    chosen.system === undefined || chosen.palette === undefined
      ? null
      : { system: chosen.system, palette: chosen.palette }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      size="lg"
      title="Start a new project"
      description="You can change all of this later."
      footer={
        <>
          <Button variant="outline" tone="neutral" label="Cancel" onClick={close} />
          <Button variant="solid" label="Start" loading={busy} onClick={() => void start()} />
        </>
      }
    >
      <Stack gap={5}>
        {/* A form, so Enter in the field does what the button does. */}
        <form
          onSubmit={(event: FormEvent) => {
            event.preventDefault()
            if (!busy) void start()
          }}
        >
          <FormField
            label="Your product’s name"
            required
            error={error}
            description={
              theme === null
                ? undefined
                : `Your design system takes this name too. In code it’s “${theme}”.`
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
        </form>
        {session.hasStarter ? (
          <ChoiceCard
            mode="single"
            label="Start with"
            columns={2}
            value={from}
            onChange={(value) => setFrom(value === 'starter' ? 'starter' : 'look')}
            options={[
              {
                value: 'starter',
                label: 'Sample screens',
                description:
                  'Ready-made screens to restyle, change or delete. Best for a first look.',
              },
              {
                value: 'look',
                label: 'Empty project',
                description: 'Choose a look, then add your own screens.',
              },
            ]}
          />
        ) : null}
        {from === 'look' ? (
          <Stack gap={4}>
            <Inline gap={4} wrap>
              <FormField label="Style" description="Shape, type, spacing and motion.">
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
              <FormField label="Colours" description="Your own brand colour comes next.">
                <Select
                  options={PALETTE_OPTIONS}
                  value={palette}
                  onChange={(value) => {
                    if (value !== null) setPalette(value)
                  }}
                />
              </FormField>
            </Inline>
            {look === null ? null : <LookSample {...look} mode="light" />}
          </Stack>
        ) : null}
        {project === null ? null : (
          <Text size="sm" tone="secondary">
            {`“${project.manifest.name}” stays saved in this browser. You can reopen it with “Open a project”.`}
          </Text>
        )}
      </Stack>
    </Dialog>
  )
}
