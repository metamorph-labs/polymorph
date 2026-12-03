import { toast } from '@polymorph/react-ui'

import type { Artifact, Conversation, Project, Source, Workspace } from '../data/types'
import { useApp } from '../state/store'
import { ARTIFACT, CHAT, LIBRARY, PROJECT } from '../words'

/**
 * The acts on a conversation, a project, a source and an artifact that more than one page offers.
 * Each says what it did in a toast, and a removal's toast puts back what it removed.
 */
export function useActs() {
  const { state, dispatch, now } = useApp()

  /** A toast for something removed, with an Undo that puts exactly that back. */
  const removedToast = (title: string, removed: Partial<Workspace>) => {
    toast({
      title,
      durationMs: 8000,
      action: {
        label: CHAT.toasts.undo,
        onClick: () => {
          dispatch({ type: 'restore', removed })
          toast({ title: CHAT.toasts.undone, durationMs: 3000 })
        },
      },
    })
  }

  return {
    pin(conversation: Conversation) {
      dispatch({ type: 'pinConversation', id: conversation.id, pinned: !conversation.pinned })
      toast({
        title: conversation.pinned ? CHAT.toasts.unpinned : CHAT.toasts.pinned,
        durationMs: 3000,
      })
    },
    archive(conversation: Conversation) {
      dispatch({ type: 'archiveConversation', id: conversation.id, at: now() })
      toast({
        title: CHAT.toasts.archived(conversation.title),
        durationMs: 8000,
        action: {
          label: CHAT.toasts.undo,
          onClick: () => {
            dispatch({ type: 'archiveConversation', id: conversation.id, at: null })
            if (conversation.pinned)
              dispatch({ type: 'pinConversation', id: conversation.id, pinned: true })
          },
        },
      })
    },
    restore(conversation: Conversation) {
      dispatch({ type: 'archiveConversation', id: conversation.id, at: null })
      toast.success(CHAT.toasts.restored, { durationMs: 3000 })
    },
    removeConversation(conversation: Conversation) {
      const artifacts = state.artifacts.filter(
        ({ conversationId }) => conversationId === conversation.id,
      )
      dispatch({ type: 'deleteConversation', id: conversation.id })
      removedToast(CHAT.toasts.deleted(conversation.title), {
        conversations: [conversation],
        artifacts,
      })
    },
    removeProject(project: Project) {
      const mine = <Item extends { projectId: string }>(items: Item[]) =>
        items.filter(({ projectId }) => projectId === project.id)
      dispatch({ type: 'deleteProject', id: project.id })
      removedToast(PROJECT.toasts.deleted(project.name), {
        projects: [project],
        sources: mine(state.sources),
        artifacts: mine(state.artifacts),
        conversations: mine(state.conversations),
      })
    },
    removeSource(source: Source) {
      dispatch({ type: 'deleteSource', id: source.id })
      removedToast(LIBRARY.toasts.removed(source.title), { sources: [source] })
    },
    removeArtifact(artifact: Artifact) {
      dispatch({ type: 'deleteArtifact', id: artifact.id })
      removedToast(ARTIFACT.toasts.deleted(artifact.title), { artifacts: [artifact] })
    },
  }
}
