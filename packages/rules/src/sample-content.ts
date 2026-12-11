/**
 * Sample content: the files that hold a demo product's made-up data, and the files a test reads
 * as its input.
 *
 * A law that reads the repository's own prose reads these files as data. A deal whose name
 * ends in a numbered phase in a seed is a product's sample record, and a fixture written to be
 * unlawful is a test's input. Neither is a sentence this repository says about itself.
 *
 * Paths are relative to the repository root, with forward slashes.
 */
export const SAMPLE_CONTENT: readonly RegExp[] = [
  // A web demo app's seed and sample records.
  /^apps\/[^/]+\/src\/data\//,
  /^apps\/[^/]+\/src\/(?:.+\/)?seed[^/]*$/,
  // A native example app's bundled data, and the scripts that write its seed and artwork.
  /^platforms\/ios\/Examples\/[^/]+\/(?:.+\/)?Resources\//,
  /^platforms\/android\/examples\/[^/]+\/(?:.+\/)?src\/main\/(?:resources|assets)\//,
  /^platforms\/(?:ios\/Examples|android\/examples)\/(?:.+\/)?(?:seed|art)[^/]*\.(?:mjs|json)$/,
  // A test's input files.
  /(?:^|\/)fixtures\//,
]

/** Whether a repository-relative path holds sample content. */
export const isSampleContent = (path: string): boolean =>
  SAMPLE_CONTENT.some((pattern) => pattern.test(path))

/**
 * Build output and tool state that a native or web build writes inside the tree. No lint,
 * formatter or law reads these: the repository does not write them and cannot fix them.
 * The same names are listed in `eslint.config.ts` and `.prettierignore`, and
 * `ignored-paths.test.ts` holds the two tools to this list.
 */
export const BUILD_OUTPUT_DIRECTORIES: readonly string[] = [
  'node_modules',
  'dist',
  'coverage',
  '.vite',
  // SwiftPM and Xcode.
  '.build',
  '.swiftpm',
  'DerivedData',
  // Gradle and the Kotlin compiler.
  '.gradle',
  '.kotlin',
]

/** Whether a repository-relative path is inside a build output directory. */
export const isBuildOutput = (path: string): boolean => {
  const parts = path.split('/')
  if (parts.some((part) => BUILD_OUTPUT_DIRECTORIES.includes(part))) return true
  // Gradle names its output `build`, a name a web package may use for a source folder.
  return /^platforms\/.*(?:^|\/)build\//.test(path)
}
