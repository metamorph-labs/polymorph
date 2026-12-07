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
import { useEffect, useReducer, useState } from 'react'
import { DESIGNED_SYSTEMS } from 'virtual:polymorph-docs/counts'

import { DemoFrame } from '../harness/DemoFrame'
import { ensurePairing, findSystem, PALETTES } from '../themes'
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
 * and the link to the app opens it in the look that was chosen. The panel shows what those keys
 * hold, read again when the app writes them from its own Appearance panel, so the panel and the
 * app never show two looks.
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

/**
 * The systems an app's panel offers: the designed ones, and the app's own first where it opens in
 * a house system that is not one of them, as Plumbline opens in `harbor`.
 */
const systemOptions = (demo: Demo) =>
  DESIGNED_SYSTEMS.includes(demo.system)
    ? SYSTEM_OPTIONS
    : [{ value: demo.system, label: demo.system }, ...SYSTEM_OPTIONS]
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

/**
 * The mode an app's picture shows: its system's own mode, or light for a system that follows the
 * device, because the pictures were taken on a light device.
 */
const pictureMode = (demo: Demo): Mode =>
  findSystem(demo.system).defaultMode === 'dark' ? 'dark' : 'light'

/** Whether an app's picture shows the look it will open in. */
const pictures = (demo: Demo, look: Look): boolean =>
  look.system === demo.system && look.palette === demo.palette && look.mode === pictureMode(demo)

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
  const worn =
    system !== null && systemOptions(demo).some((each) => each.value === system)
      ? system
      : demo.system
  return {
    system: worn,
    palette:
      palette !== null && PALETTES.some((each) => each.name === palette)
        ? palette
        : worn === demo.system
          ? demo.palette
          : findSystem(worn).defaultPalette,
    // The app's own panel can store `system`, the device's mode, which the panel here shows as
    // the mode it is now.
    mode:
      mode === 'light' || mode === 'dark'
        ? mode
        : mode === 'system'
          ? systemPrefersDark()
            ? 'dark'
            : 'light'
          : homeMode(worn),
  }
}

/** Keeps a look where the app reads it. A store that refuses leaves the app in its own look. */
function keep(app: string, look: Look): void {
  try {
    for (const part of ['system', 'palette', 'mode'] as const) {
      window.localStorage.setItem(keyOf(app, part), look[part])
    }
  } catch {
    // The panel reads the store, so it goes on showing the look the app keeps.
  }
}

/**
 * Draws again when another document of the site, such as the app in the frame, writes the store.
 * A document's own writes send it no `storage` event, so a choice made here draws through `asked`.
 */
function useStoreChanges(): void {
  const [, redraw] = useReducer((count: number) => count + 1, 0)
  useEffect(() => {
    window.addEventListener('storage', redraw)
    return () => window.removeEventListener('storage', redraw)
  }, [])
}

export function DemoSwitcher() {
  const [app, setApp] = useState(DEMOS[0]?.app)
  // How many looks a reader has asked for here, by app. Each one loads that app again.
  const [asked, setAsked] = useState<Record<string, number>>({})
  useStoreChanges()
  const demo = DEMOS.find((entry) => entry.app === app)
  if (!demo) return null
  const address = BUILT ? `/demos/${demo.app}/` : null
  const look = BUILT ? lookOf(demo) : null
  // The frame is a scope of the app's look, so that pairing's tokens must be on the page.
  if (look !== null) ensurePairing(look.system, look.palette)
  const wear = (next: Look) => {
    keep(demo.app, next)
    setAsked((all) => ({ ...all, [demo.app]: (all[demo.app] ?? 0) + 1 }))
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
                icon="droplet"
                label={`Change ${demo.name}’s look`}
              />
            }
          >
            <Stack gap={4}>
              {demo.oneLook === true ? null : (
                <>
                  <FormField label="System">
                    <Select
                      options={systemOptions(demo)}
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
            asked={asked[demo.app] ?? 0}
            look={look}
            pictured={look === null || pictures(demo, look)}
          />
        }
      >
        <Inline gap={4} justify="between" align="center" wrap>
          <Stack gap={1}>
            <Text>
              <strong id={`demo-kind-${demo.app}`}>{demo.kind}</strong>
            </Text>
            <Text tone="secondary">{demo.purpose}</Text>
          </Stack>
          {address === null ? (
            <Inline gap={2}>
              <Badge variant="outline">{demo.system}</Badge>
              <Badge variant="outline">{demo.palette}</Badge>
            </Inline>
          ) : (
            // The words are short because the card names the app beside them, and the name is
            // the link's description, so a screen reader hears which app opens.
            <Link
              href={address}
              external
              variant="button"
              buttonVariant="outline"
              aria-describedby={`demo-kind-${demo.app}`}
            >
              Open
            </Link>
          )}
        </Inline>
      </Card>
    </Stack>
  )
}
