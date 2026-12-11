/**
 * Every prop and data type field that holds an address, sorted by who writes the address.
 *
 * A content address is written by content a third party can steer: a model's reply, a source a
 * retrieval step or a tool result names, or a stored document a person, a paste or an import
 * wrote. Each passes the engine's rule for an address from content (`contentAddress`,
 * `packages/engine/src/address.ts`) before a member draws it, and a refused one draws no link and
 * no picture. An application address is written by the application's own code: its navigation, a
 * picture it stores or a file it made. The members pass it as given, because the application
 * already decides where its own links go and what its own pictures load.
 *
 * `content-addresses.test.ts` holds these lists to the registry: every prop and field the
 * run-time screen treats as an address (`ADDRESS_KEYS`) is in exactly one list, so a new one fails
 * until it is sorted. The law in `content-addresses.ts` draws every content prop in every web
 * renderer with addresses the rule refuses.
 */

/** The fields written by content, by `DataType.field`, and who writes each. */
export const CONTENT_ADDRESSES: Readonly<Record<string, string>> = {
  'CitationSource.href':
    'A cited source, named by a retrieval step or a tool result. Citation, SourceList and ' +
    'Markdown’s [n] draw it.',
  'RichTextMark.href':
    'A link in a stored rich-text document, written by a person, a paste or an import. ' +
    'RichTextContent and RichTextInput draw it.',
}

const NAVIGATION = 'The application’s own navigation.'
const PICTURE = 'A picture the application stores or serves.'
const MEDIA = 'A media file the application serves.'

/** The props and fields written by the application, by `Member.prop` or `DataType.field`. */
export const APP_ADDRESSES: Readonly<Record<string, string>> = {
  'AppShell.NavItem.href': NAVIGATION,
  'AppShell.UserCard.src': PICTURE,
  'AttachmentChip.href':
    'A file the reader attached, often a `blob:` preview the application made from it.',
  'AudioPlayer.src': MEDIA,
  'Avatar.src': PICTURE,
  'AvatarButton.src': PICTURE,
  'BoardItem.href': NAVIGATION,
  'BreadcrumbItem.href': NAVIGATION,
  'CaptionTrack.src': MEDIA,
  'Card.href': NAVIGATION,
  'ChatMessage.avatar': PICTURE,
  'CommentThread.Comment.avatar': PICTURE,
  'CursorPagination.nextHref': NAVIGATION,
  'CursorPagination.previousHref': NAVIGATION,
  'EventCalendarEvent.href': NAVIGATION,
  'FeatureGridItem.href': NAVIGATION,
  'Image.src': PICTURE,
  'Image.srcSet': PICTURE,
  'ImageEditor.src': 'The picture being edited, often a `blob:` address the application made.',
  'LightboxImage.src': PICTURE,
  'Link.href': NAVIGATION,
  'List.Item.href': NAVIGATION,
  'NotificationItem.avatar': PICTURE,
  'NotificationItem.href': NAVIGATION,
  'PricingAction.href': NAVIGATION,
  'SectionNavItem.href': NAVIGATION,
  'SiteFooterLink.href': NAVIGATION,
  'SiteHeaderLink.href': NAVIGATION,
  'SiteHeaderLinkItem.href': NAVIGATION,
  'Testimonial.href': NAVIGATION,
  'Testimonial.src': PICTURE,
  'TimelineEvent.href': NAVIGATION,
  'VideoPlayer.poster': MEDIA,
  'VideoPlayer.src': MEDIA,
  'VirtualListItem.href': NAVIGATION,
}

/**
 * The types a member takes whose values hold a content address: a source, and a document whose
 * links are marks.
 */
export const CONTENT_TYPES = ['CitationSource', 'RichTextDocument'] as const

/**
 * Every member prop that takes one of `CONTENT_TYPES` and draws it, and the text of each member
 * that parses Markdown (`ADDRESSES_FROM_TEXT`), as `Member.children`. The law draws each one.
 */
export const CONTENT_PROPS = [
  'Citation.source',
  'Markdown.children',
  'Markdown.sources',
  'RichTextContent.value',
  'RichTextInput.defaultValue',
  'RichTextInput.value',
  'SourceList.sources',
] as const

export type ContentProp = (typeof CONTENT_PROPS)[number]
