/**
 * What `virtual:polymorph/theme` exports, for the render tests. The theme plugin compiles the real
 * module in a build. The test project resolves the virtual module to this file, and a test
 * installs a real pairing with `installTestTheme`.
 */
export const catalogue = {
  systems: { pastel: 'amethyst', plain: 'neutral', flint: 'cobalt', press: 'carmine' },
  palettes: ['amethyst', 'neutral', 'cobalt', 'carmine'],
  modes: { pastel: 'system', plain: 'system', flint: 'system', press: 'system' },
} as const satisfies {
  systems: Record<string, string>
  palettes: string[]
  modes: Record<string, 'light' | 'dark' | 'system'>
}

export const defaultSystem = 'pastel'

export function ensurePairing(_system: string, _palette: string): Promise<void> {
  return Promise.resolve()
}
