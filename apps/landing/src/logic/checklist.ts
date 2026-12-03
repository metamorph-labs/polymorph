import type { Account } from '../data/types'

export type TaskId = 'setup' | 'send' | 'paid' | 'invite' | 'tour'

export interface Task {
  id: TaskId
  done: boolean
}

/** The first tasks of an account, each done when the account shows it. Nothing is ticked by hand. */
export function tasksOf(account: Account): Task[] {
  return [
    { id: 'setup', done: account.setup.finished },
    { id: 'send', done: account.invoices.some((invoice) => invoice.status !== 'draft') },
    { id: 'paid', done: account.invoices.some((invoice) => invoice.status === 'paid') },
    { id: 'invite', done: account.invites.length > 0 },
    { id: 'tour', done: account.tour === 'finished' },
  ]
}

export const doneCount = (tasks: readonly Task[]): number =>
  tasks.filter((task) => task.done).length
