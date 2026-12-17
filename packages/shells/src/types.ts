import ts from 'typescript'

import { ICON_ROLES } from '@polymorph/engine'

import { CHART_HELPERS } from './chart-frame'
import { DATE_FIELD_HELPERS } from './date-field'

/**
 * A prop's type as the registry prints it, read back as TypeScript and
 * rewritten for a framework that is not React.
 *
 * The registry prints each prop's type from the React vocabulary's checker,
 * expanded: an `IconRole` prop is a union of every role, a `boolean` is
 * `false | true`, an event prop names React's synthetic event types. This
 * module parses the printed text and writes it back in the shared vocabulary
 * of types: the roles union is `IconRole`, the space steps are `SpaceStep`,
 * `false | true` is `boolean`, a React event is the DOM event it wraps and a
 * React ref is the framework's own. What is left are the names the member
 * declares (`TabDescriptor`) and the foundation's (`LayoutPatch`).
 */

const ROLES = new Set<string>(ICON_ROLES)
const STEPS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']

/** React's synthetic events, by the DOM event each wraps. */
const EVENTS: Readonly<Record<string, string>> = {
  MouseEvent: 'MouseEvent',
  PointerEvent: 'PointerEvent',
  KeyboardEvent: 'KeyboardEvent',
  FocusEvent: 'FocusEvent',
  ChangeEvent: 'Event',
  FormEvent: 'Event',
  SyntheticEvent: 'Event',
  CompositionEvent: 'CompositionEvent',
  ClipboardEvent: 'ClipboardEvent',
  DragEvent: 'DragEvent',
  UIEvent: 'UIEvent',
}

/** React's handler aliases, by the DOM event their one parameter is. */
const HANDLERS: Readonly<Record<string, string>> = {
  ReactEventHandler: 'Event',
  CompositionEventHandler: 'CompositionEvent',
  MouseEventHandler: 'MouseEvent',
  KeyboardEventHandler: 'KeyboardEvent',
  FocusEventHandler: 'FocusEvent',
  ChangeEventHandler: 'Event',
  PointerEventHandler: 'PointerEvent',
}

/** Names that are the language's or the DOM's, and need no declaration. */
const AMBIENT = new Set([
  'Array',
  'ReadonlyArray',
  'ReadonlySet',
  'Set',
  'Record',
  'Readonly',
  'Partial',
  'Promise',
  'Date',
  'File',
  'FileList',
  'Event',
  'Element',
  'HTMLElement',
  'HTMLInputElement',
  'HTMLTextAreaElement',
  'HTMLButtonElement',
  'HTMLDivElement',
  'HTMLAnchorElement',
  'HTMLFormElement',
  'Ref',
  'VNode',
  ...Object.values(EVENTS),
])

/** The foundation's types (`@polymorph/vue`), which a member imports instead of declaring. */
export const FOUNDATION_TYPES = new Set([
  'IconRole',
  // BrandMark's closed set, which ChoiceCard's option names (`brand`).
  'BrandName',
  'LayoutPatch',
  // The lawful grid's, which a member's appearance type is written over (`ButtonAppearance`).
  'LawfulVariants',
  'SpaceStep',
  'ControlSize',
  // DurationInput's units, the engine's duration arithmetic's.
  'DurationUnit',
  'FileRejection',
  'MarkdownBlock',
  'MarkdownInline',
  // Which pictures a reply draws (`images`).
  'MarkdownImages',
  // The date and time values the engine re-exports from `@internationalized/date`.
  'Time',
  'CalendarDateTime',
  // The toast store's: an action, the engine's, and a record, each foundation's own.
  'ToastAction',
  'ToastRecord',
  // The chart grammar, from the engine's chart entry, and the types one chart's props name.
  'ChartAnnotation',
  'ChartBaseline',
  'ChartMessages',
  'ChartSeries',
  'ChartTooltipConfig',
  'ChartXAxis',
  'ChartYAxis',
  'ValueFormat',
  'DonutCenter',
  'DonutSegment',
  'FunnelStage',
  'HeatmapValue',
  'HeatmapYAxis',
  'HistogramXAxis',
  'RadarAxis',
  'ScatterBubble',
  'TreemapItem',
  // The rich-text document and its editor, from the engine's two rich-text entries.
  'RichTextDocument',
  'RichTextEntity',
  'RichTextFormat',
  'RichTextRange',
  'RichTextEditor',
  'RichTextEditorEvent',
  'RichTextEditorState',
  'RichTextSuggestionKey',
  // What SortableList's engine reports after each step (`attachSortable`).
  'SortableStep',
  // What Board's engine reports after each step (`attachBoard`).
  'BoardStep',
  // What RichTextContent draws for a document (`richTextDrawing`).
  'RichTextDrawnBlock',
  'RichTextDrawnInline',
  // SignaturePad's value, and the stroke being drawn.
  'SignatureDraft',
  'SignaturePoint',
  'SignatureStroke',
])

/**
 * The engine's helpers an expression may call: the framework-free conventions
 * every foundation re-exports from `@polymorph/engine`, which the React members
 * import too. Each renderer adds its foundation's own helpers and imports all of
 * them from its foundation. A foundation may wrap one for its framework: Solid's
 * `anchorProps` names the focus handlers the way Solid spells them.
 */
export const ENGINE_HELPERS: readonly string[] = [
  // Focus and key handling a machine leaves to its renderer, and the overlay's trigger anchor.
  'syncTriggerAnchor',
  'anchorProps',
  'roveRadio',
  // Whether a right-to-left layout mirrors an icon role, which Icon marks for its recipe.
  'iconMirrors',
  'followHighlight',
  'returnFocus',
  'revealInline',
  // The travel of SegmentedControl's chip between its segments, and the spring of a mark whose
  // place the stylesheet or a machine sets (Switch's thumb, the Tabs rule).
  'slideIndicator',
  'followPlace',
  // AutoHeight's ease to its new natural height after a change of `when`.
  'followHeight',
  // A scroll region held at its end while content arrives (ChatThread, LogView).
  'followEnd',
  'jumpToEnd',
  // The rows of a long list that are in view (VirtualList), and what an agent reads and picks in one.
  'virtualWindow',
  'updateVirtualWindow',
  'firstVirtualRange',
  'virtualRows',
  'virtualListRecords',
  'virtualListChoices',
  'readVirtualList',
  'chooseVirtualRow',
  // The section of a page the reader is in (TableOfContents).
  'watchSections',
  'jumpToSection',
  // Where focus goes when a MasterDetailPage changes what it draws.
  'masterDetailFocus',
  'masterDetailHolds',
  // Menubar's keyboard model: the bar's keys and tab stop, the hand-off and the phone form.
  'roveMenubar',
  'menubarStop',
  'menubarNeighbour',
  'menubarEdge',
  'menubarEntries',
  // The agent registry, which a description's agent block registers with, and the two DOM
  // helpers its actions write through.
  'agentMember',
  'agentFill',
  'agentPress',
  // What an agent chooses among in a menu, and how a choice runs.
  'menuChoices',
  'chooseMenuEntry',
  'menubarChoices',
  'chooseMenubarEntry',
  // Where focus goes when an anchored overlay closes, a new page's arrival (AppShell), and a
  // FormPage's new step.
  'anchorFocusReturns',
  'arriveAtPage',
  'focusFromScript',
  'followFormSteps',
  // What an agent goes to in AppShell's rail, read from the rail in the document, and how.
  'railDestinations',
  'currentRailDestination',
  'goToRailDestination',
  // Whether the rail's destinations fit the bar AppShell draws on a phone.
  'railFitsBar',
  // How a resizable AppShell's handle moves its rail, and whether a click on it is a press.
  'beginRailDrag',
  'endRailDrag',
  'markRailHandle',
  'railDragWidth',
  'railPress',
  'railWidthForKey',
  // The application's navigation, which the application provider gives every member that routes,
  // and whether a click on a link would navigate this tab.
  'appNavigation',
  'clickNavigatesHere',
  // What an agent picks in a List, read from the list in the document, and how; the actions of
  // its rows, how one runs, and the boxes of each row's menu of them, which the List withholds.
  'listItems',
  'currentListItem',
  'chooseListItem',
  'listActions',
  'runListAction',
  'listActionMenus',
  // A List row's touch swipe, which shows the first enabled actions of an edge in its tray.
  'attachSwipeActions',
  'swipeTrayActions',
  // SortableList's moves by a drag, the keys or a press, its order read through its rows, and the
  // move an agent asks for.
  'attachSortable',
  'moveSortableRow',
  'sortableOrder',
  'SORTABLE_REST',
  // Board's moves by a drag, the keys or a press, its cards read through their columns, the
  // move an agent asks for, and the card an agent opens.
  'attachBoard',
  'moveBoardCard',
  'chooseBoardCard',
  'boardPlacement',
  'BOARD_REST',
  // What an agent opens and closes in a JsonTree, read from its toggles in the document, and how.
  'jsonTreeBranches',
  'jsonTreeExpanded',
  'setJsonTreeBranch',
  // What an agent reads from a Table's sortable headers, and how it asks for a sort.
  'tableSortColumns',
  'tableSort',
  'pressTableSort',
  // Whether a press reached a clickable table row as the row's own, not a control's in it.
  'rowOwnsPress',
  // Which of a DataTable's columns leave it for want of room.
  'fitTableColumns',
  'beginColumnDrag',
  'columnDragWidth',
  'columnWidthForKey',
  'endColumnDrag',
  'markColumnSeparators',
  // What an agent picks among a chart's marks, read through its reading, and how.
  'chartMarks',
  'chooseChartMark',
  'chartPosition',
  'readChartPosition',
  // What an agent hides and shows in a chart's legend, read from its keys in the document, and how.
  'chartSeries',
  'chartHiddenSeries',
  'toggleChartSeries',
  // What an agent reads of a chart's brush, and how it builds a range with the brush's own keys.
  'chartRange',
  'brushChartRange',
  // The one way a member writes the clipboard (CopyButton, CodeBlock), which never throws or rejects.
  'copyText',
  // A field that holds a secret, and the write of its value through the property, which no
  // attribute mirrors (Input, OTPInput).
  'secretField',
  'writeSecret',
  // The rest of the engine's conventions.
  'devWarning',
  'watchArchetypeInPage',
  'watchContentInset',
  'spacingAttrs',
  'fitTextarea',
  // Keys an input method is handling, and Escape held for a text field inside a dialog.
  'composingKey',
  'holdFieldEscape',
  // The labels that name a field, which MultiSelect's list refers to when no prop names the field.
  'fieldLabelIds',
  // The arrow key toward a line's start in an element's writing direction (TagInput's chips).
  'lineStartKey',
  // Where focus goes once a removed file or attachment has left its list.
  'focusAfterListRemoval',
  'modalFocusTarget',
  // Where focus goes when the control an overlay returns to, or a region that holds focus, has
  // left the page, and when a toast that holds focus leaves; and the control a modal surface is
  // opened from, a menu's trigger for a command in the menu.
  'focusPlace',
  'openedFrom',
  'focusReturnTarget',
  'focusAfterRemoval',
  'focusAfterToast',
  'followToastFocus',
  // When a toast viewport's timers wait, how much of a card's time is left, and what the
  // live regions say.
  'holdToastTimers',
  'toastClock',
  'toastTimeLeft',
  'announceToasts',
  'TOAST_QUIET',
  // The layer a toast viewport is drawn in, inside the topmost modal surface while one is open,
  // and the Escape a card acts on there.
  'openToastLayer',
  'toastEscape',
  'avatarTone',
  'initialsOf',
  'paginationWindow',
  'PAGINATION_ELLIPSIS',
  'TOOLTIP_DELAY_MS',
  'TOOLTIP_SKIP_DELAY_MS',
  // A tooltip's close on scroll and on the pointer leaving, held off while the keyboard holds its
  // control.
  'closeTooltipOnScroll',
  'holdTooltipFromPointer',
  // An icon-only Button's label, shown on hover and keyboard focus.
  'nameTip',
  // The `swap` pattern: content that changes in place in a control-sized slot (Button's label,
  // CodeBlock's glyph, ToolCall's status glyph).
  'swapContent',
  'formatBytes',
  'gateFiles',
  'promptToken',
  'promptPick',
  'relativeTimePhrase',
  'clockTime',
  'spokenDuration',
  'pauseOtherPlayers',
  // VideoPlayer's keys, captions, buffered range, volume words and full screen.
  'bufferedEnd',
  'canFillScreen',
  'captionTrackIndex',
  'fillsScreen',
  'followCaptions',
  'toggleFillScreen',
  'VIDEO_CONTROLS_REST_MS',
  'VIDEO_SEEK_STEP',
  'VIDEO_VOLUME_STEP',
  'videoKey',
  'volumeText',
  // DurationInput's arithmetic, and the seconds an agent sets.
  'agentDuration',
  'commitDuration',
  'durationDraft',
  'durationKey',
  'durationSegments',
  'typeIntoDuration',
  'typeTextIntoDuration',
  'countdownMoment',
  'countdownLeft',
  'countdownClock',
  'countdownSpoken',
  'followCountdown',
  // Rating's model, its clear rule and its keys.
  'ratingModel',
  'ratingPress',
  'roveRating',
  // EmojiPicker's categories, rows and keys, and Reactions' pills, words and what a choice adds.
  'emojiPickerModel',
  'emojiPickerWords',
  'emojiRows',
  'offersEmoji',
  'roveEmojiGrid',
  'roveEmojiTabs',
  'reactionPills',
  'reactionsWords',
  'reactionAdds',
  'checkAgentReaction',
  'diffLines',
  'diffRuns',
  'highlightRuns',
  'tourTarget',
  'tourTargetRect',
  'revealTourTarget',
  'tourPlacement',
  'tourViewport',
  'qrSymbol',
  'qrPath',
  'QR_QUIET_ZONE',
  'sparklineGeometry',
  'COLOR_INPUT_REST',
  // NumberInput's reading of a figure in its locale, and of a currency written another way.
  'readsAsFigure',
  'withoutOtherCurrency',
  // PhoneInput's model.
  'commitPhone',
  'isPhoneValue',
  'phoneCountries',
  'phoneCountryOptions',
  'phoneDefaultCountry',
  'phoneDraft',
  'readPhone',
  'parseMarkdown',
  'inlineText',
  'markdownHeadingLevel',
  'markdownShallowestHeading',
  'markdownEndsInProse',
  'markdownImageShown',
  // The rule for an address from content, and the domain a cited source shows.
  'contentAddress',
  'sourceDomain',
  // The syntax highlighter's: a language's grammar, fetched once, and the runs of code it draws.
  'loadCodeLanguage',
  'codeTokens',
  'codeLines',
  'diffSideTokens',
  'diffRowTokens',
  'TOAST_TONE_ICON',
  // What an agent reads from the notices a Toast viewport shows, and how it answers one.
  'toastNotices',
  'toastDetails',
  'dismissToastNotice',
  'actOnToastNotice',
  // The theme runtime's: ModeSwitch applies the reader's choice.
  'setMode',
  // RichTextInput's: the document, the editor it mounts, a toolbar's roving tab stop and keys,
  // the places of the selection bar and of the suggestion list, focus entering and leaving the
  // field, a press on its label and a form's reset.
  'createRichTextEditor',
  'emptyRichText',
  'isRichTextEmpty',
  'isRichTextNewer',
  'RICH_TEXT_FORMATS',
  'richTextFromText',
  'richTextHref',
  'richTextLength',
  'richTextPlainText',
  'serializeRichText',
  'toolbarStop',
  'syncToolbarStop',
  'toolbarKeydown',
  'toolbarFocusIn',
  'toolbarFocusOut',
  'toolbarPress',
  'enterToolbar',
  'holdToolbarEscape',
  'toolbarLosesFocus',
  // Toolbar's: how many of its items fit in its row.
  'watchToolbarFit',
  'placeSelectionBar',
  'followSelectionBar',
  // A typeable field's sheet on a phone.
  'holdSheetKeyboard',
  'followSheetField',
  'placeTokenList',
  'idPart',
  'focusOnLabelPress',
  'followFieldFocus',
  'followFormReset',
  'followForm',
  // RichTextContent's: the drawing of a document, a reader's selection in it, and a press or a
  // key on a highlight.
  'richTextDrawing',
  'richTextPositionAttrs',
  'richTextAnnotations',
  'mapRichTextSelection',
  'richTextSelectionBox',
  'richTextPressedAnnotation',
  'richTextKeyedAnnotation',
  'RICH_TEXT_STOP',
  // SignaturePad's: a pointer's samples recorded into a stroke, a stroke's ink, and the box the
  // ink is drawn in at each size.
  'drawSignatureStroke',
  'signatureAspect',
  'signatureStrokePath',
  'signatureView',
  // The chart engine's, which the chart frame's builders name (`chart-frame.ts`).
  ...CHART_HELPERS,
  // The segmented field's, which the date field's builders name (`date-field.ts`).
  ...DATE_FIELD_HELPERS,
  // EventCalendar's layout and keys, the view an agent sets, and how an agent chooses an event.
  'agentCalendarView',
  'eventCalendarChoices',
  'eventCalendarDate',
  'eventCalendarEvents',
  'eventCalendarHours',
  'eventCalendarKeyDate',
  'eventCalendarLayout',
  'eventCalendarNow',
  'eventCalendarStep',
  'eventCalendarTimeOfDay',
  'eventCalendarToday',
  'pressEventCalendarEvent',
  'revealEventCalendarHour',
]

export interface PrintedType {
  /** The type, rewritten. */
  text: string
  /** Names it references that are neither ambient nor written out. */
  names: string[]
}

function parseType(printed: string): { node: ts.TypeNode; source: ts.SourceFile } {
  const source = ts.createSourceFile(
    'printed.ts',
    `type __T = ${printed}`,
    ts.ScriptTarget.ESNext,
    true,
  )
  const alias = source.statements[0]
  if (alias === undefined || !ts.isTypeAliasDeclaration(alias)) {
    throw new Error(`shells: cannot read the printed type ${printed}`)
  }
  return { node: alias.type, source }
}

const literalText = (node: ts.TypeNode): string | null =>
  ts.isLiteralTypeNode(node)
    ? ts.isStringLiteral(node.literal)
      ? `"${node.literal.text}"`
      : ts.isNumericLiteral(node.literal)
        ? node.literal.text
        : node.literal.kind === ts.SyntaxKind.TrueKeyword
          ? 'true'
          : node.literal.kind === ts.SyntaxKind.FalseKeyword
            ? 'false'
            : null
    : null

/**
 * The printed type, rewritten. `undefined` leaves every union, because an
 * optional prop says it once.
 */
export function rewriteType(printed: string): PrintedType {
  const { node, source } = parseType(printed)
  const names = new Set<string>()

  const write = (type: ts.TypeNode): string => {
    if (ts.isUnionTypeNode(type)) {
      const members = type.types.filter((member) => member.kind !== ts.SyntaxKind.UndefinedKeyword)
      const literals = members.map(literalText)
      const out: string[] = []
      const strings = members.filter((_, at) => {
        const literal = literals[at]
        return literal?.startsWith('"') === true && ROLES.has(literal.slice(1, -1))
      })
      const isRoles = strings.length === ROLES.size
      const numbers = new Set(literals.filter((text) => text !== null && /^\d+$/.test(text)))
      const isSteps = STEPS.every((step) => numbers.has(step)) && numbers.size === STEPS.length
      let wroteBoolean = false
      let wroteRoles = false
      let wroteSteps = false
      members.forEach((member, at) => {
        const literal = literals[at] ?? null
        if (literal === 'true' || literal === 'false') {
          const other = literal === 'true' ? 'false' : 'true'
          if (literals.includes(other)) {
            if (!wroteBoolean) out.push('boolean')
            wroteBoolean = true
            return
          }
        }
        if (isRoles && literal !== null && strings.includes(member)) {
          if (!wroteRoles) {
            out.push('IconRole')
            names.add('IconRole')
          }
          wroteRoles = true
          return
        }
        if (isSteps && literal !== null && numbers.has(literal)) {
          if (!wroteSteps) {
            out.push('SpaceStep')
            names.add('SpaceStep')
          }
          wroteSteps = true
          return
        }
        out.push(write(member))
      })
      return out.length === 0 ? 'undefined' : out.join(' | ')
    }
    if (ts.isLiteralTypeNode(type)) {
      const literal = literalText(type)
      return literal ?? type.getText(source)
    }
    if (ts.isParenthesizedTypeNode(type)) return `(${write(type.type)})`
    if (ts.isArrayTypeNode(type)) {
      const element = write(type.elementType)
      return /[|&]/.test(element) && !element.startsWith('(') ? `(${element})[]` : `${element}[]`
    }
    if (ts.isTypeOperatorNode(type)) {
      return `${ts.tokenToString(type.operator)} ${write(type.type)}`
    }
    if (ts.isTupleTypeNode(type))
      return `[${type.elements.map((member) => write(member as ts.TypeNode)).join(', ')}]`
    if (ts.isNamedTupleMember(type)) return `${type.name.text}: ${write(type.type)}`
    if (ts.isFunctionTypeNode(type)) {
      const parameters = type.parameters.map(
        (parameter) =>
          `${parameter.name.getText(source)}${parameter.questionToken ? '?' : ''}: ${
            parameter.type ? write(parameter.type) : 'unknown'
          }`,
      )
      return `(${parameters.join(', ')}) => ${write(type.type)}`
    }
    if (ts.isTypeLiteralNode(type)) {
      const members = type.members.map((member) => {
        if (ts.isPropertySignature(member) && member.type) {
          return `${member.name.getText(source)}${member.questionToken ? '?' : ''}: ${write(member.type)}`
        }
        return member.getText(source)
      })
      return `{ ${members.join('; ')} }`
    }
    if (ts.isTypeReferenceNode(type)) {
      const name = type.typeName.getText(source)
      const args = type.typeArguments ?? []
      if (name in EVENTS) return EVENTS[name] as string
      if (name in HANDLERS) return `(event: ${HANDLERS[name]}) => void`
      if (name === 'Ref') {
        names.add('Ref')
        return `Ref<${args.map(write).join(', ')} | null>`
      }
      if (!AMBIENT.has(name)) names.add(name)
      return args.length === 0 ? name : `${name}<${args.map(write).join(', ')}>`
    }
    switch (type.kind) {
      case ts.SyntaxKind.StringKeyword:
        return 'string'
      case ts.SyntaxKind.NumberKeyword:
        return 'number'
      case ts.SyntaxKind.BooleanKeyword:
        return 'boolean'
      case ts.SyntaxKind.VoidKeyword:
        return 'void'
      case ts.SyntaxKind.UnknownKeyword:
        return 'unknown'
      case ts.SyntaxKind.AnyKeyword:
        return 'any'
      case ts.SyntaxKind.NullKeyword:
        return 'null'
      case ts.SyntaxKind.UndefinedKeyword:
        return 'undefined'
      case ts.SyntaxKind.NeverKeyword:
        return 'never'
    }
    return type.getText(source)
  }

  return { text: write(node), names: [...names].sort() }
}

/** One parameter of an event, rewritten. */
export interface EventParameter {
  name: string
  type: string
}

/**
 * An event prop's parameters: the parameters of the function type it holds,
 * rewritten. A prop whose type is a union of function types (`Accordion`'s
 * `onValueChange`, single or multiple) has one parameter list, each position a
 * union of the alternatives.
 */
export function eventParameters(printed: string): {
  parameters: EventParameter[]
  names: string[]
} {
  const { node, source } = parseType(printed)
  const functions: ts.FunctionTypeNode[] = []
  const handlers: string[] = []
  const visit = (type: ts.TypeNode) => {
    if (ts.isUnionTypeNode(type)) type.types.forEach(visit)
    else if (ts.isParenthesizedTypeNode(type)) visit(type.type)
    else if (ts.isFunctionTypeNode(type)) functions.push(type)
    else if (ts.isTypeReferenceNode(type) && type.typeName.getText(source) in HANDLERS) {
      handlers.push(HANDLERS[type.typeName.getText(source)] as string)
    }
  }
  visit(node)
  if (handlers.length > 0)
    return { parameters: [{ name: 'event', type: handlers[0] as string }], names: [] }

  const names = new Set<string>()
  const width = Math.max(0, ...functions.map((fn) => fn.parameters.length))
  const parameters: EventParameter[] = []
  for (let at = 0; at < width; at += 1) {
    const types: string[] = []
    let name = `arg${at}`
    for (const fn of functions) {
      const parameter = fn.parameters[at]
      if (parameter === undefined) continue
      name = parameter.name.getText(source)
      const rewritten = rewriteType(parameter.type ? parameter.type.getText(source) : 'unknown')
      rewritten.names.forEach((entry) => names.add(entry))
      if (!types.includes(rewritten.text)) types.push(rewritten.text)
    }
    parameters.push({ name, type: types.join(' | ') })
  }
  return { parameters, names: [...names].sort() }
}

/** The parameter of a render prop, rewritten: the scoped slot's props. */
export function renderParameter(printed: string): PrintedType | null {
  const { node, source } = parseType(printed)
  let found: ts.FunctionTypeNode | undefined
  const visit = (type: ts.TypeNode) => {
    if (ts.isUnionTypeNode(type)) type.types.forEach(visit)
    else if (ts.isParenthesizedTypeNode(type)) visit(type.type)
    else if (ts.isFunctionTypeNode(type)) found ??= type
  }
  visit(node)
  const parameter = found?.parameters[0]
  if (parameter?.type === undefined) return null
  return rewriteType(parameter.type.getText(source))
}
