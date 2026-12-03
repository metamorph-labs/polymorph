import type { RichTextDocument } from '@polymorph/engine/rich-text'

import type { IconRole } from '@polymorph/react-ui'

/** Someone who works at Marlow Transit. */
export interface Person {
  id: string
  name: string
  role: string
  team: string
  place: string
  bio: string
  /** The day they joined, as an ISO date. */
  joined: string
}

/** A set of pages with one subject and one tree. */
export interface Space {
  id: string
  name: string
  summary: string
  icon: IconRole
}

/** Something a page cites: another page, or a document the wiki does not hold. */
export interface Source {
  id: string
  title: string
  /** Where the source is kept, in a few words: "Handbook", "Finance drive". */
  origin: string
  /** The passage the page rests on. */
  snippet: string
  /** The address of the source when it is a page of the wiki. */
  href?: string
}

/** A page as it was published once. */
export interface Version {
  /** Counted from 1. */
  number: number
  by: string
  at: string
  /** What the author said they changed. */
  note: string
  title: string
  body: RichTextDocument
}

export interface Page {
  id: string
  spaceId: string
  /** The page it sits under, or null at the top of its space. */
  parentId: string | null
  /** Its place among the pages with the same parent, lowest first. */
  order: number
  title: string
  body: RichTextDocument
  sources: Source[]
  /** Every published version, oldest first. The last one is what the page shows. */
  versions: Version[]
  createdBy: string
  createdAt: string
  updatedBy: string
  updatedAt: string
  /** When someone last said the page is still right. */
  reviewedAt: string
  /** When it was moved to the archive, or null while it is live. */
  archivedAt: string | null
  /** Seeded on one page: the first load of a sitting fails. */
  flaky?: boolean
}

export interface Comment {
  id: string
  by: string
  at: string
  body: RichTextDocument
  edited: boolean
}

/** A conversation about some words of a page. Its id is the annotation's id in the page's body. */
export interface Thread {
  id: string
  pageId: string
  /** The words it was started on, kept so the thread still reads when the words are gone. */
  quote: string
  resolvedBy: string | null
  resolvedAt: string | null
  comments: Comment[]
}

export interface Template {
  id: string
  name: string
  summary: string
  icon: IconRole
  /** The headings it starts a page with, for the list of templates. */
  outline: string[]
  title: string
  body: RichTextDocument
}

/** A page being written that is not published yet. */
export interface Draft {
  title: string
  body: RichTextDocument
  sources: Source[]
  savedAt: string
  /** Where a page that does not exist yet will go. */
  spaceId?: string
  parentId?: string | null
}

export type TextSize = 'md' | 'sm'
export type StartPage = 'home' | 'activity' | 'space'
export type Toolbar = 'fixed' | 'selection'
export type Density = 'system' | 'compact' | 'standard' | 'comfortable'

export interface Preferences {
  density: Density
  textSize: TextSize
  showContents: boolean
  showResolved: boolean
  toolbar: Toolbar
  startPage: StartPage
  homeSpace: string
  followOnEdit: boolean
  followOnComment: boolean
  notifyMentions: boolean
  weeklyDigest: boolean
  reviewMonths: number
}

/** What belongs to one account. */
export interface Account {
  personId: string
  starred: string[]
  following: string[]
  drafts: Record<string, Draft>
  recentSearches: string[]
  preferences: Preferences
}

export interface Seed {
  now: string
  people: Person[]
  spaces: Space[]
  pages: Page[]
  threads: Thread[]
  templates: Template[]
  accounts: Account[]
}
