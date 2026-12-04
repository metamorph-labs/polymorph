import { useEffect, useState } from 'react'

import {
  Alert,
  Avatar,
  Badge,
  Breadcrumbs,
  Button,
  Card,
  ConfirmDialog,
  CopyButton,
  DetailPage,
  EmptyState,
  Heading,
  Inline,
  Input,
  Link,
  List,
  Menu,
  Popover,
  RelativeTime,
  Skeleton,
  SourceList,
  Stack,
  TableOfContents,
  Text,
  Tooltip,
  type MenuEntry,
} from '@polymorph/react-ui'

import type { Page } from '../data/types'
import { annotatePart, outline, plain, readingMinutes } from '../logic/body'
import { contributors } from '../logic/search'
import { ancestors, childrenOf, isLive } from '../logic/tree'
import { usePageActs } from '../parts/acts'
import { Comments, type PendingComment } from '../parts/Comments'
import { Missing } from '../parts/Missing'
import { MoveDialog } from '../parts/MoveDialog'
import { PageBody } from '../parts/PageBody'
import { PersonLink } from '../parts/Person'
import { When } from '../parts/When'
import { contentHref, goBack, navigate, paths, useParam } from '../router'
import { accountOf, isOpen, pageOf, personOf, spaceOf, threadsOf, useWiki } from '../state/store'
import { PAGE, SHELL } from '../words'

/** The page's shape while its words are on their way. */
function Waiting() {
  return (
    <Stack gap={5}>
      <Skeleton label={PAGE.failed.loading} width="threeQuarters" />
      <Skeleton width="full" />
      <Skeleton width="full" />
      <Skeleton width="twoThirds" />
      <Skeleton shape="rect" aspectRatio={4} />
      <Skeleton width="full" />
      <Skeleton width="half" />
    </Stack>
  )
}

/** Brings the heading the address names into view, once the page is drawn. */
function useHeadingFromAddress(ready: boolean, pageId: string) {
  useEffect(() => {
    if (!ready) return
    const id = decodeURIComponent(window.location.hash.slice(1))
    if (id !== '') document.getElementById(id)?.scrollIntoView()
  }, [ready, pageId])
}

/**
 * A page being read: where it sits, who wrote it and when, its words with a table of contents
 * that follows the scroll, what it cites, and the comments on its words. The acts on a page are
 * in its header.
 */
export function ReadPage({ pageId }: { pageId: string }) {
  const { state, dispatch, pace } = useWiki()
  const acts = usePageActs()
  const wanted = useParam('v')
  const [drawer, setDrawer] = useState(false)
  const [active, setActive] = useState<string | undefined>(undefined)
  const [pending, setPending] = useState<PendingComment | null>(null)
  const [moving, setMoving] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const page = pageOf(state, pageId)
  const failed = page?.flaky === true && !state.retried.includes(page.id)
  const waiting = !state.loaded || retrying
  useHeadingFromAddress(page !== undefined && !failed && !waiting, pageId)

  if (page === undefined) {
    return (
      <Missing
        title={SHELL.missingPage.title}
        body={SHELL.missingPage.body}
        href={paths.home}
        action={SHELL.missingPage.action}
      />
    )
  }

  const back = () => goBack(paths.space(page.spaceId))
  const preferences = accountOf(state).preferences
  const space = spaceOf(state, page.spaceId)
  const latest = page.versions[page.versions.length - 1]
  const old = page.versions.find(
    (held) => String(held.number) === wanted && held.number !== latest?.number,
  )
  const live = isLive(page)
  const body = old?.body ?? page.body
  const title = old?.title ?? page.title
  const draft = accountOf(state).drafts[page.id]
  const threads = threadsOf(state, page.id).filter(isOpen)
  const writers = contributors(page)
  const children = childrenOf(state.pages, page.spaceId, page.id)
  const contents = outline(body)
  const address = `${window.location.origin}${paths.page(page.id)}`

  if (failed || waiting) {
    return (
      <DetailPage title={title} onBack={back} backLabel={PAGE.back}>
        {waiting ? (
          <Waiting />
        ) : (
          <Alert
            tone="danger"
            title={PAGE.failed.title}
            action={
              <Button
                variant="outline"
                tone="neutral"
                icon="refresh"
                label={PAGE.failed.retry}
                onClick={() => {
                  setRetrying(true)
                  window.setTimeout(() => {
                    dispatch({ type: 'retried', pageId: page.id })
                    setRetrying(false)
                  }, pace.loadMs)
                }}
              />
            }
          >
            {PAGE.failed.body}
          </Alert>
        )}
      </DetailPage>
    )
  }

  const startComment = (
    part: { start: number; end: number },
    range: Parameters<typeof annotatePart>[2],
    text: string,
  ) => {
    setPending({ quote: text, anchor: (id) => annotatePart(page.body, part, range, id) })
    setDrawer(true)
  }

  const show = (threadId: string) => {
    setDrawer(false)
    setActive(threadId)
    // The drawer gives focus back as it closes, so the words are brought into view after that.
    window.setTimeout(() => {
      document
        .querySelector(`[data-annotation-id="${CSS.escape(threadId)}"]`)
        ?.scrollIntoView({ block: 'center' })
    }, 250)
  }

  const more: MenuEntry[] = [
    { label: PAGE.actions.history, icon: 'time', onSelect: () => navigate(paths.history(page.id)) },
    {
      label: PAGE.actions.showInTree,
      icon: 'folder',
      onSelect: () => navigate(paths.space(page.spaceId, page.id)),
    },
    ...(live
      ? ([
          { label: PAGE.actions.move, icon: 'forward', onSelect: () => setMoving(true) },
          {
            label: PAGE.actions.addChild,
            icon: 'add',
            onSelect: () => navigate(paths.create({ space: page.spaceId, parent: page.id })),
          },
          { kind: 'separator' },
          {
            label: PAGE.actions.archive,
            icon: 'archive',
            onSelect: () => {
              acts.archive(page)
            },
          },
        ] satisfies MenuEntry[])
      : ([
          { kind: 'separator' },
          { label: PAGE.actions.restore, icon: 'undo', onSelect: () => acts.unarchive(page) },
        ] satisfies MenuEntry[])),
    {
      label: PAGE.actions.remove,
      icon: 'delete',
      tone: 'danger',
      onSelect: () => setRemoving(true),
    },
  ]

  const row = (child: Page) => (
    <List.Item
      key={child.id}
      title={child.title}
      href={paths.page(child.id)}
      leading={<Badge icon="document" variant="outline" />}
      trailing={<When at={child.updatedAt} />}
    />
  )

  return (
    <>
      <DetailPage
        title={title}
        onBack={back}
        backLabel={PAGE.back}
        stickyAside
        meta={
          <Stack gap={3}>
            <Breadcrumbs
              label={PAGE.breadcrumbs}
              items={[
                { label: space?.name ?? '', href: paths.space(page.spaceId) },
                ...ancestors(state.pages, page.id).map((held) => ({
                  label: held.title,
                  href: paths.page(held.id),
                })),
                { label: page.title },
              ]}
            />
            <Inline gap={3} align="center" wrap>
              <Avatar.Group label={PAGE.meta.contributors} max={4}>
                {writers.map((id) => (
                  <Avatar key={id} name={personOf(state, id).name} size="sm" />
                ))}
              </Avatar.Group>
              <Inline gap={1} align="baseline" wrap>
                <Text size="sm" tone="secondary">
                  {PAGE.meta.updated}
                </Text>
                <RelativeTime value={old?.at ?? page.updatedAt} />
                <Text size="sm" tone="secondary">
                  {PAGE.meta.by}
                </Text>
                <PersonLink id={old?.by ?? page.updatedBy} />
              </Inline>
              <Badge variant="outline" icon="time">
                {PAGE.meta.readingTime(readingMinutes(body))}
              </Badge>
              <Link href={paths.history(page.id)}>
                {PAGE.meta.version(old?.number ?? latest?.number ?? 1)}
              </Link>
              {live ? null : <Badge tone="warning">{PAGE.meta.archived}</Badge>}
            </Inline>
          </Stack>
        }
        actions={
          old !== undefined ? (
            <Button
              variant="soft"
              icon="diff"
              label={PAGE.actions.compare}
              onClick={() => navigate(paths.history(page.id, old.number))}
            />
          ) : (
            <>
              <Tooltip content={acts.isStarred(page) ? PAGE.actions.starOn : PAGE.actions.starHelp}>
                <Button
                  variant="ghost"
                  tone={acts.isStarred(page) ? 'accent' : 'neutral'}
                  iconOnly
                  icon="favorite"
                  pressed={acts.isStarred(page)}
                  label={PAGE.actions.star}
                  onClick={() => acts.star(page)}
                />
              </Tooltip>
              <Tooltip
                content={acts.isFollowed(page) ? PAGE.actions.followOn : PAGE.actions.followHelp}
              >
                <Button
                  variant="ghost"
                  tone={acts.isFollowed(page) ? 'accent' : 'neutral'}
                  iconOnly
                  icon="watch"
                  pressed={acts.isFollowed(page)}
                  label={PAGE.actions.follow}
                  onClick={() => acts.follow(page)}
                />
              </Tooltip>
              <Popover
                label={PAGE.share.label}
                align="end"
                trigger={
                  <Button
                    variant="ghost"
                    tone="neutral"
                    iconOnly
                    icon="share"
                    label={PAGE.actions.share}
                  />
                }
              >
                <Stack gap={3}>
                  <Text size="sm" tone="secondary">
                    {PAGE.share.title}
                  </Text>
                  <Inline gap={2} align="center">
                    <Input aria-label={PAGE.share.field} value={address} readOnly size="sm" />
                    <CopyButton
                      value={address}
                      label={PAGE.share.copy}
                      copiedLabel={PAGE.share.copied}
                    />
                  </Inline>
                </Stack>
              </Popover>
              <Button
                variant="outline"
                tone="neutral"
                icon="comment"
                label={PAGE.actions.comments}
                {...(threads.length === 0
                  ? {}
                  : {
                      count: {
                        value: threads.length,
                        label: PAGE.actions.commentCount(threads.length),
                      },
                    })}
                onClick={() => setDrawer(true)}
              />
              {live ? (
                <Button
                  icon="edit"
                  label={draft === undefined ? PAGE.actions.edit : PAGE.actions.continueDraft}
                  onClick={() => navigate(paths.edit(page.id))}
                />
              ) : null}
              <Menu
                align="end"
                trigger={
                  <Button
                    variant="ghost"
                    tone="neutral"
                    iconOnly
                    icon="overflow"
                    label={PAGE.actions.more}
                  />
                }
                items={more}
              />
            </>
          )
        }
        aside={
          preferences.showContents && contents.length > 1 ? (
            <TableOfContents label={PAGE.contents} items={contents} />
          ) : undefined
        }
      >
        <Stack gap={8}>
          {plain(body) === '' ? (
            <EmptyState
              icon="document"
              title={PAGE.empty.title}
              description={PAGE.empty.body}
              action={
                live && old === undefined ? (
                  <Link href={paths.edit(page.id)} variant="button" buttonVariant="soft">
                    {PAGE.empty.action}
                  </Link>
                ) : undefined
              }
            />
          ) : (
            <PageBody
              body={body}
              sources={page.sources}
              size={preferences.textSize}
              address={address}
              {...(old === undefined
                ? {
                    commenting: {
                      open: threads.map((thread) => thread.id),
                      ...(active === undefined ? {} : { active }),
                      onSelect: (threadId: string) => {
                        setActive(threadId)
                        setDrawer(true)
                      },
                      onStart: startComment,
                    },
                  }
                : {})}
            />
          )}
          {page.sources.length === 0 ? null : (
            <Stack gap={3}>
              <Heading level={2} id="sources">
                {PAGE.sources}
              </Heading>
              <Text size="sm" tone="secondary">
                {PAGE.sourcesNote}
              </Text>
              <SourceList
                label={PAGE.sources}
                sources={page.sources.map((source) => ({
                  title: source.title,
                  domain: source.origin,
                  snippet: source.snippet,
                  ...(source.href === undefined ? {} : { href: contentHref(source.href) }),
                }))}
              />
            </Stack>
          )}
          {children.length === 0 ? null : (
            <Card title={PAGE.children.title}>
              <List label={PAGE.children.label}>{children.map(row)}</List>
            </Card>
          )}
        </Stack>
      </DetailPage>
      <Comments
        page={page}
        open={drawer}
        onOpenChange={(next) => {
          setDrawer(next)
          if (!next) setPending(null)
        }}
        {...(active === undefined ? {} : { active })}
        pending={pending}
        onPendingDone={() => setPending(null)}
        onStarted={setActive}
        onShow={show}
      />
      {moving ? <MoveDialog page={page} open onOpenChange={setMoving} /> : null}
      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        tone="danger"
        title={PAGE.confirmDelete.title(page.title)}
        description={PAGE.confirmDelete.body}
        confirmLabel={PAGE.confirmDelete.confirm}
        cancelLabel={PAGE.confirmDelete.cancel}
        onConfirm={() => {
          acts.undoable(PAGE.toasts.deleted(page.title))
          dispatch({ type: 'delete', pageId: page.id })
          navigate(paths.space(page.spaceId), { replace: true })
        }}
      />
    </>
  )
}
