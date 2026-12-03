import { useState } from 'react'

import {
  Button,
  ConfirmDialog,
  Dialog,
  FormField,
  ModeSwitch,
  PasswordInput,
  SegmentedControl,
  Select,
  SettingsPage as SettingsLayout,
  SettingsRow,
  Stack,
  Switch,
  Text,
  toast,
} from '@polymorph/react-ui'

import {
  CLOCKS,
  REGIONS,
  SEEDED_PIN,
  WEEK_STARTS,
  type ClockChoice,
  type Density,
  type Prefs,
  type Region,
  type WeekStartChoice,
} from '../state/reduce'
import { useUi } from '../shell/ui'
import { useApp } from '../state/store'
import { chooseTheme, currentTheme, THEMES } from '../theme'
import { WORDS } from '../words'

const DENSITIES: Density[] = ['compact', 'standard', 'comfortable']

/** The person's own choices: the look, how dates and times read, and the demo's data. */
export function SettingsPage() {
  const app = useApp()
  const ui = useUi()
  const { state, dispatch, me, format, now } = app
  const words = WORDS.settings
  const { prefs } = state
  const [theme, setTheme] = useState(currentTheme)
  const [resetting, setResetting] = useState(false)
  const [changingPin, setChangingPin] = useState(false)
  const set = (patch: Partial<Prefs>) => dispatch({ type: 'pref', prefs: patch })

  return (
    <SettingsLayout title={words.title} description={words.description}>
      <SettingsRow.Group title={words.you}>
        <SettingsRow label={words.name} control={<Text>{me.name}</Text>} />
        <SettingsRow
          label={words.role}
          control={
            <Text>
              {me.title === WORDS.roles[me.role]
                ? me.title
                : `${me.title} · ${WORDS.roles[me.role]}`}
            </Text>
          }
        />
      </SettingsRow.Group>
      <SettingsRow.Group title={words.appearance}>
        <SettingsRow
          label={words.theme}
          description={words.themeHelp}
          control={
            <Select
              options={[...THEMES]}
              value={theme}
              onChange={(next) => {
                if (next === null) return
                setTheme(next)
                void chooseTheme(next)
              }}
            />
          }
        />
        <SettingsRow
          label={words.mode}
          control={
            <ModeSwitch
              size="sm"
              label={words.mode}
              messages={{ system: words.modeSystem, light: words.modeLight, dark: words.modeDark }}
              order={['system', 'light', 'dark']}
            />
          }
        />
        <SettingsRow
          label={words.density}
          description={words.densityHelp}
          control={
            <Select
              emptyOption={words.densityOptions.theme}
              options={DENSITIES.map((density) => ({
                value: density,
                label: words.densityOptions[density],
              }))}
              value={prefs.density}
              onChange={(density) => set({ density: density as Density | null })}
            />
          }
        />
      </SettingsRow.Group>
      <SettingsRow.Group title={words.time}>
        <SettingsRow
          label={words.region}
          description={words.regionHelp}
          control={
            <Select
              options={REGIONS.map((region) => ({ value: region, label: words.regions[region] }))}
              value={prefs.region}
              onChange={(region) =>
                region === null ? undefined : set({ region: region as Region })
              }
            />
          }
        />
        <SettingsRow
          label={words.clock}
          description={words.clockHelp}
          control={
            <SegmentedControl
              label={words.clock}
              size="sm"
              options={CLOCKS.map((clock) => ({ value: clock, label: words.clocks[clock] }))}
              value={prefs.clock}
              onChange={(clock) => set({ clock: clock as ClockChoice })}
            />
          }
        />
        <SettingsRow
          label={words.weekStart}
          description={words.weekStartHelp}
          control={
            <Select
              options={WEEK_STARTS.map((start) => ({
                value: start,
                label: words.weekStarts[start],
              }))}
              value={prefs.weekStart}
              onChange={(start) =>
                start === null ? undefined : set({ weekStart: start as WeekStartChoice })
              }
            />
          }
        />
        <SettingsRow
          label={words.sample}
          control={
            <Text>
              {words.sampleText(
                format.longDay(now.day),
                format.time(now.minute),
                format.weekday(format.firstDay, 'long'),
              )}
            </Text>
          }
        />
      </SettingsRow.Group>
      <SettingsRow.Group title={words.desk}>
        {me.role === 'practitioner' ? null : (
          <SettingsRow
            label={words.defaultClinic}
            description={words.defaultClinicHelp}
            control={
              <Select
                emptyOption={words.ownClinic}
                options={state.clinics.map((entry) => ({ value: entry.id, label: entry.name }))}
                value={prefs.clinicId}
                onChange={(clinicId) => set({ clinicId })}
              />
            }
          />
        )}
        <SettingsRow
          label={words.shortcuts}
          description={words.shortcutsHelp}
          control={
            <Switch checked={prefs.shortcuts} onCheckedChange={(shortcuts) => set({ shortcuts })} />
          }
        />
        <SettingsRow
          label={words.shortcutList}
          control={
            <Button
              variant="outline"
              tone="neutral"
              label={words.seeShortcuts}
              onClick={ui.shortcuts}
            />
          }
        />
        <SettingsRow
          label={words.tour}
          description={words.tourHelp}
          control={
            <Button variant="outline" tone="neutral" label={words.tourAction} onClick={ui.tour} />
          }
        />
      </SettingsRow.Group>
      <SettingsRow.Group title={words.security}>
        <SettingsRow
          label={words.pin}
          description={words.pinHelp}
          control={
            <Button
              variant="outline"
              tone="neutral"
              icon="key"
              label={words.pinAction}
              onClick={() => setChangingPin(true)}
            />
          }
        />
        <SettingsRow
          label={words.lock}
          description={words.lockHelp}
          control={
            <Button
              variant="outline"
              tone="neutral"
              icon="locked"
              label={words.lockAction}
              onClick={() => dispatch({ type: 'lock', locked: true })}
            />
          }
        />
      </SettingsRow.Group>
      <SettingsRow.Group title={words.data}>
        <SettingsRow
          label={words.reset}
          description={words.resetHelp}
          control={
            <Button
              variant="outline"
              tone="danger"
              label={words.resetAction}
              onClick={() => setResetting(true)}
            />
          }
        />
      </SettingsRow.Group>
      <SettingsRow.Group title={words.account}>
        <SettingsRow
          label={words.signOut}
          description={words.signOutHelp(me.name)}
          control={
            <Button
              variant="outline"
              tone="neutral"
              icon="signout"
              label={words.signOut}
              onClick={ui.signOut}
            />
          }
        />
      </SettingsRow.Group>
      {changingPin ? <PinDialog onClose={() => setChangingPin(false)} /> : null}
      <ConfirmDialog
        open={resetting}
        onOpenChange={setResetting}
        title={words.resetTitle}
        description={words.resetBody}
        confirmLabel={words.resetConfirm}
        cancelLabel={words.resetCancel}
        tone="danger"
        onConfirm={() => {
          dispatch({ type: 'reset', data: app.seed() })
          toast.success(words.resetDone)
        }}
      />
    </SettingsLayout>
  )
}

/** Why a new PIN is refused, or `undefined`. */
function pinProblem(next: string, current: string): string | undefined {
  const words = WORDS.settings.pinDialog
  if (next === '') return words.nextRequired
  if (!/^\d{4,6}$/.test(next)) return words.nextShape
  if (next === current) return words.nextSame
  if (/^(\d)\1+$/.test(next)) return words.nextWeak
  return undefined
}

function PinDialog({ onClose }: { onClose: () => void }) {
  const { state, dispatch, me } = useApp()
  const words = WORDS.settings.pinDialog
  const held = state.pins[me.id] ?? SEEDED_PIN
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [repeat, setRepeat] = useState('')
  const [tried, setTried] = useState(false)

  const currentError =
    current === '' ? words.currentRequired : current !== held ? words.currentWrong : undefined
  const nextError = pinProblem(next, held)
  const repeatError =
    repeat === '' ? words.repeatRequired : repeat !== next ? words.repeatDiffers : undefined

  const save = () => {
    if (currentError !== undefined || nextError !== undefined || repeatError !== undefined) {
      setTried(true)
      return
    }
    dispatch({ type: 'pin', accountId: me.id, pin: next })
    toast.success(words.saved)
    onClose()
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={words.title}
      description={held === SEEDED_PIN ? words.description(SEEDED_PIN) : undefined}
      closeLabel={WORDS.common.close}
      footer={
        <>
          <Button variant="ghost" tone="neutral" label={WORDS.common.cancel} onClick={onClose} />
          <Button label={words.save} onClick={save} />
        </>
      }
    >
      <Stack gap={5}>
        <FormField label={words.current} required error={tried ? currentError : undefined}>
          <PasswordInput
            autoComplete="current-password"
            toggleLabel={words.show}
            value={current}
            onChange={setCurrent}
          />
        </FormField>
        <FormField label={words.next} required error={tried ? nextError : undefined}>
          <PasswordInput
            autoComplete="new-password"
            toggleLabel={words.show}
            value={next}
            onChange={setNext}
          />
        </FormField>
        <FormField label={words.repeat} required error={tried ? repeatError : undefined}>
          <PasswordInput
            autoComplete="new-password"
            toggleLabel={words.show}
            value={repeat}
            onChange={setRepeat}
          />
        </FormField>
      </Stack>
    </Dialog>
  )
}
