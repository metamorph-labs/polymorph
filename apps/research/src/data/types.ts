import type { IconRole } from '@polymorph/react-ui'

/**
 * What Understory holds. A workspace is projects, and each project has sources, conversations and
 * the artifacts the assistant or the person wrote. Every instant is an ISO string.
 */

export interface Person {
  id: string
  name: string
  role: string
}

export interface Project {
  id: string
  name: string
  /** One or two sentences: what the project is trying to find out. */
  summary: string
  icon: IconRole
  createdAt: string
}

export type SourceKind = 'report' | 'interview' | 'dataset' | 'paper' | 'memo' | 'upload'

export interface Source {
  id: string
  projectId: string
  title: string
  kind: SourceKind
  author: string
  /** When the source was written, as the person reads it: "March 2025". */
  published: string
  /** Where it came from, shortened: a host or a file name. */
  origin: string
  addedAt: string
  /** The text, a paragraph each. A citation names one by its position. */
  paragraphs: string[]
  /** A seeded source whose first load in a sitting fails, so the reader's error state can be seen. */
  fails?: boolean
}

/** One passage a reply rests on: a paragraph of a source. */
export interface Cite {
  sourceId: string
  paragraph: number
}

export type ArtifactKind = 'document' | 'code' | 'table' | 'chart' | 'screen'

export interface ArtifactMeta {
  /** A code artifact's language. */
  language?: string
  /** A chart artifact's form. */
  form?: 'bar' | 'line'
  /** A chart artifact's unit, written after a value. */
  unit?: string
}

/**
 * One version of an artifact. Every kind is held as text: markdown for a document, the code
 * itself, comma-separated rows for a table and a chart, and the screen spec for a screen. A text
 * form is what streams, what a comparison reads and what an export writes.
 */
export interface Version {
  number: number
  at: string
  by: 'assistant' | 'person'
  /** What changed, in a line. */
  note: string
  text: string
  meta: ArtifactMeta
  /** The version is still being written. */
  streaming?: boolean
  /** The reply that wrote it was stopped before the version was whole. */
  partial?: boolean
}

export interface Artifact {
  id: string
  projectId: string
  /** The conversation it was written in. */
  conversationId: string
  title: string
  kind: ArtifactKind
  versions: Version[]
}

export interface Attachment {
  id: string
  name: string
  size: number
  /** The source the file became, when its text could be read. */
  sourceId?: string
  /** A voice note. Its sound is held for the sitting only. */
  voice?: { seconds: number }
}

export type StepStatus = 'pending' | 'running' | 'done' | 'error' | 'skipped' | 'stopped'
export type ToolStatus = 'running' | 'done' | 'error' | 'denied' | 'approval' | 'stopped'
export type Decision = 'approved' | 'denied'

export interface PlanStepState {
  id: string
  title: string
  description?: string
  status: StepStatus
}

export type Part =
  | {
      type: 'reasoning'
      text: string
      /** Null while the reasoning arrives. */ seconds: number | null
    }
  | { type: 'plan'; steps: PlanStepState[] }
  | {
      type: 'tool'
      id: string
      name: string
      summary: string
      icon: IconRole
      status: ToolStatus
      input?: unknown
      output?: string
      duration?: string
      message?: string
    }
  | { type: 'text'; text: string }
  | { type: 'artifact'; artifactId: string; version: number }
  | {
      type: 'approval'
      id: string
      title: string
      description: string
      /** What will run or be sent, verbatim. */
      detail: string
      tone: 'neutral' | 'warning'
      approveLabel: string
      denyLabel: string
      decision?: Decision
    }

export type MessageStatus = 'streaming' | 'waiting' | 'complete' | 'stopped' | 'error'

export interface Message {
  id: string
  /** The message this one answers or follows. Null for a conversation's first. */
  parentId: string | null
  role: 'user' | 'assistant'
  at: string
  /** A person's words. An assistant's are in its parts. */
  text: string
  attachments: Attachment[]
  parts: Part[]
  /** The passages the reply cites, in the order `[n]` numbers them. */
  cites: Cite[]
  status: MessageStatus
  feedback?: 'helpful' | 'unhelpful'
  /** What a prompt was asked about, kept so another answer to it is asked the same way. */
  about?: PromptContext
}

export interface PromptContext {
  /** The artifact that was open beside the conversation. */
  artifactId?: string
  /** The prompt came from the artifact pane's own field. */
  change?: boolean
  /** The sources the prompt names with `@`. */
  mentioned?: string[]
}

export interface Conversation {
  id: string
  projectId: string
  title: string
  createdAt: string
  updatedAt: string
  pinned: boolean
  archivedAt: string | null
  /** Every message of every branch. */
  messages: Message[]
  /** The last message of the branch being read. */
  leafId: string | null
}

export type Tone = 'plain' | 'warm' | 'formal'
export type Length = 'brief' | 'standard' | 'thorough'
export type Density = 'system' | 'compact' | 'standard' | 'comfortable'

export interface Preferences {
  tone: Tone
  length: Length
  showReasoning: boolean
  /** What the person asks Fern to keep in mind, in their words. */
  instructions: string
  density: Density
}

export interface Account {
  personId: string
  preferences: Preferences
}

/** What a reducer and the assistant change together. */
export interface Workspace {
  projects: Project[]
  sources: Source[]
  artifacts: Artifact[]
  conversations: Conversation[]
}

export interface Seed extends Workspace {
  people: Person[]
  accounts: Account[]
}
