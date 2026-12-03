import { useState } from 'react'

import {
  Button,
  Collapsible,
  ConfirmDialog,
  DescriptionList,
  InlineEdit,
  Kbd,
  ModeSwitch,
  SegmentedControl,
  Select,
  SettingsPage as SettingsFrame,
  SettingsRow,
  Switch,
  Text,
  toast,
} from '@polymorph/react-ui'

import type { ClockZone, Density, WindowId } from '../data/types'
import { WINDOWS } from '../logic/metrics'
import { navigate, paths } from '../router'
import { useApp } from '../state/store'
import { choosePairing, currentPalette, currentSystem, PALETTES, SYSTEMS } from '../theme'
import { SETTINGS, WINDOW_LABEL, WORDS } from '../words'

const DENSITIES: readonly Density[] = ['system', 'compact', 'standard', 'comfortable']
const MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

/** Settings. Each change applies at once: there is nothing to save. */
export function SettingsPage() {
  const { state, dispatch, clock, me } = useApp()
  const [system, setSystem] = useState(currentSystem)
  const [palette, setPalette] = useState(currentPalette)
  const [signingOut, setSigningOut] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [nameError, setNameError] = useState<string | undefined>(undefined)
  const words = SETTINGS
  const { settings } = state
  const set = (patch: Partial<typeof settings>) => dispatch({ type: 'settings', patch })

  return (
    <>
      <SettingsFrame title={words.title} description={words.description}>
        <SettingsRow.Group title={words.account.title}>
          <SettingsRow
            label={words.account.name}
            description={words.account.nameHelp}
            control={
              <InlineEdit
                label={words.account.nameLabel}
                value={me?.name ?? ''}
                required
                maxLength={40}
                error={nameError}
                onCommit={(name) => {
                  if (name.trim() === '') {
                    setNameError(words.account.nameError)
                    return
                  }
                  setNameError(undefined)
                  dispatch({ type: 'rename', name })
                  toast.success(words.account.renamed)
                }}
              />
            }
          />
          <SettingsRow
            label={words.account.signOut}
            description={words.account.signOutHelp}
            control={
              <Button
                variant="outline"
                tone="neutral"
                icon="signout"
                label={words.account.signOut}
                onClick={() => setSigningOut(true)}
              />
            }
          />
        </SettingsRow.Group>
        <SettingsRow.Group title={words.look.title}>
          <SettingsRow
            label={words.look.system}
            description={words.look.systemHelp}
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
            label={words.look.palette}
            description={words.look.paletteHelp}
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
            label={words.look.mode}
            description={words.look.modeHelp}
            control={<ModeSwitch label={words.look.modeLabel} messages={words.look.modes} />}
          />
          <SettingsRow
            label={words.look.density}
            description={words.look.densityHelp}
            control={
              <Select
                options={DENSITIES.map((value) => ({ value, label: words.look.densities[value] }))}
                value={settings.density}
                onChange={(value) => {
                  if (value !== null) set({ density: value as Density })
                }}
              />
            }
          />
        </SettingsRow.Group>
        <SettingsRow.Group title={words.console.title}>
          <SettingsRow
            label={words.console.clock}
            description={words.console.clockHelp}
            control={
              <SegmentedControl
                label={words.console.clock}
                options={[
                  { value: 'utc', label: words.console.clocks.utc },
                  { value: 'local', label: words.console.clocks.local },
                ]}
                value={settings.clock}
                onChange={(value) => set({ clock: value as ClockZone })}
              />
            }
          />
          <SettingsRow
            label={words.console.window}
            description={words.console.windowHelp}
            control={
              <Select
                options={WINDOWS.map(({ id }) => ({ value: id, label: WINDOW_LABEL[id] }))}
                value={settings.window}
                onChange={(value) => {
                  if (value !== null) set({ window: value as WindowId })
                }}
              />
            }
          />
          <SettingsRow
            label={words.console.wrap}
            description={words.console.wrapHelp}
            control={
              <Switch checked={settings.wrapLogs} onCheckedChange={(on) => set({ wrapLogs: on })} />
            }
          />
          <SettingsRow
            label={words.console.live}
            description={words.console.liveHelp}
            control={
              <Switch
                checked={state.live}
                onCheckedChange={(on) => dispatch({ type: 'live', on })}
              />
            }
          />
        </SettingsRow.Group>
        <SettingsRow.Group title={words.notify.title}>
          <SettingsRow
            label={words.notify.deploys}
            description={words.notify.deploysHelp}
            control={
              <Switch
                checked={settings.notifyDeploys}
                onCheckedChange={(on) => set({ notifyDeploys: on })}
              />
            }
          />
          <SettingsRow
            label={words.notify.incidents}
            description={words.notify.incidentsHelp}
            control={
              <Switch
                checked={settings.notifyIncidents}
                onCheckedChange={(on) => set({ notifyIncidents: on })}
              />
            }
          />
        </SettingsRow.Group>
        <Collapsible label={words.keys.title}>
          <DescriptionList
            items={[
              { term: words.keys.palette, detail: <Kbd>{MAC ? '⌘K' : 'Ctrl K'}</Kbd> },
              { term: words.keys.filter, detail: <Kbd>/</Kbd> },
              { term: words.keys.end, detail: <Kbd>End</Kbd> },
              { term: words.keys.escape, detail: <Kbd>Esc</Kbd> },
              { term: words.keys.tab, detail: <Kbd>Tab</Kbd> },
            ]}
          />
        </Collapsible>
        <SettingsRow.Group title={words.data.title}>
          <SettingsRow
            label={words.data.reset}
            description={words.data.resetHelp}
            control={
              <Button
                variant="outline"
                tone="danger"
                label={words.data.resetAction}
                onClick={() => setResetting(true)}
              />
            }
          />
        </SettingsRow.Group>
        {me === undefined ? null : (
          <Text size="sm" tone="secondary">
            {me.title}
          </Text>
        )}
      </SettingsFrame>
      <ConfirmDialog
        open={signingOut}
        onOpenChange={setSigningOut}
        tone="accent"
        title={words.account.signOutTitle}
        description={words.account.signOutBody}
        confirmLabel={words.account.signOut}
        cancelLabel={WORDS.common.cancel}
        onConfirm={() => {
          setSigningOut(false)
          dispatch({ type: 'signOut', at: clock.now() })
          navigate(paths.signIn)
        }}
      />
      <ConfirmDialog
        open={resetting}
        onOpenChange={setResetting}
        tone="danger"
        title={words.data.resetTitle}
        description={words.data.resetBody}
        confirmLabel={words.data.resetConfirm}
        cancelLabel={WORDS.common.cancel}
        onConfirm={() => {
          setResetting(false)
          dispatch({ type: 'reset', at: clock.now() })
          toast.success(words.data.resetDone)
        }}
      />
    </>
  )
}
