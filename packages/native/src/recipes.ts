/**
 * The numbers the recipes write that the native members read: a page's or a
 * part's measure as a multiple of `space.10` (or a part of it), a breakpoint
 * in rems, a height as a fraction of the window, an opacity, and a length in
 * pixels. A recipe is the authority for each, so `pnpm native:contracts` reads
 * them from the recipe's CSS and writes them into both platforms' contracts
 * (`Recipes.kt` and `Recipes.swift`, `PMRecipe`), and a member multiplies the
 * theme's step by the generated number rather than a copy of it. A recipe that
 * changes one of them makes the generated file stale, which the freshness law
 * reports. A few numbers are written in a web member's source rather than its
 * recipe (ConversationPage's split), or in the chart engine (a marker's
 * radius); those entries name the source's directory as their `root` and are
 * read the same way.
 *
 * Each entry names its recipe and a pattern whose first group is the number.
 * The pattern is matched against the recipe with its comments removed, and it
 * must match at least once; when it matches more than once, every match must
 * give the same number, as a breakpoint the recipe writes in several rules
 * does. An entry with several recipes reads the same number from each. A
 * group that matched nothing reads 1: `calc(var(--pm-space-10) + …)` holds one
 * `space.10`, which the recipe writes without a multiplier.
 */

/** What a number is, which decides how a platform writes it. */
export type RecipeUnit =
  /** A multiple of `space.10`: an integer the member multiplies the step by. */
  | 'space10'
  /** A breakpoint in rems, which is geometry and not theme: a rem is 16 points. */
  | 'rem'
  /** A percentage of the window, written as a fraction: `66vh` is 0.66. */
  | 'percent'
  /** A multiple of another token, which `of` names (`space.6`, `radius.lg`): an integer the member multiplies it by. */
  | 'multiple'
  /** A part of another token, which `of` names (`space.10`): an integer the member divides it by. */
  | 'divisor'
  /** A plain number, as the recipe writes it: an opacity or a share from 0 to 1, or a scale (`scale(1.12)`). */
  | 'fraction'
  /** A length in CSS pixels, a dp or a point each: a fact about content, such as a pane's floor, not a theme value. */
  | 'px'
  /** A count of things, as the source writes it: the most destinations a bar holds. */
  | 'count'

export interface RecipeNumber {
  /** The constant's name in the generated object. */
  name: string
  /** The recipes it is read from, relative to `root`. */
  recipes: readonly string[]
  /**
   * The directory `recipes` are in, relative to the repository's root:
   * `RECIPES` unless the number is a web member's source's
   * (`packages/react-ui/src`) or the chart engine's (`packages/engine/src`).
   */
  root?: string
  /** The pattern whose first group is the number. */
  pattern: RegExp
  unit: RecipeUnit
  /** The token a `multiple` multiplies, or a `divisor` divides, as a member reads it: `space.6`. */
  of?: string
  /** What the number is, for its doc comment. */
  doc: string
}

/** Where the recipes are, relative to the repository's root. */
export const RECIPES = 'packages/recipes/src'

const spaceTen = String.raw`calc\(var\(--pm-space-10\) \* (\d+)\)`

/** ConversationPage's source, where the web writes its split and breakpoint. */
const conversationPage = {
  root: 'packages/react-ui/src',
  recipes: ['archetypes/ConversationPage.tsx'],
}

/** The engine's rail conventions, where the web writes how many destinations AppShell's bar holds. */
const railConventions = {
  root: 'packages/engine/src',
  recipes: ['conventions/rail-destinations.ts'],
}

/** The engine's signature conventions, where the web writes how a stroke is recorded and drawn. */
const signatureConventions = {
  root: 'packages/engine/src',
  recipes: ['conventions/signature.ts'],
}

/** MasterDetailPage's source, where the web writes its split and breakpoint. */
const masterDetailPage = {
  root: 'packages/react-ui/src',
  recipes: ['archetypes/MasterDetailPage.tsx'],
}

export const RECIPE_NUMBERS: readonly RecipeNumber[] = [
  {
    name: 'dialogWidthSm',
    recipes: ['overlays/dialog.module.css'],
    pattern: new RegExp(
      String.raw`\.panel\[data-size='sm'\] \{[^}]*?inline-size: min\(${spaceTen}`,
    ),
    unit: 'space10',
    doc: "A small Dialog's width.",
  },
  {
    name: 'dialogWidthMd',
    recipes: ['overlays/dialog.module.css'],
    pattern: new RegExp(String.raw`\.panel \{[^}]*?inline-size: min\(${spaceTen}`),
    unit: 'space10',
    doc: "A Dialog's width at its default size.",
  },
  {
    name: 'dialogWidthLg',
    recipes: ['overlays/dialog.module.css'],
    pattern: new RegExp(
      String.raw`\.panel\[data-size='lg'\] \{[^}]*?inline-size: min\(${spaceTen}`,
    ),
    unit: 'space10',
    doc: "A large Dialog's width.",
  },
  {
    name: 'dialogBelow',
    recipes: ['overlays/dialog.module.css'],
    pattern: /@media \(width < (\d+)rem\)/,
    unit: 'rem',
    doc: 'The window width below which a Dialog fills the window, or is a bottom sheet when its presentation is `sheet`.',
  },
  {
    name: 'sheetHeight',
    recipes: ['overlays/sheet.module.css'],
    pattern: /\.panel\[data-presentation='sheet'\] \{[^}]*?max-block-size: min\((\d+)vh, 100%\)/,
    unit: 'percent',
    doc: "A bottom sheet's greatest height, as a fraction of the window's.",
  },
  {
    name: 'toastWidth',
    recipes: ['overlays/toast.module.css'],
    pattern: new RegExp(String.raw`\.viewport \{[^}]*?(?<![-\w])inline-size: ${spaceTen}`),
    unit: 'space10',
    doc: "A Toast's width, from the window width `toastBelow` up.",
  },
  {
    name: 'toastBelow',
    recipes: ['overlays/toast.module.css'],
    pattern: /@media \(width < (\d+)rem\)/,
    unit: 'rem',
    doc: 'The window width below which a Toast spans the window, the phone register.',
  },
  {
    name: 'listPageMeasure',
    recipes: ['archetypes/list-page.module.css'],
    pattern: new RegExp(String.raw`--pm-page-max-width: ${spaceTen}`),
    unit: 'space10',
    doc: "ListPage's measure, the web's `--pm-page-max-width`.",
  },
  {
    name: 'formPageMeasure',
    recipes: ['archetypes/form-page.module.css'],
    pattern: new RegExp(String.raw`--pm-page-max-width: ${spaceTen}`),
    unit: 'space10',
    doc: "FormPage's measure, the web's `--pm-page-max-width`.",
  },
  {
    name: 'settingsPageMeasure',
    recipes: ['archetypes/settings-page.module.css'],
    pattern: new RegExp(String.raw`--pm-page-max-width: ${spaceTen}`),
    unit: 'space10',
    doc: "SettingsPage's measure, the web's `--pm-page-max-width`.",
  },
  {
    name: 'searchPageMeasure',
    recipes: ['archetypes/search-page.module.css'],
    pattern: new RegExp(String.raw`--pm-page-max-width: ${spaceTen}`),
    unit: 'space10',
    doc: "SearchPage's measure, the web's `--pm-page-max-width`.",
  },
  {
    name: 'pageNarrowBelow',
    recipes: [
      'archetypes/list-page.module.css',
      'archetypes/form-page.module.css',
      'archetypes/settings-page.module.css',
      'archetypes/search-page.module.css',
      'archetypes/master-detail-page.module.css',
      'archetypes/app-shell.module.css',
    ],
    // The first step sets the padding on both axes. The phone step, a second
    // container line, sets the inline padding alone and is not read here.
    pattern:
      /@container \(width < (\d+)rem\) \{\s*\.[\w-]+ \{[^}]*(?:--pm-page-padding-y|\bpadding):/,
    unit: 'rem',
    doc: "The width below which a page column, and AppShell's reading column, steps its insets down one space step.",
  },
  {
    name: 'appShellDrawerBelow',
    recipes: ['archetypes/app-shell.module.css'],
    // The frame's phone lines are window lines too. Each opens on the topbar's
    // inline padding or its folded labels, and neither is the drawer's line.
    pattern:
      /@media \(width (?:<|>=) (\d+)rem\) \{(?!\s*\.topbar \{\s*(?:padding-inline|--pm-action-label))/,
    unit: 'rem',
    doc: "The window width below which AppShell's rail is a drawer.",
  },
  {
    name: 'appShellBarMost',
    ...railConventions,
    pattern: /export const APP_SHELL_BAR_MOST = (\d+)/,
    unit: 'count',
    doc: "The most destinations AppShell's bar on a phone holds; a rail with more is the drawer, the engine's `APP_SHELL_BAR_MOST`.",
  },
  {
    name: 'appShellReadingMeasure',
    recipes: ['archetypes/app-shell.module.css'],
    pattern: new RegExp(String.raw`\.page \{[^}]*?max-inline-size: ${spaceTen}`),
    unit: 'space10',
    doc: "The measure of AppShell's reading column, `contentLayout: page`.",
  },
  {
    name: 'appShellRailWidth',
    recipes: ['archetypes/app-shell.module.css'],
    pattern:
      /--pm-shell-sidebar-width: calc\(var\(--pm-space-10\) \* (\d+) \+ var\(--pm-space-7\)\)/,
    unit: 'space10',
    doc: "AppShell's rail, with one `space.7` more: the web's `--pm-shell-sidebar-width`.",
  },
  {
    name: 'appShellRailCollapsedWidth',
    recipes: ['archetypes/app-shell.module.css'],
    pattern:
      /--pm-shell-sidebar-width-collapsed: calc\(var\(--pm-space-7\)(?: \* (\d+))? \+ var\(--pm-space-5\)\)/,
    unit: 'multiple',
    of: 'space.7',
    doc: "AppShell's collapsed rail, with one `space.5` more: the web's `--pm-shell-sidebar-width-collapsed`.",
  },
  {
    name: 'emptyStateMeasure',
    recipes: ['structure/empty-state.module.css'],
    pattern: new RegExp(String.raw`max-inline-size: ${spaceTen}`),
    unit: 'space10',
    doc: "The measure of EmptyState's description.",
  },
  {
    name: 'pageHeaderMeasure',
    recipes: ['structure/page-header.module.css'],
    pattern: new RegExp(String.raw`max-inline-size: ${spaceTen}`),
    unit: 'space10',
    doc: "The measure of PageHeader's description.",
  },
  {
    name: 'heroNarrowBelow',
    recipes: ['structure/hero.module.css'],
    // The title's line. Hero's padding steps at the members' narrow line, which is not read here.
    pattern: /@container \(width < (\d+)rem\) \{\s*\.title \{/,
    unit: 'rem',
    doc: "The width below which a Hero's title takes the `display.md` step.",
  },
  {
    name: 'heroMediaBesideFrom',
    recipes: ['structure/hero.module.css'],
    pattern: /@container \(width >= (\d+)rem\) \{\s*\.hero\[data-align='start'\] > \.text \{/,
    unit: 'rem',
    doc: 'The width from which a Hero that opens at the start sets its media beside its text.',
  },
  {
    name: 'crumbMeasure',
    recipes: ['structure/breadcrumbs.module.css'],
    pattern: new RegExp(String.raw`\.crumb \{[^}]*?max-inline-size: ${spaceTen}`),
    unit: 'space10',
    doc: "The widest a Breadcrumbs crumb's label is drawn before it ends in an ellipsis.",
  },
  {
    name: 'settingsRowMeasure',
    recipes: ['structure/settings-row.module.css'],
    pattern: new RegExp(String.raw`\.description \{[^}]*?max-inline-size: ${spaceTen}`),
    unit: 'space10',
    doc: "The measure of a SettingsRow's description.",
  },
  {
    name: 'settingsRowTextBasis',
    recipes: ['structure/settings-row.module.css'],
    pattern: /\.text \{[^}]*?flex: 1 1 calc\(var\(--pm-space-9\) \* (\d+)\)/,
    unit: 'multiple',
    of: 'space.9',
    doc: "The basis of a SettingsRow's text column: the narrowest it is beside its control, below which the control moves under it.",
  },
  {
    name: 'filterBarNarrowBelow',
    recipes: ['structure/filter-bar.module.css'],
    pattern: /@container \(width < (\d+)rem\)/,
    unit: 'rem',
    doc: "The width below which each of a FilterBar's clusters takes a line of its own.",
  },
  {
    name: 'filterBarFilterWidth',
    recipes: ['structure/filter-bar.module.css'],
    pattern: new RegExp(String.raw`\.filters > \* \{[^}]*?flex: 0 1 ${spaceTen}`),
    unit: 'space10',
    doc:
      'The width each filter of a FilterBar that folds takes in its row while it is wide, ' +
      'unless the filter needs more, as a range of two dates does.',
  },
  {
    name: 'chatThreadMeasure',
    recipes: ['ai/chat-thread.module.css'],
    pattern: new RegExp(String.raw`\.list \{[^}]*?max-inline-size: ${spaceTen}`),
    unit: 'space10',
    doc: "The measure of ChatThread's column of turns.",
  },
  {
    name: 'chatBubbleMeasure',
    recipes: ['ai/chat-message.module.css'],
    pattern: new RegExp(String.raw`\.content \{[^}]*?max-inline-size: ${spaceTen}`),
    unit: 'space10',
    doc: "The widest the reader's bubble in a ChatMessage is drawn.",
  },
  {
    name: 'artifactHeadingBasis',
    recipes: ['ai/artifact-pane.module.css'],
    pattern: new RegExp(String.raw`\.heading \{[^}]*?flex: 1 1 ${spaceTen}`),
    unit: 'space10',
    doc: "The width an ArtifactPane's heading grows from, before its controls wrap under it.",
  },
  {
    name: 'bannerMessageBasis',
    recipes: ['structure/banner.module.css'],
    pattern: new RegExp(String.raw`\.text \{[^}]*?flex: 1 1 ${spaceTen}`),
    unit: 'space10',
    doc: "The width a Banner's message grows from, before its action wraps under it.",
  },
  {
    name: 'detailPageMeasure',
    recipes: ['archetypes/detail-page.module.css'],
    pattern: new RegExp(String.raw`--pm-page-max-width: ${spaceTen}`),
    unit: 'space10',
    doc: "DetailPage's measure, the web's `--pm-page-max-width`.",
  },
  {
    name: 'detailAsideWidth',
    recipes: ['archetypes/detail-page.module.css'],
    pattern: new RegExp(String.raw`--pm-page-aside-width: ${spaceTen}`),
    unit: 'space10',
    doc: "DetailPage's aside width, the web's `--pm-page-aside-width`.",
  },
  {
    name: 'dashboardMeasure',
    recipes: ['archetypes/dashboard.module.css'],
    pattern: new RegExp(String.raw`--pm-page-max-width: ${spaceTen}`),
    unit: 'space10',
    doc: "Dashboard's measure, the web's `--pm-page-max-width`.",
  },
  {
    name: 'regionsStackBelow',
    recipes: ['archetypes/detail-page.module.css', 'archetypes/dashboard.module.css'],
    pattern: /@container \(width < (\d+)rem\) \{\s*\.body\[/,
    unit: 'rem',
    doc: "The width below which a page's two body regions (DetailPage's main column and aside, Dashboard's primary and secondary) stack.",
  },
  {
    name: 'conversationPageMeasure',
    recipes: ['archetypes/conversation-page.module.css'],
    pattern: new RegExp(String.raw`--pm-page-max-width: ${spaceTen}`),
    unit: 'space10',
    doc: "ConversationPage's measure, the web's `--pm-page-max-width`.",
  },
  {
    name: 'conversationComposerMeasure',
    recipes: ['archetypes/conversation-page.module.css'],
    pattern: new RegExp(String.raw`\.composer \{[^}]*?max-inline-size: ${spaceTen}`),
    unit: 'space10',
    doc: "The measure of ConversationPage's composer, the thread's column.",
  },
  {
    name: 'authPageMeasure',
    recipes: ['archetypes/auth-page.module.css'],
    pattern: new RegExp(
      String.raw`--pm-page-max-width: calc\(var\(--pm-space-10\) \* (\d+) \+ var\(--pm-space-6\)\)`,
    ),
    unit: 'space10',
    doc: "AuthPage's card column, with one `space.6` more: the web's `--pm-page-max-width`.",
  },
  {
    name: 'authIllustratedColumn',
    recipes: ['archetypes/auth-page.module.css'],
    pattern: /\.illustrated \{[^}]*?--pm-page-max-width: calc\(var\(--pm-space-6\) \* (\d+)\)/,
    unit: 'multiple',
    of: 'space.6',
    doc: "The form column of AuthPage's illustrated layout.",
  },
  {
    name: 'authIllustrationWidth',
    recipes: ['archetypes/auth-page.module.css'],
    pattern: /\.illustration \{[^}]*?flex: 0 1 calc\(var\(--pm-space-6\) \* (\d+)\)/,
    unit: 'multiple',
    of: 'space.6',
    doc: "The width AuthPage's illustration takes beside the form.",
  },
  {
    name: 'authIllustratedGap',
    recipes: ['archetypes/auth-page.module.css'],
    pattern:
      /\.illustrated \.column \{[^}]*?gap: calc\(var\(--pm-space-6\) \* (\d+) - var\(--pm-space-2\)\)/,
    unit: 'multiple',
    of: 'space.6',
    doc: "The gap between AuthPage's illustration and its form, one `space.2` less.",
  },
  {
    name: 'authFrameRadius',
    recipes: ['archetypes/auth-page.module.css'],
    pattern: /\.frame \{[^}]*?border-radius: calc\(var\(--pm-radius-lg\) \* (\d+)\)/,
    unit: 'multiple',
    of: 'radius.lg',
    doc: "The corner of the frame round AuthPage's illustrated form.",
  },
  {
    name: 'gridMiddleFrom',
    recipes: ['layout/layout.module.css'],
    pattern: /@container \((\d+)rem <= width < \d+rem\)/,
    unit: 'rem',
    doc: 'The width from which a Grid lays out half its columns, rounded up.',
  },
  {
    name: 'gridWideFrom',
    recipes: ['layout/layout.module.css'],
    pattern: /@container \(\d+rem <= width < (\d+)rem\)/,
    unit: 'rem',
    doc: 'The width from which a Grid lays out all its columns.',
  },
  {
    name: 'pricingTablePairFrom',
    recipes: ['structure/pricing-table.module.css'],
    pattern: /@container \(width >= (\d+)rem\) \{\s*\.root\[data-columns='2'\]/,
    unit: 'rem',
    doc: 'The width from which a PricingTable of two or four plans lays them out two across.',
  },
  {
    name: 'pricingTableThreeFrom',
    recipes: ['structure/pricing-table.module.css'],
    pattern: /@container \(width >= (\d+)rem\) \{\s*\.root\[data-columns='3'\]/,
    unit: 'rem',
    doc: 'The width from which a PricingTable of three plans lays them out three across.',
  },
  {
    name: 'pricingTableFourFrom',
    recipes: ['structure/pricing-table.module.css'],
    pattern: /@container \(width >= (\d+)rem\) \{\s*\.root\[data-columns='4'\]/,
    unit: 'rem',
    doc: 'The width from which a PricingTable of four or more plans lays them out four across.',
  },
  {
    name: 'featureGridNarrowBelow',
    recipes: ['structure/feature-grid.module.css'],
    pattern: /@container \(width < (\d+)rem\)/,
    unit: 'rem',
    doc: "The width below which a FeatureGrid's gaps take the narrow spacing, one step down.",
  },
  {
    name: 'eventCalendarPhoneBelow',
    recipes: ['structure/event-calendar.module.css'],
    pattern: /@container \(width < (\d+)rem\)/,
    unit: 'rem',
    doc: "The width below which an EventCalendar marks the month's days and lists the week's.",
  },
  {
    name: 'eventCalendarHoursShown',
    recipes: ['structure/event-calendar.module.css'],
    pattern: /max-block-size: calc\(var\(--pm-event-calendar-hour\) \* (\d+)\)/,
    unit: 'multiple',
    of: 'space.8',
    doc: "How many of an EventCalendar's hours show before the hours scroll: an hour is `space.8`.",
  },
  {
    name: 'eventCalendarRule',
    recipes: ['structure/event-calendar.module.css'],
    pattern: /\.event \{[^}]*?border-inline-start: (\d+)px solid/,
    unit: 'px',
    doc: "The rule on an EventCalendar event's start edge, in its tone's solid colour.",
  },
  {
    name: 'eventCalendarNowLine',
    recipes: ['structure/event-calendar.module.css'],
    pattern: /\.now \{[^}]*?block-size: (\d+)px/,
    unit: 'px',
    doc: "The line across today's hours at the current minute.",
  },
  {
    name: 'eventCalendarMonthLanes',
    root: 'packages/engine/src',
    recipes: ['dates/event-calendar.ts'],
    pattern: /EVENT_CALENDAR_MONTH_LANES = (\d+)/,
    unit: 'count',
    doc: 'How many lanes a day of the month draws; a day with more draws one fewer and says how many more.',
  },
  {
    name: 'eventCalendarWorkingHour',
    root: 'packages/engine/src',
    recipes: ['dates/event-calendar.ts'],
    pattern: /const WORKING_HOUR = (\d+)/,
    unit: 'count',
    doc: "The hour an EventCalendar's hours open at, unless an event of the period starts earlier.",
  },
  {
    name: 'eventCalendarLeastMinutes',
    root: 'packages/engine/src',
    recipes: ['dates/event-calendar.ts'],
    pattern: /const LEAST_MINUTES = (\d+)/,
    unit: 'count',
    doc: 'The least length, in minutes, an event on the hours is laid out with.',
  },
  {
    name: 'drawerWidthSm',
    recipes: ['overlays/drawer.module.css'],
    pattern: new RegExp(
      String.raw`\.panel\[data-side='start'\]\[data-size='sm'\] \{[^}]*?inline-size: ${spaceTen}`,
    ),
    unit: 'space10',
    doc: "A small start or end Drawer's width.",
  },
  {
    name: 'drawerWidthMd',
    recipes: ['overlays/drawer.module.css'],
    pattern: new RegExp(
      String.raw`\.panel\[data-side='start'\]\[data-size='md'\] \{[^}]*?inline-size: ${spaceTen}`,
    ),
    unit: 'space10',
    doc: "A start or end Drawer's width at its default size.",
  },
  {
    name: 'drawerWidthLg',
    recipes: ['overlays/drawer.module.css'],
    pattern: new RegExp(
      String.raw`\.panel\[data-side='start'\]\[data-size='lg'\] \{[^}]*?inline-size: ${spaceTen}`,
    ),
    unit: 'space10',
    doc: "A large start or end Drawer's width.",
  },
  {
    name: 'drawerHeightSm',
    recipes: ['overlays/drawer.module.css'],
    pattern: /\.panel\[data-side='bottom'\]\[data-size='sm'\] \{[^}]*?max-block-size: (\d+)vh/,
    unit: 'percent',
    doc: "A small bottom Drawer's greatest height, as a fraction of the window's.",
  },
  {
    name: 'drawerHeightMd',
    recipes: ['overlays/drawer.module.css'],
    pattern: /\.panel\[data-side='bottom'\]\[data-size='md'\] \{[^}]*?max-block-size: (\d+)vh/,
    unit: 'percent',
    doc: "A bottom Drawer's greatest height at its default size, as a fraction of the window's.",
  },
  {
    name: 'drawerHeightLg',
    recipes: ['overlays/drawer.module.css'],
    pattern: /\.panel\[data-side='bottom'\]\[data-size='lg'\] \{[^}]*?max-block-size: (\d+)vh/,
    unit: 'percent',
    doc: "A large bottom Drawer's greatest height, as a fraction of the window's.",
  },
  {
    name: 'popoverWidth',
    recipes: ['overlays/popover.module.css'],
    pattern: new RegExp(String.raw`\.panel \{[^}]*?max-inline-size: ${spaceTen}`),
    unit: 'space10',
    doc: "The widest an anchored Popover's panel is drawn.",
  },
  {
    name: 'menuMinWidth',
    recipes: ['overlays/menu.module.css'],
    pattern: new RegExp(String.raw`\.content \{[^}]*?min-inline-size: ${spaceTen}`),
    unit: 'space10',
    doc: "The narrowest an anchored Menu's panel is drawn.",
  },
  {
    name: 'treeSelectPanelWidth',
    recipes: ['controls/tree-select.module.css'],
    pattern: new RegExp(
      String.raw`\.content \{[^}]*?max\(var\(--radix-popover-trigger-width\), ${spaceTen}\)`,
    ),
    unit: 'space10',
    doc: "The widest TreeSelect's anchored panel is drawn while its trigger is narrower.",
  },
  {
    name: 'listboxRows',
    recipes: ['controls/listbox.module.css'],
    pattern: /--pm-control-height-sm\) \* (\d+) \+/,
    unit: 'count',
    doc: 'How many rows of the least height a Listbox shows before its list scrolls.',
  },
  {
    name: 'sortableListDescriptionLines',
    recipes: ['controls/sortable-list.module.css'],
    pattern: /\.description \{[^}]*?-webkit-line-clamp: (\d+)/,
    unit: 'count',
    doc: "The most lines a SortableList row's description takes before an ellipsis.",
  },
  {
    name: 'boardStackBelow',
    recipes: ['controls/board.module.css'],
    pattern: /@container \(width < (\d+)rem\)/,
    unit: 'rem',
    doc: 'The width below which a Board stacks its columns, whatever its orientation.',
  },
  {
    name: 'boardColumnMeasure',
    recipes: ['controls/board.module.css'],
    pattern: new RegExp(
      String.raw`\.column \{[^}]*?flex: 1 0 calc\(var\(--pm-space-10\) \* (\d+) \+ var\(--pm-space-7\)\)`,
    ),
    unit: 'space10',
    doc: "A Board column's least width beside the others, with one `space.7` added.",
  },
  {
    name: 'boardColumnMostMeasure',
    recipes: ['controls/board.module.css'],
    pattern: new RegExp(String.raw`\.column \{[^}]*?max-inline-size: ${spaceTen}`),
    unit: 'space10',
    doc: "A Board column's greatest width beside the others.",
  },
  {
    name: 'boardDescriptionLines',
    recipes: ['controls/board.module.css'],
    pattern: /\.description \{[^}]*?-webkit-line-clamp: (\d+)/,
    unit: 'count',
    doc: "The most lines a Board card's description takes before an ellipsis.",
  },
  {
    name: 'chipLabelMeasure',
    recipes: ['controls/tag-input.module.css', 'controls/multi-select.module.css'],
    pattern: new RegExp(String.raw`\.label \{[^}]*?max-inline-size: ${spaceTen}`),
    unit: 'space10',
    doc: "The widest a value chip's label is drawn before it ends in an ellipsis, TagInput's and MultiSelect's.",
  },
  {
    name: 'boardRowFrom',
    recipes: ['controls/board.module.css'],
    pattern: /@container \(width >= (\d+)rem\)/,
    unit: 'rem',
    doc: "The width from which a stacked Board's card stands its end beside its text.",
  },
  {
    name: 'boardTextMeasure',
    recipes: ['controls/board.module.css'],
    pattern: /\.text \{[^}]*?flex: 1 1\s+min\(\s*calc\(var\(--pm-space-10\) \* (\d+)\)/,
    unit: 'space10',
    doc: "The width a Board card's text asks for before its meta and trailing part take a line of their own.",
  },
  {
    name: 'dragEdge',
    root: 'packages/engine/src',
    recipes: ['conventions/drag.ts'],
    pattern: /export const EDGE = (\d+)/,
    unit: 'px',
    doc: 'The band at each edge of the region that scrolls a drag in which the drag scrolls it.',
  },
  {
    name: 'dragScrollMost',
    root: 'packages/engine/src',
    recipes: ['conventions/drag.ts'],
    pattern: /export const MOST_PER_FRAME = (\d+)/,
    unit: 'px',
    doc: 'The most a drag scrolls its region in one frame, at the region’s edge.',
  },
  {
    name: 'entryMinWidth',
    recipes: ['controls/tag-input.module.css', 'controls/multi-select.module.css'],
    pattern: /\.input \{[^}]*?min-inline-size: calc\(var\(--pm-space-10\) \/ (\d+)\)/,
    unit: 'divisor',
    of: 'space.10',
    doc: "The narrowest the text entry after a field's chips is, before it wraps to a line of its own.",
  },
  {
    name: 'colorPickerWidth',
    recipes: ['controls/color-input.module.css'],
    pattern: new RegExp(String.raw`\.picker \{[^}]*?(?<![-\w])inline-size: ${spaceTen}`),
    unit: 'space10',
    doc: "The width of ColorInput's picker column.",
  },
  {
    name: 'phoneCountryWidth',
    recipes: ['controls/phone-input.module.css'],
    pattern: new RegExp(String.raw`\.country \{[^}]*?max-inline-size: ${spaceTen}`),
    unit: 'space10',
    doc: "The widest PhoneInput's country is drawn: it takes the row's room up to this width before the number does.",
  },
  {
    name: 'phoneCodeEms',
    recipes: ['controls/phone-input.module.css'],
    pattern: /\.country \{[^}]*?flex: 1000 1\s+calc\(\s*var\(--pm-text-entry-size\) \* (\d+) \+/,
    unit: 'multiple',
    of: 'text-entry-size',
    doc:
      "The narrowest PhoneInput's country is, its frame's padding, gap and chevron aside: room " +
      'for a calling code of four characters with its plus sign. A row that cannot hold it and ' +
      "the number's floor wraps, the number under the country. The web multiplies its text-entry " +
      'size; a native field multiplies its own type size.',
  },
  {
    name: 'phoneNumberEms',
    recipes: ['controls/phone-input.module.css'],
    pattern: /\.number \{[^}]*?flex: 1 1 calc\(var\(--pm-text-entry-size\) \* (\d+) \+/,
    unit: 'multiple',
    of: 'text-entry-size',
    doc:
      "The narrowest PhoneInput's number is, its frame's padding aside: room for a national " +
      "number's digits. The web multiplies its text-entry size; a native field, which has no " +
      'zoom floor, multiplies its own type size.',
  },
  {
    name: 'qrSizeSm',
    recipes: ['structure/qr-code.module.css'],
    pattern:
      /\.symbol\[data-size='sm'\] \{[^}]*?inline-size: calc\(var\(--pm-space-10\)(?: \* (\d+))? \+ var\(--pm-space-8\)\)/,
    unit: 'space10',
    doc: "A small QRCode's side, with one `space.8` more.",
  },
  {
    name: 'qrSizeMd',
    recipes: ['structure/qr-code.module.css'],
    pattern: new RegExp(String.raw`\.symbol\[data-size='md'\] \{[^}]*?inline-size: ${spaceTen}`),
    unit: 'space10',
    doc: "A QRCode's side at its default size.",
  },
  {
    name: 'qrSizeLg',
    recipes: ['structure/qr-code.module.css'],
    pattern:
      /\.symbol\[data-size='lg'\] \{[^}]*?inline-size: calc\(var\(--pm-space-10\) \* (\d+) \+ var\(--pm-space-9\)\)/,
    unit: 'space10',
    doc: "A large QRCode's side, with one `space.9` more.",
  },
  {
    name: 'brandMarkDisabledOpacity',
    recipes: ['controls/provider-button.module.css', 'controls/choice-card.module.css'],
    pattern: /\[data-disabled\] \.mark \{[^}]*?opacity: (\d*\.?\d+);/,
    unit: 'fraction',
    doc: "A disabled brand mark's opacity, beside its grey label: a ProviderButton's, and a ChoiceCard option's.",
  },
  {
    name: 'avatarButtonFaceDisabledOpacity',
    recipes: ['controls/avatar-button.module.css'],
    pattern: /\.button\[data-disabled\] \.face \{[^}]*?opacity: (\d*\.?\d+);/,
    unit: 'fraction',
    doc: "A disabled AvatarButton's face's opacity, inside its disabled cell.",
  },
  {
    name: 'avatarStatusPart',
    recipes: ['structure/avatar.module.css'],
    pattern: /\.status \{[^}]*?inline-size: calc\(var\(--pm-space-\d\) \/ (\d+)\)/,
    unit: 'divisor',
    of: "the avatar's diameter",
    doc: "An Avatar's status mark's diameter, a part of the avatar's, at every size.",
  },
  {
    name: 'avatarStatusRingPart',
    recipes: ['structure/avatar.module.css'],
    pattern: /\.status \{[^}]*?border-width: calc\(var\(--pm-space-\d\) \/ (\d+)\)/,
    unit: 'divisor',
    of: "the avatar's diameter",
    doc: "The ring of an Avatar's away and offline marks, a part of the avatar's diameter: a quarter of the mark's.",
  },
  {
    name: 'avatarStatusGap',
    recipes: ['structure/avatar.module.css'],
    pattern: /\.status \{[^}]*?box-shadow: 0 0 0 (\d+)px var\(--pm-bg-surface\)/,
    unit: 'px',
    doc: "The surface ring around an Avatar's status mark, Avatar.Group's ring, which keeps the mark legible on any picture.",
  },
  {
    name: 'avatarBusyBarWidthPart',
    recipes: ['structure/avatar.module.css'],
    pattern:
      /\.avatar\[data-status='busy'\] \.status \{[^}]*?center \/ calc\(100% \/ (\d+)\)\s+calc\(100% \/ \d+\)/,
    unit: 'divisor',
    of: "the status mark's diameter",
    doc: "The width of the bar across an Avatar's busy mark, a part of the mark's diameter.",
  },
  {
    name: 'avatarBusyBarHeightPart',
    recipes: ['structure/avatar.module.css'],
    pattern:
      /\.avatar\[data-status='busy'\] \.status \{[^}]*?center \/ calc\(100% \/ \d+\)\s+calc\(100% \/ (\d+)\)/,
    unit: 'divisor',
    of: "the status mark's diameter",
    doc: "The height of the bar across an Avatar's busy mark, a part of the mark's diameter.",
  },
  {
    name: 'buttonCountStart',
    recipes: ['controls/button.module.css'],
    pattern:
      /\.button\[data-icon-only\] > \.count \{[^}]*?inset-inline-start: calc\(100% \/ (\d+)\)/,
    unit: 'divisor',
    of: 'controlHeight',
    doc: "Where an icon-only Button's count starts, from the button's leading edge: its inline centre, a part of the square's side, which is the control height. The count grows toward the trailing edge.",
  },
  {
    name: 'buttonCountDisabledOpacity',
    recipes: ['controls/button.module.css'],
    pattern: /\.button\[data-disabled\] > \.count \{[^}]*?opacity: (\d*\.?\d+);/,
    unit: 'fraction',
    doc: "A disabled Button's count's opacity, beside its grey label.",
  },
  {
    name: 'emojiPickerRows',
    recipes: ['controls/emoji-picker.module.css'],
    pattern: /\.grid \{[^}]*?max-block-size: calc\(var\(--pm-control-height-sm\) \* (\d*\.?\d+)\)/,
    unit: 'fraction',
    doc: "The rows an EmojiPicker's grid shows before it scrolls, as a multiple of its cell's height; the half row says it scrolls.",
  },
  {
    name: 'emojiPickerColumns',
    root: 'packages/engine/src',
    recipes: ['conventions/emoji.ts'],
    pattern: /export const EMOJI_COLUMNS = (\d+)/,
    unit: 'count',
    doc: "The emoji in a row of an EmojiPicker's grid where its width holds them, the engine's `EMOJI_COLUMNS`.",
  },
  {
    name: 'reactionsEmojiDisabledOpacity',
    recipes: ['controls/reactions.module.css'],
    pattern: /\.pill:disabled \.emoji \{[^}]*?opacity: (\d*\.?\d+);/,
    unit: 'fraction',
    doc: "A disabled Reactions pill's emoji's opacity, desaturated beside its grey count.",
  },
  {
    name: 'conversationOneColumnBelow',
    ...conversationPage,
    pattern: /const ONE_COLUMN_BELOW_REM = (\d+)/,
    unit: 'rem',
    doc: "The page width below which ConversationPage is one column and its aside opens from the header, the web's `ONE_COLUMN_BELOW_REM`.",
  },
  {
    name: 'conversationThreadShare',
    ...conversationPage,
    pattern: /const THREAD_RATIO = (\d*\.\d+)/,
    unit: 'fraction',
    doc: "The thread's share of ConversationPage's split, its SplitPane's `defaultRatio`.",
  },
  {
    name: 'conversationThreadMin',
    ...conversationPage,
    pattern: /const THREAD_MIN_PX = (\d+)/,
    unit: 'px',
    doc: "The narrowest ConversationPage's thread pane is, the web's `THREAD_MIN_PX`.",
  },
  {
    name: 'conversationAsideMin',
    ...conversationPage,
    pattern: /const ASIDE_MIN_PX = (\d+)/,
    unit: 'px',
    doc: "The narrowest ConversationPage's aside pane is, the web's `ASIDE_MIN_PX`.",
  },
  {
    name: 'masterDetailPageMeasure',
    recipes: ['archetypes/master-detail-page.module.css'],
    pattern: new RegExp(String.raw`--pm-page-max-width: ${spaceTen}`),
    unit: 'space10',
    doc: "MasterDetailPage's measure, the web's `--pm-page-max-width`.",
  },
  {
    name: 'masterDetailOnePaneBelow',
    ...masterDetailPage,
    pattern: /const ONE_PANE_BELOW_REM = (\d+)/,
    unit: 'rem',
    doc: "The page width below which MasterDetailPage draws one pane, the web's `ONE_PANE_BELOW_REM`.",
  },
  {
    name: 'masterDetailListShare',
    ...masterDetailPage,
    pattern: /const LIST_RATIO = (\d*\.\d+)/,
    unit: 'fraction',
    doc: "The list's share of MasterDetailPage's split, its SplitPane's `defaultRatio`.",
  },
  {
    name: 'masterDetailListMin',
    ...masterDetailPage,
    pattern: /const LIST_MIN_PX = (\d+)/,
    unit: 'px',
    doc: "The narrowest MasterDetailPage's list pane is, the web's `LIST_MIN_PX`.",
  },
  {
    name: 'masterDetailDetailMin',
    ...masterDetailPage,
    pattern: /const DETAIL_MIN_PX = (\d+)/,
    unit: 'px',
    doc: "The narrowest MasterDetailPage's detail pane is, the web's `DETAIL_MIN_PX`.",
  },
  {
    name: 'chartHeightSm',
    recipes: ['charts/frame/chart-frame.module.css'],
    pattern:
      /--pm-chart-height-sm: calc\(var\(--pm-space-10\)(?: \* (\d+))? \+ var\(--pm-space-8\)\)/,
    unit: 'space10',
    doc: "A small chart's plot height, with one `space.8` more.",
  },
  {
    name: 'chartHeightMd',
    recipes: ['charts/frame/chart-frame.module.css'],
    pattern:
      /--pm-chart-height-md: calc\(var\(--pm-space-10\)(?: \* (\d+))? \+ var\(--pm-space-7\)\)/,
    unit: 'space10',
    doc: "A chart's plot height at its default size, with one `space.7` more.",
  },
  {
    name: 'chartHeightLg',
    recipes: ['charts/frame/chart-frame.module.css'],
    pattern:
      /--pm-chart-height-lg: calc\(var\(--pm-space-10\)(?: \* (\d+))? \+ var\(--pm-space-8\)\)/,
    unit: 'space10',
    doc: "A large chart's plot height, with one `space.8` more.",
  },
  {
    name: 'chartStroke',
    recipes: [
      'charts/line-chart.module.css',
      'charts/area-chart.module.css',
      'charts/radar-chart.module.css',
      'charts/sparkline.module.css',
    ],
    pattern: /\.(?:line|edge|stroke) \{[^}]*?stroke-width: (\d+);/,
    unit: 'px',
    doc: "A chart's line, a band's edge and a polygon's stroke.",
  },
  {
    name: 'chartHairline',
    recipes: [
      'charts/line-chart.module.css',
      'charts/area-chart.module.css',
      'charts/bar-chart.module.css',
      'charts/scatter-chart.module.css',
      'charts/radar-chart.module.css',
    ],
    pattern: /\.grid path \{[^}]*?stroke-width: (\d+);/,
    unit: 'px',
    doc: "A chart's hairline: a gridline, the zero rule, an annotation.",
  },
  {
    name: 'chartRing',
    recipes: [
      'charts/line-chart.module.css',
      'charts/radar-chart.module.css',
      'charts/scatter-chart.module.css',
    ],
    pattern: /\.(?:marker|vertex|dot) \{[^}]*?stroke-width: (\d+);/,
    unit: 'px',
    doc: 'The surface ring around a marker, a vertex and a dot.',
  },
  {
    name: 'chartRingActive',
    recipes: ['charts/line-chart.module.css', 'charts/radar-chart.module.css'],
    pattern: /\.(?:marker|vertex)\[data-active\] \{[^}]*?stroke-width: (\d+);/,
    unit: 'px',
    doc: 'The surface ring around the marker or vertex being read.',
  },
  {
    name: 'chartDash',
    recipes: ['charts/frame/chart-annotations.module.css'],
    pattern: /\.rule \{[^}]*?stroke-dasharray: (\d+) \1;/,
    unit: 'px',
    doc: "A reference line's dash, and the gap after it, which is as long.",
  },
  {
    name: 'chartWash',
    recipes: [
      'charts/line-chart.module.css',
      'charts/area-chart.module.css',
      'charts/radar-chart.module.css',
    ],
    pattern: /\.(?:wash|band) \{[^}]*?opacity: (\d*\.?\d+);/,
    unit: 'fraction',
    doc: "The opacity of a wash under a line, a band or a polygon, in the series' paint.",
  },
  {
    name: 'chartBandWash',
    recipes: ['charts/frame/chart-annotations.module.css'],
    pattern: /\.span \{[^}]*?opacity: (\d*\.?\d+);/,
    unit: 'fraction',
    doc: "The opacity of an annotation band's wash in `chart.other`, below the marks' wash.",
  },
  {
    name: 'chartLift',
    recipes: [
      'charts/bar-chart.module.css',
      'charts/histogram.module.css',
      'charts/scatter-chart.module.css',
      'charts/radar-chart.module.css',
      'charts/donut-chart.module.css',
    ],
    pattern: /\.marks\[data-reading\][^{]*\{[^}]*?opacity: (\d*\.?\d+);/,
    unit: 'fraction',
    doc: 'The opacity the other marks ease to while one is read.',
  },
  {
    name: 'chartRefetch',
    recipes: ['charts/frame/chart-frame.module.css'],
    pattern: /\.frame\[data-state='loading'\] \.region \{[^}]*?opacity: (\d*\.?\d+);/,
    unit: 'fraction',
    doc: "The opacity of a chart's previous frame while it refetches.",
  },
  {
    name: 'chartMarker',
    root: 'packages/engine/src',
    recipes: ['charts/cartesian.ts'],
    pattern: /export const MARKER_RADIUS = (\d+)/,
    unit: 'px',
    doc: "A marker's radius, the engine's `MARKER_RADIUS`.",
  },
  {
    name: 'chartEndDot',
    root: 'packages/engine/src',
    recipes: ['charts/sparkline.ts'],
    pattern: /const END_DOT_RADIUS = (\d+)/,
    unit: 'px',
    doc: "The radius of Sparkline's dot on the current value, the engine's `END_DOT_RADIUS`.",
  },
  {
    name: 'chartBarEnd',
    root: 'packages/engine/src',
    recipes: ['charts/geometry.ts'],
    pattern: /export const BAR_END_RADIUS = (\d+)/,
    unit: 'px',
    doc: "The rounding of a bar's data end, the engine's `BAR_END_RADIUS`.",
  },
  {
    name: 'chartHitMinimum',
    root: 'packages/engine/src',
    recipes: ['charts/geometry.ts'],
    pattern: /export const HIT_TARGET_MIN = (\d+)/,
    unit: 'px',
    doc: "The least hit area of a mark, the engine's `HIT_TARGET_MIN`.",
  },
  {
    name: 'chartGap',
    root: 'packages/engine/src',
    recipes: [
      'charts/bar-chart.ts',
      'charts/grid.ts',
      'charts/donut-chart.ts',
      'charts/treemap.ts',
    ],
    pattern: /const (?:MARK|CELL|RING)_GAP_PX = (\d+)/,
    unit: 'px',
    doc: "The surface gap between touching marks: bars, a heatmap's cells, a donut's segments and a treemap's tiles, the engine's `MARK_GAP_PX`, `CELL_GAP_PX` and `RING_GAP_PX`.",
  },
  {
    name: 'chartBandPadding',
    root: 'packages/engine/src',
    recipes: ['charts/scales.ts'],
    pattern: /const BAND_PADDING_INNER = (\d*\.?\d+)/,
    unit: 'fraction',
    doc: "The share of a band a bar group leaves empty, the engine's `BAND_PADDING_INNER`.",
  },
  {
    name: 'chartTextAdvance',
    root: 'packages/engine/src',
    recipes: ['charts/geometry.ts'],
    pattern: /return text\.length \* fontSizePx \* (\d*\.?\d+)/,
    unit: 'fraction',
    doc: "A character's estimated width, in ems of its type size, the engine's `estimateTextWidth`.",
  },
  {
    name: 'chartTextEstimate',
    root: 'packages/engine/src',
    recipes: ['charts/cartesian.ts'],
    pattern: /export const ESTIMATED_AXIS_TEXT_PX = (\d+)/,
    unit: 'px',
    doc: "The type size the engine estimates a chart's words at, `ESTIMATED_AXIS_TEXT_PX`.",
  },
  {
    name: 'radarLabelOffset',
    root: 'packages/engine/src',
    recipes: ['charts/radar-chart.ts'],
    pattern: /const LABEL_OFFSET_PX = (\d+)/,
    unit: 'px',
    doc: "How far past a RadarChart spoke's end its axis name sits, the engine's `LABEL_OFFSET_PX`.",
  },
  {
    name: 'radarLabelTilt',
    root: 'packages/engine/src',
    recipes: ['charts/radar-chart.ts'],
    pattern: /const LABEL_TILT = (\d*\.\d+)/,
    unit: 'fraction',
    doc:
      'The sine past which a RadarChart axis name sits beside its spoke, and the cosine past ' +
      "which above or below it, the engine's `LABEL_TILT`.",
  },
  {
    name: 'chartLineEstimate',
    root: 'packages/engine/src',
    recipes: ['charts/funnel-chart.ts', 'charts/treemap.ts', 'charts/radar-chart.ts'],
    pattern: /const LINE_PX = ESTIMATED_AXIS_TEXT_PX \* (\d*\.?\d+)/,
    unit: 'fraction',
    doc: "The line the engine estimates a chart's words take, as a multiple of `chartTextEstimate`: FunnelChart's, Treemap's and RadarChart's `LINE_PX`.",
  },
  {
    name: 'chartRowLineEstimate',
    root: 'packages/engine/src',
    recipes: ['charts/grid.ts'],
    pattern: /const ROW_LABEL_LINE = (\d*\.?\d+)/,
    unit: 'fraction',
    doc: "The pitch a Heatmap's row label needs down the side, as a multiple of `chartTextEstimate`: the engine's `ROW_LABEL_LINE`.",
  },
  {
    name: 'chartMonthDays',
    root: 'packages/engine/src',
    recipes: ['charts/cartesian.ts'],
    pattern: /month: (\d+\.\d+) \* DAY_MS/,
    unit: 'fraction',
    doc: "A month's length in days when a time axis's stated granularity sets its tick count, the engine's `GRANULARITY_MS`.",
  },
  {
    name: 'chartQuarterDays',
    root: 'packages/engine/src',
    recipes: ['charts/cartesian.ts'],
    pattern: /quarter: (\d+\.\d+) \* DAY_MS/,
    unit: 'fraction',
    doc: "A quarter's length in days when a time axis's stated granularity sets its tick count, the engine's `GRANULARITY_MS`.",
  },
  {
    name: 'chartYearDays',
    root: 'packages/engine/src',
    recipes: ['charts/cartesian.ts'],
    pattern: /year: (\d+\.\d+) \* DAY_MS/,
    unit: 'fraction',
    doc: "A year's length in days when a time axis's stated granularity sets its tick count, the engine's `GRANULARITY_MS`.",
  },
  {
    name: 'chartLabelGap',
    root: 'packages/engine/src',
    recipes: ['charts/cartesian.ts'],
    pattern: /export const LABEL_GAP_PX = (\d+)/,
    unit: 'px',
    doc: 'The least room between two axis labels when the engine thins them, `LABEL_GAP_PX`.',
  },
  {
    name: 'chartLabelLine',
    root: 'packages/engine/src',
    recipes: ['charts/cartesian.ts'],
    pattern: /if \(gap < ESTIMATED_AXIS_TEXT_PX \* (\d*\.?\d+)\) return \[\]/,
    unit: 'fraction',
    doc: "How near two of a line chart's end labels may come, between their baselines, as a multiple of `chartTextEstimate`: nearer, every end label is dropped (`endLabelsFor`).",
  },
  {
    name: 'chartRuleLabelGap',
    root: 'packages/engine/src',
    recipes: ['charts/annotations.ts'],
    pattern: /const RULE_LABEL_GAP = (\d+)/,
    unit: 'px',
    doc: "The gap between a reference line, a baseline or a band's edge, and its label, the engine's `RULE_LABEL_GAP`.",
  },
  {
    name: 'chartEndLabelGap',
    root: 'packages/engine/src',
    recipes: ['charts/cartesian.ts'],
    pattern: /const END_LABEL_GAP = (\d+)/,
    unit: 'px',
    doc: "The gap between a line's endpoint marker and its end label, the engine's `END_LABEL_GAP`.",
  },
  {
    name: 'funnelMinBar',
    root: 'packages/engine/src',
    recipes: ['charts/funnel-chart.ts'],
    pattern: /const MIN_BAR_PX = (\d+)/,
    unit: 'px',
    doc: "The thinnest FunnelChart bar that still reads as a bar, the engine's `MIN_BAR_PX`.",
  },
  {
    name: 'funnelRowSpacing',
    root: 'packages/engine/src',
    recipes: ['charts/funnel-chart.ts'],
    pattern: /const ROW_SPACING = (\d*\.?\d+)/,
    unit: 'fraction',
    doc: "The share of a FunnelChart row its bar leaves empty when no step rate is drawn, the engine's `ROW_SPACING`.",
  },
  {
    name: 'funnelTextGap',
    root: 'packages/engine/src',
    recipes: ['charts/funnel-chart.ts'],
    pattern: /const TEXT_GAP_PX = (\d+)/,
    unit: 'px',
    doc: "The space between FunnelChart's label column and its bars, and between a bar's end and its value, the engine's `TEXT_GAP_PX`.",
  },
  {
    name: 'funnelLabelShare',
    root: 'packages/engine/src',
    recipes: ['charts/funnel-chart.ts'],
    pattern: /const LABEL_SHARE = (\d*\.?\d+)/,
    unit: 'fraction',
    doc: "The most of the plot's width FunnelChart's label column takes, the engine's `LABEL_SHARE`.",
  },
  {
    name: 'funnelMinRun',
    root: 'packages/engine/src',
    recipes: ['charts/funnel-chart.ts'],
    pattern: /const MIN_BAR_RUN_PX = (\d+)/,
    unit: 'px',
    doc: "The narrowest run FunnelChart's bars keep beside their values, the engine's `MIN_BAR_RUN_PX`.",
  },
  {
    name: 'treemapGroupGap',
    root: 'packages/engine/src',
    recipes: ['charts/treemap.ts'],
    pattern: /const GROUP_GAP_PX = (\d+)/,
    unit: 'px',
    doc: "The surface gap between two groups of a Treemap, the engine's `GROUP_GAP_PX`.",
  },
  {
    name: 'treemapMinPaint',
    root: 'packages/engine/src',
    recipes: ['charts/treemap.ts'],
    pattern: /const MIN_PAINT_PX = (\d+)/,
    unit: 'px',
    doc: "The least a Treemap tile is painted across, the engine's `MIN_PAINT_PX`.",
  },
  {
    name: 'treemapPlateInset',
    root: 'packages/engine/src',
    recipes: ['charts/treemap.ts'],
    pattern: /const PLATE_INSET_PX = (\d+)/,
    unit: 'px',
    doc: "A Treemap label plate's distance from its tile's top and inline-start edges, the engine's `PLATE_INSET_PX`.",
  },
  {
    name: 'treemapPlatePadding',
    recipes: ['charts/treemap.module.css'],
    pattern: /\.plate \{[^}]*?padding: (\d+)px var\(--pm-space-1\);/,
    unit: 'px',
    doc: "A Treemap label plate's padding above and below its two lines.",
  },
  {
    name: 'treemapPlateFitPadding',
    root: 'packages/engine/src',
    recipes: ['charts/treemap.ts'],
    pattern: /const PLATE_PAD_X = (\d+)/,
    unit: 'px',
    doc: "The padding across a Treemap label plate that the engine's fit test allows for on each side, `PLATE_PAD_X`: a plate is drawn only where its words and this much either side fit.",
  },
  {
    name: 'treemapReadoutMargin',
    root: 'packages/engine/src',
    recipes: ['charts/treemap.ts'],
    pattern: /const READOUT_MARGIN_PX = (\d+)/,
    unit: 'px',
    doc: "How close to the plot's top and bottom a Treemap's readout is centred, the engine's `READOUT_MARGIN_PX`.",
  },
  {
    name: 'authNarrowIllustrationWidth',
    recipes: ['archetypes/auth-page.module.css'],
    pattern: /\.illustration \{[^}]*?flex-basis: calc\(var\(--pm-space-6\) \* (\d+)\)/,
    unit: 'multiple',
    of: 'space.6',
    doc: "The width AuthPage's illustration takes beside the form in a narrower window.",
  },
  {
    name: 'authNarrowGap',
    recipes: ['archetypes/auth-page.module.css'],
    pattern:
      /\.illustrated \.column \{[^}]*?gap: calc\(var\(--pm-space-6\) \* (\d+) \+ var\(--pm-space-3\)\)/,
    unit: 'multiple',
    of: 'space.6',
    doc: "The gap between AuthPage's illustration and its form in a narrower window, one `space.3` more.",
  },
  {
    name: 'sliderTrackWidth',
    recipes: ['controls/slider.module.css'],
    pattern: new RegExp(String.raw`\.track \{[^}]*?inline-size: ${spaceTen}`),
    unit: 'space10',
    doc: "The width a Slider's track asks for, which a row that sizes its items to their content gives it.",
  },
  {
    name: 'listItemTextMeasure',
    recipes: ['structure/list.module.css'],
    pattern: new RegExp(String.raw`\.text \{[^}]*?flex: 1 1 min\(${spaceTen}`),
    unit: 'space10',
    doc: "The width a List item's text asks for beside its meta and trailing part, never more than three fifths of the row.",
  },
  {
    name: 'sliderGrabScale',
    recipes: ['controls/slider.module.css'],
    pattern: /\.thumb\[data-state='dragging'\] \{[^}]*?transform: scale\((\d*\.?\d+)\)/,
    unit: 'fraction',
    doc: "The scale a Slider's thumb grows to while it is dragged.",
  },
  {
    name: 'stepperPopFrom',
    recipes: ['structure/stepper.module.css'],
    pattern: /@keyframes pm-stepper-pop \{\s*from \{[^}]*?transform: scale\((\d*\.?\d+)\)/,
    unit: 'fraction',
    doc: "The scale a Stepper's check pops in from when its step is completed.",
  },
  {
    name: 'splitPaneStep',
    root: 'packages/react-ui/src',
    recipes: ['layout/SplitPane.tsx'],
    pattern: /const STEP = (\d*\.?\d+)/,
    unit: 'fraction',
    doc: "How far an arrow key moves a SplitPane's divider, as a share of the split, the web's `STEP`.",
  },
  {
    name: 'splitPanePageStep',
    root: 'packages/react-ui/src',
    recipes: ['layout/SplitPane.tsx'],
    pattern: /const PAGE_STEP = (\d*\.?\d+)/,
    unit: 'fraction',
    doc: "How far Page Up and Page Down move a SplitPane's divider, as a share of the split, the web's `PAGE_STEP`.",
  },
  {
    name: 'imageEditorZoomStep',
    root: 'packages/react-ui/src',
    recipes: ['controls/ImageEditor.tsx'],
    pattern: /const ZOOM_SLIDER_STEP = (\d+)/,
    unit: 'percent',
    doc: "The step of ImageEditor's zoom, as a fraction of the zoom that covers the frame, the web's `ZOOM_SLIDER_STEP`.",
  },
  {
    name: 'imageEditorPanStep',
    root: 'packages/react-ui/src',
    recipes: ['controls/ImageEditor.tsx'],
    pattern: /const PAN_STEP = (\d+)/,
    unit: 'px',
    doc: "How far an arrow key pans ImageEditor's picture, the web's `PAN_STEP`.",
  },
  {
    name: 'imageEditorPanStepLarge',
    root: 'packages/react-ui/src',
    recipes: ['controls/ImageEditor.tsx'],
    pattern: /const PAN_STEP_LARGE = (\d+)/,
    unit: 'px',
    doc: "How far an arrow key with Shift pans ImageEditor's picture, the web's `PAN_STEP_LARGE`.",
  },
  {
    name: 'imageEditorGridOpacity',
    recipes: ['controls/image-editor.module.css'],
    pattern: /\.grid \{[^}]*?opacity: (\d*\.?\d+);/,
    unit: 'fraction',
    doc: "The opacity of ImageEditor's rule-of-thirds lines, drawn while the picture is panned.",
  },
  {
    name: 'signaturePadWidth',
    recipes: ['controls/signature-pad.module.css'],
    pattern: new RegExp(String.raw`\.root \{[^}]*?max-inline-size: ${spaceTen}`),
    unit: 'space10',
    doc: "SignaturePad's widest width: a pad wider than a hand signs across is taller than a signature needs.",
  },
  {
    name: 'signatureAspectSm',
    ...signatureConventions,
    pattern: /const ASPECTS[^=]*= \{[^}]*?\bsm: (\d+(?:\.\d+)?)/,
    unit: 'fraction',
    doc: "A small SignaturePad's width over its height, the engine's `ASPECTS.sm`.",
  },
  {
    name: 'signatureAspectMd',
    ...signatureConventions,
    pattern: /const ASPECTS[^=]*= \{[^}]*?\bmd: (\d+(?:\.\d+)?)/,
    unit: 'fraction',
    doc: "SignaturePad's width over its height at its default size, the engine's `ASPECTS.md`.",
  },
  {
    name: 'signatureAspectLg',
    ...signatureConventions,
    pattern: /const ASPECTS[^=]*= \{[^}]*?\blg: (\d+(?:\.\d+)?)/,
    unit: 'fraction',
    doc: "A large SignaturePad's width over its height, the engine's `ASPECTS.lg`.",
  },
  {
    name: 'signatureInk',
    ...signatureConventions,
    pattern: /const INK = (\d*\.?\d+)/,
    unit: 'fraction',
    doc: "A signature's mean line width, as a share of the pad's height, the engine's `INK`.",
  },
  {
    name: 'signatureThin',
    ...signatureConventions,
    pattern: /const THIN = (\d*\.?\d+)/,
    unit: 'fraction',
    doc: "A signature's narrowest line, as a multiple of its mean width, the engine's `THIN`.",
  },
  {
    name: 'signatureSpread',
    ...signatureConventions,
    pattern: /const SPREAD = (\d*\.?\d+)/,
    unit: 'fraction',
    doc: "How much wider a signature's heaviest line is than its narrowest, as a multiple of its mean width, the engine's `SPREAD`.",
  },
  {
    name: 'signatureMinStep',
    ...signatureConventions,
    pattern: /const MIN_STEP = (\d*\.?\d+)/,
    unit: 'fraction',
    doc: "The least distance, in pad heights, a sample must move from the last point to add one, the engine's `MIN_STEP`.",
  },
  {
    name: 'signatureFast',
    ...signatureConventions,
    pattern: /const FAST = (\d*\.?\d+)/,
    unit: 'fraction',
    doc: "The speed, in pad heights per millisecond, at which a signature's line is at its lightest, the engine's `FAST`.",
  },
  {
    name: 'signatureKeep',
    ...signatureConventions,
    pattern: /const KEEP = (\d*\.?\d+)/,
    unit: 'fraction',
    doc: "How much of the last point's weight a new point keeps, the engine's `KEEP`.",
  },
  {
    name: 'signatureRestWeight',
    ...signatureConventions,
    pattern: /const REST_WEIGHT = (\d*\.?\d+)/,
    unit: 'fraction',
    doc: "A stroke's first weight where no pen reports a pressure, the engine's `REST_WEIGHT`.",
  },
]

/**
 * Where a number is read from, for its doc comment: each recipe in backticks,
 * relative to the recipes, or from the repository's root when the number names
 * another `root`.
 */
export function recipeSources(number: RecipeNumber): string {
  return number.recipes
    .map((recipe) => `\`${number.root === undefined ? recipe : `${number.root}/${recipe}`}\``)
    .join(', ')
}

/** A recipe's text without its comments, so a pattern sees declarations only. */
const withoutComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '')

/** Each number's value, read from `recipes` (a path under its number's `root` → the file's text). */
export function readRecipeNumbers(
  recipes: Readonly<Record<string, string>>,
  numbers: readonly RecipeNumber[] = RECIPE_NUMBERS,
): { number: RecipeNumber; value: number }[] {
  const twice = numbers.find(
    (number, index) => numbers.findIndex((other) => other.name === number.name) !== index,
  )
  if (twice !== undefined) {
    throw new Error(`native contracts: RECIPE_NUMBERS names ${twice.name} twice`)
  }
  return numbers.map((number) => {
    const found = number.recipes.flatMap((recipe) => {
      const css = recipes[recipe]
      const where = `${number.root ?? RECIPES}/${recipe}`
      if (css === undefined) {
        throw new Error(`native contracts: ${number.name} reads ${where}, which is not there`)
      }
      const global = new RegExp(number.pattern.source, `${number.pattern.flags.replace('g', '')}g`)
      const matches = [...withoutComments(css).matchAll(global)].map((match) =>
        match[1] === undefined ? 1 : Number(match[1]),
      )
      if (matches.length === 0) {
        throw new Error(
          `native contracts: ${number.name}: ${where} has nothing that matches ${number.pattern}`,
        )
      }
      return matches
    })
    const values = [...new Set(found)]
    if (values.length !== 1) {
      throw new Error(
        `native contracts: ${number.name} reads ${values.join(' and ')} from ${number.recipes.join(', ')}, ` +
          'which must agree',
      )
    }
    return { number, value: values[0] as number }
  })
}
