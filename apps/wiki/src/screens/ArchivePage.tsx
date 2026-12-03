import { useState } from 'react'

import { Button, ConfirmDialog, DataTable, Inline, Link, ListPage, Text } from '@polymorph/react-ui'

import type { Page } from '../data/types'
import { dayText } from '../format'
import { isLive } from '../logic/tree'
import { usePageActs } from '../parts/acts'
import { PersonLink } from '../parts/Person'
import { paths } from '../router'
import { spaceOf, useWiki } from '../state/store'
import { ARCHIVE, PAGE } from '../words'

/**
 * The archive: every page taken out of its space, with when. A page is restored to where it was,
 * or deleted for good after a confirmation.
 */
export function ArchivePage() {
  const { state, dispatch } = useWiki()
  const acts = usePageActs()
  const [removing, setRemoving] = useState<Page | null>(null)
  const archived = state.pages
    .filter((page) => !isLive(page))
    .sort((a, b) => (b.archivedAt ?? '').localeCompare(a.archivedAt ?? ''))

  return (
    <>
      <ListPage
        title={ARCHIVE.title}
        description={ARCHIVE.description}
        empty={archived.length === 0}
        emptyState={{ icon: 'archive', ...ARCHIVE.empty }}
      >
        <DataTable
          label={ARCHIVE.caption}
          data={archived}
          getRowId={(page) => page.id}
          getRowName={(page) => page.title}
          emptyState={{ icon: 'archive', ...ARCHIVE.empty }}
          columns={[
            {
              key: 'page',
              header: ARCHIVE.columns.page,
              width: 'fill',
              cell: (page) => <Link href={paths.page(page.id)}>{page.title}</Link>,
            },
            {
              key: 'space',
              header: ARCHIVE.columns.space,
              hideOrder: 2,
              cell: (page) => <Text size="sm">{spaceOf(state, page.spaceId)?.name ?? ''}</Text>,
            },
            {
              key: 'archived',
              header: ARCHIVE.columns.archived,
              hideOrder: 3,
              cell: (page) => (
                <Text size="sm">{page.archivedAt === null ? '' : dayText(page.archivedAt)}</Text>
              ),
            },
            {
              key: 'by',
              header: ARCHIVE.columns.by,
              hideOrder: 1,
              cell: (page) => <PersonLink id={page.updatedBy} />,
            },
            {
              key: 'actions',
              header: ARCHIVE.columns.actions,
              cell: (page) => (
                <Inline gap={1}>
                  <Button
                    variant="outline"
                    tone="neutral"
                    size="sm"
                    icon="undo"
                    label={ARCHIVE.restore}
                    aria-label={ARCHIVE.restoreNamed(page.title)}
                    onClick={() => acts.unarchive(page)}
                  />
                  <Button
                    variant="ghost"
                    tone="danger"
                    size="sm"
                    icon="delete"
                    label={ARCHIVE.remove}
                    aria-label={ARCHIVE.removeNamed(page.title)}
                    onClick={() => setRemoving(page)}
                  />
                </Inline>
              ),
            },
          ]}
        />
      </ListPage>
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null)
        }}
        tone="danger"
        title={PAGE.confirmDelete.title(removing?.title ?? '')}
        description={PAGE.confirmDelete.body}
        confirmLabel={PAGE.confirmDelete.confirm}
        cancelLabel={PAGE.confirmDelete.cancel}
        onConfirm={() => {
          if (removing === null) return
          acts.undoable(PAGE.toasts.deleted(removing.title))
          dispatch({ type: 'delete', pageId: removing.id })
          setRemoving(null)
        }}
      />
    </>
  )
}
