import { useState } from 'react'

import { Button, ConfirmDialog, Inline, Link, ListPage, Table, Text } from '@polymorph/react-ui'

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
        <Table caption={ARCHIVE.caption}>
          <Table.Head>
            <Table.Row>
              <Table.Header>{ARCHIVE.columns.page}</Table.Header>
              <Table.Header>{ARCHIVE.columns.space}</Table.Header>
              <Table.Header>{ARCHIVE.columns.archived}</Table.Header>
              <Table.Header>{ARCHIVE.columns.by}</Table.Header>
              <Table.Header>{ARCHIVE.columns.actions}</Table.Header>
            </Table.Row>
          </Table.Head>
          <Table.Body>
            {archived.map((page) => (
              <Table.Row key={page.id}>
                <Table.Cell>
                  <Link href={paths.page(page.id)}>{page.title}</Link>
                </Table.Cell>
                <Table.Cell>
                  <Text size="sm">{spaceOf(state, page.spaceId)?.name ?? ''}</Text>
                </Table.Cell>
                <Table.Cell>
                  <Text size="sm">{page.archivedAt === null ? '' : dayText(page.archivedAt)}</Text>
                </Table.Cell>
                <Table.Cell>
                  <PersonLink id={page.updatedBy} />
                </Table.Cell>
                <Table.Cell>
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
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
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
