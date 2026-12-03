import { NotFound } from './NotFound'

export function AccountsPage(_props: {
  accountId?: string | null
  reportId?: string | null
  kind?: string | null
  segmentId?: string | null
}) {
  return <NotFound />
}
