import { useState } from 'react'

import {
  Avatar,
  Button,
  ConfirmDialog,
  Inline,
  ModeSwitch,
  SegmentedControl,
  Select,
  SettingsPage as SettingsFrame,
  SettingsRow,
  Text,
  toast,
} from '@polymorph/react-ui'

import { makeFormat, ZONES, type Currency, type NumberLocale } from '../format'
import type { WeekStart } from '../logic/time'
import { navigate, paths } from '../router'
import type { Density, LoadSpeed } from '../state/state'
import { useApp } from '../state/store'
import { choosePairing, currentPalette, currentSystem, PALETTES, SYSTEMS } from '../theme'
import { SETTINGS, SHELL } from '../words'

const DENSITIES: readonly Density[] = ['system', 'compact', 'standard', 'comfortable']
const LOADS: readonly LoadSpeed[] = ['off', 'normal', 'slow']
const CURRENCIES = Object.keys(SETTINGS.currencies) as Currency[]
const LOCALES = Object.keys(SETTINGS.locales) as NumberLocale[]

export interface SettingsPageProps {
  /** Opens the list of keyboard shortcuts. */
  onShortcuts: () => void
}

/** Settings. Each change applies at once: there is nothing to save. */
export function SettingsPage({ onShortcuts }: SettingsPageProps) {
  const { state, dispatch, clock, me } = useApp()
  const [system, setSystem] = useState(currentSystem)
  const [palette, setPalette] = useState(currentPalette)
  const [resetting, setResetting] = useState(false)
  const words = SETTINGS
  const { settings } = state
  const { preferences } = settings
  const sample = makeFormat(preferences).value(1_250_000 * makeFormat(preferences).rate, 'money')

  return (
    <>
      <SettingsFrame title={words.title} description={words.description}>
        <SettingsRow.Group title={words.look}>
          <SettingsRow
            label={words.mode}
            description={words.modeHelp}
            control={<ModeSwitch label={words.mode} messages={words.modes} />}
          />
          <SettingsRow
            label={words.system}
            description={words.systemHelp}
            control={
              <Select
                options={[...SYSTEMS]}
                value={system}
                onChange={(next) => {
                  if (next === null) return
                  setSystem(next)
                  void choosePairing(next, palette)
                }}
              />
            }
          />
          <SettingsRow
            label={words.palette}
            description={words.paletteHelp}
            control={
              <Select
                options={[...PALETTES]}
                value={palette}
                onChange={(next) => {
                  if (next === null) return
                  setPalette(next)
                  void choosePairing(system, next)
                }}
              />
            }
          />
          <SettingsRow
            label={words.density}
            description={words.densityHelp}
            control={
              <Select
                options={DENSITIES.map((value) => ({ value, label: words.densities[value] }))}
                value={settings.density}
                onChange={(value) => {
                  if (value !== null)
                    dispatch({ type: 'settings', patch: { density: value as Density } })
                }}
              />
            }
          />
        </SettingsRow.Group>
        <SettingsRow.Group title={words.numbers}>
          <SettingsRow
            label={words.weekStart}
            description={words.weekStartHelp}
            control={
              <SegmentedControl
                label={words.weekStart}
                options={([1, 0, 6] as const).map((day) => ({
                  value: String(day),
                  label: words.weekStarts[day],
                }))}
                value={String(preferences.weekStart)}
                onChange={(value) =>
                  dispatch({
                    type: 'preferences',
                    patch: { weekStart: Number(value) as WeekStart },
                  })
                }
              />
            }
          />
          <SettingsRow
            label={words.currency}
            description={words.currencyHelp}
            control={
              <Select
                options={CURRENCIES.map((value) => ({
                  value,
                  label: `${value} · ${words.currencies[value]}`,
                }))}
                value={preferences.currency}
                onChange={(value) => {
                  if (value !== null)
                    dispatch({ type: 'preferences', patch: { currency: value as Currency } })
                }}
              />
            }
          />
          <SettingsRow
            label={words.locale}
            description={words.localeHelp(sample)}
            control={
              <Select
                options={LOCALES.map((value) => ({ value, label: words.locales[value] }))}
                value={preferences.locale}
                onChange={(value) => {
                  if (value !== null)
                    dispatch({ type: 'preferences', patch: { locale: value as NumberLocale } })
                }}
              />
            }
          />
          <SettingsRow
            label={words.zone}
            description={words.zoneHelp}
            control={
              <Select
                options={ZONES.map((zone) => ({ value: zone.key, label: zone.label }))}
                value={preferences.zone}
                onChange={(value) => {
                  if (value !== null) dispatch({ type: 'preferences', patch: { zone: value } })
                }}
              />
            }
          />
        </SettingsRow.Group>
        <SettingsRow.Group title={words.demo}>
          <SettingsRow
            label={words.load}
            description={words.loadHelp}
            control={
              <SegmentedControl
                label={words.load}
                options={LOADS.map((value) => ({ value, label: words.loads[value] }))}
                value={settings.load}
                onChange={(value) =>
                  dispatch({ type: 'settings', patch: { load: value as LoadSpeed } })
                }
              />
            }
          />
          <SettingsRow
            label={words.shortcuts}
            description={words.shortcutsHelp}
            control={
              <Button
                variant="outline"
                tone="neutral"
                icon="key"
                label={words.shortcuts}
                onClick={onShortcuts}
              />
            }
          />
          <SettingsRow
            label={words.reset}
            description={words.resetHelp}
            control={
              <Button
                variant="outline"
                tone="danger"
                icon="refresh"
                label={words.resetAction}
                onClick={() => setResetting(true)}
              />
            }
          />
        </SettingsRow.Group>
        <SettingsRow.Group title={words.account}>
          <SettingsRow
            label={words.signedInAs}
            description={me.title}
            control={
              <Inline gap={2} align="center">
                <Avatar name={me.name} size="sm" />
                <Text>{me.name}</Text>
              </Inline>
            }
          />
          <SettingsRow
            label={words.signOut}
            description={words.signOutHelp}
            control={
              <Button
                variant="outline"
                tone="neutral"
                icon="signout"
                label={words.signOut}
                onClick={() => {
                  dispatch({ type: 'signOut' })
                  toast({ title: SHELL.signedOut })
                  navigate(paths.signIn)
                }}
              />
            }
          />
        </SettingsRow.Group>
      </SettingsFrame>
      <ConfirmDialog
        open={resetting}
        onOpenChange={setResetting}
        tone="danger"
        title={words.resetTitle}
        description={words.resetBody}
        confirmLabel={words.resetConfirm}
        cancelLabel={words.cancel}
        onConfirm={() => {
          dispatch({ type: 'reset', at: clock.now() })
          setResetting(false)
          toast.success(words.resetDone)
        }}
      />
    </>
  )
}
