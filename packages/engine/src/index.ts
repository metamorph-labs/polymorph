/**
 * `@polymorph/engine`: the part of the system a consumer installs, on any web
 * framework.
 *
 * The engine contains the code that makes decisions. Components contain the code
 * that renders, and the consumer owns them. The engine is the theme engine and
 * its tokens, the framework-free conventions every component is written against,
 * the icon roles, the motion engine and the build-time theme compiler. It is
 * versioned, upgraded by semver, and never edited by a consumer. It contains no
 * framework. The React parts (`Icon`, `BrandMark`, the motion presence
 * components, the hooks and the conventions typed with React's element types)
 * are in `@polymorph/react`, which re-exports this package whole, so a React
 * member imports one package.
 *
 * Framework-free is not DOM-free. The theme runtime (re-exported here, and on its
 * own as `@polymorph/engine/runtime`), the test helpers (`@polymorph/engine/testing`)
 * and the motion engine's environment reader and animator touch the document by
 * design. They touch it only when called, so every entry still imports in plain
 * Node.
 *
 * Three things are intentionally not in this file.
 *
 * **The helpers one member family needs** are subpaths: the QR encoder
 * (`@polymorph/engine/qr`), the chart marks' paths over `d3-shape`
 * (`@polymorph/engine/charts`), the Markdown parser
 * (`@polymorph/engine/markdown`), the rich-text document
 * (`@polymorph/engine/rich-text`) and the rich-text editor over ProseMirror
 * (`@polymorph/engine/rich-text-editor`). An application that imports the root
 * for its theme does not load them. Each foundation re-exports them, so a member
 * reaches them where it reaches the rest of the engine.
 *
 * **The motion engine** is a subpath (`@polymorph/engine/motion`), not a root
 * export. Its containment law (`docs/motion.md`) makes it visible to component
 * internals only. Exporting `resolveBinding` here would give it to application
 * code, which the law forbids, because motion choreography belongs to component
 * state and not to screens.
 *
 * **The shared CSS conventions** (the focus ring, the state-feedback
 * transitions, the visually-hidden helper) are not here either. A CSS Modules
 * `composes … from` cannot resolve a bare package specifier (postcss reports
 * "the returned path from the fileResolve option must be absolute"), so those
 * files cannot live in the engine. They also should not: a focus ring is a
 * system-tuned visual choice, and visual choices belong to the consumer. They
 * ship in `@polymorph/recipes` (`src/conventions/`), beside the recipes that
 * compose them.
 */

/*
 * The theme engine (`@polymorph/theme`, which the engine bundles), by name: the runtime, the
 * functions that compose, admit, resolve and emit a pairing, the documents' types and schemas,
 * the closed sets of axes, roles, modes, steps and platforms, the token helpers and the example
 * pairings. A name the theme package adds is public only once it is listed here.
 * `packages/engine/surface.test.ts` holds this list and the one below.
 */
export {
  ACCENT_ROLES,
  ACCENT_SOLID_ROLES,
  admissionWarnings,
  admitTheme,
  appendThemeCSS,
  auditChartPalette,
  auditCoherence,
  AXIS_NAMES,
  AXIS_VALUES,
  axisFlagName,
  BACKGROUND_ROLES,
  BODY_TEXT_MIN_SIZE_PX,
  BORDER_ROLES,
  BOUNDARY_ROLES,
  CHART_DIVERGING_ARM_STEPS,
  CHART_DIVERGING_SIDES,
  CHART_ROLES,
  CHART_SEQ_STEPS,
  CHART_SLOTS,
  chartDivergingRole,
  chartSeqRole,
  chartSlotRole,
  CHROMA_BUDGETS,
  CODE_COLORS,
  CODE_SURFACES,
  CODE_TOKEN_KINDS,
  coherenceMessage,
  COLOR_ROLE_GROUPS,
  COLOR_ROLES,
  COLOR_STRATEGIES,
  componentExceptionSchema,
  composeTheme,
  CONTRAST_TEMPERAMENTS,
  ContrastLawError,
  cssVar,
  cssVarName,
  DATA_ATTRS,
  DENSITIES,
  DEPTHS,
  DISPLAY_STEPS,
  DURATION_ROLES,
  EASING_ROLES,
  emitDart,
  emitDartFiles,
  emitKotlin,
  emitKotlinFiles,
  emitSwift,
  emitSwiftFiles,
  emitThemeCSS,
  emitThemesCSS,
  emitTokenDocument,
  emitTokenDocumentJSON,
  EXAMPLE_PALETTES,
  EXAMPLE_SYSTEMS,
  EXAMPLE_THEMES,
  exampleInkPalette,
  exampleInkTheme,
  exampleJadePalette,
  exampleQuietSystem,
  exampleQuietTheme,
  exampleStarkSystem,
  exampleStarkTheme,
  exampleVioletPalette,
  EXPOSED_AXES,
  FALLBACK_CLASSES,
  FIELD_FOCUS_STYLES,
  FOCUS_MIN_DELTA_L,
  FOCUS_MIN_RATIO,
  FOCUS_PLACES,
  FONT_ROLES,
  fontPackage,
  fontSlot,
  GEOMETRIES,
  getMode,
  getModePreference,
  getPalette,
  getSystem,
  GLOW_STEPS,
  GRADIENT_PINS,
  GRADIENT_ROLES,
  GRADIENT_STOP_PINS,
  hasPairingCSS,
  HEADING_TEXT_STEPS,
  hydrateMode,
  hydrateTheme,
  ICON_SIZES,
  INSET_ASSIGNMENT_CLASSES,
  INSET_NARROW_CLASSES,
  installThemeCSS,
  isColorRole,
  LAWFUL_GRADIENT_PAIRINGS,
  LAWFUL_PAIRINGS,
  MAX_NEUTRAL_TINT,
  MEMBER_ATTR,
  MODE_PREFERENCES,
  modePreferenceSchema,
  MODES,
  modeSchema,
  MORE_CONTRAST_QUERY,
  moreContrastOf,
  MOTION_TEMPERAMENTS,
  nativeName,
  nativePairingNames,
  NON_TEXT_MIN_RATIO,
  NUMERIC_ALIGNS,
  oklchOf,
  ORNAMENTS,
  pairId,
  PAIRING_EXEMPTIONS,
  paletteJsonSchema,
  paletteNameSchema,
  paletteSchema,
  parsePalette,
  parseSystem,
  PIN_ROLES,
  PLATFORM_FLOORS,
  PLATFORMS,
  PM_PREFIX,
  PREPAINT_SCRIPT,
  prepaintScript,
  prepaintScriptHash,
  RADIUS_ASSIGNMENT_CLASSES,
  RADIUS_STEPS,
  readMode,
  resolveTheme,
  SELECTION_ROLES,
  SERVER_MODE,
  setDensityDefault,
  setMode,
  setMotionTemperament,
  setPalette,
  setSystem,
  SHADOW_ASSIGNMENT_CLASSES,
  SHADOW_STEPS,
  SPACE_STEPS,
  SPRING_ROLES,
  STATUS_ROLES,
  STATUS_TONES,
  STATUS_VARIANTS,
  statusRole,
  STORAGE_KEYS,
  swiftMember,
  systemDocumentSchema,
  systemJsonSchema,
  systemNameSchema,
  systemOverridesSchema,
  systemPrefersDark,
  systemSchema,
  teardownTheme,
  TEXT_BEARING_BACKGROUNDS,
  TEXT_MIN_RATIO,
  TEXT_ROLES,
  TEXT_STEPS,
  TEXTURED_ORNAMENTS,
  THEME_KINDS,
  toHex,
  TOKEN_DOCUMENT_FORMAT,
  TOKEN_DOCUMENT_SCHEMA,
  tokenDocumentJsonSchema,
  TYPE_BASE_RANGE_PX,
  TYPE_PERSONALITIES,
  TYPE_STEP_FLOOR_PX,
  UNFILLED_HOVERS,
  CHIP_ON_FILLS,
  NAV_CURRENT_FILLS,
  OVERLINE_CASES,
  SHELL_RAILS,
  VISIBLE_NEUTRAL_TINT,
  watchMode,
} from '@polymorph/theme'
export type {
  AccentRole,
  Admission,
  AdmissionFault,
  AdmissionInput,
  AdmissionWarning,
  AdmittedFont,
  Axes,
  AxisName,
  BackgroundRole,
  BorderRole,
  ChartAdjacentPair,
  ChartAudit,
  ChartDivergingArmStep,
  ChartDivergingSide,
  ChartRole,
  ChartRoleValues,
  ChartSeqStep,
  ChartSlot,
  ChartSlotMeasurement,
  ChromaBudget,
  CodeTokenKind,
  CoherenceViolation,
  ColorRole,
  ColorRoleGroup,
  ColorRoleValues,
  ColorStrategy,
  ComponentException,
  ContrastTemperament,
  CubicBezier,
  Density,
  DensityScopedTokens,
  DensityTokens,
  Depth,
  DisplayStep,
  DisplayStyle,
  DocumentException,
  DurationRole,
  EasingRole,
  EmitThemeOptions,
  ExposedAxis,
  FallbackClass,
  FieldFocusStyle,
  FontFamilies,
  FontRole,
  FontSpec,
  Geometry,
  GlowStep,
  GradientPairing,
  GradientPin,
  GradientRole,
  GradientRoleValues,
  GradientStop,
  GradientValue,
  IconSize,
  InsetAssignmentClass,
  InsetNarrowClass,
  InstalledCatalogue,
  InvariantTokens,
  InverseTokens,
  LawfulAdmission,
  Mode,
  ModePins,
  ModePreference,
  ModeReading,
  ModeTokens,
  MotionTemperament,
  MotionTokens,
  MotionTokenSet,
  NativePairingNames,
  NonColorTokens,
  NumericAlign,
  NumericVariant,
  Oklch,
  OklchReading,
  Ornament,
  Pairing,
  PairingExemption,
  PairingMeasures,
  Palette,
  PinRole,
  Pins,
  Platform,
  PlatformFloor,
  PrepaintOptions,
  RadiusAssignmentClass,
  RadiusStep,
  RaisedToken,
  RefusedAdmission,
  ResolvedTheme,
  Rgb,
  Seeds,
  SelectionRole,
  ShadowAssignmentClass,
  ShadowLayerValue,
  ShadowStep,
  SpaceStep,
  Spring,
  SpringRole,
  StatusRole,
  StatusTone,
  StatusVariant,
  SwiftOptions,
  System,
  SystemOverrides,
  TextBearingBackground,
  TextRole,
  TextStep,
  TexturedOrnament,
  TextureSpec,
  Theme,
  ThemeKind,
  ThemeStyleOptions,
  TokenColor,
  TokenDensityRef,
  TokenDocument,
  TokenDocumentOptions,
  TokenEm,
  TokenFamilyRef,
  TokenFont,
  TokenGradient,
  TokenNumeric,
  TokenPx,
  TokenRefColor,
  TokenRefPx,
  TokenRefShadow,
  TokenRem,
  TokenShadow,
  TokenShadowLayer,
  TokenSpring,
  TokenTexture,
  TypePersonality,
  TypeStyle,
  UnfilledHover,
  ChipOnFill,
  NavCurrentFill,
  OverlineCase,
  ShellRail,
} from '@polymorph/theme'

/*
 * The theme engine's own workings: tuning constants, intermediate steps of the derivation, the
 * schemas of a document's parts and the native emitters' details. They are exported only because
 * an earlier release exported the whole theme package, and removing a published name is a
 * breaking change. Each is marked deprecated, which an editor shows, and the list only shrinks.
 */
export {
  /** @deprecated The theme engine's own working, not for use. */
  ADMISSION_EXEMPTIONS,
  /** @deprecated The theme engine's own working, not for use. */
  ALPHA_NUDGE_STEP,
  /** @deprecated The theme engine's own working, not for use. */
  apcaLc,
  /** @deprecated The theme engine's own working, not for use. */
  auditGlassPairings,
  /** @deprecated The theme engine's own working, not for use. */
  auditGradientPairings,
  /** @deprecated The theme engine's own working, not for use. */
  auditPairings,
  /** @deprecated The theme engine's own working, not for use. */
  auditResolvedTheme,
  /** @deprecated The theme engine's own working, not for use. */
  axesSchema,
  /** @deprecated The theme engine's own working, not for use. */
  axisDivergence,
  /** @deprecated The theme engine's own working, not for use. */
  buildRoleMap,
  /** @deprecated The theme engine's own working, not for use. */
  CHART_ANCHORS,
  /** @deprecated The theme engine's own working, not for use. */
  CHART_CHROMA_FLOOR,
  /** @deprecated The theme engine's own working, not for use. */
  CHART_CVD_FLOOR,
  /** @deprecated The theme engine's own working, not for use. */
  CHART_CVD_TARGET,
  /** @deprecated The theme engine's own working, not for use. */
  CHART_DIVERGING_ARM_COUNT,
  /** @deprecated The theme engine's own working, not for use. */
  CHART_DIVERGING_ARM_LADDER,
  /** @deprecated The theme engine's own working, not for use. */
  CHART_DIVERGING_HUES,
  /** @deprecated The theme engine's own working, not for use. */
  CHART_L_STEP,
  /** @deprecated The theme engine's own working, not for use. */
  CHART_LIGHTNESS_BAND,
  /** @deprecated The theme engine's own working, not for use. */
  CHART_MARK_MIN_RATIO,
  /** @deprecated The theme engine's own working, not for use. */
  CHART_NORMAL_TARGET,
  /** @deprecated The theme engine's own working, not for use. */
  CHART_ROTATION_ANCHOR,
  /** @deprecated The theme engine's own working, not for use. */
  CHART_SEQ_CHROMA,
  /** @deprecated The theme engine's own working, not for use. */
  CHART_SEQ_LADDER,
  /** @deprecated The theme engine's own working, not for use. */
  CHART_SEQ_MIN_DELTA_L,
  /** @deprecated The theme engine's own working, not for use. */
  CHART_SEQ_STEP_COUNT,
  /** @deprecated The theme engine's own working, not for use. */
  CHART_SLOT_COUNT,
  /** @deprecated The theme engine's own working, not for use. */
  CHART_WHEEL_STEPS,
  /** @deprecated The theme engine's own working, not for use. */
  chartAllPairsCap,
  /** @deprecated The theme engine's own working, not for use. */
  chartCvdDeltaE,
  /** @deprecated The theme engine's own working, not for use. */
  chartDeltaE,
  /** @deprecated The theme engine's own working, not for use. */
  chartRotation,
  /** @deprecated The theme engine's own working, not for use. */
  chartSeriesCap,
  /** @deprecated The theme engine's own working, not for use. */
  CHROMA_BUDGET_PEAK,
  /** @deprecated The theme engine's own working, not for use. */
  CHROMA_CURVE,
  /** @deprecated The theme engine's own working, not for use. */
  chromaBudgetSchema,
  /** @deprecated The theme engine's own working, not for use. */
  colorStrategySchema,
  /** @deprecated The theme engine's own working, not for use. */
  composite,
  /** @deprecated The theme engine's own working, not for use. */
  contrast,
  /** @deprecated The theme engine's own working, not for use. */
  contrastDirection,
  /** @deprecated The theme engine's own working, not for use. */
  contrastTemperamentSchema,
  /** @deprecated The theme engine's own working, not for use. */
  CONTROL_HEIGHT_PX,
  /** @deprecated The theme engine's own working, not for use. */
  DELINEATION_MIN_DELTA_L,
  /** @deprecated The theme engine's own working, not for use. */
  deltaL,
  /** @deprecated The theme engine's own working, not for use. */
  DENSITY_MULTIPLIER,
  /** @deprecated The theme engine's own working, not for use. */
  densitySchema,
  /** @deprecated The theme engine's own working, not for use. */
  depthSchema,
  /** @deprecated The theme engine's own working, not for use. */
  deriveChartDivergingArms,
  /** @deprecated The theme engine's own working, not for use. */
  deriveChartSequential,
  /** @deprecated The theme engine's own working, not for use. */
  deriveChartSlots,
  /** @deprecated The theme engine's own working, not for use. */
  deriveFontStacks,
  /** @deprecated The theme engine's own working, not for use. */
  deriveNonColorTokens,
  /** @deprecated The theme engine's own working, not for use. */
  deriveTexture,
  /** @deprecated The theme engine's own working, not for use. */
  deriveTextureSpec,
  /** @deprecated The theme engine's own working, not for use. */
  DISPLAY_RATIO_FLOOR,
  /** @deprecated The theme engine's own working, not for use. */
  EXIT_RATIO,
  /** @deprecated The theme engine's own working, not for use. */
  focusPx,
  /** @deprecated The theme engine's own working, not for use. */
  fontFallbackClass,
  /** @deprecated The theme engine's own working, not for use. */
  fontFamiliesSchema,
  /** @deprecated The theme engine's own working, not for use. */
  fontSpecSchema,
  /** @deprecated The theme engine's own working, not for use. */
  gamutMap,
  /** @deprecated The theme engine's own working, not for use. */
  generateAllRamps,
  /** @deprecated The theme engine's own working, not for use. */
  generateNeutralRamp,
  /** @deprecated The theme engine's own working, not for use. */
  generateRamp,
  /** @deprecated The theme engine's own working, not for use. */
  generateRamps,
  /** @deprecated The theme engine's own working, not for use. */
  GEOMETRY_RADII,
  /** @deprecated The theme engine's own working, not for use. */
  geometrySchema,
  /** @deprecated The theme engine's own working, not for use. */
  GLASS_BACKGROUNDS,
  /** @deprecated The theme engine's own working, not for use. */
  GLASS_SURFACE_MIX,
  /** @deprecated The theme engine's own working, not for use. */
  GRADIENT_ANGLE,
  /** @deprecated The theme engine's own working, not for use. */
  GRADIENT_ANGLE_DEG,
  /** @deprecated The theme engine's own working, not for use. */
  GRADIENT_BASE,
  /** @deprecated The theme engine's own working, not for use. */
  gradientPairingId,
  /** @deprecated The theme engine's own working, not for use. */
  gradientStopPin,
  /** @deprecated The theme engine's own working, not for use. */
  hasGradient,
  /** @deprecated The theme engine's own working, not for use. */
  hasTexture,
  /** @deprecated The theme engine's own working, not for use. */
  HEADING_WEIGHT_RANGE,
  /** @deprecated The theme engine's own working, not for use. */
  hueSchema,
  /** @deprecated The theme engine's own working, not for use. */
  INSET_ASSIGNMENT_DEFAULT,
  /** @deprecated The theme engine's own working, not for use. */
  isAchromaticBudget,
  /** @deprecated The theme engine's own working, not for use. */
  isBoundary,
  /** @deprecated The theme engine's own working, not for use. */
  isDelineation,
  /** @deprecated The theme engine's own working, not for use. */
  isExemptFromContrast,
  /** @deprecated The theme engine's own working, not for use. */
  isFocus,
  /** @deprecated The theme engine's own working, not for use. */
  KOTLIN_PACKAGE,
  /** @deprecated The theme engine's own working, not for use. */
  LC_FLOORS,
  /** @deprecated The theme engine's own working, not for use. */
  LIGHTNESS_LADDER,
  /** @deprecated The theme engine's own working, not for use. */
  MAX_NUDGE,
  /** @deprecated The theme engine's own working, not for use. */
  measurePairing,
  /** @deprecated The theme engine's own working, not for use. */
  measurePairingFully,
  /** @deprecated The theme engine's own working, not for use. */
  minSizeForWeight,
  /** @deprecated The theme engine's own working, not for use. */
  modePinsSchema,
  /** @deprecated The theme engine's own working, not for use. */
  MOTION_SCALE,
  /** @deprecated The theme engine's own working, not for use. */
  motionTemperamentSchema,
  /** @deprecated The theme engine's own working, not for use. */
  narrowSpaceStep,
  /** @deprecated The theme engine's own working, not for use. */
  NEUTRAL_CHROMA_CURVE,
  /** @deprecated The theme engine's own working, not for use. */
  neutralHueOf,
  /** @deprecated The theme engine's own working, not for use. */
  neutralTintSchema,
  /** @deprecated The theme engine's own working, not for use. */
  NUDGE_STEP,
  /** @deprecated The theme engine's own working, not for use. */
  ornamentSchema,
  /** @deprecated The theme engine's own working, not for use. */
  pairingId,
  /** @deprecated The theme engine's own working, not for use. */
  pairingMeasure,
  /** @deprecated The theme engine's own working, not for use. */
  pairingPasses,
  /** @deprecated The theme engine's own working, not for use. */
  pairingsInvolving,
  /** @deprecated The theme engine's own working, not for use. */
  pinnedColor,
  /** @deprecated The theme engine's own working, not for use. */
  pinsSchema,
  /** @deprecated The theme engine's own working, not for use. */
  RADIUS_ASSIGNMENT_DEFAULT,
  /** @deprecated The theme engine's own working, not for use. */
  RAMP_LENGTH,
  /** @deprecated The theme engine's own working, not for use. */
  RAMP_NAMES,
  /** @deprecated The theme engine's own working, not for use. */
  RAMP_SEMANTICS,
  /** @deprecated The theme engine's own working, not for use. */
  RAMP_STEPS,
  /** @deprecated The theme engine's own working, not for use. */
  resolveChart,
  /** @deprecated The theme engine's own working, not for use. */
  resolveColors,
  /** @deprecated The theme engine's own working, not for use. */
  resolveGradients,
  /** @deprecated The theme engine's own working, not for use. */
  resolveMaterialSurface,
  /** @deprecated The theme engine's own working, not for use. */
  resolveModeChart,
  /** @deprecated The theme engine's own working, not for use. */
  resolveModeColors,
  /** @deprecated The theme engine's own working, not for use. */
  resolveModeGradients,
  /** @deprecated The theme engine's own working, not for use. */
  seedsSchema,
  /** @deprecated The theme engine's own working, not for use. */
  SHADOW_ASSIGNMENT_DEFAULT,
  /** @deprecated The theme engine's own working, not for use. */
  shiftStep,
  /** @deprecated The theme engine's own working, not for use. */
  SOLID_LADDER,
  /** @deprecated The theme engine's own working, not for use. */
  SPACE_LADDER_PX,
  /** @deprecated The theme engine's own working, not for use. */
  springSchema,
  /** @deprecated The theme engine's own working, not for use. */
  STATUS_CHROMA_HARMONY,
  /** @deprecated The theme engine's own working, not for use. */
  STATUS_HUES,
  /** @deprecated The theme engine's own working, not for use. */
  SURFACE_TINT_CHROMA,
  /** @deprecated The theme engine's own working, not for use. */
  SWIFT_CATALOGUE_FILE,
  /** @deprecated The theme engine's own working, not for use. */
  SWIFT_GENERATOR,
  /** @deprecated The theme engine's own working, not for use. */
  swiftFileName,
  /** @deprecated The theme engine's own working, not for use. */
  swiftThemeName,
  /** @deprecated The theme engine's own working, not for use. */
  TEMPERAMENT_FOCUS_WIDTH,
  /** @deprecated The theme engine's own working, not for use. */
  textPairingMeasure,
  /** @deprecated The theme engine's own working, not for use. */
  TEXTURE_MAX_DELTA_L,
  /** @deprecated The theme engine's own working, not for use. */
  toChannels,
  /** @deprecated The theme engine's own working, not for use. */
  toCssColor,
  /** @deprecated The theme engine's own working, not for use. */
  TYPE_BASE_PX,
  /** @deprecated The theme engine's own working, not for use. */
  TYPE_ENTRY_FLOOR_PX,
  /** @deprecated The theme engine's own working, not for use. */
  TYPE_RATIO,
  /** @deprecated The theme engine's own working, not for use. */
  typePersonalitySchema,
  /** @deprecated The theme engine's own working, not for use. */
  typeSizePx,
  /** @deprecated The theme engine's own working, not for use. */
  typeStyleSchema,
  /** @deprecated The theme engine's own working, not for use. */
  wcagRatio,
} from '@polymorph/theme'
export type {
  /** @deprecated The theme engine's own working, not for use. */
  ChartSlotDerivation,
  /** @deprecated The theme engine's own working, not for use. */
  GlassPairingResult,
  /** @deprecated The theme engine's own working, not for use. */
  GradientPairingResult,
  /** @deprecated The theme engine's own working, not for use. */
  PairingResult,
  /** @deprecated The theme engine's own working, not for use. */
  Ramp,
  /** @deprecated The theme engine's own working, not for use. */
  RampName,
  /** @deprecated The theme engine's own working, not for use. */
  Ramps,
  /** @deprecated The theme engine's own working, not for use. */
  RampStep,
  /** @deprecated The theme engine's own working, not for use. */
  RoleMap,
  /** @deprecated The theme engine's own working, not for use. */
  RoleSource,
  /** @deprecated The theme engine's own working, not for use. */
  StepRef,
  /** @deprecated The theme engine's own working, not for use. */
  Translucent,
} from '@polymorph/theme'

/* The agent registry: each mounted member's handle, which the bridge
   (`@polymorph/engine/agent`) reads, and the two DOM helpers a member's
   actions write through. The bridge itself is a subpath. */
export { agentFill, agentMember, agentPress, followAgentBridge } from './conventions/agent'
export {
  chooseMenuEntry,
  chooseMenubarEntry,
  menuChoices,
  menubarChoices,
} from './conventions/menu-choices'
export type { MenuChoice, MenuChoiceEntry, MenubarChoiceMenu } from './conventions/menu-choices'
export {
  appNavigation,
  clickNavigatesHere,
  provideAppNavigation,
} from './conventions/app-navigation'
export type { LinkClick } from './conventions/app-navigation'
export {
  APP_SHELL_BAR_MOST,
  currentRailDestination,
  goToRailDestination,
  railDestinations,
  railFitsBar,
} from './conventions/rail-destinations'
export type { RailClasses, RailDestination } from './conventions/rail-destinations'
export {
  beginRailDrag,
  endRailDrag,
  markRailHandle,
  railDragWidth,
  railPress,
  railSpan,
  railWidthForKey,
} from './conventions/rail-resize'
export type { RailBounds, RailSpan } from './conventions/rail-resize'
export {
  chooseListItem,
  currentListItem,
  listActionMenus,
  listActions,
  listItems,
  runListAction,
} from './conventions/list-items'
export type { ListActionChoice, ListItemChoice } from './conventions/list-items'
export {
  jsonTreeBranches,
  jsonTreeExpanded,
  setJsonTreeBranch,
} from './conventions/json-tree-branches'
export type { JsonTreeBranch } from './conventions/json-tree-branches'
export { pressTableSort, tableSort, tableSortColumns } from './conventions/table-sort'
export type { TableSortColumn, TableSortDirection, TableSortState } from './conventions/table-sort'
export { fitTableColumns } from './conventions/table-columns'
export { rowOwnsPress } from './conventions/row-press'
export type { LeavingColumn } from './conventions/table-columns'
export {
  beginColumnDrag,
  columnDragWidth,
  columnSpan,
  columnWidthForKey,
  endColumnDrag,
  markColumnSeparators,
} from './conventions/table-resize'
export type { ColumnSpan } from './conventions/table-resize'
export {
  CHART_MARK_CAP,
  chartMarks,
  chartPosition,
  chooseChartMark,
  readChartPosition,
} from './conventions/chart-marks'
export type { ChartMarkChoice, ChartMarkReading, ChartMarkSource } from './conventions/chart-marks'
export { chartHiddenSeries, chartSeries, toggleChartSeries } from './conventions/chart-legend'
export type { ChartLegendSeries, ChartSeriesChoice } from './conventions/chart-legend'
export { brushChartRange, chartRange } from './conventions/chart-range'
export type { ChartRange, ChartRangeSource } from './conventions/chart-range'
export type {
  AgentAction,
  AgentArgumentType,
  AgentArgumentValues,
  AgentHandle,
} from './conventions/agent'

export { dataAttrs, dataFlag, memberAttr } from './conventions/attrs'
export type { StateAttributeInput, StateAttributes, StateName } from './conventions/attrs'

export { fitTextarea } from './conventions/autosize'

export { composingKey } from './conventions/composition'
export { holdFieldEscape } from './conventions/field-escape'
export { fieldLabelIds } from './conventions/field-labels'
export { lineStartKey } from './conventions/line-keys'
export { focusAfterListRemoval } from './conventions/removal-focus'
export type { PressedRemoval } from './conventions/removal-focus'

export { formatBytes, gateFiles } from './conventions/files'
export type { FileGate, FileRejection, FileRejectionReason } from './conventions/files'

export {
  drawSignatureStroke,
  signatureAspect,
  signaturePng,
  signatureStrokePath,
  signatureSvg,
  signatureView,
} from './conventions/signature'
export type {
  SignatureDraft,
  SignaturePictureOptions,
  SignaturePoint,
  SignatureStroke,
  SignatureView,
} from './conventions/signature'

export { promptPick, promptToken } from './conventions/prompt-token'
export type { PromptToken, PromptTokenTrigger } from './conventions/prompt-token'
export { clockTime, pauseOtherPlayers, spokenDuration } from './conventions/audio'
export {
  bufferedEnd,
  canFillScreen,
  captionTrackIndex,
  fillsScreen,
  followCaptions,
  toggleFillScreen,
  VIDEO_CONTROLS_REST_MS,
  VIDEO_SEEK_STEP,
  VIDEO_VOLUME_STEP,
  videoKey,
  volumeText,
} from './conventions/video'
export type { VideoKeyAction } from './conventions/video'

export { avatarTone, initialsOf } from './conventions/avatar'
export type { AvatarTone } from './conventions/avatar'

/* Which addresses content may put in a link or a picture, and the domain a cited source shows. */
export { CONTENT_ADDRESS_SCHEMES, contentAddress, sourceDomain } from './address'

export { COLOR_INPUT_REST } from './conventions/color-input'

export {
  calendarDateOf,
  dateFieldDraft,
  dateFieldValue,
  dateOutOfBounds,
  eraseSegment,
  fieldSegments,
  monthDraft,
  monthFieldValue,
  monthOutOfBounds,
  segmentValueText,
  stepSegment,
  timeDraft,
  timeFieldValue,
  timeOfDraft,
  typeIntoSegment,
} from './dates/segments'
// Text that arrives in a segmented field as one insertion, read whole.
export {
  insertedText,
  isSegmentText,
  readSegmentText,
  typeTextIntoSegments,
} from './dates/segment-text'
export type {
  DraftField,
  SegmentText,
  SegmentWrite,
  TextField,
  TextInsertion,
  TextSegment,
} from './dates/segment-text'
// The values an agent sets on a date member, read from their ISO 8601 text.
export { agentDate, agentDateRange, agentDateTime, agentMonth, agentTime } from './dates/agent'
// EventCalendar's period, its name and where its events fall, which every renderer draws.
export {
  EVENT_CALENDAR_MONTH_LANES,
  agentCalendarView,
  eventCalendarChoices,
  eventCalendarDate,
  eventCalendarEvents,
  eventCalendarHours,
  eventCalendarKeyDate,
  eventCalendarLayout,
  eventCalendarNow,
  eventCalendarRange,
  eventCalendarStep,
  eventCalendarTimeOfDay,
  eventCalendarTitle,
  eventCalendarToday,
  pressEventCalendarEvent,
  revealEventCalendarHour,
} from './dates/event-calendar'
export type {
  CalendarLayoutEntry,
  CalendarLayoutHoursDay,
  CalendarLayoutItem,
  CalendarLayout,
  CalendarLayoutMonthDay,
  CalendarLayoutOptions,
  CalendarLayoutView,
  CalendarLayoutWeekStart,
} from './dates/event-calendar'
export type {
  DateBounds,
  DateFieldDraft,
  DateFieldOptions,
  DateFieldPart,
  DateFieldSegment,
  DateFieldValue,
  DateSegmentType,
  TimeOfDay,
} from './dates/segments'

/*
 * The date and time values every framework's date fields take and report,
 * from the substrate the React members use, so a Vue, Svelte or Solid
 * application constructs them from its own foundation (`new Time(9, 0)`).
 */
export { CalendarDate, CalendarDateTime, Time } from '@internationalized/date'

export { controlKindOf } from './conventions/kind'
export type { ControlComponent, ControlKind } from './conventions/kind'

export { modalFocusTarget } from './conventions/modal-focus'
export type { InitialFocus, ModalPart } from './conventions/modal-focus'
/* Where focus goes when the control an overlay returns to, or the region that holds focus,
   has left the page. */
export {
  focusAfterRemoval,
  focusPlace,
  focusReturnTarget,
  nearestFocusable,
  openedFrom,
  returnFocusTo,
} from './conventions/focus-after-removal'
export type { FocusPlace } from './conventions/focus-after-removal'

/* The focus and key handling a Zag machine leaves to its renderer, the trigger
   anchor of an overlay whose trigger is a governed control, and the development
   warning, for the foundations of frameworks that are not React. They read the
   document and no framework. */
export { devWarning, watchArchetypeInPage } from './conventions/dev'
export { watchContentInset } from './conventions/content-inset'

/* The one way a member writes the person's clipboard (CopyButton, CodeBlock), which ends a
   missing clipboard and a refused write the same way, and the fields whose value is a secret,
   which no renderer writes to an attribute. */
export { copyText } from './conventions/clipboard'
export { holdsSecret, SECRET_AUTOCOMPLETE, secretField, writeSecret } from './conventions/secret'
// The SVG attributes whose DOM name is not their React name in lower case, which the Svelte and
// Angular normalisers read for a machine's props.
export { SVG_ATTRIBUTES, svgAttributeName } from './conventions/svg-attributes'

export { followHighlight, returnFocus, roveRadio } from './conventions/roving'

export { revealInline } from './conventions/reveal'

/* The travel of an indicator that marks one item of a row, such as SegmentedControl's chip,
   which every framework's member starts after a change of its value, and the spring of a mark
   whose place the stylesheet or a machine sets, such as Switch's thumb and the Tabs rule. */
export { followPlace, slideIndicator } from './conventions/indicator'

/* The `swap` pattern: content that changes in place in a control-sized slot, which every
   framework's Button, CodeBlock and ToolCall start after a change of the value they show. */
export { swapContent } from './conventions/swap'
/* AutoHeight's ease from the height a wrapper was drawn at to its new natural height, after an
   update in which the reason its product names changed, which every framework's member calls. */
export { followHeight } from './conventions/auto-height'

/* A toolbar's roving tab stop and keys, and the places of a bar at the selected
   text and of a list at a token, which every framework's RichTextInput draws by. */
export {
  enterToolbar,
  holdToolbarEscape,
  syncToolbarStop,
  toolbarFocusIn,
  toolbarFocusOut,
  toolbarKeydown,
  toolbarLosesFocus,
  toolbarPress,
  toolbarStop,
  watchToolbarStop,
} from './conventions/toolbar'
export type { ToolbarStop } from './conventions/toolbar'
/* How many of a Toolbar's items fit in its row, which every framework's Toolbar draws by. */
export { toolbarFit, watchToolbarFit } from './conventions/toolbar-fit'
export {
  followSelectionBar,
  placeSelectionBar,
  placeTokenList,
  visibleBox,
  visibleViewport,
} from './conventions/selection-bar'
export type { ViewportBox } from './conventions/selection-bar'
/* A typeable field's sheet on a phone: the keyboard held until asked for, and the sheet kept between the field and the visible bottom. */
export { followSheetField, holdSheetKeyboard } from './conventions/sheet-field'
/* A press on the label FormField names a group by, which focuses the group's text; focus
   entering and leaving a field of several parts; and a form's reset reaching it. */
export { focusOnLabelPress } from './conventions/label-press'
export { followFieldFocus, followFormReset, inField } from './conventions/field-focus'
export { followFieldset, followForm, inDisabledFieldset } from './conventions/fieldset'
export type { FormPlace } from './conventions/fieldset'
export type { FieldFocusHooks } from './conventions/field-focus'
/* A reader's selection in a RichTextContent and a press or a key on one of its highlights, which
   every framework's RichTextContent reads by. */
export {
  mapRichTextSelection,
  RICH_TEXT_STOP,
  richTextKeyedAnnotation,
  richTextPressedAnnotation,
  richTextSelectionBox,
} from './conventions/rich-text-selection'
export type { RichTextSelectionFound } from './conventions/rich-text-selection'

/* A scroll region held at its end while content arrives, which every
   framework's ChatThread and LogView follow by. */
export { FOLLOW_SLACK_PX, followEnd, jumpToEnd } from './conventions/follow'
export type { FollowState } from './conventions/follow'
/* How a SortableList's rows are put in order by a drag, the keys or a press, which every
   framework's SortableList takes its moves from. */
export {
  attachSortable,
  moveSortableRow,
  SORTABLE_REST,
  sortableOrder,
} from './conventions/sortable'
export type { SortablePhase, SortableStep } from './conventions/sortable'
/* How a touch swipe shows a List row's actions, which every framework's List.Item takes its
   gesture from. */
export {
  attachSwipeActions,
  SWIPE_TRAY_MOST,
  swipeActionsOf,
  swipeTrayActions,
} from './conventions/swipe-actions'
export type { SwipeAction, SwipeActionsRow } from './conventions/swipe-actions'
/* How a Board's cards move within a column and between columns by a drag, the keys or a press,
   which every framework's Board takes its moves from. */
export {
  attachBoard,
  BOARD_REST,
  boardPlacement,
  chooseBoardCard,
  moveBoardCard,
} from './conventions/board'
export type { BoardMove, BoardPhase, BoardStep, BoardValue } from './conventions/board'
/* The rows of a long list that are in view, which every framework's VirtualList
   draws, and what an agent reads and picks in one. */
export {
  chooseVirtualRow,
  firstVirtualRange,
  readVirtualList,
  scrollToVirtualRow,
  updateVirtualWindow,
  VIRTUAL_FIRST_ROWS,
  VIRTUAL_OVERSCAN,
  VIRTUAL_ROW_CAP,
  virtualListChoices,
  virtualListRecords,
  virtualRows,
  virtualWindow,
} from './conventions/virtual-window'
export type {
  VirtualItem,
  VirtualListChoice,
  VirtualListRecord,
  VirtualRange,
  VirtualRow,
  VirtualWindowOptions,
} from './conventions/virtual-window'
/* DurationInput's arithmetic: what every framework's DurationInput draws and what its keys do. */
export {
  agentDuration,
  commitDuration,
  durationDraft,
  durationKey,
  durationSegments,
  typeIntoDuration,
  typeTextIntoDuration,
} from './conventions/duration'
export type {
  DurationDraft,
  DurationFieldOptions,
  DurationKey,
  DurationKeyResult,
  DurationMessages,
  DurationSegment,
  DurationUnit,
} from './conventions/duration'
/* The section of a page the reader is in, which every framework's
   TableOfContents marks by. */
export { jumpToSection, SECTION_LINE, watchSections } from './conventions/sections'
/* Where focus goes when a MasterDetailPage changes what it draws, in every framework. */
export {
  MASTER_DETAIL_PART,
  masterDetailFocus,
  masterDetailHolds,
} from './conventions/master-detail'
export {
  menubarEdge,
  menubarEntries,
  menubarHandOff,
  menubarNeighbour,
  menubarOpens,
  menubarStep,
  menubarStop,
  roveMenubar,
} from './conventions/menubar'
export type {
  MenubarEnd,
  MenubarKeyEvent,
  MenubarMenuEntries,
  MenubarPlace,
  MenubarTitle,
} from './conventions/menubar'

export { readDirection, watchDirection } from './conventions/direction'
export type { ReadingDirection } from './conventions/direction'

/* The theme as data, for another library's component that takes its colours,
   radii, type and spacing through a JavaScript API (`docs/rules.md`, rung 4). */
export {
  formatColor,
  parseColor,
  readThemeValues,
  themeVersion,
  UNTHEMED_VALUES,
  watchTheme,
} from './conventions/theme-values'
export type {
  ColorChannels,
  ThemeTextStyle,
  ThemeValues,
  ThemeValuesSource,
} from './conventions/theme-values'

export { anchorFocusReturns, anchorProps, syncTriggerAnchor } from './conventions/trigger-anchor'
export type { FocusHandlerNames } from './conventions/trigger-anchor'

export { arriveAtPage, focusFromScript } from './conventions/page-arrival'
export { followFormSteps } from './conventions/form-steps'

export { DIFF_LINES_LIMIT, diffLines, diffRuns } from './conventions/diff'
export type { DiffRow, DiffRowKind, DiffRun } from './conventions/diff'

export { highlightRuns } from './conventions/highlight'
export type { HighlightMatch, HighlightRun } from './conventions/highlight'

export { PAGINATION_ELLIPSIS, paginationWindow } from './conventions/pagination'
export type { PaginationEntry } from './conventions/pagination'

export {
  commitPhone,
  isPhoneValue,
  PHONE_MAX_DIGITS,
  phoneCallingCode,
  phoneCountries,
  phoneCountryOptions,
  phoneDefaultCountry,
  phoneDraft,
  phoneNational,
  phoneValue,
  readPhone,
  splitPhone,
} from './conventions/phone'
export type {
  PhoneCommit,
  PhoneCountryListing,
  PhoneCountryOption,
  PhoneParts,
  PhonePreference,
} from './conventions/phone'

export { readsAsFigure, withoutOtherCurrency } from './conventions/number-text'

export {
  RATING_DEFAULT_MAX,
  ratingMax,
  ratingModel,
  ratingPress,
  ratingStep,
  roveRating,
} from './conventions/rating'
export type {
  RatingFill,
  RatingKeyEvent,
  RatingMark,
  RatingModel,
  RatingOptions,
  RatingWords,
} from './conventions/rating'

export {
  EMOJI_COLUMNS,
  emojiGridStep,
  emojiPickerModel,
  emojiPickerWords,
  emojiRows,
  emojiTabStep,
  offersEmoji,
  roveEmojiGrid,
  roveEmojiTabs,
} from './conventions/emoji'
export type {
  EmojiCategory,
  EmojiCategoryId,
  EmojiKeyEvent,
  EmojiPickerCategory,
  EmojiPickerWords,
} from './conventions/emoji'

export {
  checkAgentReaction,
  reactionAdds,
  reactionPills,
  reactionsWords,
} from './conventions/reactions'
export type { Reaction, ReactionPill, ReactionsWords } from './conventions/reactions'

export { relativeTimePhrase } from './conventions/relative-time'
export type { RelativeTimeOptions } from './conventions/relative-time'

export {
  countdownClock,
  countdownLeft,
  countdownMoment,
  countdownSpoken,
} from './conventions/countdown'
export { followCountdown } from './conventions/countdown-clock'
export type { CountdownListener } from './conventions/countdown-clock'

export { CONTROL_SIZES } from './conventions/size'
export type { ControlSize } from './conventions/size'

export { gallerySlug, idPart } from './conventions/slug'

export { spacingAttrs } from './conventions/spacing'
export type { LayoutPatch, SpacingProps } from './conventions/spacing'

export { TOOLTIP_DELAY_MS, TOOLTIP_SKIP_DELAY_MS } from './conventions/tooltip'
export {
  closeTooltipOnScroll,
  holdTooltipFromPointer,
  keyboardHolds,
  trackFocusOrigin,
} from './conventions/tooltip-hold'
export { nameTip } from './conventions/name-tip'

export {
  revealTourTarget,
  TOUR_TARGET_ATTRIBUTE,
  tourPlacement,
  tourTarget,
  tourTargetRect,
  tourViewport,
} from './conventions/tour'
export type { TourPlacement, TourRect, TourSide, TourSize } from './conventions/tour'

export { lawfulCells } from './conventions/variants'
export type { LawfulVariants, ToneOf, VariantGrid, VariantOf } from './conventions/variants'

export { BRAND_DRAWINGS, BRAND_MARKS, isBrandName } from './icon/brands'
export type { BrandDrawing, BrandName } from './icon/brands'

export { ICON_ROLE_META, ICON_ROLES, ICON_SET, isIconRole, sayUnknownIconRole } from './icon/roles'
export type { HouseIconRole, IconGroup, IconRole, IconRoleMeta } from './icon/roles'
/* The brand icon set a product declares: drawings for house roles and names of its own, which
   every foundation's glyph gateway draws before its own table (`design/icons.md`). */
export {
  brandIcon,
  defineIcons,
  iconDrawing,
  iconsAwaited,
  iconsLeftOut,
  leftOutIcons,
  subscribeIcons,
} from './icon/brand'
export type { BrandIconName, BrandIcons, IconDrawing } from './icon/brand'
/* What each foundation's glyph gateway says of a name its glyph table lacks. It reads no role
   data, so a page that draws an icon does not ship `design/icons.json`. */
export { sayUnknownGlyph } from './icon/unknown'
/* The roles a right-to-left layout mirrors, which each foundation's Icon marks for its recipe. */
export { iconMirrors, MIRRORED_ICON_ROLES } from './icon/mirror'

export {
  createToastStore,
  TOAST_DEFAULT_DURATION_MS,
  TOAST_MAX_VISIBLE,
  TOAST_TONE_ICON,
} from './toast/store'
export type {
  ToastAction,
  ToastFunction,
  ToastStore,
  ToastStoreOptions,
  ToastStorePhase,
  ToastStorePromiseSpec,
  ToastStoreRecord,
  ToastTone,
} from './toast/store'
export { actOnToastNotice, dismissToastNotice, toastDetails, toastNotices } from './toast/agent'
export type { ToastNoticeChoice, ToastNoticeDetail } from './toast/agent'
/* Where focus goes when a toast that holds it leaves, when a viewport's timers wait, what
   its live regions say, and where it is drawn while a modal surface is open. */
export { focusAfterToast, followToastFocus } from './toast/focus'
export { openToastLayer, toastEscape } from './toast/layer'
export { holdToastTimers, toastClock, toastTimeLeft } from './toast/hold'
export type { ToastClock } from './toast/hold'
export { announceToasts, TOAST_QUIET } from './toast/announce'
export type { ToastAnnouncements, ToastSaying } from './toast/announce'
