import type { RegistryComponent } from '@polymorph/registry'

import { findComponent, type TIERS } from '../registry'

/**
 * The order the site lists each tier's components in, and the groups the index draws inside the
 * larger tiers. The registry lists a tier in the order its members were added, which puts
 * CopyButton second among the controls. A visitor scans by kind instead: the buttons together,
 * then the text fields, the choices, the dates. This is site copy, kept beside the pages that
 * show it, and `groups.test.ts` holds it to the registry, so a new member fails the test until it
 * has a place here.
 */

type Tier = (typeof TIERS)[number]

export interface MemberGroup {
  /** The group's heading on the index, or `null` for a tier drawn as one group. */
  title: string | null
  members: readonly string[]
}

export const GROUPS: Record<Tier, readonly MemberGroup[]> = {
  controls: [
    {
      title: 'Buttons and links',
      members: [
        'Button',
        'SplitButton',
        'Toolbar',
        'Link',
        'CopyButton',
        'AvatarButton',
        'ProviderButton',
        'RecordButton',
      ],
    },
    {
      title: 'Text fields',
      members: [
        'Input',
        'Textarea',
        'NumberInput',
        'SearchInput',
        'PasswordInput',
        'PhoneInput',
        'OTPInput',
        'TagInput',
        'ColorInput',
        'RichTextInput',
      ],
    },
    {
      title: 'Choices',
      members: [
        'Checkbox',
        'CheckboxGroup',
        'RadioGroup',
        'Switch',
        'Select',
        'Combobox',
        'MultiSelect',
        'Listbox',
        'TransferList',
        'TreeSelect',
        'SegmentedControl',
        'ToggleGroup',
        'ChoiceCard',
        'ModeSwitch',
        'Slider',
        'Rating',
        'EmojiPicker',
        'Reactions',
        'SortableList',
        'Board',
      ],
    },
    {
      title: 'Dates and times',
      members: [
        'DatePicker',
        'DateRangePicker',
        'Calendar',
        'MonthInput',
        'TimeInput',
        'DurationInput',
      ],
    },
    {
      title: 'Forms and files',
      members: ['FormField', 'InlineEdit', 'FileUpload', 'ImageEditor', 'SignaturePad'],
    },
  ],
  overlays: [
    { title: 'Dialogs and sheets', members: ['Dialog', 'ConfirmDialog', 'Drawer', 'Lightbox'] },
    { title: 'Menus', members: ['Menu', 'ContextMenu', 'Menubar', 'Command'] },
    { title: 'Popovers and hints', members: ['Popover', 'Tooltip', 'HoverCard', 'Tour'] },
    { title: 'Tabs and notifications', members: ['Tabs', 'Toast', 'NotificationCenter'] },
  ],
  structure: [
    {
      title: 'Text',
      members: [
        'Heading',
        'Text',
        'Code',
        'CodeBlock',
        'Kbd',
        'Highlight',
        'RichTextContent',
        'RelativeTime',
        'Countdown',
      ],
    },
    {
      title: 'Surfaces',
      members: ['Card', 'Accordion', 'Collapsible', 'Separator', 'ScrollArea', 'Carousel'],
    },
    {
      title: 'Data',
      members: [
        'Table',
        'DataTable',
        'List',
        'VirtualList',
        'Tree',
        'DescriptionList',
        'Stat',
        'SettingsRow',
        'Timeline',
        'EventCalendar',
        'JsonTree',
        'Diff',
        'LogView',
      ],
    },
    {
      title: 'Status and feedback',
      members: [
        'Alert',
        'Banner',
        'ErrorSummary',
        'Badge',
        'Progress',
        'Meter',
        'Spinner',
        'Skeleton',
        'Stepper',
      ],
    },
    {
      title: 'Page parts and navigation',
      members: [
        'SiteHeader',
        'Hero',
        'FeatureGrid',
        'PricingTable',
        'Testimonial',
        'PageHeader',
        'Breadcrumbs',
        'SectionNav',
        'TableOfContents',
        'Pagination',
        'CursorPagination',
        'FilterBar',
        'EmptyState',
        'SiteFooter',
      ],
    },
    {
      title: 'Media and people',
      members: ['Avatar', 'Image', 'AudioPlayer', 'VideoPlayer', 'QRCode', 'CommentThread'],
    },
  ],
  layout: [{ title: null, members: ['Stack', 'Inline', 'Grid', 'SplitPane', 'AutoHeight'] }],
  charts: [
    {
      title: null,
      members: [
        'BarChart',
        'LineChart',
        'AreaChart',
        'DonutChart',
        'Sparkline',
        'ScatterChart',
        'Histogram',
        'Heatmap',
        'RadarChart',
        'FunnelChart',
        'Treemap',
      ],
    },
  ],
  ai: [
    {
      title: 'The conversation',
      members: [
        'ChatThread',
        'ChatMessage',
        'PromptInput',
        'AttachmentChip',
        'StreamingText',
        'Markdown',
      ],
    },
    {
      title: 'What the agent does',
      members: ['Plan', 'ToolCall', 'ApprovalCard', 'ReasoningDisclosure', 'ArtifactPane'],
    },
    { title: 'Sources', members: ['Citation', 'SourceList'] },
  ],
  archetypes: [
    {
      title: null,
      members: [
        'AppShell',
        'ListPage',
        'DetailPage',
        'FormPage',
        'SettingsPage',
        'Dashboard',
        'SearchPage',
        'MasterDetailPage',
        'ConversationPage',
        'AuthPage',
      ],
    },
  ],
  icon: [{ title: null, members: ['Icon'] }],
}

/** A tier's groups with each name read from the registry. A name it does not hold is left out. */
export function groupsOf(tier: Tier): { title: string | null; members: RegistryComponent[] }[] {
  return GROUPS[tier].map((group) => ({
    title: group.title,
    members: group.members.flatMap((name) => {
      const component = findComponent(name)
      return component === undefined ? [] : [component]
    }),
  }))
}

/** A tier's components in the site's order. */
export function orderedTier(tier: Tier): RegistryComponent[] {
  return groupsOf(tier).flatMap((group) => group.members)
}
