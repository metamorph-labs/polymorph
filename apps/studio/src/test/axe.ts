import axe from 'axe-core'

/**
 * The serious and critical faults axe finds in what a test drew. Contrast is left to the theme's
 * law (`packages/theme/src/laws.test.ts`), which measures every pairing in both modes.
 */
export async function faults(container: HTMLElement): Promise<string[]> {
  const result = await axe.run(container, {
    resultTypes: ['violations'],
    rules: { 'color-contrast': { enabled: false } },
  })
  return result.violations
    .filter(({ impact }) => impact === 'serious' || impact === 'critical')
    .map(({ id }) => id)
}
