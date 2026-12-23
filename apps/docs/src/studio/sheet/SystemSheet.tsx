import {
  Alert,
  Badge,
  Button,
  Card,
  FormField,
  Grid,
  Heading,
  Inline,
  SearchInput,
  SegmentedControl,
  Select,
  Stack,
  Text,
} from '@polymorph/react-ui'
import { useMemo } from 'react'

import { GalleryFrame } from '../../harness/studio/GalleryFrame'
import { SheetLayout } from '../../harness/studio/SheetLayout'
import { pairingWords } from '../state/pairing-words'
import { REGISTRY } from '../../registry'
import { memberWords } from '../screen/names'
import type { StudioSlotProps } from '../shell/slots'
import type { SheetView } from '../state/view-store'
import { sheetLook } from './look'
import { MemberPanel } from './MemberPanel'
import {
  CATEGORIES,
  exceptionCounts,
  filterMembers,
  SHEET_STATES,
  sheetMembers,
  sheetPairing,
  stateDrawing,
  type SheetMember,
  type SheetState,
} from './members'

/**
 * The system sheet: every member of the vocabulary with a states fixture, drawn in the project's
 * system and palette, in light and dark, each in a frame of its own. A person narrows the list by
 * words or by category, picks the modes and the state the members are drawn in, and opens a
 * member to see the tokens it reads and to change how that member alone looks.
 *
 * It reads the project and the view through the props every slot of Studio's page takes
 * (`shell/slots.tsx`). What it shows is the view's (`view.sheet`), so it is never in the project.
 */

const MODE_CHOICES = [
  { value: 'both', label: 'Light and dark' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

const MEMBERS = sheetMembers(REGISTRY)

/** The words for a member that has no state of the kind asked for. */
function noState(member: SheetMember, state: SheetState): string {
  const said = SHEET_STATES.find((choice) => choice.value === state)?.label.toLowerCase() ?? state
  return `${memberWords(member.name)} has no ${said} state of its own.`
}

export function SystemSheet({
  project,
  writable,
  dispatch,
  view,
  setView,
  registry,
}: StudioSlotProps) {
  const sheet = view.sheet
  const set = (change: Partial<SheetView>) => setView({ sheet: { ...sheet, ...change } })
  const pairing = sheetPairing(project, view.pairing)
  const system = project.systems[pairing.system]
  const palette = project.palettes[pairing.palette]
  const { assets, files } = project
  // The look is made of these alone, so a change to a screen sends no frame a new look.
  const look = useMemo(
    () => sheetLook({ system, palette, assets, files }, registry),
    [system, palette, assets, files, registry],
  )
  const shown = filterMembers(MEMBERS, sheet.query, sheet.category)
  const counts = exceptionCounts(system)
  const modes: ('light' | 'dark')[] = sheet.modes === 'both' ? ['light', 'dark'] : [sheet.modes]
  const open = MEMBERS.find((member) => member.name === sheet.member) ?? null

  const head = (
    <Stack gap={4}>
      <Stack gap={1}>
        <Heading level={2} size="lg">
          Your components
        </Heading>
        <Text size="sm" tone="secondary">
          {`Everything your screens are built from, drawn in ${pairingWords(pairing, project)}. Open one to see what it is made of and to change how it alone looks.`}
        </Text>
      </Stack>
      <Inline gap={4} wrap align="end">
        <FormField label="Find a component">
          <SearchInput
            value={sheet.query}
            placeholder="Button, table, date…"
            onChange={(query) => set({ query })}
          />
        </FormField>
        <FormField label="Category">
          <Select
            emptyOption="Every category"
            options={CATEGORIES.map((category) => ({
              value: category.tier,
              label: category.label,
            }))}
            value={sheet.category}
            onChange={(category) => set({ category })}
          />
        </FormField>
        <FormField label="Show">
          <SegmentedControl
            label="Modes"
            options={MODE_CHOICES}
            value={sheet.modes}
            onChange={(modes) => set({ modes: modes as SheetView['modes'] })}
          />
        </FormField>
        <FormField label="State">
          <Select
            options={SHEET_STATES.map((choice) => ({ ...choice }))}
            value={sheet.state}
            onChange={(state) => set({ state: (state ?? 'rest') as SheetState })}
          />
        </FormField>
      </Inline>
    </Stack>
  )

  return (
    <SheetLayout
      label="Your components"
      head={head}
      startPanel={view.panels.design}
      endPanel={view.panels.history}
    >
      <Stack gap={5}>
        {look.ok ? null : (
          <Alert tone="warning" title="Your system can’t be drawn right now">
            {look.reason}
          </Alert>
        )}
        {look.ok && look.iconFaults.length > 0 ? (
          <Alert tone="warning" title="Some of your icons can’t be drawn">
            {look.iconFaults.join(' ')}
          </Alert>
        ) : null}
        <Text size="sm" tone="secondary">
          {shown.length === 1 ? 'One component' : `${String(shown.length)} components`}
        </Text>
        {shown.length === 0 ? (
          <Text>No component matches those words. Try fewer words, or every category.</Text>
        ) : null}
        {shown.map((member) => {
          const drawing = stateDrawing(member, sheet.state)
          const changes = counts.get(member.slug) ?? 0
          return (
            <Card
              key={member.name}
              as="section"
              title={memberWords(member.name)}
              description={member.purpose}
              headingLevel={3}
              trailing={
                <Inline gap={2} align="center">
                  {changes > 0 ? (
                    <Badge tone="accent" variant="soft">
                      {changes === 1 ? 'One change' : `${String(changes)} changes`}
                    </Badge>
                  ) : null}
                  <Button
                    variant="outline"
                    tone="neutral"
                    size="sm"
                    label="Details"
                    onClick={() => set({ member: member.name })}
                  />
                </Inline>
              }
            >
              {!look.ok ? null : drawing === null ? (
                <Text size="sm" tone="secondary">
                  {noState(member, sheet.state)}
                </Text>
              ) : (
                <Grid columns={modes.length === 2 ? 2 : 1} minColumns={1} gap={4}>
                  {modes.map((mode) => (
                    <Stack key={mode} gap={2}>
                      <Text size="sm" tone="secondary">
                        {mode === 'light' ? 'Light' : 'Dark'}
                      </Text>
                      <GalleryFrame
                        component={member.name}
                        title={`${memberWords(member.name)}, ${mode}`}
                        look={look.look}
                        mode={mode}
                        {...(drawing.match === undefined ? {} : { match: drawing.match })}
                        {...(drawing.force === undefined ? {} : { force: drawing.force })}
                      />
                    </Stack>
                  ))}
                </Grid>
              )}
            </Card>
          )
        })}
      </Stack>
      {open === null || system === undefined ? null : (
        <MemberPanel
          member={open}
          project={project}
          pairing={pairing}
          writable={writable}
          dispatch={dispatch}
          onClose={() => set({ member: null })}
        />
      )}
    </SheetLayout>
  )
}
