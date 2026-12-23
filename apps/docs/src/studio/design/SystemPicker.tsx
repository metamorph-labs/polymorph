import {
  applyAll,
  duplicateSystem,
  wearing,
  type Operation,
  type Pairing,
  type Project,
} from '@polymorph/project'
import {
  Alert,
  Button,
  ConfirmDialog,
  Dialog,
  FormField,
  Inline,
  Input,
  Menu,
  Select,
  Stack,
} from '@polymorph/react-ui'
import { useState, type FormEvent, type ReactNode } from 'react'

import { REGISTRY } from '../../registry'
import { lookTitle } from '../state/pairing-words'
import { useDesign } from './context'

/**
 * The project's systems, as the top row of the design panel: the system the panel edits, picked
 * from the project's systems with how many screens wear each, and a menu that duplicates, renames
 * and deletes it. Rename asks for the name in a dialog. A system is deleted only while nothing
 * wears it and another system is left, and the menu's Delete says which keeps it.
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

/**
 * Why Delete is off, in the few words a menu item has room for, or `undefined` when it is on. The
 * system picker's options say which screens wear each system.
 */
export function deleteBlock(project: Project, system: string): string | undefined {
  if (Object.keys(project.systems).length < 2) return 'the only system'
  return deleteRefusal(project, system) === undefined ? undefined : 'in use'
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
  end,
}: {
  /** Called with the pairing to edit when another system is chosen, copied or renamed. */
  onPairingChange?: (pairing: Pairing) => void
  /** At the end of the row. */
  end?: ReactNode
}) {
  const { project, pairing, system, change, errorAt } = useDesign()
  const [renaming, setRenaming] = useState(false)
  // Each opening draws a new dialog, so its field starts from the name the system has.
  const [renames, setRenames] = useState(0)
  const [confirming, setConfirming] = useState(false)
  const names = Object.keys(project.systems).sort()
  const blocked = deleteBlock(project, system.name)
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
  /** Renames the system, and says why when the name is refused. */
  const rename = (text: string): string | undefined => {
    const to = systemName(text)
    if (to === '') return 'Give the system a name with a letter or a digit in it.'
    if (to === system.name) return undefined
    const refused = change(
      'systems',
      [{ type: 'system.rename', from: system.name, to }],
      `Renamed ${system.name} to ${to}`,
    )
    if (refused.length > 0) return refused.join(' ')
    onPairingChange?.({ system: to, palette: pairing.palette })
    return undefined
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
      <Inline justify="between" align="center" gap={2}>
        <Inline align="center" gap={1}>
          <Select
            aria-label="System"
            value={system.name}
            options={names.map((name) => ({
              value: name,
              label: lookTitle(name, project),
              description: wornWords(project, name),
            }))}
            onChange={(name) => name !== null && pick(name)}
          />
          <Menu
            trigger={
              <Button
                variant="ghost"
                tone="neutral"
                iconOnly
                icon="overflow"
                label={`Actions for the system ${lookTitle(system.name, project)}`}
              />
            }
            items={[
              { label: 'Duplicate', icon: 'duplicate', onSelect: duplicate },
              {
                label: 'Rename',
                icon: 'edit',
                onSelect: () => {
                  setRenames((count) => count + 1)
                  setRenaming(true)
                },
              },
              { kind: 'separator' },
              {
                label: blocked === undefined ? 'Delete' : `Delete (${blocked})`,
                icon: 'delete',
                tone: 'danger',
                disabled: blocked !== undefined,
                onSelect: () => setConfirming(true),
              },
            ]}
          />
        </Inline>
        {end}
      </Inline>
      {error === undefined ? null : <Alert tone="danger">{error}</Alert>}
      <RenameDialog
        key={renames}
        open={renaming}
        onOpenChange={setRenaming}
        name={system.name}
        onRename={rename}
      />
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Delete ${lookTitle(system.name, project)}?`}
        description="The system and its settings leave the project. You can undo it."
        confirmLabel="Delete"
        onConfirm={remove}
      />
    </Stack>
  )
}

/**
 * Asks for a system's new name. The name is written as a system file takes it, and the field says
 * how before the person saves it.
 */
function RenameDialog({
  open,
  onOpenChange,
  name,
  onRename,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  name: string
  /** Renames the system: nothing when it is renamed, else why not. */
  onRename: (text: string) => string | undefined
}) {
  const [text, setText] = useState(name)
  const [error, setError] = useState<string | undefined>(undefined)
  const close = () => {
    setError(undefined)
    onOpenChange(false)
  }
  const save = () => {
    const refused = onRename(text)
    if (refused === undefined) close()
    else setError(refused)
  }
  const written = systemName(text)
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      title="Rename the system"
      footer={
        <>
          <Button variant="outline" tone="neutral" label="Cancel" onClick={close} />
          <Button label="Rename" onClick={save} />
        </>
      }
    >
      {/* A form, so Enter in the field renames as the Rename button does. */}
      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault()
          save()
        }}
      >
        <FormField
          label="Name"
          required
          {...(error === undefined
            ? {
                description:
                  written === '' || written === text
                    ? 'Lower-case words joined by hyphens.'
                    : `Saved as “${written}”: lower-case words joined by hyphens.`,
              }
            : { error })}
        >
          <Input
            value={text}
            autoComplete="off"
            onChange={(value) => {
              setText(value)
              setError(undefined)
            }}
          />
        </FormField>
      </form>
    </Dialog>
  )
}
