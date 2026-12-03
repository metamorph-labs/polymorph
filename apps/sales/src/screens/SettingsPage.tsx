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

import { quarterName, quarterOf } from '../logic/period'
import { navigate, paths } from '../router'
import { seedState } from '../state/seed'
import type { Density, LoadSpeed } from '../state/state'
import { useApp } from '../state/store'
import { choosePalette, chooseTheme, PALETTES, THEMES, useTheme } from '../theme'
import { COMMON, MONTHS, SETTINGS, SHELL } from '../words'

const DENSITIES: readonly Density[] = ['system', 'compact', 'standard', 'comfortable']
const LOADS: readonly LoadSpeed[] = ['off', 'normal', 'slow']
/** The months a fiscal year may begin in: the starts of the calendar quarters, and February. */
const FISCAL_STARTS: readonly number[] = [0, 1, 3, 6, 9]
const STALLED: readonly number[] = [7, 14, 21, 30]

export interface SettingsPageProps {
  /** Opens the list of keyboard shortcuts. */
  onShortcuts: () => void
}

/** Settings. Each change applies at once: there is nothing to save. */
export function SettingsPage({ onShortcuts }: SettingsPageProps) {
  const { state, dispatch, clock, me, today } = useApp()
  const { system, palette } = useTheme()
  const [resetting, setResetting] = useState(false)
  const words = SETTINGS
  const { settings } = state
  const named = quarterName(quarterOf(today, settings.fiscalStart), settings.fiscalStart)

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
                options={[...THEMES]}
                value={system}
                onChange={(next) => {
                  if (next !== null) void chooseTheme(next)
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
                  if (next !== null) void choosePalette(next)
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
        <SettingsRow.Group title={words.selling}>
          <SettingsRow
            label={words.fiscal}
            description={words.fiscalHelp(
              COMMON.quarter(named.quarter, named.year, settings.fiscalStart !== 0),
            )}
            control={
              <Select
                options={FISCAL_STARTS.map((month) => ({
                  value: String(month),
                  label: MONTHS[month] ?? '',
                }))}
                value={String(settings.fiscalStart)}
                onChange={(value) => {
                  if (value !== null)
                    dispatch({ type: 'settings', patch: { fiscalStart: Number(value) } })
                }}
              />
            }
          />
          <SettingsRow
            label={words.stalled}
            description={words.stalledHelp}
            control={
              <Select
                options={STALLED.map((days) => ({
                  value: String(days),
                  label: words.stalledDays(days),
                }))}
                value={String(settings.stalledDays)}
                onChange={(value) => {
                  if (value !== null)
                    dispatch({ type: 'settings', patch: { stalledDays: Number(value) } })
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
        cancelLabel={COMMON.cancel}
        onConfirm={() => {
          dispatch({ type: 'reset', state: seedState(clock.now()) })
          setResetting(false)
          toast.success(words.resetDone)
        }}
      />
    </>
  )
}
