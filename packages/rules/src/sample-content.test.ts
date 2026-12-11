import { describe, expect, it } from 'vitest'

import { isBuildOutput, isSampleContent } from './sample-content'

describe('sample content', () => {
  it.each([
    'apps/sales/src/state/seed.ts',
    'apps/mail/src/data/messages.ts',
    'platforms/ios/Examples/Plumbline/Resources/data.json',
    'platforms/ios/Examples/Tidemark/Sources/TidemarkKit/Resources/seed.json',
    'platforms/android/examples/sorrel/app/src/main/assets/seed.json',
    'platforms/android/examples/brindle/seed.mjs',
    'platforms/ios/Examples/Cairn/art.mjs',
    'packages/rules/fixtures/vue/Unlawful.vue',
    'packages/spec/fixtures/ticket.json',
  ])('%s is sample content', (path) => {
    expect(isSampleContent(path)).toBe(true)
  })

  it.each([
    'apps/sales/src/screens/DealsPage.tsx',
    'packages/react-ui/src/data/List.states.tsx',
    'packages/react-ui/src/data/List.tsx',
    'platforms/ios/Examples/Plumbline/Sources/PlumblineApp/DealsScreen.swift',
    'docs/rules.md',
    'packages/theme/src/seed.ts',
  ])('%s is prose the laws read', (path) => {
    expect(isSampleContent(path)).toBe(false)
  })
})

describe('build output', () => {
  it.each([
    'platforms/ios/Examples/Plumbline/.build/arm64-apple-macosx/debug/description.json',
    'platforms/ios/.swiftpm/xcode/package.xcworkspace/contents.xcworkspacedata',
    'platforms/ios/Examples/Cairn/DerivedData/Logs/build.json',
    'platforms/android/examples/tidemark/.gradle/9.0/checksums.json',
    'platforms/android/examples/tidemark/.kotlin/sessions/a.json',
    'platforms/android/ui/build/reports/tests/index.js',
    'packages/engine/dist/index.js',
  ])('%s is build output', (path) => {
    expect(isBuildOutput(path)).toBe(true)
  })

  it.each(['packages/cli/src/build/plan.ts', 'platforms/ios/Sources/PolymorphUI/List.swift'])(
    '%s is source',
    (path) => {
      expect(isBuildOutput(path)).toBe(false)
    },
  )
})
