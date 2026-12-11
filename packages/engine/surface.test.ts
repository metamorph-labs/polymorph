import { resolve } from 'node:path'

import ts from 'typescript'
import { beforeAll, describe, expect, it } from 'vitest'

/**
 * The engine's root names each theme export it publishes.
 *
 * `@polymorph/engine` bundles `@polymorph/theme`, which is not published, and its root re-exports
 * the theme by name, in two lists in `src/index.ts`: the names a consumer is meant to use, and the
 * theme engine's own workings, which an earlier release made public by re-exporting the whole
 * package and which stay public, marked deprecated, until a major release removes them. A name
 * the theme package adds is then not part of the engine's published surface until someone lists
 * it, and the list of workings only shrinks.
 *
 * The law reads the source: the index's export declarations for the lists and their tags, and
 * TypeScript's resolved exports of the index for what actually reaches the root, so a star
 * re-export of a module that itself re-exports the theme is caught as well.
 */

const PACKAGE = import.meta.dirname
const INDEX = resolve(PACKAGE, 'src/index.ts')
const THEME_SOURCE = resolve(PACKAGE, '../theme/src')

/** Where a consumer-facing theme name, or a new one, is listed. */
const LISTS = 'the two theme lists in packages/engine/src/index.ts'

/**
 * The theme engine's workings that the root still exports, as the second list holds them. A
 * name leaves this list when a major release stops exporting it. A name never joins it: a
 * theme name that is not for consumers is not exported at all.
 */
const WORKINGS = [
  'ADMISSION_EXEMPTIONS',
  'ALPHA_NUDGE_STEP',
  'apcaLc',
  'auditGlassPairings',
  'auditGradientPairings',
  'auditPairings',
  'auditResolvedTheme',
  'axesSchema',
  'axisDivergence',
  'buildRoleMap',
  'CHART_ANCHORS',
  'CHART_CHROMA_FLOOR',
  'CHART_CVD_FLOOR',
  'CHART_CVD_TARGET',
  'CHART_DIVERGING_ARM_COUNT',
  'CHART_DIVERGING_ARM_LADDER',
  'CHART_DIVERGING_HUES',
  'CHART_L_STEP',
  'CHART_LIGHTNESS_BAND',
  'CHART_MARK_MIN_RATIO',
  'CHART_NORMAL_TARGET',
  'CHART_ROTATION_ANCHOR',
  'CHART_SEQ_CHROMA',
  'CHART_SEQ_LADDER',
  'CHART_SEQ_MIN_DELTA_L',
  'CHART_SEQ_STEP_COUNT',
  'CHART_SLOT_COUNT',
  'CHART_WHEEL_STEPS',
  'chartAllPairsCap',
  'chartCvdDeltaE',
  'chartDeltaE',
  'chartRotation',
  'chartSeriesCap',
  'ChartSlotDerivation',
  'CHROMA_BUDGET_PEAK',
  'CHROMA_CURVE',
  'chromaBudgetSchema',
  'colorStrategySchema',
  'composite',
  'contrast',
  'contrastDirection',
  'contrastTemperamentSchema',
  'CONTROL_HEIGHT_PX',
  'DELINEATION_MIN_DELTA_L',
  'deltaL',
  'DENSITY_MULTIPLIER',
  'densitySchema',
  'depthSchema',
  'deriveChartDivergingArms',
  'deriveChartSequential',
  'deriveChartSlots',
  'deriveFontStacks',
  'deriveNonColorTokens',
  'deriveTexture',
  'deriveTextureSpec',
  'DISPLAY_RATIO_FLOOR',
  'EXIT_RATIO',
  'focusPx',
  'fontFallbackClass',
  'fontFamiliesSchema',
  'fontSpecSchema',
  'gamutMap',
  'generateAllRamps',
  'generateNeutralRamp',
  'generateRamp',
  'generateRamps',
  'GEOMETRY_RADII',
  'geometrySchema',
  'GLASS_BACKGROUNDS',
  'GLASS_SURFACE_MIX',
  'GlassPairingResult',
  'GRADIENT_ANGLE',
  'GRADIENT_ANGLE_DEG',
  'GRADIENT_BASE',
  'GradientPairingResult',
  'gradientPairingId',
  'gradientStopPin',
  'hasGradient',
  'hasTexture',
  'HEADING_WEIGHT_RANGE',
  'hueSchema',
  'INSET_ASSIGNMENT_DEFAULT',
  'isAchromaticBudget',
  'isBoundary',
  'isDelineation',
  'isExemptFromContrast',
  'isFocus',
  'KOTLIN_PACKAGE',
  'LC_FLOORS',
  'LIGHTNESS_LADDER',
  'MAX_NUDGE',
  'measurePairing',
  'measurePairingFully',
  'minSizeForWeight',
  'modePinsSchema',
  'MOTION_SCALE',
  'motionTemperamentSchema',
  'narrowSpaceStep',
  'NEUTRAL_CHROMA_CURVE',
  'neutralHueOf',
  'neutralTintSchema',
  'NUDGE_STEP',
  'ornamentSchema',
  'pairingId',
  'pairingMeasure',
  'PairingResult',
  'pairingPasses',
  'pairingsInvolving',
  'pinnedColor',
  'pinsSchema',
  'RADIUS_ASSIGNMENT_DEFAULT',
  'Ramp',
  'RAMP_LENGTH',
  'RAMP_NAMES',
  'RAMP_SEMANTICS',
  'RAMP_STEPS',
  'RampName',
  'Ramps',
  'RampStep',
  'resolveChart',
  'resolveColors',
  'resolveGradients',
  'resolveMaterialSurface',
  'resolveModeChart',
  'resolveModeColors',
  'resolveModeGradients',
  'RoleMap',
  'RoleSource',
  'seedsSchema',
  'SHADOW_ASSIGNMENT_DEFAULT',
  'shiftStep',
  'SOLID_LADDER',
  'SPACE_LADDER_PX',
  'springSchema',
  'STATUS_CHROMA_HARMONY',
  'STATUS_HUES',
  'StepRef',
  'SURFACE_TINT_CHROMA',
  'SWIFT_CATALOGUE_FILE',
  'SWIFT_GENERATOR',
  'swiftFileName',
  'swiftThemeName',
  'TEMPERAMENT_FOCUS_WIDTH',
  'textPairingMeasure',
  'TEXTURE_MAX_DELTA_L',
  'toChannels',
  'toCssColor',
  'Translucent',
  'TYPE_BASE_PX',
  'TYPE_ENTRY_FLOOR_PX',
  'TYPE_RATIO',
  'typePersonalitySchema',
  'typeSizePx',
  'typeStyleSchema',
  'wcagRatio',
]

interface Listed {
  readonly name: string
  readonly deprecated: boolean
}

/** Each name the index re-exports from the theme package, and each star re-export of it. */
function readLists(): { listed: Listed[]; stars: string[] } {
  const source = ts.createSourceFile(
    INDEX,
    ts.sys.readFile(INDEX) ?? '',
    ts.ScriptTarget.ES2022,
    true,
  )
  const listed: Listed[] = []
  const stars: string[] = []
  for (const statement of source.statements) {
    if (!ts.isExportDeclaration(statement) || statement.moduleSpecifier === undefined) continue
    if (!ts.isStringLiteral(statement.moduleSpecifier)) continue
    const from = statement.moduleSpecifier.text
    if (from !== '@polymorph/theme' && !from.startsWith('@polymorph/theme/')) continue
    const clause = statement.exportClause
    if (clause === undefined || !ts.isNamedExports(clause)) {
      stars.push(statement.getText(source))
      continue
    }
    for (const specifier of clause.elements) {
      listed.push({
        name: specifier.name.text,
        deprecated: ts.getJSDocTags(specifier).some((tag) => tag.tagName.text === 'deprecated'),
      })
    }
  }
  return { listed, stars }
}

/** Every name the engine's root exports whose declaration is in the theme package. */
function themeNamesReachingTheRoot(): string[] {
  const config = ts.getParsedCommandLineOfConfigFile(
    resolve(PACKAGE, 'tsconfig.json'),
    { noEmit: true, incremental: false },
    { ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => undefined },
  )
  if (!config) throw new Error('packages/engine/tsconfig.json does not parse')
  const program = ts.createProgram([INDEX], { ...config.options, incremental: false })
  const checker = program.getTypeChecker()
  const file = program.getSourceFile(INDEX)
  const module_ = file && checker.getSymbolAtLocation(file)
  if (!module_) throw new Error('packages/engine/src/index.ts has no module symbol')
  return checker
    .getExportsOfModule(module_)
    .filter((symbol) => {
      const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
      return (target.declarations ?? []).some((declaration) =>
        resolve(declaration.getSourceFile().fileName).startsWith(THEME_SOURCE),
      )
    })
    .map((symbol) => symbol.name)
    .sort()
}

let lists: ReturnType<typeof readLists>
let reaching: string[]

beforeAll(() => {
  lists = readLists()
  reaching = themeNamesReachingTheRoot()
}, 120_000)

describe('the engine’s root and the theme package', () => {
  it('names each theme export it publishes, with no star re-export', () => {
    expect(lists.stars, `list each name in ${LISTS}`).toEqual([])
    expect(lists.listed.length).toBeGreaterThan(0)
  })

  it('publishes exactly the theme names its lists name', () => {
    const named = lists.listed.map(({ name }) => name).sort()
    const unlisted = reaching.filter((name) => !named.includes(name))
    expect(
      unlisted,
      `a theme name reaches @polymorph/engine without being listed: add it to ${LISTS}, or stop exporting it`,
    ).toEqual([])
    expect(reaching).toEqual(named)
  })

  it('marks the theme engine’s workings deprecated, and only those', () => {
    const deprecated = lists.listed.filter((entry) => entry.deprecated).map(({ name }) => name)
    const joined = deprecated.filter((name) => !WORKINGS.includes(name))
    expect(
      joined,
      'a name joined the workings list: a theme name that is not for consumers is not exported at all',
    ).toEqual([])
    const unmarked = lists.listed
      .filter((entry) => !entry.deprecated && WORKINGS.includes(entry.name))
      .map(({ name }) => name)
    expect(
      unmarked,
      `a workings name lost its deprecation: move it back to the second of ${LISTS}, or drop it from WORKINGS in a major release`,
    ).toEqual([])
  })

  it('keeps every workings name it still exports in the pinned list, which only shrinks', () => {
    const exported = new Set(lists.listed.map(({ name }) => name))
    const gone = WORKINGS.filter((name) => !exported.has(name))
    expect(
      gone,
      'a workings name is no longer exported: that is a major release; drop it from WORKINGS with the changeset',
    ).toEqual([])
    expect([...WORKINGS].sort()).toEqual([...new Set(WORKINGS)].sort())
  })
})
