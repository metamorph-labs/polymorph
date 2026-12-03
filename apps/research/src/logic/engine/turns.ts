import { playbookOf } from '../../data/playbooks'
import type {
  Attachment,
  Conversation,
  Message,
  Preferences,
  PromptContext,
  Workspace,
} from '../../data/types'
import { append, siblings, titleFrom } from '../tree'
import type { Ask } from './library'

/**
 * A turn as the workspace holds it, before any event of its reply: the person's message and the
 * empty reply the events fill. The app and the seed both make turns here.
 */

const onConversation = (
  workspace: Workspace,
  id: string,
  change: (conversation: Conversation) => Conversation,
): Workspace => ({
  ...workspace,
  conversations: workspace.conversations.map((conversation) =>
    conversation.id === id ? change(conversation) : conversation,
  ),
})

const emptyReply = (id: string, parentId: string, at: string): Message => ({
  id,
  parentId,
  role: 'assistant',
  at,
  text: '',
  attachments: [],
  parts: [],
  cites: [],
  status: 'streaming',
})

export interface PromptOptions {
  conversationId: string
  /** The message the prompt follows. Null starts the conversation, or a new first branch. */
  parentId: string | null
  text: string
  attachments: Attachment[]
  at: string
  userId: string
  replyId: string
  about?: PromptContext
}

/**
 * The workspace with a prompt and its empty reply added under a parent, and the conversation read
 * to them. A conversation still named by its placeholder takes its title from its first prompt.
 */
export function addPrompt(workspace: Workspace, options: PromptOptions): Workspace {
  const { conversationId, parentId, text, attachments, at, userId, replyId, about } = options
  return onConversation(workspace, conversationId, (conversation) => {
    const prompt: Message = {
      id: userId,
      parentId,
      role: 'user',
      at,
      text,
      attachments,
      parts: [],
      cites: [],
      status: 'complete',
      ...(about === undefined ? {} : { about }),
    }
    const first = conversation.messages.length === 0
    const named = first && conversation.title === ''
    const next = append(append(conversation, prompt), emptyReply(replyId, userId, at))
    const fallback = attachments[0]?.name ?? ''
    return named ? { ...next, title: titleFrom(text.trim() === '' ? fallback : text) } : next
  })
}

/** The workspace with another empty reply under a prompt, beside the replies it already has. */
export function addReply(
  workspace: Workspace,
  conversationId: string,
  promptId: string,
  replyId: string,
  at: string,
): Workspace {
  return onConversation(workspace, conversationId, (conversation) =>
    append(conversation, emptyReply(replyId, promptId, at)),
  )
}

/** What the library needs to answer a reply's prompt, or null when the reply or its prompt is gone. */
export function askFor(
  workspace: Workspace,
  conversationId: string,
  replyId: string,
  preferences: Preferences,
): Ask | null {
  const conversation = workspace.conversations.find(({ id }) => id === conversationId)
  const reply = conversation?.messages.find(({ id }) => id === replyId)
  const prompt = conversation?.messages.find(({ id }) => id === reply?.parentId)
  const project = workspace.projects.find(({ id }) => id === conversation?.projectId)
  if (
    conversation === undefined ||
    reply === undefined ||
    prompt === undefined ||
    project === undefined
  ) {
    return null
  }
  const about = prompt.about ?? {}
  const open =
    about.artifactId === undefined
      ? undefined
      : workspace.artifacts.find(({ id }) => id === about.artifactId)
  return {
    prompt: prompt.text,
    project,
    sources: workspace.sources.filter((source) => source.projectId === project.id),
    playbook: playbookOf(project.id),
    preferences,
    attachments: prompt.attachments,
    attempt: siblings(conversation, reply).findIndex(({ id }) => id === reply.id),
    ...(open === undefined ? {} : { open }),
    ...(about.change === undefined ? {} : { change: about.change }),
    ...(about.mentioned === undefined ? {} : { mentioned: about.mentioned }),
  }
}
