/**
 * The contract fields a native rendering does not draw, each with the reason.
 *
 * A member keeps its props on every platform, so a prop that means nothing on
 * a phone is still a field of the member's contract there. An app can pass it,
 * and nothing shows. Each such field is listed here once. The law of drawn
 * props (`drawn.ts`, run by `laws.test.ts` and `kotlin-laws.test.ts`) fails on
 * a field no entry names that a rendering never reads, or reads only to write
 * it into its identifier. It also fails on an entry that names a field a
 * rendering reads for anything else. The identifier (`pmMember`'s attributes)
 * is what the tests and the audits read: no person sees or hears it, so a prop
 * recorded there and nowhere else is listed here.
 */
export interface UndrawnProps {
  /**
   * The fields, as the contract names them. A field of the member's own props
   * is its name (`ariaLabelledby`). A field of any other struct of the
   * contract is the struct's name without `PM`, a dot, and the field
   * (`CitationSource.snippet`).
   */
  props: readonly string[]
  /** Why the renderings listed do not draw them. */
  reason: string
  /**
   * The members whose SwiftUI rendering draws none of the props it has of
   * these: it never reads them, or reads them only for its identifier.
   */
  ios?: readonly string[]
  /** The same for the members' Compose renderings. */
  android?: readonly string[]
}

/** The members with a form control's document wiring, on both platforms. */
const NAMED_CONTROLS = [
  'Checkbox',
  'CheckboxGroup',
  'ColorInput',
  'Combobox',
  'DatePicker',
  'DateRangePicker',
  'DurationInput',
  'Input',
  'Listbox',
  'MonthInput',
  'MultiSelect',
  'NumberInput',
  'OTPInput',
  'PasswordInput',
  'PhoneInput',
  'PromptInput',
  'RadioGroup',
  'Rating',
  'SearchInput',
  'Select',
  'Switch',
  'TagInput',
  'Textarea',
  'TimeInput',
  'TreeSelect',
] as const

/** The members that take the ids of the elements that label or describe them, on both platforms. */
const RELATED_BY_ID = [
  'AvatarButton',
  'Button',
  'Calendar',
  'Checkbox',
  'CheckboxGroup',
  'ChoiceCard',
  'ColorInput',
  'Combobox',
  'CopyButton',
  'DatePicker',
  'DateRangePicker',
  'DurationInput',
  'FileUpload',
  'InlineEdit',
  'Input',
  'Link',
  'Listbox',
  'MonthInput',
  'MultiSelect',
  'NumberInput',
  'OTPInput',
  'PasswordInput',
  'PhoneInput',
  'ProviderButton',
  'RadioGroup',
  'Rating',
  'SearchInput',
  'Select',
  'SignaturePad',
  'Slider',
  'SplitButton',
  'Switch',
  'TagInput',
  'Textarea',
  'TimeInput',
  'TreeSelect',
] as const

/** The controls that say they are required only through their FormField, on both platforms. */
const REQUIRED_BY_FIELD = [
  'CheckboxGroup',
  'ChoiceCard',
  'ColorInput',
  'Combobox',
  'DatePicker',
  'DateRangePicker',
  'DurationInput',
  'FileUpload',
  'Input',
  'Listbox',
  'MonthInput',
  'MultiSelect',
  'NumberInput',
  'OTPInput',
  'PasswordInput',
  'PhoneInput',
  'RadioGroup',
  'Select',
  'Slider',
  'TagInput',
  'Textarea',
  'TimeInput',
  'TreeSelect',
] as const

/** The layout and scope members that take the web's element name, on both platforms. */
const ELEMENT_BY_NAME = ['Card', 'DensityScope', 'Grid', 'Inline', 'Stack', 'ToneScope'] as const

export const UNDRAWN: readonly UndrawnProps[] = [
  {
    props: ['id'],
    reason:
      'The web element’s id, which a label, an ARIA relation or a script points at. A SwiftUI ' +
      'view and a Compose node have no id another view refers to. A FormField names and ' +
      'describes its control through the field context (`\\.pmField`, `LocalPMField`). ' +
      'SwiftUI’s FormField reads its own `id` into that context and its identifier, and ' +
      'Compose’s registers its control under it for an ErrorSummary’s link.',
    ios: [...NAMED_CONTROLS, 'ChoiceCard', 'ImageEditor', 'SignaturePad'],
    android: [...NAMED_CONTROLS, 'ChoiceCard', 'ImageEditor', 'SignaturePad'],
  },
  {
    props: ['id'],
    reason:
      'The web heading’s id, which a fragment link (`#id`) and a TableOfContents item name. A ' +
      'native screen has no address with a fragment: a TableOfContents link opens `#id` through ' +
      'the app’s open-URL action or URI handler, and the app finds the section in its own ' +
      'scroll view, so the heading draws nothing from its id.',
    ios: ['Heading'],
    android: ['Heading'],
  },
  {
    props: ['getPageHref', 'previousHref', 'nextHref'],
    reason:
      'The web’s addresses of a pager’s pages and windows, which make its controls links a ' +
      'crawler, a new tab and a reader whose script has not loaded can follow. A native ' +
      'screen’s pager has no address a reader follows without a press: its controls are the ' +
      'platform’s buttons, and each calls its handler (`onPageChange`, `onPrevious`, ' +
      '`onNext`), which the app answers with its own navigation.',
    ios: ['CursorPagination', 'Pagination'],
    android: ['CursorPagination', 'Pagination'],
  },
  {
    props: ['name', 'startName', 'endName'],
    reason:
      'The name a web form submits the control’s value under. A native screen submits no ' +
      'form: the app holds each value and sends it itself (`design/native/screen-contract.md`).',
    ios: [
      ...NAMED_CONTROLS,
      'ChoiceCard',
      'FileUpload',
      'SegmentedControl',
      'SignaturePad',
      'Slider',
      'ToggleGroup',
    ],
    android: [
      ...NAMED_CONTROLS,
      'ChoiceCard',
      'FileUpload',
      'SegmentedControl',
      'SignaturePad',
      'Slider',
      'ToggleGroup',
    ],
  },
  {
    props: ['value'],
    reason:
      'The value a web form submits for a checked box or switch. A native screen submits no ' +
      'form, and the app reads the state from `checked`.',
    ios: ['Checkbox', 'Switch'],
    android: ['Checkbox', 'Switch'],
  },
  {
    props: ['ariaControls', 'ariaDescribedby', 'ariaLabelledby'],
    reason:
      'Each holds the ids of other elements: what the control controls, and what labels and ' +
      'describes it. No native view has an id to point at. A control is named by `ariaLabel` ' +
      'or its FormField’s label, and described by its FormField, through the field context.',
    ios: RELATED_BY_ID,
    android: RELATED_BY_ID,
  },
  {
    props: ['ariaRequired'],
    reason:
      'iOS has no accessibility trait, and Compose no semantics property, that says a control ' +
      'is required. A FormField draws the required marker beside its label. Checkbox and ' +
      'Switch draw the marker in their own row label, so they read the prop. CheckboxGroup and ' +
      'RadioGroup have no label of their own to draw it in, and record the prop in their ' +
      'identifier.',
    ios: REQUIRED_BY_FIELD,
    android: REQUIRED_BY_FIELD,
  },
  {
    props: ['as'],
    reason:
      'It chooses the web’s element: a section, an article, a list, a navigation region or a ' +
      'form. A SwiftUI view and a Compose node have no element name, and no rendering listed ' +
      'draws a landmark, a list or a form from it. Each records the value in its identifier.',
    ios: ELEMENT_BY_NAME,
    android: ELEMENT_BY_NAME,
  },
  {
    props: ['stickyHeader'],
    reason:
      'SwiftUI pins only a section header of a lazy stack, and Compose only a sticky header of ' +
      'a lazy list, each inside its own scroll container. Table and DataTable are plain stacks ' +
      'in the screen’s scroll container, which they do not own, so the header row scrolls away ' +
      'with the rows. Each records the value in its identifier.',
    ios: ['DataTable', 'Table'],
    android: ['DataTable', 'Table'],
  },
  {
    props: ['overflow', 'columnWidths', 'onColumnWidthsChange', 'DataTableMessages.resizeLabel'],
    reason:
      'They say how the web’s table meets a container narrower than its columns: whether the ' +
      'column that takes the spare room gives it up before the table pans, and the widths a ' +
      'reader drags its columns to. The SwiftUI and Compose tables lay their columns out on ' +
      'their own terms, and how a phone’s table fits its columns is decided apart from the ' +
      'web’s. Each records `overflow` in its identifier.',
    ios: ['DataTable'],
    android: ['DataTable'],
  },
  {
    props: ['DataTableColumn.width', 'DataTableColumn.hideOrder'],
    reason:
      'A column’s part in how the web’s table meets a narrow container: whether it takes the ' +
      'room the others leave, the width it names, and its turn to leave the table. The Compose ' +
      'table lays its columns out on its own terms, as the entry above says. The SwiftUI ' +
      'column is a shape the law does not read field by field, so iOS has nothing to declare.',
    ios: [],
    android: ['DataTable'],
  },
  {
    props: ['TableHeaderProps.end'],
    reason:
      'The web draws DataTable’s column separator there, the handle a reader drags a column’s ' +
      'width with. The SwiftUI and Compose tables do not resize their columns (the entries ' +
      'above), so no rendering passes a header anything to draw after its words.',
    ios: ['Table'],
    android: ['Table'],
  },
  {
    props: ['stickyAside'],
    reason:
      'SwiftUI pins only a section header of a lazy stack, and Compose only a sticky header of ' +
      'a lazy list. DetailPage draws its aside beside the main column inside the page’s one ' +
      'scroll container (`PMPageRegions`), where a column has neither, so the aside scrolls ' +
      'with the page.',
    ios: ['DetailPage'],
    android: ['DetailPage'],
  },
  {
    props: ['stickySearch'],
    reason:
      'The Compose SearchPage draws its search block inside the page’s one scroll container, ' +
      'a column, which pins nothing: Compose pins only a sticky header of a lazy list. The ' +
      'platform’s own search that stays in view is a search bar in the top app bar, which is ' +
      'the app’s frame and not the page’s, so the field and the filters scroll with the page. ' +
      'The SwiftUI SearchPage draws the block as the pinned section header of a lazy stack.',
    android: ['SearchPage'],
  },
  {
    props: ['refreshLabel'],
    reason:
      'It names the Refresh control on the web and the accessibility action that refreshes the ' +
      'page on Android. SwiftUI’s pull to refresh draws the system’s own control, which ' +
      'VoiceOver reaches by its own gesture, and takes no name.',
    ios: ['Dashboard', 'DetailPage', 'ListPage', 'MasterDetailPage', 'SearchPage'],
  },
  {
    props: ['titleEdit'],
    reason:
      'It holds an InlineEdit of the page’s title. Beside the heading, the heading would have to ' +
      'hide while the InlineEdit’s field is open, and neither rendering reads that state from ' +
      'the view the app passes. Each rendering draws the title as its heading, and an app ' +
      'renames the page’s subject from one of its actions.',
    ios: ['Dashboard', 'DetailPage', 'PageHeader'],
    android: ['Dashboard', 'DetailPage', 'PageHeader'],
  },
  {
    props: ['locale'],
    reason:
      'It names the locale whose digits and decimal sign the member writes its numbers in. ' +
      'Compose’s common code has no locale-aware number formatter, and the member module ' +
      'reaches no platform formatter, so the numbers are Western digits with a point before ' +
      'the fraction. An app that writes them otherwise passes `messages`, whose functions ' +
      'receive the value. Countdown’s words for the time left are `PMStrings`’ English, which ' +
      'an app translates through `LocalPMStrings`.',
    android: ['Countdown', 'Rating'],
  },
  {
    props: ['resize'],
    reason:
      'It chooses whether the web’s field has a resize handle. iOS and Android draw none: a ' +
      'field is as tall as its rows or its content. Each rendering records the value in its ' +
      'identifier.',
    ios: ['Textarea'],
    android: ['Textarea'],
  },
  {
    props: ['reason'],
    reason:
      'The reason is for a reviewer reading the inventory, not for a person using the screen. ' +
      'The web carries it on the wrapper’s attribute; a native identifier’s values hold no ' +
      'spaces, and a reason is a sentence.',
    ios: ['Bespoke'],
    android: ['Bespoke'],
  },
  {
    props: ['navigation'],
    reason:
      'It lays the web’s rail along the top row of a wide window. Each platform draws its own ' +
      'frame instead: a stack with the rail in a drawer, or the bar, on a phone, and the rail ' +
      'beside the content on a tablet. Neither draws a row of destinations along the top of a ' +
      'wide window: Material has none, and iPadOS’s tab bar at the top is a `TabView`’s, which ' +
      'would replace the split view an iPad’s frame is.',
    ios: ['AppShell'],
    android: ['AppShell'],
  },
  {
    props: ['resizable'],
    reason:
      'It draws a handle on the web’s rail, which a drag widens and a press folds. Each ' +
      'platform keeps its own sidebar, which a reader does not drag: iPadOS’s split view gives ' +
      'its sidebar column the width the shell asks for, and a Material navigation rail or ' +
      'drawer has a fixed width. Each still folds the rail through `collapsed`: the split ' +
      'view’s own sidebar button on iOS, the rail’s toggle on Android.',
    ios: ['AppShell'],
    android: ['AppShell'],
  },
  {
    props: ['defaultOpen'],
    reason:
      'The system’s menu and colour picker open only from a person’s tap, so nothing can open ' +
      'them when the member first draws.',
    ios: ['ColorInput', 'Select'],
  },
  {
    props: [
      'messages',
      'ColorInputMessages.plane',
      'ColorInputMessages.planeValue',
      'ColorInputMessages.hue',
      'ColorInputMessages.alpha',
      'ColorInputMessages.railValue',
    ],
    reason:
      'They name and value the web’s colour plane and rails, which are hidden range inputs. ' +
      'SwiftUI’s ColorPicker is the system’s, which names its own controls in the system’s ' +
      'language. The Compose plane and rails are drag surfaces hidden from TalkBack, which ' +
      'reaches the colour through the hex entry.',
    ios: ['ColorInput'],
    android: ['ColorInput'],
  },
  {
    props: ['presentation'],
    reason:
      'It chooses between the web’s anchored panel and its sheet on a narrow viewport. Each ' +
      'rendering listed has the one form its platform gives it at each width: the system’s menu ' +
      'picker, an action sheet, Material’s dropdown menu, date dialog or bottom sheet, and a ' +
      'popover that is a sheet on a phone and anchored on a tablet.',
    ios: ['ConfirmDialog', 'Popover', 'Select'],
    android: ['Combobox', 'ConfirmDialog', 'DatePicker', 'DateRangePicker', 'Popover', 'Select'],
  },
  {
    props: ['alert'],
    reason:
      'A sheet and a dialog window are already modal to assistive technology, which is what ' +
      '`alertdialog` adds on the web.',
    ios: ['Dialog'],
    android: ['Dialog'],
  },
  {
    props: ['initialFocus'],
    reason:
      'The footer is content the overlay cannot reach into to focus one of its controls. ' +
      'VoiceOver and TalkBack start on the title, as on every sheet and dialog window.',
    ios: ['Dialog', 'Drawer'],
    android: ['Dialog', 'Drawer'],
  },
  {
    props: ['stepFocus'],
    reason:
      'It moves focus to the new step’s heading when the Stepper among the page’s children ' +
      'changes its step. The page’s children are a view the app passes, which the page cannot ' +
      'read into, so it finds neither the Stepper’s step nor the step’s heading. An app that ' +
      'moves VoiceOver’s or TalkBack’s focus on a new step does so itself.',
    ios: ['FormPage'],
    android: ['FormPage'],
  },
  {
    props: ['crossOrigin', 'fetchPriority', 'loading', 'referrerPolicy', 'srcSet'],
    reason:
      'They steer a browser’s fetch. A request from an app has no origin to cross and carries ' +
      'no referrer, and the view or the app’s loader decides when a picture loads and how it ' +
      'ranks the request. The view requests the one `src` and picks no file from a set.',
    ios: ['Image'],
    android: ['Image'],
  },
  {
    props: ['duration'],
    reason:
      'It is the length the web’s clock shows before the file gives its own. The platform’s ' +
      'player draws the clock and the scrubber with its own controls, from the file’s length, ' +
      'and takes no length from the app, so the member writes no length.',
    ios: ['VideoPlayer'],
    android: ['VideoPlayer'],
  },
  {
    props: [
      'VideoPlayerMessages.play',
      'VideoPlayerMessages.pause',
      'VideoPlayerMessages.replay',
      'VideoPlayerMessages.scrubber',
      'VideoPlayerMessages.position',
      'VideoPlayerMessages.volume',
      'VideoPlayerMessages.mute',
      'VideoPlayerMessages.captions',
      'VideoPlayerMessages.fullscreen',
      'VideoPlayerMessages.loading',
    ],
    reason:
      'They name the web’s bar: its toggle, scrubber, volume, mute, captions and full-screen ' +
      'controls and its spinner. The platform’s player draws its own controls and its own ' +
      'buffering indicator, named in the system’s language, so the member names none of them. ' +
      'It writes the failure’s words, `failed`.',
    ios: ['VideoPlayer'],
    android: ['VideoPlayer'],
  },
  {
    props: [
      'tracks',
      'CaptionTrack.src',
      'CaptionTrack.srcLang',
      'CaptionTrack.label',
      'CaptionTrack.kind',
    ],
    reason:
      'AVKit’s player offers the captions the video carries, an HLS rendition or a text track ' +
      'of the file, in its own menu. AVFoundation reads a WebVTT file as a text track but puts ' +
      'it in no media selection group, so a caption file beside a progressive video is not one ' +
      'the player offers. An app serves its captions inside the video, as an HLS stream’s ' +
      'subtitle renditions; `locale` still prefers that language’s captions.',
    ios: ['VideoPlayer'],
  },
  {
    props: ['min', 'max', 'step'],
    reason:
      'They set the range and the step of the web’s number field. A native text field does ' +
      'not step. NumberInput is the numeric member.',
    ios: ['Input'],
    android: ['Input'],
  },
  {
    props: ['grid', 'multiselectable'],
    reason:
      'They set the web’s keyboard grid model and `aria-multiselectable`. SwiftUI and Compose ' +
      'move focus between the rows’ own controls, so there is no grid to configure.',
    ios: ['Table'],
    android: ['Table'],
  },
  {
    props: ['CitationSource.domain', 'CitationSource.snippet'],
    reason:
      'They fill the hover preview. Touch has no hover, so the platform maps adapt Citation to ' +
      'its mark as a link, and both are on the page the link opens.',
    ios: ['Citation'],
    android: ['Citation'],
  },
  {
    props: ['headingLevel'],
    reason:
      'Android’s headings have no level. An Accordion’s triggers, a Board’s column titles, a ' +
      'Card’s title, an EmptyState’s title, a FeatureGrid’s titles and a PricingTable’s plan ' +
      'names are headings, and TalkBack moves between them. Card and EmptyState record the ' +
      'level in their identifiers.',
    android: ['Accordion', 'Board', 'Card', 'EmptyState', 'FeatureGrid', 'PricingTable'],
  },
  {
    props: ['streaming'],
    reason:
      'It sets the web log’s `aria-busy`. Compose has no semantics property that says a ' +
      'region is busy, so the thread records it in its identifier. SwiftUI marks the thread ' +
      'as updating frequently, so it reads the prop.',
    android: ['ChatThread'],
  },
  {
    props: ['closeLabel'],
    reason:
      'It names the close button of the web’s typed confirmation. The bottom sheet draws ' +
      'none, because cancel is its close.',
    android: ['ConfirmDialog'],
  },
  {
    props: [
      'DatePickerMessages.previousMonth',
      'DatePickerMessages.nextMonth',
      'DateRangePickerMessages.previousMonth',
      'DateRangePickerMessages.nextMonth',
    ],
    reason:
      'Material’s date picker names its own month buttons, and its range picker scrolls its ' +
      'months and has none.',
    android: ['DatePicker', 'DateRangePicker'],
  },
  {
    props: ['messages'],
    reason:
      'TimeInput’s `messages` holds `empty`, what the web’s unfilled segment, a spinbutton, says ' +
      'as its value. The SwiftUI field is the system’s time picker, which says no value while it ' +
      'is empty, and the Compose segments are text fields, which TalkBack reads as empty in the ' +
      'platform’s own words.',
    ios: ['TimeInput'],
    android: ['TimeInput'],
  },
  {
    props: ['DatePickerMessages.empty', 'DateRangePickerMessages.empty', 'TimeInputMessages.empty'],
    reason:
      'What the web’s unfilled segment, a spinbutton, says as its value. No native date or time ' +
      'field has segments. An empty SwiftUI date or time field, and each end of an empty range, ' +
      'is a button named by the field with no value, which VoiceOver reads as it reads any ' +
      'button. The Compose date fields are a button whose value is the date, set only while ' +
      'there is one, and the time segments are text fields, which TalkBack reads as empty in the ' +
      'platform’s own words.',
    ios: ['DatePicker', 'DateRangePicker', 'TimeInput'],
    android: ['DatePicker', 'DateRangePicker', 'TimeInput'],
  },
  {
    props: ['DateRangePickerMessages.start', 'DateRangePickerMessages.end'],
    reason:
      'The names of the web’s two halves, said with each of their segments. The Compose field ' +
      'is one button, named by the field, whose value is both dates joined by an en dash, so no ' +
      'part a person reaches is one end.',
    android: ['DateRangePicker'],
  },
  {
    props: ['MultiSelectMessages.showOptions'],
    reason:
      'It names the chevron’s button. In Compose the chevron is drawn only: a press anywhere ' +
      'on the field opens the list, so no control takes the name.',
    android: ['MultiSelect'],
  },
  {
    props: [
      'SortableListMessages.handle',
      'SortableListMessages.instructions',
      'SortableListMessages.lifted',
      'SortableListMessages.dropped',
      'SortableListMessages.cancelled',
    ],
    reason:
      'The web’s handle is a button that a key or a press lifts and drops, and these name it, ' +
      'say how its keys work and say each lift, drop and put-back. On iOS a row moves by the ' +
      'system’s reorder control, which UIKit names and whose drag tells VoiceOver where the row ' +
      'lands. On Android a pointer drags the handle, which TalkBack does not reach, since the ' +
      'row’s actions do what it does. On both, a screen reader moves a row with the row’s Move up and Move ' +
      'down actions, each of which says `moved`, so no row is lifted, dropped or put back.',
    ios: ['SortableList'],
    android: ['SortableList'],
  },
  {
    props: [
      'BoardMessages.handle',
      'BoardMessages.instructions',
      'BoardMessages.lifted',
      'BoardMessages.dropped',
      'BoardMessages.cancelled',
      'BoardMessages.movePrevious',
      'BoardMessages.moveNext',
    ],
    reason:
      'The web’s handle is a button that a key or a press lifts and drops, and these name it, ' +
      'say how its keys work, say each lift, drop and put-back, and name the held card’s ' +
      'Buttons to the column before and after. On iOS a card moves within its column by the ' +
      'system’s reorder control, which UIKit names, and to another column by the system’s drag, ' +
      'which tells VoiceOver where the card lands. Its context menu and its VoiceOver actions ' +
      'move it with Move up, Move down and Move to each other column by the column’s title, ' +
      'each of which says `moved`, so no card is lifted, dropped or put back.',
    ios: ['Board'],
  },
  {
    props: [
      'triggers',
      'PromptInputMessages.suggestions',
      'PromptInputMessages.loadingSuggestions',
      'PromptInputMessages.noSuggestions',
      'PromptTrigger.char',
      'PromptTrigger.label',
      'PromptTrigger.options',
      'PromptTrigger.at',
      'PromptTrigger.filter',
      'PromptTrigger.loading',
      'PromptTrigger.onQueryChange',
      'PromptTrigger.onSelect',
      'PromptTriggerOption.id',
      'PromptTriggerOption.label',
      'PromptTriggerOption.description',
      'PromptTriggerOption.icon',
      'PromptTriggerOption.insert',
    ],
    reason:
      'The suggestion list a trigger opens. SwiftUI’s text field reports no caret position on ' +
      'iOS 17, which the package supports, so the composer cannot tell which token the caret ' +
      'is in, and neither platform’s text field draws a list under a token. The Compose ' +
      'rendering draws what the SwiftUI one draws, so a composer behaves alike on both phones. ' +
      'The `@` or `/` a reader types stays text in the prompt, which the app reads when it is ' +
      'sent, and an app names a person or a command from a Select or a Menu in `leading`.',
    ios: ['PromptInput'],
    android: ['PromptInput'],
  },
  {
    props: [
      'BoardMessages.instructions',
      'BoardMessages.movePrevious',
      'BoardMessages.moveNext',
      'BoardMessages.lifted',
      'BoardMessages.dropped',
      'BoardMessages.cancelled',
    ],
    reason:
      'The web’s handle is a button that a key or a press lifts and drops, and these say how its ' +
      'keys work, name the held card’s Buttons that move it to the column before and after, and ' +
      'say each lift, drop and put-back. On Android a pointer drags the handle, and the card’s ' +
      'menu and its TalkBack actions move it in one step each, naming the column it goes to by ' +
      'its title. Each move says `moved`, a drag’s drop included, so no card is lifted, dropped ' +
      'or put back, and nothing names the column before or after.',
    android: ['Board'],
  },
  {
    props: ['CarouselSlide.id'],
    reason:
      'The web keys each slide’s element by it. Compose’s pager keys its pages by their ' +
      'position.',
    android: ['Carousel'],
  },
  {
    props: ['TourStep.target', 'TourStep.side'],
    reason:
      'The name of the `Tour.Target` a step points at, and the side of it the step’s panel opens ' +
      'on. `Tour.Target` has no contract on either platform, because the registry publishes no ' +
      'part for it, so no view of a native screen carries a target’s name. Every step is drawn as ' +
      'the spec draws a step whose target is not on the page, in a sheet that points at nothing, ' +
      'with no side to open on.',
    ios: ['Tour'],
    android: ['Tour'],
  },
  {
    props: ['TourStep.id'],
    reason:
      'The step’s key, which the web writes as the panel’s `data-step` and hands to an agent. ' +
      'The SwiftUI rendering keeps the open step by its index, as `step` and `onStepChange` ' +
      'give it, and records the id in its identifier, `member:Tour step=<id>`.',
    ios: ['Tour'],
  },
  {
    props: ['MenuSubmenuEntry.icon'],
    reason:
      'The glyph beside a submenu’s label in the web’s popper. Each native menu draws a submenu ' +
      'as the web’s sheet does, flattened into its label and its items, because neither a sheet ' +
      'nor a touch popover cascades, and the label takes the group-label recipe, which has no ' +
      'glyph.',
    ios: ['Menu'],
    android: ['Menu'],
  },
  {
    props: ['ListItemProps.actionsLabel'],
    reason:
      'It names the web’s `more` control, the Button that opens a row’s menu of actions. iOS ' +
      'draws no such control, as the platform’s own rows have none: a row’s actions are its ' +
      'swipe actions, which VoiceOver offers by their labels among the row’s actions, and its ' +
      'context menu, which the system opens and names.',
    ios: ['List'],
  },
  {
    props: ['keepMounted'],
    reason:
      'It keeps a closed region’s content in the web document, so a page’s server markup ' +
      'carries it and state inside it survives a close. An app screen has no server markup. ' +
      'SwiftUI’s `PMDisclosureRegion` lays a closed region’s content out at no height, hidden ' +
      'from assistive technology and from touches, in every case, whatever the prop says.',
    ios: ['Accordion', 'Collapsible'],
  },
  {
    props: ['keepMounted'],
    reason:
      'It keeps a closed region’s content in the web document, so a page’s server markup ' +
      'carries it and state inside it survives a close. An app screen has no server markup. ' +
      'Compose’s `PMDisclosureRegion` takes a closed region’s content out of the composition ' +
      'once its exit has played (`AnimatedVisibility`), in every case, so state the content ' +
      'holds in the composition is not kept across a close.',
    android: ['Accordion', 'Collapsible'],
  },
  {
    props: [
      'selectionActions',
      'messages',
      'RichTextContentMessages.selectionBar',
      'RichTextContentMessages.selectionBarReady',
      'RichTextContentSelection.range',
      'RichTextContentSelection.text',
      'RichTextRange.start',
      'RichTextRange.end',
    ],
    reason:
      'The selection bar: the app’s controls for the words a reader selected, given the ' +
      'selection’s range, and the bar’s name and announcement. A SwiftUI `Text` with selection on ' +
      'copies its whole text through the system’s menu and reports no selected range, so there is ' +
      'no selection to hand the controls and no bar to draw them in.',
    ios: ['RichTextContent'],
  },
  {
    props: ['lines'],
    reason:
      'Compose’s `Text` takes its line limit and its overflow as arguments, and no composition ' +
      'local carries either, so a member cannot set them on the text an app passes. An app that ' +
      'cuts a paragraph passes `maxLines` and `TextOverflow.Ellipsis` to its own `Text`.',
    android: ['Text'],
  },
  {
    props: [
      'selectionActions',
      'messages',
      'RichTextContentMessages.selectionBar',
      'RichTextContentMessages.selectionBarReady',
      'RichTextContentSelection.range',
      'RichTextContentSelection.text',
      'RichTextRange.start',
      'RichTextRange.end',
    ],
    reason:
      'The selection bar, and the words it is named and announced by. The Compose rendering’s ' +
      'text is not selectable, as Markdown’s is not, and Compose’s selection gives its content ' +
      'the selected words without their place in the text: the selection with its offsets is ' +
      'internal to Compose. The toolbar a selection opens is the platform’s own. A bar of the ' +
      'app’s controls at the selection would replace the platform’s selection handling, so an ' +
      'app anchors a comment from a control of its own.',
    android: ['RichTextContent'],
  },
  {
    props: ['language'],
    reason:
      'The code colours. On the web a grammar for the language is fetched when it is asked for ' +
      'and the code is cut into kinds of token. A native rendering imports no grammar and no ' +
      'tokenizer, so it draws the code in one colour, the text colour of the code surface, as ' +
      'the platform’s own text views draw code.',
    ios: ['CodeBlock', 'Diff'],
    android: ['CodeBlock', 'Diff'],
  },
  {
    props: ['inputLanguage'],
    reason:
      'The code colours of a string input. The rendering hands it to its CodeBlock as `language`, ' +
      'which a native CodeBlock does not draw, for the reason given for CodeBlock.',
    ios: ['ToolCall'],
    android: ['ToolCall'],
  },
]
