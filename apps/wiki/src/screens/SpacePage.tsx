import { useState } from 'react'

import {
  Button,
  DescriptionList,
  Heading,
  Inline,
  Link,
  List,
  ListPage,
  MasterDetailPage,
  Menu,
  Stack,
  Text,
  Tooltip,
  Tree,
  toast,
} from '@polymorph/react-ui'

import type { Page } from '../data/types'
import { dayText } from '../format'
import { opening, outline, readingMinutes, wordCount } from '../logic/body'
import { branches, canShift, childrenOf, descendants, isLive, treeItems } from '../logic/tree'
import { usePageActs } from '../parts/acts'
import { Missing } from '../parts/Missing'
import { MoveDialog } from '../parts/MoveDialog'
import { navigate, paths } from '../router'
import { isOpen, pageOf, personOf, spaceOf, threadsOf, useWiki } from '../state/store'
import { SPACE } from '../words'

const OPENING = 320

function Detail({ page }: { page: Page }) {
  const { state, dispatch } = useWiki()
  const acts = usePageActs()
  const [moving, setMoving] = useState(false)
  const words = SPACE.detail
  const contents = outline(page.body)
  const text = opening(page.body)
  const under = descendants(state.pages, page.id).filter((id) => {
    const held = pageOf(state, id)
    return held !== undefined && isLive(held)
  }).length

  const shift = (by: -1 | 1) => {
    dispatch({ type: 'shift', pageId: page.id, by })
    toast({
      title: by === -1 ? words.movedUp(page.title) : words.movedDown(page.title),
      durationMs: 2500,
    })
  }

  return (
    <Stack gap={6} p={5}>
      <Stack gap={4}>
        <Heading level={2}>{page.title}</Heading>
        <Inline gap={2} align="center" wrap>
          <Link href={paths.page(page.id)} variant="button">
            {words.open}
          </Link>
          <Link href={paths.edit(page.id)} variant="button" buttonVariant="soft">
            {words.edit}
          </Link>
          <Tooltip content={words.up}>
            <Button
              variant="ghost"
              tone="neutral"
              iconOnly
              icon="up"
              label={words.up}
              disabled={!canShift(state.pages, page.id, -1)}
              onClick={() => shift(-1)}
            />
          </Tooltip>
          <Tooltip content={words.down}>
            <Button
              variant="ghost"
              tone="neutral"
              iconOnly
              icon="down"
              label={words.down}
              disabled={!canShift(state.pages, page.id, 1)}
              onClick={() => shift(1)}
            />
          </Tooltip>
          <Menu
            align="end"
            trigger={
              <Button variant="ghost" tone="neutral" iconOnly icon="overflow" label={words.more} />
            }
            items={[
              { label: words.move, icon: 'forward', onSelect: () => setMoving(true) },
              {
                label: words.addChild,
                icon: 'add',
                onSelect: () => navigate(paths.create({ space: page.spaceId, parent: page.id })),
              },
              {
                label: words.history,
                icon: 'time',
                onSelect: () => navigate(paths.history(page.id)),
              },
              { kind: 'separator' },
              {
                label: words.archive,
                icon: 'archive',
                onSelect: () => {
                  acts.archive(page)
                  navigate(paths.space(page.spaceId), { replace: true })
                },
              },
            ]}
          />
        </Inline>
      </Stack>
      <DescriptionList
        orientation="horizontal"
        items={[
          {
            term: words.updated,
            detail: `${dayText(page.updatedAt)}, ${personOf(state, page.updatedBy).name}`,
          },
          {
            term: words.words,
            detail: words.wordCount(wordCount(page.body), readingMinutes(page.body)),
          },
          { term: words.versions, detail: String(page.versions.length) },
          { term: words.comments, detail: String(threadsOf(state, page.id).filter(isOpen).length) },
          { term: words.under, detail: String(under) },
        ]}
      />
      {text === '' ? null : (
        <Stack gap={2}>
          <Heading level={3}>{words.opening}</Heading>
          <Text tone="secondary" lines={5}>
            {text.length > OPENING ? `${text.slice(0, OPENING).trimEnd()}…` : text}
          </Text>
        </Stack>
      )}
      <Stack gap={2}>
        <Heading level={3}>{words.outline}</Heading>
        {contents.length === 0 ? (
          <Text tone="secondary">{words.noOutline}</Text>
        ) : (
          <List label={words.outline}>
            {contents
              .filter((item) => item.level === 1)
              .map((item) => (
                <List.Item
                  key={item.id}
                  title={item.label}
                  href={`${paths.page(page.id)}#${item.id}`}
                />
              ))}
          </List>
        )}
      </Stack>
      {moving ? <MoveDialog page={page} open onOpenChange={setMoving} /> : null}
    </Stack>
  )
}

/**
 * A space: its pages as a tree beside the page that is picked. The tree is where a page is moved
 * up, down and under another page.
 */
export function SpacePage({ spaceId, pageId }: { spaceId: string; pageId: string | null }) {
  const { state } = useWiki()
  const space = spaceOf(state, spaceId)
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(
    () => new Set(branches(state.pages, spaceId)),
  )

  if (space === undefined) {
    return (
      <Missing
        title={SPACE.missing.title}
        body={SPACE.missing.body}
        href={paths.home}
        action={SPACE.missing.action}
      />
    )
  }

  const live = state.pages.filter((page) => isLive(page) && page.spaceId === spaceId)
  const create = () => navigate(paths.create({ space: spaceId }))

  if (live.length === 0) {
    return (
      <ListPage
        title={space.name}
        description={space.summary}
        empty
        emptyState={{
          icon: space.icon,
          title: SPACE.empty.title,
          description: SPACE.empty.body,
          action: <Button icon="add" label={SPACE.empty.action} onClick={create} />,
          secondaryAction: (
            <Link href={paths.templates} variant="standalone">
              {SPACE.empty.templates}
            </Link>
          ),
        }}
      >
        {null}
      </ListPage>
    )
  }

  const picked = pageId === null ? undefined : live.find((page) => page.id === pageId)

  return (
    <MasterDetailPage
      title={space.name}
      description={`${space.summary} ${SPACE.pages(live.length)}.`}
      listLabel={SPACE.treeLabel(space.name)}
      backLabel={SPACE.back}
      onBack={() => navigate(paths.space(spaceId))}
      emptyState={{ icon: 'document', title: SPACE.none.title, description: SPACE.none.body }}
      actions={<Button icon="add" label={SPACE.newPage} onClick={create} />}
      list={
        <Stack p={3}>
          <Tree
            label={SPACE.treeLabel(space.name)}
            items={treeItems(state.pages, spaceId, {
              describe: (page) => {
                const count = childrenOf(state.pages, spaceId, page.id).length
                return count === 0 ? undefined : SPACE.describe(count)
              },
            })}
            value={picked?.id ?? null}
            expanded={expanded}
            onExpandedChange={setExpanded}
            onChange={(id) => navigate(paths.space(spaceId, id))}
          />
        </Stack>
      }
      detail={picked === undefined ? undefined : <Detail key={picked.id} page={picked} />}
    />
  )
}
