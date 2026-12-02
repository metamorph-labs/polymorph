import { type ComponentStates } from '@polymorph/react'
import { AvatarButton } from '../controls/AvatarButton'
import { Button } from '../controls/Button'
import { Checkbox } from '../controls/Checkbox'
import { CopyButton } from '../controls/CopyButton'
import { Link } from '../controls/Link'
import { ProviderButton } from '../controls/ProviderButton'
import { Select } from '../controls/Select'
import { SplitButton } from '../controls/SplitButton'
import { Switch } from '../controls/Switch'
import { Stack } from '../layout/Stack'
import { SettingsRow } from './SettingsRow'

/** States fixture, from `design/components/settings-row.md`'s States table. */

const THEMES = [
  { value: 'pastel', label: 'pastel' },
  { value: 'terminal', label: 'terminal' },
]

export const states: ComponentStates = {
  component: 'SettingsRow',

  entries: [
    {
      name: 'a group of three, one control each',
      render: () => (
        <SettingsRow.Group title="Notifications">
          <SettingsRow
            label="Daily digest"
            description="One summary each morning instead of a notification per reply."
            control={<Switch defaultChecked />}
          />
          <SettingsRow
            label="Theme"
            description="Palette, type and shape, as one decision."
            control={<Select options={THEMES} defaultValue="pastel" />}
          />
          <SettingsRow
            label="Export your data"
            description="A zip of every ticket you can see, emailed to you."
            control={<Button variant="outline" tone="neutral" size="sm" label="Request export" />}
          />
        </SettingsRow.Group>
      ),
    },
    {
      // A control that shows its own words keeps them as its name, and the row's label describes
      // it; an icon-only Button shows none, so the row's label names it.
      name: 'controls that show their own words, and an icon-only Button',
      render: () => (
        <SettingsRow.Group title="Account">
          <SettingsRow
            label="Signed in as Ada Lovelace"
            control={<Button variant="outline" tone="neutral" size="sm" label="Sign out" />}
          />
          <SettingsRow
            label="Billing"
            description="Invoices and the card on file."
            control={
              <Link
                variant="button"
                buttonVariant="outline"
                tone="neutral"
                size="sm"
                href="#billing"
              >
                Manage billing
              </Link>
            }
          />
          <SettingsRow label="Weekly summary" control={<Checkbox label="Email it to me" />} />
          <SettingsRow label="Desktop alerts" control={<Switch label="While I am away" />} />
          <SettingsRow
            label="Display name"
            control={
              <Button variant="ghost" tone="neutral" size="sm" iconOnly icon="edit" label="Edit" />
            }
          />
        </SettingsRow.Group>
      ),
    },
    {
      // A Button preset carries a required name of its own, drawn or shown in its name tip, and
      // keeps it; the row's label describes it.
      name: 'Button presets, which keep their own names',
      render: () => (
        <SettingsRow.Group title="Account">
          <SettingsRow
            label="Connected accounts"
            description="Sign in without a password."
            control={<ProviderButton provider="google" size="sm" label="Connect Google" />}
          />
          <SettingsRow
            label="Your data"
            description="A file of every ticket you can see."
            control={
              <SplitButton
                variant="outline"
                tone="neutral"
                size="sm"
                label="Export as CSV"
                menuLabel="More export formats"
                entries={[{ label: 'Export as JSON', onSelect: () => {} }]}
              />
            }
          />
          <SettingsRow
            label="Workspace ID"
            control={
              <CopyButton
                size="sm"
                value="ws_4f9a2c"
                label="Copy workspace ID"
                copiedLabel="Copied"
              />
            }
          />
          <SettingsRow
            label="Profile picture"
            control={<AvatarButton size="sm" name="Ada Lovelace" label="Change picture" />}
          />
        </SettingsRow.Group>
      ),
    },
    {
      name: 'a row that needs no explanation',
      render: () => (
        <SettingsRow.Group title="Appearance">
          <SettingsRow label="Reduce motion" control={<Switch />} />
        </SettingsRow.Group>
      ),
    },
    {
      name: 'two groups, which is what a settings page looks like',
      render: () => (
        <Stack gap={6}>
          <SettingsRow.Group title="Notifications">
            <SettingsRow label="Daily digest" control={<Switch defaultChecked />} />
            <SettingsRow label="Mentions" control={<Switch />} />
          </SettingsRow.Group>
          <SettingsRow.Group title="Appearance">
            <SettingsRow
              label="Theme"
              description="Applies everywhere, immediately."
              control={<Select options={THEMES} defaultValue="terminal" />}
            />
          </SettingsRow.Group>
        </Stack>
      ),
    },
  ],

  requiredSelectors: [],
}
