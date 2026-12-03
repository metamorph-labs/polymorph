import { Button, FormField, ModeSwitch, Popover, Select, Stack } from '@polymorph/react-ui'

import { choosePalette, chooseTheme, PALETTES, THEMES, useTheme } from './theme'

export interface ThemeSwitchWords {
  /** The button's name and the panel's. */
  label: string
  system: string
  palette: string
  mode: string
  modes: { light: string; dark: string; system: string }
}

export interface ThemeSwitchProps {
  words: ThemeSwitchWords
  /** The button's size, the one the top bar's other icon buttons have. */
  size?: 'sm' | 'md'
  /** Called with a system a person chose here, for an app that also keeps it elsewhere. */
  onTheme?: (system: string) => void
}

/**
 * The top bar's look switch: an icon button that opens the design system, the palette and the
 * mode. It reads and writes the same state as Settings, so each shows the other's change.
 */
export function ThemeSwitch({ words, size = 'md', onTheme }: ThemeSwitchProps) {
  const { system, palette } = useTheme()
  return (
    <Popover
      align="end"
      label={words.label}
      trigger={
        <Button
          variant="ghost"
          tone="neutral"
          size={size}
          iconOnly
          icon="mode-light"
          label={words.label}
        />
      }
    >
      <Stack gap={4}>
        <FormField label={words.system}>
          <Select
            options={[...THEMES]}
            value={system}
            onChange={(next) => {
              if (next === null) return
              onTheme?.(next)
              void chooseTheme(next)
            }}
          />
        </FormField>
        <FormField label={words.palette}>
          <Select
            options={[...PALETTES]}
            value={palette}
            onChange={(next) => {
              if (next !== null) void choosePalette(next)
            }}
          />
        </FormField>
        <ModeSwitch label={words.mode} messages={words.modes} />
      </Stack>
    </Popover>
  )
}
