import {
  cloneToSystem,
  duplicateScreen,
  equal,
  type Operation,
  type Pairing,
  type Project,
  type Screen,
} from '@polymorph/project'
import { Alert, Button, FormField, Heading, Inline, Select, Stack, Text } from '@polymorph/react-ui'
import { useState } from 'react'

import { faultWords, screenWords, shownScreen } from '../../blocks/words'
import type { SectionProps } from '../sections'

/**
 * The inspector's section for a screen's system: the system and palette the screen is drawn in,
 * the project's own unless the screen picks others; a copy of the screen, next to it; and a copy
 * in another system, to compare the two side by side.
 */

/** The screen the section is about: the screen selected, else the screen on show. */
function screenFor(project: Project, section: Pick<SectionProps, 'selection' | 'view'>) {
  const [id] = section.selection
  if (section.selection.length === 1 && id?.startsWith('scr_') === true) {
    return project.screens[id] ?? null
  }
  return section.selection.length === 0 ? shownScreen(project, section.view) : null
}

/** Whether the section shows: a screen, or nothing, is selected. */
export function showsScreenSystem(selection: readonly string[]): boolean {
  return (
    selection.length === 0 || (selection.length === 1 && selection[0]?.startsWith('scr_') === true)
  )
}

/** The System field's value for “Same as the project”, which no system's name can be. */
const PROJECT_SYSTEM = '(project)'

/** A system's or palette's name as a designer reads it. */
const named = (name: string) => `${name.charAt(0).toUpperCase()}${name.slice(1).replace(/-/g, ' ')}`

/** The palette a system wears unless a screen picks another: its own default, else the main one. */
function paletteFor(project: Project, system: string): string {
  const preferred = project.systems[system]?.defaultPalette
  return preferred !== undefined && project.palettes[preferred] !== undefined
    ? preferred
    : project.manifest.main.palette
}

/** The screen's new id, from the operations that add a copy of it. */
const addedScreen = (ops: readonly Operation[]): string | null => {
  const add = ops.find((op) => op.type === 'screen.add')
  return add?.type === 'screen.add' ? add.screen.id : null
}

export function ScreenSystemSection({
  project,
  writable,
  dispatch,
  view,
  setView,
  selection,
}: SectionProps) {
  const screen = screenFor(project, { selection, view })
  const [cloneTo, setCloneTo] = useState<string | null>(null)
  const [refusal, setRefusal] = useState<string | null>(null)
  if (screen === null) return null
  const main = project.manifest.main
  const own = screen.theme
  const systems = Object.keys(project.systems)
  const systemOptions = [
    { value: PROJECT_SYSTEM, label: `Same as the project (${named(main.system)})` },
    ...systems.map((name) => ({ value: name, label: named(name) })),
  ]
  const paletteOptions = Object.keys(project.palettes).map((name) => ({
    value: name,
    label: named(name),
  }))
  const wearing: Pairing = own ?? main
  const others = systems.filter((name) => name !== wearing.system)
  const title = screenWords(screen)

  function setTheme(next: Pairing | null, label: string) {
    setRefusal(null)
    // A screen in the project's own pairing names none, so it follows the project's main.
    const value = next === null || equal(next, main) ? undefined : next
    if (equal(value, own)) return
    const result = dispatch(
      [
        {
          type: 'screen.set',
          id: (screen as Screen).id,
          field: 'theme',
          ...(value === undefined ? {} : { value }),
        },
      ],
      { label },
    )
    if (!result.ok) setRefusal(faultWords(result.faults))
  }

  function duplicate() {
    if (screen === null) return
    setRefusal(null)
    const built = duplicateScreen(project, screen.id, {})
    if (!built.ok) {
      setRefusal(faultWords(built.faults))
      return
    }
    const result = dispatch(built.ops, { label: `Duplicate “${title}”` })
    if (!result.ok) {
      setRefusal(faultWords(result.faults))
      return
    }
    const added = addedScreen(built.ops)
    if (added !== null) setView({ screen: added, selection: [] })
  }

  function copyInto(system: string) {
    if (screen === null) return
    setRefusal(null)
    const pairing = { system, palette: paletteFor(project, system) }
    const built = cloneToSystem(project, screen.id, pairing, {})
    if (!built.ok) {
      setRefusal(faultWords(built.faults))
      return
    }
    const result = dispatch(built.ops, { label: `Copy “${title}” into ${named(system)}` })
    if (!result.ok) {
      setRefusal(faultWords(result.faults))
      return
    }
    setCloneTo(null)
    const added = addedScreen(built.ops)
    if (added !== null) setView({ screen: added, selection: [] })
  }

  const chosen = cloneTo ?? others[0] ?? null

  return (
    <Stack gap={4}>
      <Heading level={3} size="md">
        System
      </Heading>
      <Inline gap={3} wrap>
        <FormField label="System" description="The system this screen is drawn in.">
          <Select
            options={systemOptions}
            value={own?.system ?? PROJECT_SYSTEM}
            disabled={!writable}
            onChange={(value) => {
              if (value === null) return
              if (value === PROJECT_SYSTEM) {
                setTheme(null, `${title}: the project’s system`)
                return
              }
              setTheme(
                { system: value, palette: own?.palette ?? paletteFor(project, value) },
                `${title}: system ${named(value)}`,
              )
            }}
          />
        </FormField>
        <FormField label="Palette">
          <Select
            options={paletteOptions}
            value={wearing.palette}
            disabled={!writable}
            onChange={(value) => {
              if (value === null) return
              setTheme(
                { system: wearing.system, palette: value },
                `${title}: palette ${named(value)}`,
              )
            }}
          />
        </FormField>
      </Inline>

      <Stack gap={2}>
        <Inline gap={2} wrap>
          <Button
            variant="outline"
            tone="neutral"
            size="sm"
            icon="duplicate"
            label="Duplicate this screen"
            disabled={!writable}
            onClick={duplicate}
          />
        </Inline>
        {others.length === 0 ? (
          <Text size="sm" tone="secondary">
            Add another system to the project to try this screen in it.
          </Text>
        ) : (
          <Inline gap={2} align="end" wrap>
            <FormField
              label="Copy into another system"
              description="A copy of this screen drawn in another system, to compare them side by side."
            >
              <Select
                options={others.map((name) => ({ value: name, label: named(name) }))}
                value={chosen}
                disabled={!writable}
                onChange={(value) => setCloneTo(value)}
              />
            </FormField>
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              label="Make the copy"
              disabled={!writable || chosen === null}
              onClick={() => {
                if (chosen !== null) copyInto(chosen)
              }}
            />
          </Inline>
        )}
      </Stack>

      {refusal === null ? null : (
        <Alert tone="warning" title="That didn’t work" onDismiss={() => setRefusal(null)}>
          {refusal}
        </Alert>
      )}
    </Stack>
  )
}
