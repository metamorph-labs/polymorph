import type { Project, Screen } from '@polymorph/project'
import { Button, Dialog, FormField, Input, Skeleton, Stack } from '@polymorph/react-ui'
import { useMemo, useState, type FormEvent } from 'react'

import { PictureChoice } from '../../harness/studio/PictureChoice'
import { ScreenFrame, type FrameRequest } from '../../harness/studio/ScreenFrame'
import { pairingSheet, systemFonts } from '../preview/request'
import { codeName, titleFault } from '../screen/names'
import type { StudioSlotProps } from '../shell/slots'
import { screenFrom, TEMPLATES, type Template } from './templates'

/**
 * A new screen: its name, and what it starts from, a page archetype with sample content or an
 * empty screen, each drawn small under the project's own look. Adding it is one step, and the new
 * screen is shown.
 *
 * The drawings are made two at a time, each in a frame that is removed once its picture is taken
 * (`ScreenFrame`'s `still`), so the dialog keeps at most two documents alive.
 */
export interface NewScreenDialogProps extends StudioSlotProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** The width a template is drawn at, and how tall: a desktop window, shown small. */
const DRAWN_WIDTH = 1280
const DRAWN_HEIGHT = 800

/** The first name no screen has: "Untitled", then "Untitled 2" and on. */
function freeName(project: Project): string {
  for (let count = 1; ; count += 1) {
    const name = count === 1 ? 'Untitled' : `Untitled ${String(count)}`
    if (titleFault(name, project, '') === null) return name
  }
}

export function NewScreenDialog({ open, onOpenChange, ...slot }: NewScreenDialogProps) {
  const { project, dispatch, setView, writable } = slot
  const [name, setName] = useState(() => freeName(project))
  const [chosen, setChosen] = useState<string>('empty')
  const [error, setError] = useState<string | undefined>()
  // How many drawings are done: the next two are drawn.
  const [done, setDone] = useState(0)

  // What each drawing is sent: the template's screen, under the project's main look.
  const pairing = project.manifest.main
  const sheet = useMemo(
    () => pairingSheet(project.systems, project.palettes, pairing),
    [project.systems, project.palettes, pairing],
  )
  const system = project.systems[pairing.system]
  const fonts = useMemo(
    () => (system === undefined ? [] : systemFonts(project.assets, project.files, system)),
    [project.assets, project.files, system],
  )
  const requests = useMemo(
    () =>
      new Map(
        TEMPLATES.map((template): [string, FrameRequest | null] => {
          if (!('css' in sheet)) return [template.id, null]
          const screen: Screen = screenFrom(template, template.title.replace(/\W/g, '') || 'Screen')
          return [
            template.id,
            {
              screen: screen as unknown as Record<string, unknown>,
              blocks: {},
              assets: {},
              pairing,
              themeCSS: sheet.css,
              fonts,
              mode: 'light',
              dir: 'ltr',
            },
          ]
        }),
      ),
    [sheet, pairing, fonts],
  )

  const close = () => {
    onOpenChange(false)
    setError(undefined)
  }

  function add(template: Template) {
    const fault = titleFault(name, project, '')
    if (fault !== null) {
      setError(fault)
      return
    }
    const screen = screenFrom(template, codeName(name))
    const result = dispatch([{ type: 'screen.add', screen }], {
      label: `Add the screen “${name.trim()}”`,
    })
    if (!result.ok) {
      setError(result.faults[0]?.message ?? 'Studio could not add the screen.')
      return
    }
    setView({ screen: screen.id, state: null, selection: [], hover: null })
    close()
    setName(freeName({ ...project, screens: { ...project.screens, [screen.id]: screen } }))
  }

  const template = TEMPLATES.find((each) => each.id === chosen) ?? TEMPLATES[0]

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      title="New screen"
      description="Start from a kind of page, or from an empty screen. You can change everything later."
      size="lg"
      footer={
        <>
          <Button variant="outline" tone="neutral" label="Cancel" onClick={close} />
          <Button
            variant="solid"
            label="Add screen"
            disabled={!writable || template === undefined}
            onClick={() => {
              if (template !== undefined) add(template)
            }}
          />
        </>
      }
    >
      <Stack gap={4}>
        {/* A form, so Enter in the field does what the button does. */}
        <form
          onSubmit={(event: FormEvent) => {
            event.preventDefault()
            if (writable && template !== undefined) add(template)
          }}
        >
          <FormField label="Name" required error={error}>
            <Input
              value={name}
              maxLength={80}
              autoComplete="off"
              onChange={(next) => {
                setName(next)
                setError(undefined)
              }}
            />
          </FormField>
        </form>
        <PictureChoice
          label="Start from"
          value={chosen}
          onChange={setChosen}
          options={TEMPLATES.map((each, index) => {
            const request = requests.get(each.id) ?? null
            return {
              value: each.id,
              title: each.title,
              description: each.description,
              picture:
                request !== null && index < done + 2 ? (
                  <ScreenFrame
                    request={request}
                    device={DRAWN_WIDTH}
                    height={DRAWN_HEIGHT}
                    title={`${each.title}, drawn small`}
                    label=""
                    still
                    onDrawn={() => setDone((count) => Math.max(count, index + 1))}
                    onRefused={() => setDone((count) => Math.max(count, index + 1))}
                  />
                ) : (
                  <Skeleton shape="rect" aspectRatio={DRAWN_WIDTH / DRAWN_HEIGHT} />
                ),
            }
          })}
        />
      </Stack>
    </Dialog>
  )
}
