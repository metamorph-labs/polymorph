/**
 * The key a conversation's page is drawn under. A conversation that began on the new-conversation
 * page keeps that page's key when it is given its own address, so its first reply arrives in the
 * page the person is already reading and the message field keeps the focus.
 */

const born = new Map<string, string>()
let fresh = 0

const freshKey = (projectId: string) => `new:${projectId}:${fresh}`

/** Called when the new-conversation page's first message starts a conversation. */
export function adopt(projectId: string, conversationId: string): void {
  born.set(conversationId, freshKey(projectId))
  fresh += 1
}

export function chatKey(projectId: string, conversationId: string | null): string {
  return conversationId === null
    ? freshKey(projectId)
    : (born.get(conversationId) ?? `chat:${conversationId}`)
}
