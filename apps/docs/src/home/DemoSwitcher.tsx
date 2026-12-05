import { systemPrefersDark } from '@polymorph/theme'
import {
  Badge,
  Button,
  Card,
  FormField,
  Inline,
  Link,
  Popover,
  SegmentedControl,
  Select,
  Stack,
  Text,
} from '@polymorph/react-ui'
import { useState } from 'react'
import { DESIGNED_SYSTEMS } from 'virtual:polymorph-docs/counts'

import { DemoFrame } from '../harness/DemoFrame'
import { findSystem, PALETTES } from '../themes'
import { DEMOS, type Demo } from './demos'

/**
 * The demo applications behind one dropdown: a choice for each app, named by what the product is
 * for, and under it the app, what a person does in it, and the system and palette it wears.
 * Every app is built from the same members, so they differ only by what each app's theme
 * decides.
 *
 * Where the demos are served beside the site (`pnpm site`, or `pnpm site --dev-demos` for a
 * development server), the app runs in the card, over its picture, and a link opens it at full
 * size. Beside the choice of app is a button that opens the app's system, palette and mode,
 * as each app's own top bar has, so a reader sees one product take another look. Where the demos are not served, the card shows the picture and the
 * names of the system and palette the app opens in.
 *
 * A look is chosen from outside the app, and the app is another document. Each app keeps its
 * theme choice in the browser's store under its own name (`storage` in its `theme.config.ts`),
 * and reads it before it paints. So a choice here writes those keys and loads the app again,
 * and the link to the app opens it in the look that was chosen.
 *
 * The choices say the kind of product, because a reader looks for the one closest to their own,
 * and a demo's made-up name tells them nothing. One app shows at a time, so the page keeps its
 * length however many apps there are.
 */

const OPTIONS = DEMOS.map((demo) => ({ value: demo.app, label: demo.kind }))

/** Whether the demos are served beside the site, at `/demos/<app>/`. */
const BUILT = (import.meta.env.VITE_DEMOS as string | undefined) === 'built'

type Mode = 'light' | 'dark'

interface Look {
  system: string
  palette: string
  mode: Mode
}

const SYSTEM_OPTIONS = DESIGNED_SYSTEMS.map((name) => ({ value: name, label: name }))
const PALETTE_OPTIONS = PALETTES.map((palette) => ({ value: palette.name, label: palette.name }))
const MODES = [
  { value: 'light', label: 'Light', icon: 'mode-light' },
  { value: 'dark', label: 'Dark', icon: 'mode-dark' },
] as const

/** The mode a system opens in for someone who has not chosen one: its own, or the device's. */
function homeMode(system: string): Mode {
  const mode = findSystem(system).defaultMode
  if (mode === 'system') return systemPrefersDark() ? 'dark' : 'light'
  return mode
}

/** The keys an app's theme runtime keeps its choice under, by the app's storage name. */
const keyOf = (app: string, part: keyof Look) => `${app}:pm-${part}`

function stored(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

/** The look an app is in: what a reader chose for it before, else what it opens in. */
function lookOf(demo: Demo): Look {
  const system = stored(keyOf(demo.app, 'system'))
  const palette = stored(keyOf(demo.app, 'palette'))
  const mode = stored(keyOf(demo.app, 'mode'))
  const worn = system !== null && DESIGNED_SYSTEMS.includes(system) ? system : demo.system
  return {
    system: worn,
    palette:
      palette !== null && PALETTES.some((each) => each.name === palette)
        ? palette
        : worn === demo.system
          ? demo.palette
          : findSystem(worn).defaultPalette,
    mode: mode === 'light' || mode === 'dark' ? mode : homeMode(worn),
  }
}

/** Keeps a look where the app reads it. A store that refuses leaves the app in its own look. */
function keep(app: string, look: Look): void {
  try {
    for (const part of ['system', 'palette', 'mode'] as const) {
      window.localStorage.setItem(keyOf(app, part), look[part])
    }
  } catch {
    // The choice still shows in the controls, and the app keeps the look it has.
  }
}

export function DemoSwitcher() {
  const [app, setApp] = useState(DEMOS[0]?.app)
  // The looks chosen in this visit, by app. An app with none here reads its own.
  const [looks, setLooks] = useState<Record<string, Look>>({})
  const demo = DEMOS.find((entry) => entry.app === app)
  if (!demo) return null
  const address = BUILT ? `/demos/${demo.app}/` : null
  const look = looks[demo.app] ?? (BUILT ? lookOf(demo) : null)
  const wear = (next: Look) => {
    keep(demo.app, next)
    setLooks((all) => ({ ...all, [demo.app]: next }))
  }
  return (
    <Stack gap={4}>
      <Inline gap={3} align="center" wrap>
        <Select
          aria-label="Kind of app"
          options={OPTIONS}
          value={demo.app}
          onChange={(next) => {
            if (next !== null) setApp(next)
          }}
        />
        {look === null ? null : (
          // The apps' own top bars offer the look the same way: an icon button and its panel.
          <Popover
            align="start"
            label={`${demo.name}’s look`}
            trigger={
              <Button
                variant="ghost"
                tone="neutral"
                iconOnly
                icon="mode-light"
                label={`Change ${demo.name}’s look`}
              />
            }
          >
            <Stack gap={4}>
              {demo.oneLook === true ? null : (
                <>
                  <FormField label="System">
                    <Select
                      options={SYSTEM_OPTIONS}
                      value={look.system}
                      onChange={(next) => {
                        // A system brings its own palette and mode, as it does for a whole
                        // product.
                        if (next !== null) {
                          wear({
                            system: next,
                            palette: findSystem(next).defaultPalette,
                            mode: homeMode(next),
                          })
                        }
                      }}
                    />
                  </FormField>
                  <FormField label="Palette">
                    <Select
                      options={PALETTE_OPTIONS}
                      value={look.palette}
                      onChange={(next) => {
                        if (next !== null) wear({ ...look, palette: next })
                      }}
                    />
                  </FormField>
                </>
              )}
              <SegmentedControl
                label="Light or dark"
                options={[...MODES]}
                value={look.mode}
                onChange={(next) => {
                  wear({ ...look, mode: next as Mode })
                }}
              />
            </Stack>
          </Popover>
        )}
      </Inline>
      <Card
        as="article"
        media={
          // Keyed by the app, so a choice starts again from that app's picture.
          <DemoFrame
            key={demo.app}
            name={demo.name}
            src={address}
            image={demo.image}
            alt={demo.alt}
            look={look === null ? '' : `${look.system} ${look.palette} ${look.mode}`}
          />
        }
      >
        <Inline gap={4} justify="between" align="center" wrap>
          <Stack gap={1}>
            <Text>
              <strong>{demo.kind}</strong>
            </Text>
            <Text tone="secondary">{demo.purpose}</Text>
          </Stack>
          {address === null ? (
            <Inline gap={2}>
              <Badge variant="outline">{demo.system}</Badge>
              <Badge variant="outline">{demo.palette}</Badge>
            </Inline>
          ) : (
            <Link href={address} external variant="button" buttonVariant="outline">
              {`Open ${demo.name}`}
            </Link>
          )}
        </Inline>
      </Card>
    </Stack>
  )
}
