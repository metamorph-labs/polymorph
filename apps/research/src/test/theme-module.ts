/**
 * What `virtual:polymorph/theme` exports, for the render tests. The theme plugin compiles the real
 * module in a build. The test project resolves the virtual module to this file, and a test
 * installs a real pairing with `installTestTheme`.
 */
export const catalogue = {
  systems: { pebble: 'azure', journal: 'umber', plain: 'neutral', press: 'carmine' },
  palettes: ['azure', 'umber', 'neutral', 'carmine'],
  modes: { pebble: 'system', journal: 'system', plain: 'system', press: 'system' },
} as const satisfies {
  systems: Record<string, string>
  palettes: string[]
  modes: Record<string, 'light' | 'dark' | 'system'>
}

export const defaultSystem = 'pebble'

export function ensurePairing(_system: string, _palette: string): Promise<void> {
  return Promise.resolve()
}
