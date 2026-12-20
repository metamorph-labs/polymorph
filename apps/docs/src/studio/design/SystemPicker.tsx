import {
  applyAll,
  duplicateSystem,
  wearing,
  type Operation,
  type Pairing,
  type Project,
} from '@polymorph/project'
import {
  Button,
  ConfirmDialog,
  FormField,
  Inline,
  InlineEdit,
  Select,
  Stack,
  Text,
} from '@polymorph/react-ui'
import { useState } from 'react'

import { REGISTRY } from '../../registry'
import { useDesign } from './context'

/**
 * The project's systems: which one the panel edits, how many screens wear each, and duplicating,
 * renaming and deleting one. A system is deleted only while nothing wears it.
 */

/** How many screens wear a system, in words. */
export function wornWords(project: Project, system: string): string {
  const count = wearing(project, system).length
  const main = project.manifest.main.system === system
  const screens =
    count === 0
      ? 'No screen wears it'
      : count === 1
        ? '1 screen wears it'
        : `${String(count)} screens wear it`
  return main ? `${screens}. It is the project’s main system` : screens
}

/** Why a system cannot be deleted, or `undefined` when it can. */
export function deleteRefusal(project: Project, system: string): string | undefined {
  const tried = applyAll(project, [{ type: 'system.remove', name: system }], { registry: REGISTRY })
  if (tried.ok) return undefined
  const users = tried.faults
    .map((fault) => fault.message.replace(/^the system is still worn by /, ''))
    .join(' ')
  return `You can delete a system once nothing wears it. This one is worn by ${users}.`
}

/** A name as a system file takes it: lower case words joined by hyphens. */
export function systemName(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function SystemPicker({
  onPairingChange,
}: {
  /** Called with the pairing to edit when another system is chosen, copied or renamed. */
  onPairingChange?: (pairing: Pairing) => void
}) {
  const { project, pairing, system, change, errorAt } = useDesign()
  const [renaming, setRenaming] = useState(false)
  const [renameError, setRenameError] = useState<string | undefined>(undefined)
  const [confirming, setConfirming] = useState(false)
  const names = Object.keys(project.systems).sort()
  const refusal = deleteRefusal(project, system.name)
  const pick = (name: string) => {
    const palette = project.systems[name]?.defaultPalette
    onPairingChange?.({
      system: name,
      palette:
        palette !== undefined && project.palettes[palette] !== undefined
          ? palette
          : pairing.palette,
    })
  }
  const duplicate = () => {
    const built = duplicateSystem(project, system.name)
    if (!built.ok) {
      change('systems', built, '')
      return
    }
    const added = built.ops[0] as Extract<Operation, { type: 'system.add' }>
    if (change('systems', built.ops, `Duplicated ${system.name}`).length === 0) {
      onPairingChange?.({ system: added.system.name, palette: pairing.palette })
    }
  }
  const rename = (text: string) => {
    const to = systemName(text)
    if (to === '' || to === system.name) {
      setRenaming(false)
      return
    }
    const refused = change(
      'systems',
      [{ type: 'system.rename', from: system.name, to }],
      `Renamed ${system.name} to ${to}`,
    )
    if (refused.length > 0) {
      setRenameError(refused.join(' '))
      return
    }
    setRenaming(false)
    setRenameError(undefined)
    onPairingChange?.({ system: to, palette: pairing.palette })
  }
  const remove = () => {
    const next = names.find((name) => name !== system.name)
    if (next === undefined) return
    if (
      change('systems', [{ type: 'system.remove', name: system.name }], `Deleted ${system.name}`)
        .length === 0
    ) {
      pick(next)
    }
  }
  const error = errorAt('systems')
  return (
    <Stack gap={3}>
      <FormField
        label="System"
        {...(error === undefined ? { description: wornWords(project, system.name) } : { error })}
      >
        <Select
          value={system.name}
          options={names.map((name) => ({
            value: name,
            label: name,
            description: wornWords(project, name),
          }))}
          onChange={(name) => name !== null && pick(name)}
        />
      </FormField>
      <InlineEdit
        label="System name"
        value={system.name}
        editing={renaming}
        onEditingChange={(next) => {
          setRenaming(next)
          if (!next) setRenameError(undefined)
        }}
        {...(renameError === undefined ? {} : { error: renameError })}
        onCommit={rename}
      />
      <Inline gap={2} wrap>
        <Button label="Duplicate" variant="soft" size="sm" onClick={duplicate} />
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title={`Delete ${system.name}?`}
          description="The system and its settings leave the project. You can undo it."
          confirmLabel="Delete"
          onConfirm={remove}
          trigger={
            <Button
              label="Delete"
              variant="ghost"
              tone="danger"
              size="sm"
              disabled={refusal !== undefined || names.length < 2}
            />
          }
        />
      </Inline>
      {refusal === undefined ? null : (
        <Text size="sm" tone="secondary">
          {refusal}
        </Text>
      )}
    </Stack>
  )
}
