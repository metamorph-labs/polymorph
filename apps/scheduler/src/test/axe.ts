import axe from 'axe-core'
import { expect } from 'vitest'

/**
 * Runs axe over the page as it is drawn and fails on any violation, naming each rule and the
 * elements it found.
 */
export async function expectAccessible(): Promise<void> {
  const results = await axe.run(document.body, {
    // The test page has no `<html lang>`, `<title>` or landmark around the test's own root, which
    // the app's `index.html` provides. Contrast is held by the theme's own laws, and axe misreads
    // it on a page under a scrim or part-way through an entrance. `label-title-only` does not
    // count `aria-labelledby` as a label, so it fails every field that FormField names that way
    // and also describes: a PhoneInput under a label with a description.
    rules: {
      'label-title-only': { enabled: false },
      'color-contrast': { enabled: false },
      region: { enabled: false },
      'page-has-heading-one': { enabled: false },
      'landmark-one-main': { enabled: false },
    },
  })
  const found = results.violations.map(
    (violation) =>
      `${violation.id}: ${violation.help}\n${violation.nodes.map((node) => `  ${node.target.join(' ')}`).join('\n')}`,
  )
  expect(found).toEqual([])
}
