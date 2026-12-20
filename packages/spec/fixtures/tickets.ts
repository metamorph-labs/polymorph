/**
 * The domain types the screen specs import from `./tickets`: the inbox's `Ticket`
 * (`design/screens/inbox.json`) and the ticket thread's `Reply` (`design/screens/ticket.json`). A
 * product that emits those screens already has them. The round trip (`roundtrip.test.ts`) writes
 * this file beside the emitted views, so the views typecheck against types of the shape the specs
 * were written for.
 */

export type Status = 'open' | 'pending' | 'solved'

export type Priority = 'urgent' | 'high' | 'normal' | 'low'

export interface Ticket {
  id: string
  subject: string
  requester: string
  status: Status
  priority: Priority
  /** Minutes since the last reply. */
  updatedMinutesAgo: number
  assignee?: string
}

/** One message in a ticket's thread: the customer's, or an agent's reply. */
export interface Reply {
  id: string
  author: string
  body: string
  /** A note only the team sees, which the customer is never sent. */
  isInternal: boolean
}
