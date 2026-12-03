import { useState } from 'react'

import {
  Button,
  ConfirmDialog,
  InlineEdit,
  ModeSwitch,
  SegmentedControl,
  Select,
  SettingsPage as SettingsLayout,
  SettingsRow,
  Switch,
  Text,
  toast,
} from '@polymorph/react-ui'

import { localToday } from '../data/dates'
import { buildData } from '../data/seed'
import { useUi } from '../shell/ui'
import {
  PER_PAGE,
  START_PAGES,
  type Density,
  type PerPage,
  type Prefs,
  type StartPage,
} from '../state/reduce'
import { useApp } from '../state/store'
import { chooseTheme, currentTheme, THEMES } from '../theme'
import { WORDS } from '../words'

const DENSITIES: Density[] = ['compact', 'standard', 'comfortable']

/** The person's own choices: how Cairn looks, where it opens, and what it tells them. */
export function SettingsPage() {
  const app = useApp()
  const ui = useUi()
  const { state, dispatch, me } = app
  const words = WORDS.settings
  const { prefs } = state
  const [theme, setTheme] = useState(currentTheme)
  const [resetting, setResetting] = useState(false)
  const set = (patch: Partial<Prefs>) => dispatch({ type: 'pref', prefs: patch })

  return (
    <SettingsLayout title={words.title} description={words.description}>
      <SettingsRow.Group title={words.profile}>
        <SettingsRow
          label={words.name}
          control={
            <InlineEdit
              label={words.nameLabel}
              value={me.name}
              required
              maxLength={40}
              onCommit={(name) => {
                const trimmed = name.trim()
                if (trimmed === '' || trimmed === me.name) return
                dispatch({ type: 'rename', name: trimmed })
                toast.success(WORDS.said.renamed)
              }}
            />
          }
        />
        <SettingsRow label={words.role} control={<Text size="sm">{me.role}</Text>} />
        <SettingsRow label={words.email} control={<Text size="sm">{me.email}</Text>} />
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
      <SettingsRow.Group title={words.preferences}>
        <SettingsRow
          label={words.startPage}
          description={words.startPageHelp}
          control={
            <Select
              options={START_PAGES.map((page) => ({ value: page, label: words.startPages[page] }))}
              value={prefs.startPage}
              onChange={(page) =>
                page === null ? undefined : set({ startPage: page as StartPage })
              }
            />
          }
        />
        <SettingsRow
          label={words.perPage}
          description={words.perPageHelp}
          control={
            <SegmentedControl
              label={words.perPage}
              size="sm"
              options={PER_PAGE.map((count) => ({ value: String(count), label: String(count) }))}
              value={String(prefs.perPage)}
              onChange={(value) => set({ perPage: Number(value) as PerPage })}
            />
          }
        />
        <SettingsRow
          label={words.shortcuts}
          description={words.shortcutsHelp}
          control={
            <Switch checked={prefs.shortcuts} onCheckedChange={(shortcuts) => set({ shortcuts })} />
          }
        />
        <SettingsRow
          label={WORDS.shortcuts.title}
          control={
            <Button
              variant="outline"
              tone="neutral"
              label={words.seeShortcuts}
              onClick={ui.shortcuts}
            />
          }
        />
      </SettingsRow.Group>
      <SettingsRow.Group title={words.notifications}>
        <SettingsRow
          label={words.notifyAssigned}
          control={
            <Switch
              checked={prefs.notifyAssigned}
              onCheckedChange={(notifyAssigned) => set({ notifyAssigned })}
            />
          }
        />
        <SettingsRow
          label={words.notifyMentions}
          control={
            <Switch
              checked={prefs.notifyMentions}
              onCheckedChange={(notifyMentions) => set({ notifyMentions })}
            />
          }
        />
        <SettingsRow
          label={words.notifyStatus}
          control={
            <Switch
              checked={prefs.notifyStatus}
              onCheckedChange={(notifyStatus) => set({ notifyStatus })}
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
      <ConfirmDialog
        open={resetting}
        onOpenChange={setResetting}
        title={words.resetTitle}
        description={words.resetBody}
        confirmLabel={words.resetConfirm}
        cancelLabel={words.resetCancel}
        tone="danger"
        onConfirm={() => {
          dispatch({ type: 'reset', data: buildData(localToday()) })
          toast.success(WORDS.said.reset)
        }}
      />
    </SettingsLayout>
  )
}
