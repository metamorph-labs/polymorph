import { useEffect, useState } from 'react'

import { setDensityDefault } from '@polymorph/engine/runtime'
import {
  Button,
  ConfirmDialog,
  CopyButton,
  InlineEdit,
  ModeSwitch,
  SegmentedControl,
  Select,
  SettingsPage as SettingsLayout,
  SettingsRow,
  Switch,
  toast,
} from '@polymorph/react-ui'

import type { AccountId, AfterArchive, Preferences } from '../data/types'
import { navigate, paths } from '../router'
import { useMail } from '../state/store'
import { chooseTheme, currentTheme, THEMES } from '../theme'
import { SETTINGS } from '../words/settings'
import { SettingsNav } from './SettingsNav'

/**
 * General settings: the person's name and addresses, the look of the app, how mail behaves, the
 * demo's reset and the way out. Each change applies as it is made, so there is nothing to save.
 */

const ACCOUNTS: readonly AccountId[] = ['work', 'personal']
const UNDO_SECONDS: readonly Preferences['undoSeconds'][] = [5, 10, 20]
const AFTER_ARCHIVE: readonly AfterArchive[] = ['next', 'previous', 'list']
const DENSITIES: readonly Preferences['density'][] = [
  'compact',
  'standard',
  'comfortable',
  'system',
]

const isUndoSeconds = (value: number): value is Preferences['undoSeconds'] =>
  UNDO_SECONDS.includes(value as Preferences['undoSeconds'])

export function SettingsPage() {
  const { state, dispatch, reset } = useMail()
  const words = SETTINGS.general
  const [theme, setTheme] = useState(currentTheme)
  const [resetting, setResetting] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const preferences = state.preferences
  const density = preferences?.density ?? 'system'

  // The stored preference is what the document wears, including after a reset puts it back.
  useEffect(() => {
    setDensityDefault(density === 'system' ? null : density)
  }, [density])

  if (preferences === null || state.persona === null) return null
  const persona = state.persona
  const change = (patch: Partial<Preferences>) => dispatch({ type: 'preferences', patch })

  return (
    <SettingsLayout title={words.title} description={words.description}>
      <SettingsNav section="general" />

      <SettingsRow.Group title={words.profile}>
        <SettingsRow
          label={words.name}
          description={words.nameHelp}
          control={
            <InlineEdit
              label={words.name}
              value={preferences.name}
              required
              maxLength={80}
              messages={{ edit: words.edit, save: words.save, cancel: words.cancel }}
              onCommit={(name) => {
                change({ name: name.trim() })
                toast.success(words.renamed)
              }}
            />
          }
        />
        {ACCOUNTS.map((id) => {
          const account = persona.accounts[id]
          return (
            <SettingsRow
              key={id}
              label={words.address(account.label)}
              description={account.email}
              control={
                <CopyButton
                  size="sm"
                  value={account.email}
                  label={words.copy(account.label)}
                  copiedLabel={words.copied}
                />
              }
            />
          )
        })}
      </SettingsRow.Group>

      <SettingsRow.Group title={words.appearance}>
        <SettingsRow
          label={words.theme}
          description={words.themeHelp}
          control={
            <Select
              size="sm"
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
              messages={words.modes}
              order={['system', 'light', 'dark']}
            />
          }
        />
        <SettingsRow
          label={words.density}
          description={words.densityHelp}
          control={
            <SegmentedControl
              size="sm"
              label={words.density}
              value={density}
              onChange={(next) => change({ density: next as Preferences['density'] })}
              options={DENSITIES.map((value) => ({ value, label: words.densities[value] }))}
            />
          }
        />
      </SettingsRow.Group>

      <SettingsRow.Group title={words.mail}>
        <SettingsRow
          label={words.undo}
          description={words.undoHelp}
          control={
            <Select
              size="sm"
              value={String(preferences.undoSeconds)}
              onChange={(next) => {
                const seconds = Number(next)
                if (isUndoSeconds(seconds)) change({ undoSeconds: seconds })
              }}
              options={UNDO_SECONDS.map((seconds) => ({
                value: String(seconds),
                label: words.seconds(seconds),
              }))}
            />
          }
        />
        <SettingsRow
          label={words.markRead}
          description={words.markReadHelp}
          control={
            <Switch
              checked={preferences.markReadOnOpen}
              onCheckedChange={(markReadOnOpen) => change({ markReadOnOpen })}
            />
          }
        />
        <SettingsRow
          label={words.afterArchive}
          description={words.afterArchiveHelp}
          control={
            <Select
              size="sm"
              value={preferences.afterArchive}
              onChange={(next) => {
                if (next !== null) change({ afterArchive: next as AfterArchive })
              }}
              options={AFTER_ARCHIVE.map((value) => ({
                value,
                label: words.afterOptions[value],
              }))}
            />
          }
        />
        <SettingsRow
          label={words.liveReplies}
          description={words.liveRepliesHelp}
          control={
            <Switch
              checked={preferences.liveReplies}
              onCheckedChange={(liveReplies) => change({ liveReplies })}
            />
          }
        />
      </SettingsRow.Group>

      <SettingsRow.Group title={words.demo}>
        <SettingsRow
          label={words.reset}
          description={words.resetHelp}
          control={
            <Button
              variant="outline"
              tone="danger"
              size="sm"
              icon="refresh"
              label={words.resetAction}
              onClick={() => setResetting(true)}
            />
          }
        />
      </SettingsRow.Group>

      <SettingsRow.Group title={words.session}>
        <SettingsRow
          label={words.signedInAs(preferences.name)}
          description={words.signOutHelp}
          control={
            <Button
              variant="outline"
              tone="danger"
              size="sm"
              icon="signout"
              label={words.signOut}
              onClick={() => setSigningOut(true)}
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
          reset()
          toast.success(words.resetDone)
        }}
      />
      <ConfirmDialog
        open={signingOut}
        onOpenChange={setSigningOut}
        title={words.signOutTitle}
        description={words.signOutBody}
        confirmLabel={words.signOut}
        cancelLabel={words.stay}
        tone="danger"
        onConfirm={() => {
          dispatch({ type: 'signOut' })
          navigate(paths.signIn)
        }}
      />
    </SettingsLayout>
  )
}
