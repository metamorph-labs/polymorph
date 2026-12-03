import { useMemo, useState } from 'react'

import {
  Badge,
  Button,
  Card,
  Checkbox,
  ContextMenu,
  FilterBar,
  Grid,
  Inline,
  Lightbox,
  Link,
  ListPage,
  Menu,
  MultiSelect,
  Pagination,
  SearchInput,
  SegmentedControl,
  Select,
  Skeleton,
  Stack,
  Text,
  Tooltip,
} from '@polymorph/react-ui'

import type { Picture } from '../data/types'
import { bytesText } from '../format'
import {
  currentOf,
  find,
  isNarrowed,
  pageOf,
  tagsOf,
  UNSORTED,
  type Query,
  type Sort,
  type View,
} from '../logic/library'
import { usePictureActs, type PictureActs } from '../parts/acts'
import { PictureImage, useLightboxImages } from '../parts/Picture'
import { navigate, paths, useSearch, withParams } from '../router'
import { albumOf, livePictures, preferencesOf, useStudio } from '../state/store'
import { LIBRARY } from '../words'

const VIEWS: readonly View[] = ['all', 'starred', 'deleted']
const SORTS: readonly Sort[] = ['newest', 'oldest', 'name', 'largest']

const oneOf = <T extends string>(list: readonly T[], value: string | null, otherwise: T): T =>
  list.includes(value as T) ? (value as T) : otherwise

/** The library's query, read from the address, so a reload and the back button keep it. */
function useQuery(): { query: Query; page: number } {
  const params = new URLSearchParams(useSearch())
  const tags = params.get('tags')
  return {
    query: {
      text: params.get('q') ?? '',
      album: params.get('album'),
      tags: tags === null || tags === '' ? [] : tags.split(','),
      view: oneOf(VIEWS, params.get('view'), 'all'),
      sort: oneOf(SORTS, params.get('sort'), 'newest'),
    },
    page: Number(params.get('page') ?? '1'),
  }
}

/** Changes the query in the address without a new history entry, back on the first page. */
function setQuery(values: Record<string, string | null>): void {
  navigate(withParams({ page: null, ...values }), { replace: true })
}

interface PictureCardProps {
  picture: Picture
  acts: PictureActs
  /** Given with `onSelect` where pictures are ticked. */
  selected?: boolean
  onSelect?: (selected: boolean) => void
  onLarge: () => void
}

/**
 * One picture in a grid: the picture, which opens its page, then its name, what it is in, and
 * its commands. The same commands are on its context menu.
 */
export function PictureCard({ picture, acts, selected, onSelect, onLarge }: PictureCardProps) {
  const { state } = useStudio()
  const words = LIBRARY.card
  const version = currentOf(picture)
  const album = albumOf(state, picture.albumId)
  const deleted = picture.deletedAt !== null
  const entries = acts.entries(picture, { onLarge })
  // The Stack is the grid's item. ContextMenu draws a boxless element around its surface, and a
  // Grid sizes only its own children.
  return (
    <Stack>
      <ContextMenu entries={entries}>
        <Card
          as="article"
          media={
            <PictureImage
              picture={picture}
              aspectRatio={4 / 3}
              loadingLabel={LIBRARY.loading}
              onClick={deleted ? undefined : () => navigate(paths.photo(picture.id))}
            />
          }
        >
          <Stack gap={2}>
            <Inline gap={2} align="center" justify="between">
              <Inline gap={2} align="center">
                {onSelect === undefined ? null : (
                  <Checkbox
                    aria-label={LIBRARY.select.one(picture.name)}
                    checked={selected === true}
                    onCheckedChange={(checked) => onSelect(checked === true)}
                  />
                )}
                {deleted ? (
                  <Text lines={1}>{picture.name}</Text>
                ) : (
                  <Link href={paths.photo(picture.id)} variant="standalone">
                    {picture.name}
                  </Link>
                )}
              </Inline>
              <Inline gap={1} align="center">
                {deleted ? null : (
                  <Button
                    variant="ghost"
                    tone="neutral"
                    size="sm"
                    iconOnly
                    icon="expand"
                    label={words.large(picture.name)}
                    onClick={onLarge}
                  />
                )}
                <Menu
                  align="end"
                  trigger={
                    <Button
                      variant="ghost"
                      tone="neutral"
                      size="sm"
                      iconOnly
                      icon="overflow"
                      label={words.more(picture.name)}
                    />
                  }
                  items={entries}
                />
              </Inline>
            </Inline>
            <Inline gap={2} align="center" wrap>
              {picture.starred ? (
                <Badge tone="accent" icon="favorite">
                  {words.starred}
                </Badge>
              ) : null}
              {version.source.kind === 'missing' ? (
                <Badge tone="danger" icon="warning">
                  {words.missing}
                </Badge>
              ) : null}
              {deleted ? <Badge tone="warning">{words.deleted}</Badge> : null}
              {album === undefined ? null : <Badge variant="outline">{album.name}</Badge>}
              {picture.versions.length > 1 ? (
                <Badge variant="outline" icon="duplicate">
                  {words.versions(picture.versions.length)}
                </Badge>
              ) : null}
              <Text size="sm" tone="secondary">
                {bytesText(version.bytes)}
              </Text>
            </Inline>
          </Stack>
        </Card>
      </ContextMenu>
    </Stack>
  )
}

/** The grid a page of pictures loads behind. */
export function PictureSkeletons({ count = 8 }: { count?: number }) {
  return (
    <Grid columns={4} gap={5}>
      {Array.from({ length: count }, (_, index) => (
        <Card
          key={index}
          media={
            <Skeleton
              shape="rect"
              aspectRatio={4 / 3}
              label={index === 0 ? LIBRARY.loading : undefined}
            />
          }
        >
          <Stack gap={2}>
            <Skeleton width="twoThirds" />
            <Skeleton width="third" textStep="sm" />
          </Stack>
        </Card>
      ))}
    </Grid>
  )
}

/**
 * The library: every picture as a grid, narrowed by a search, an album, tags and a view, in an
 * order, a page at a time. Ticked pictures are starred, tagged, moved or deleted together.
 */
export function LibraryPage() {
  const { state } = useStudio()
  const { query, page } = useQuery()
  const [picked, setPicked] = useState<string[]>([])
  const [large, setLarge] = useState<{ open: boolean; index: number }>({ open: false, index: 0 })
  const acts = usePictureActs({ onDone: () => setPicked([]) })
  const words = LIBRARY

  const found = useMemo(() => find(state.pictures, query), [state.pictures, query])
  const size = preferencesOf(state).pageSize
  const shown = pageOf(found, page, size)
  const images = useLightboxImages(found)
  const live = livePictures(state)
  const tags = tagsOf(state.pictures)

  // A picture that left the view is no longer picked.
  const selection = picked.filter((id) => found.some((picture) => picture.id === id))
  const onPage = shown.items.map((picture) => picture.id)
  const pickedOnPage = onPage.filter((id) => selection.includes(id))
  const chosen = found.filter((picture) => selection.includes(picture.id))
  const deletedView = query.view === 'deleted'

  const emptyWords =
    live.length === 0 && !deletedView
      ? words.empty.library
      : isNarrowed(query)
        ? words.empty.none
        : query.view === 'starred'
          ? words.empty.starred
          : query.view === 'deleted'
            ? words.empty.deleted
            : words.empty.none
  const clear = () => navigate(paths.library(), { replace: true })

  return (
    <>
      <ListPage
        title={words.title}
        description={words.description(live.length, state.albums.length)}
        body="bare"
        actions={
          query.album === null || query.album === UNSORTED ? undefined : (
            <Tooltip content={words.addKey}>
              <Link href={paths.add(query.album)} variant="button">
                {words.add}
              </Link>
            </Tooltip>
          )
        }
        filters={
          <FilterBar
            isFiltered={isNarrowed(query)}
            onClear={clear}
            resultCount={state.loaded ? { shown: found.length } : undefined}
            fold="narrow"
            messages={{
              clear: words.filters.clear,
              filters: words.filters.title,
              resultCount: ({ shown: count }) => words.results(count),
            }}
            search={
              <SearchInput
                size="sm"
                aria-label={words.searchLabel}
                placeholder={words.search}
                value={query.text}
                onChange={(text) => setQuery({ q: text })}
              />
            }
          >
            <SegmentedControl
              size="sm"
              label={words.view.label}
              value={query.view}
              onChange={(view) => setQuery({ view: view === 'all' ? null : view })}
              options={VIEWS.map((view) => ({ value: view, label: words.view[view] }))}
            />
            <Select
              size="sm"
              aria-label={words.album.label}
              emptyOption={words.album.any}
              value={query.album}
              onChange={(album) => setQuery({ album })}
              options={[
                ...state.albums.map((album) => ({ value: album.id, label: album.name })),
                { value: UNSORTED, label: words.album.none },
              ]}
            />
            <MultiSelect
              size="sm"
              aria-label={words.tags.label}
              placeholder={words.tags.placeholder}
              emptyMessage={words.tags.empty}
              value={query.tags}
              onChange={(next) => setQuery({ tags: next.join(',') })}
              options={tags.map(({ tag, count }) => ({
                value: tag,
                label: tag,
                description: words.results(count),
              }))}
            />
            <Select
              size="sm"
              aria-label={words.sort.label}
              value={query.sort}
              onChange={(sort) => setQuery({ sort: sort === 'newest' ? null : sort })}
              options={SORTS.map((sort) => ({ value: sort, label: words.sort[sort] }))}
            />
          </FilterBar>
        }
        empty={state.loaded && found.length === 0}
        emptyState={{
          icon: live.length === 0 ? 'upload' : 'search',
          title: emptyWords.title,
          description: emptyWords.description,
          action:
            live.length === 0 && !deletedView ? (
              <Link href={paths.add()} variant="button">
                {emptyWords.action}
              </Link>
            ) : (
              <Button variant="soft" label={emptyWords.action} onClick={clear} />
            ),
        }}
      >
        {!state.loaded ? (
          <PictureSkeletons />
        ) : (
          <Stack gap={5}>
            <Inline gap={3} align="center" justify="between" wrap>
              <Inline gap={3} align="center" wrap>
                <Checkbox
                  label={words.select.page}
                  checked={
                    pickedOnPage.length === 0
                      ? false
                      : pickedOnPage.length === onPage.length
                        ? true
                        : 'indeterminate'
                  }
                  onCheckedChange={(checked) =>
                    setPicked(
                      checked === true
                        ? [...new Set([...selection, ...onPage])]
                        : selection.filter((id) => !onPage.includes(id)),
                    )
                  }
                />
                {selection.length === 0 ? null : (
                  <Text size="sm" tone="secondary">
                    {words.select.count(selection.length)}
                  </Text>
                )}
              </Inline>
              {selection.length === 0 ? null : deletedView ? (
                <Inline gap={2} align="center" wrap>
                  <Button
                    variant="soft"
                    size="sm"
                    icon="undo"
                    label={words.bulk.restore}
                    onClick={() => acts.restore(selection)}
                  />
                  <Button
                    variant="ghost"
                    tone="neutral"
                    size="sm"
                    label={words.select.clear}
                    onClick={() => setPicked([])}
                  />
                  <Button
                    variant="outline"
                    tone="danger"
                    size="sm"
                    icon="delete"
                    label={words.bulk.purge}
                    onClick={() => acts.purge(selection)}
                  />
                </Inline>
              ) : (
                <Inline gap={2} align="center" wrap>
                  <Button
                    variant="soft"
                    size="sm"
                    icon="favorite"
                    label={
                      chosen.every((picture) => picture.starred)
                        ? words.bulk.unstar
                        : words.bulk.star
                    }
                    onClick={() =>
                      acts.star(selection, !chosen.every((picture) => picture.starred))
                    }
                  />
                  <Button
                    variant="soft"
                    size="sm"
                    icon="folder"
                    label={words.bulk.move}
                    onClick={() => acts.move(selection)}
                  />
                  <Button
                    variant="soft"
                    size="sm"
                    icon="tag"
                    label={words.bulk.tag}
                    onClick={() => acts.tag(selection)}
                  />
                  <Button
                    variant="ghost"
                    tone="neutral"
                    size="sm"
                    label={words.select.clear}
                    onClick={() => setPicked([])}
                  />
                  <Button
                    variant="outline"
                    tone="danger"
                    size="sm"
                    icon="delete"
                    label={words.bulk.delete}
                    onClick={() => acts.trash(selection)}
                  />
                </Inline>
              )}
            </Inline>
            <Grid columns={4} gap={5}>
              {shown.items.map((picture) => (
                <PictureCard
                  key={picture.id}
                  picture={picture}
                  acts={acts}
                  selected={selection.includes(picture.id)}
                  onSelect={(selected) =>
                    setPicked(
                      selected
                        ? [...selection, picture.id]
                        : selection.filter((id) => id !== picture.id),
                    )
                  }
                  onLarge={() => setLarge({ open: true, index: found.indexOf(picture) })}
                />
              ))}
            </Grid>
            {shown.pageCount > 1 ? (
              <Inline justify="center">
                <Pagination
                  label={words.pagination.label}
                  page={shown.page}
                  pageCount={shown.pageCount}
                  onPageChange={(next) =>
                    navigate(withParams({ page: next === 1 ? null : String(next) }))
                  }
                  messages={{
                    previous: words.pagination.previous,
                    next: words.pagination.next,
                    page: words.pagination.page,
                  }}
                />
              </Inline>
            ) : null}
          </Stack>
        )}
      </ListPage>
      <Lightbox
        label={words.lightbox.label}
        images={images}
        open={large.open}
        index={Math.min(large.index, Math.max(0, images.length - 1))}
        onOpenChange={(open) => setLarge((held) => ({ ...held, open }))}
        onIndexChange={(index) => setLarge((held) => ({ ...held, index }))}
        messages={{
          close: words.lightbox.close,
          previous: words.lightbox.previous,
          next: words.lightbox.next,
          position: words.lightbox.position,
        }}
      />
      {acts.dialogs}
    </>
  )
}
