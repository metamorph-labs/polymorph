import type { RichTextDocument } from '@polymorph/engine/rich-text'

/** What Fernlight holds: the team, the photo library, the show, and each account's preferences. */

export interface Person {
  id: string
  name: string
  role: string
  bio: string
  /** The day the person joined, as an ISO date. */
  joined: string
}

/** Where a picture's or a take's bytes are. */
export type Source =
  /** A seeded picture: a key of `art/index.json`. */
  | { kind: 'art'; key: string }
  /** A file kept in this browser: a key of the blob store. */
  | { kind: 'blob'; id: string }
  /** A file the library lists and no longer has. */
  | { kind: 'missing' }

export interface Version {
  id: string
  source: Source
  width: number
  height: number
  bytes: number
  /** The file's media type, such as `image/png`. */
  type: string
  /** Five colours, as hex, from the picture. */
  palette: string[]
  at: string
  by: string
  /** What made this version: "Original", "Cropped to 16:9". */
  note: string
}

export interface Picture {
  id: string
  name: string
  alt: string
  albumId: string | null
  tags: string[]
  starred: boolean
  addedBy: string
  addedAt: string
  takenAt: string
  /** When the picture was moved to Recently deleted, or null. */
  deletedAt: string | null
  /** Oldest first. The last is the picture as it is now. */
  versions: Version[]
}

export interface Album {
  id: string
  name: string
  description: string
  /** The album's accent, as hex. */
  accent: string
  coverId: string | null
  createdBy: string
  createdAt: string
}

export type EpisodeState = 'draft' | 'scheduled' | 'published'

export interface Chapter {
  id: string
  title: string
  /** Seconds from the start of the episode. */
  start: number
  /** Seconds. */
  duration: number
}

export interface Line {
  id: string
  speaker: string
  start: number
  end: number
  text: string
}

/** Where a recording's sound is. */
export type Sound =
  /** Synthesised in the browser from a seed. */
  | { kind: 'synth'; seed: number; seconds: number }
  /** A recording kept in this browser. */
  | { kind: 'blob'; id: string; seconds: number; bytes: number }

export interface Take {
  id: string
  name: string
  by: string
  at: string
  sound: Sound
  /** The part of the sound the take keeps, in seconds, or null for all of it. */
  trim: { start: number; end: number } | null
}

export interface Attachment {
  id: string
  name: string
  bytes: number
  /** The stored file, for one a person attached in this browser. A seeded one has none. */
  blobId?: string
}

export const CHECKLIST = ['script', 'recorded', 'edited', 'notes', 'cover', 'approved'] as const
export type ChecklistStep = (typeof CHECKLIST)[number]

export interface Episode {
  id: string
  number: number
  title: string
  summary: string
  state: EpisodeState
  /** When a scheduled episode goes out. */
  publishAt: string | null
  publishedAt: string | null
  hostId: string
  guests: string[]
  coverId: string | null
  /** The episode's sound: the id of one of its takes, or null. */
  audioTakeId: string | null
  chapters: Chapter[]
  notes: RichTextDocument
  transcript: Line[]
  takes: Take[]
  files: Attachment[]
  done: ChecklistStep[]
  updatedAt: string
  /** How many times the episode was played, for a published one. */
  plays: number
}

export type Ratio = 'free' | '1:1' | '4:3' | '3:2' | '16:9' | '4:5'
export type Density = 'system' | 'compact' | 'standard' | 'comfortable'

export interface Preferences {
  density: Density
  /** The crop the editor opens with. */
  ratio: Ratio
  /** The longest edge of an edited picture, in pixels. */
  exportSize: number
  /** The largest file the library takes, in megabytes. */
  maxMegabytes: number
  /** Pictures on one page of the library. */
  pageSize: number
  /** Whether the transcript scrolls to the line being spoken. */
  follow: boolean
  /** Whether moving pictures to Recently deleted asks first. */
  confirmDelete: boolean
}

export interface Account {
  personId: string
  preferences: Preferences
}

export type Verb =
  | 'added'
  | 'edited'
  | 'deleted'
  | 'restored'
  | 'starred'
  | 'moved'
  | 'album'
  | 'published'
  | 'scheduled'
  | 'drafted'
  | 'recorded'
  | 'episode'

export interface Activity {
  id: string
  at: string
  by: string
  verb: Verb
  /** What the act was on, in words: a picture's or an episode's name, or a count. */
  subject: string
  /** Where the subject is, when it still has an address. */
  href: string | null
}

export interface Seed {
  people: Person[]
  pictures: Picture[]
  albums: Album[]
  episodes: Episode[]
  accounts: Account[]
  activity: Activity[]
}
