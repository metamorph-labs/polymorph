/**
 * Outbound's settings: the person's name, the theme and mode, the notification switches, the currency and the way out.
 *
 * Emitted from a screen spec (`polymorph-screen/1`). Composition and bindings only:
 * this file holds no state, computes nothing, and expresses no style — the
 * container that renders it owns all three.
 */

import {
  Button,
  ConfirmDialog,
  InlineEdit,
  ModeSwitch,
  Select,
  SettingsPage,
  SettingsRow,
  Switch,
} from '@polymorph/react-ui'
import type { Words } from '../../data/types'
import type { ExtraWords } from '../../words'

export interface SettingsViewProps {
  /** The screen's words, from the data file. */
  words: Words['settings']
  /** The words the data file does not hold. */
  extra: ExtraWords['settings']
  title: string
  name: string
  onRename: (value: string) => void
  theme: string | null
  themeOptions: { value: string; label: string }[]
  onThemeChange: (value: string | null) => void
  modeMessages: { system: string; light: string; dark: string }
  notifyDelays: boolean
  onNotifyDelays: (next: boolean) => void
  notifyReminders: boolean
  onNotifyReminders: (next: boolean) => void
  notifyOffers: boolean
  onNotifyOffers: (next: boolean) => void
  currency: string | null
  currencyOptions: { value: string; label: string }[]
  onCurrencyChange: (value: string | null) => void
  signOutOpen: boolean
  onSignOutOpenChange: (open: boolean) => void
  onAskSignOut: () => void
  onSignOut: () => void
}

export function SettingsView({
  words,
  extra,
  title,
  name,
  onRename,
  theme,
  themeOptions,
  onThemeChange,
  modeMessages,
  notifyDelays,
  onNotifyDelays,
  notifyReminders,
  onNotifyReminders,
  notifyOffers,
  onNotifyOffers,
  currency,
  currencyOptions,
  onCurrencyChange,
  signOutOpen,
  onSignOutOpenChange,
  onAskSignOut,
  onSignOut,
}: SettingsViewProps) {
  return (
    <SettingsPage title={title}>
      <SettingsRow.Group title={words.profile}>
        <SettingsRow
          label={words.nameLabel}
          control={<InlineEdit label={words.nameLabel} value={name} required onCommit={onRename} />}
        />
      </SettingsRow.Group>
      <SettingsRow.Group title={words.appearance}>
        <SettingsRow
          label={words.pairingLabel}
          description={extra.themeHelp}
          control={<Select options={themeOptions} value={theme} onChange={onThemeChange} />}
        />
        <SettingsRow
          label={words.modeLabel}
          control={
            <ModeSwitch
              size="sm"
              label={words.modeLabel}
              messages={modeMessages}
              order={['system', 'light', 'dark']}
            />
          }
        />
      </SettingsRow.Group>
      <SettingsRow.Group title={words.notifications}>
        <SettingsRow
          label={words.notifyDelays}
          control={<Switch checked={notifyDelays} onCheckedChange={onNotifyDelays} />}
        />
        <SettingsRow
          label={words.notifyReminders}
          control={<Switch checked={notifyReminders} onCheckedChange={onNotifyReminders} />}
        />
        <SettingsRow
          label={words.notifyOffers}
          control={<Switch checked={notifyOffers} onCheckedChange={onNotifyOffers} />}
        />
      </SettingsRow.Group>
      <SettingsRow.Group title={extra.account}>
        <SettingsRow
          label={words.currencyLabel}
          description={extra.currencyHelp}
          control={
            <Select options={currencyOptions} value={currency} onChange={onCurrencyChange} />
          }
        />
        <SettingsRow
          label={words.signOut}
          control={
            <Button
              variant="outline"
              tone="danger"
              label={words.signOut}
              onClick={onAskSignOut}
              icon="signout"
            />
          }
        />
      </SettingsRow.Group>
      <ConfirmDialog
        title={words.signOutTitle}
        description={extra.signOutBody}
        confirmLabel={words.signOutAction}
        cancelLabel={words.stayAction}
        tone="danger"
        open={signOutOpen}
        onOpenChange={onSignOutOpenChange}
        onConfirm={onSignOut}
      />
    </SettingsPage>
  )
}
