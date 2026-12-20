import { useMemo, useState } from 'react'

import {
  Alert,
  Badge,
  Button,
  Card,
  Code,
  Collapsible,
  CopyButton,
  DataTable,
  DescriptionList,
  DetailPage,
  EmptyState,
  FormField,
  Grid,
  Inline,
  InlineEdit,
  Lightbox,
  Link,
  Menu,
  RelativeTime,
  SegmentedControl,
  SplitButton,
  Stack,
  Tabs,
  TagInput,
  Text,
  Tooltip,
  toast,
} from '@polymorph/react-ui'

import type { Picture, Version } from '../data/types'
import { bytesText, dayText, ratioText, sizeText } from '../format'
import { cleanTag, currentOf, EVERYTHING, find, neighbours } from '../logic/library'
import { tagFault, usePictureActs } from '../parts/acts'
import { useKeys } from '../parts/keys'
import { Missing } from '../parts/Missing'
import { PersonLink } from '../parts/Person'
import { PictureImage, useLightboxImages } from '../parts/Picture'
import { Swatch } from '../parts/Swatch'
import { goBack, navigate, paths } from '../router'
import { albumOf, pictureOf, useStudio } from '../state/store'
import { LIBRARY, PHOTO } from '../words'

/** The least wide a picture's frame is drawn, so a tall picture does not fill the page's height. */
const NARROWEST = 4 / 3

type Compare = 'before' | 'after' | 'both'

interface VersionsProps {
  picture: Picture
}

/** A picture's versions: the one before beside the current one, then every version with a way back to it. */
function Versions({ picture }: VersionsProps) {
  const { dispatch, now } = useStudio()
  const [compare, setCompare] = useState<Compare>('both')
  const words = PHOTO.versions
  const count = picture.versions.length
  const current = currentOf(picture)
  const before = picture.versions[count - 2]

  if (before === undefined) {
    return (
      <EmptyState
        icon="duplicate"
        title={words.onlyTitle}
        description={words.onlyBody}
        headingLevel={3}
        action={
          picture.deletedAt === null && current.source.kind !== 'missing' ? (
            <Link href={paths.edit(picture.id)} variant="button" buttonVariant="soft">
              {words.onlyAction}
            </Link>
          ) : undefined
        }
      />
    )
  }

  // A version's number is its place in the order the versions were made, from one.
  const numberOf = (version: Version) => picture.versions.indexOf(version) + 1

  const frame = (version: Version, caption: string) => (
    <Stack gap={2}>
      <PictureImage
        picture={picture}
        version={version}
        aspectRatio={Math.max(NARROWEST, version.width / version.height)}
        fit="contain"
        loadingLabel={PHOTO.loading}
      />
      <Text size="sm" tone="secondary">
        {caption} · {sizeText(version.width, version.height)}
      </Text>
    </Stack>
  )

  return (
    <Stack gap={5}>
      <Inline gap={3} align="center" justify="between" wrap>
        <Text tone="secondary">{current.note}</Text>
        <SegmentedControl
          size="sm"
          label={words.compare}
          value={compare}
          onChange={(value) => setCompare(value as Compare)}
          options={[
            { value: 'before', label: words.before },
            { value: 'after', label: words.after },
            { value: 'both', label: words.both },
          ]}
        />
      </Inline>
      {compare === 'both' ? (
        <Grid columns={2} gap={4}>
          {frame(before, words.beforeOf(count - 1))}
          {frame(current, words.afterOf(count))}
        </Grid>
      ) : compare === 'before' ? (
        frame(before, words.beforeOf(count - 1))
      ) : (
        frame(current, words.afterOf(count))
      )}
      <DataTable
        label={words.caption}
        data={[...picture.versions].reverse()}
        getRowId={(version) => version.id}
        getRowName={(version) => words.label(numberOf(version))}
        emptyState={{ icon: 'duplicate', title: words.onlyTitle, description: words.onlyBody }}
        columns={[
          {
            key: 'number',
            header: words.number,
            cell: (version) => words.label(numberOf(version)),
          },
          { key: 'note', header: words.what, width: 'fill' },
          {
            key: 'by',
            header: words.who,
            hideOrder: 1,
            cell: (version) => <PersonLink id={version.by} />,
          },
          {
            key: 'at',
            header: words.when,
            hideOrder: 3,
            cell: (version) => <RelativeTime value={version.at} />,
          },
          {
            key: 'bytes',
            header: words.size,
            numeric: true,
            hideOrder: 2,
            cell: (version) => bytesText(version.bytes),
          },
          {
            key: 'action',
            header: words.action,
            cell: (version) => {
              const number = numberOf(version)
              return version.id === current.id ? (
                <Badge tone="accent">{words.current}</Badge>
              ) : (
                <Button
                  variant="ghost"
                  tone="neutral"
                  size="sm"
                  icon="undo"
                  label={words.restoreOf(number)}
                  disabled={picture.deletedAt !== null}
                  onClick={() => {
                    const at = now()
                    dispatch({
                      type: 'restoreVersion',
                      id: picture.id,
                      versionId: version.id,
                      newId: `${picture.id}-r${Date.parse(at)}`,
                      at,
                    })
                    toast.success(words.restored(number), { durationMs: 4000 })
                  }}
                />
              )
            },
          },
        ]}
      />
    </Stack>
  )
}

export interface PhotoPageProps {
  pictureId: string
}

/**
 * One picture: the picture itself, what it is and where it lives, its palette, and its versions.
 * It is renamed in its title, starred, edited, moved and deleted from here, and J and K step to
 * the pictures beside it in the library.
 */
export function PhotoPage({ pictureId }: PhotoPageProps) {
  const { state, dispatch } = useStudio()
  const picture = pictureOf(state, pictureId)
  const [tab, setTab] = useState('details')
  const [large, setLarge] = useState<{ open: boolean; index: number | null }>({
    open: false,
    index: null,
  })
  const acts = usePictureActs()
  const library = useMemo(() => find(state.pictures, EVERYTHING), [state.pictures])
  const images = useLightboxImages(library)
  const around = neighbours(library, pictureId)
  const live = picture !== undefined && picture.deletedAt === null
  const lost = picture !== undefined && currentOf(picture).source.kind === 'missing'

  useKeys((key) => {
    if (picture === undefined) return false
    switch (key) {
      case 'j':
        if (around.next === null) return false
        navigate(paths.photo(around.next.id))
        return true
      case 'k':
        if (around.previous === null) return false
        navigate(paths.photo(around.previous.id))
        return true
      case 's':
        if (!live) return false
        acts.star([picture.id], !picture.starred)
        return true
      case 'e':
        if (!live || lost) return false
        navigate(paths.edit(picture.id))
        return true
      case 'f':
        if (!live || lost) return false
        setLarge({ open: true, index: null })
        return true
    }
    return false
  })

  if (picture === undefined) {
    return (
      <Missing
        title={PHOTO.missing.title}
        body={PHOTO.missing.body}
        href={paths.library()}
        action={PHOTO.missing.action}
      />
    )
  }

  const words = PHOTO
  const version = currentOf(picture)
  const album = albumOf(state, picture.albumId)
  const covers = state.episodes.filter((episode) => episode.coverId === picture.id)
  const megapixels = ((version.width * version.height) / 1_000_000).toFixed(1)
  const link = `${window.location.origin}${paths.photo(picture.id)}`
  const openLarge = () => setLarge({ open: true, index: null })

  return (
    <>
      <DetailPage
        title={picture.name}
        titleEdit={
          <InlineEdit
            label={words.rename.label}
            value={picture.name}
            required
            maxLength={80}
            disabled={!live}
            messages={{
              edit: words.rename.edit,
              save: words.rename.save,
              cancel: words.rename.cancel,
            }}
            onCommit={(name) => {
              dispatch({ type: 'renamePicture', id: picture.id, name: name.trim() })
              toast({ title: words.rename.saved, durationMs: 3000 })
            }}
          />
        }
        backLabel={words.back}
        onBack={() => goBack(paths.library())}
        meta={
          <Inline gap={3} align="center" wrap>
            {picture.starred ? (
              <Badge tone="accent" icon="favorite">
                {words.meta.starred}
              </Badge>
            ) : null}
            {album === undefined ? (
              <Badge variant="outline">{words.meta.noAlbum}</Badge>
            ) : (
              <Link href={paths.albums(album.id)}>{album.name}</Link>
            )}
            <PersonLink id={picture.addedBy} avatar />
            <Text size="sm" tone="secondary">
              {words.meta.added} <RelativeTime value={picture.addedAt} />
            </Text>
          </Inline>
        }
        actions={
          <>
            <Tooltip content={words.actions.previousKey}>
              <Button
                variant="ghost"
                tone="neutral"
                iconOnly
                icon="previous"
                label={words.actions.previous}
                disabled={around.previous === null}
                onClick={() =>
                  around.previous === null ? undefined : navigate(paths.photo(around.previous.id))
                }
              />
            </Tooltip>
            <Tooltip content={words.actions.nextKey}>
              <Button
                variant="ghost"
                tone="neutral"
                iconOnly
                icon="next"
                label={words.actions.next}
                disabled={around.next === null}
                onClick={() =>
                  around.next === null ? undefined : navigate(paths.photo(around.next.id))
                }
              />
            </Tooltip>
            <Button
              variant="outline"
              tone="neutral"
              icon="favorite"
              pressed={picture.starred}
              disabled={!live}
              label={picture.starred ? words.actions.unstar : words.actions.star}
              onClick={() => acts.star([picture.id], !picture.starred)}
            />
            <SplitButton
              label={words.actions.edit}
              icon="edit"
              menuLabel={words.actions.editMenu}
              disabled={!live || lost}
              onClick={() => navigate(paths.edit(picture.id))}
              entries={[
                {
                  label: words.actions.square,
                  onSelect: () => navigate(`${paths.edit(picture.id)}?ratio=1:1`),
                },
                {
                  label: words.actions.wide,
                  onSelect: () => navigate(`${paths.edit(picture.id)}?ratio=16:9`),
                },
                { kind: 'separator' },
                {
                  label: words.actions.copy,
                  icon: 'duplicate',
                  onSelect: () => navigate(`${paths.edit(picture.id)}?as=copy`),
                },
              ]}
            />
            <Menu
              align="end"
              trigger={
                <Button
                  variant="ghost"
                  tone="neutral"
                  iconOnly
                  icon="overflow"
                  label={words.actions.more}
                />
              }
              items={acts
                .entries(picture, lost ? {} : { onLarge: openLarge })
                .filter((entry) => !('label' in entry) || entry.label !== LIBRARY.menu.open)}
            />
          </>
        }
        aside={
          <>
            <Card title={words.aside.title}>
              <DescriptionList
                items={[
                  { term: words.aside.size, detail: bytesText(version.bytes) },
                  {
                    term: words.aside.dimensions,
                    detail: sizeText(version.width, version.height),
                  },
                  { term: words.aside.shape, detail: ratioText(version.width, version.height) },
                  { term: words.aside.type, detail: <Code>{version.type}</Code> },
                  { term: words.aside.taken, detail: dayText(picture.takenAt) },
                  { term: words.aside.added, detail: dayText(picture.addedAt) },
                  { term: words.aside.by, detail: <PersonLink id={picture.addedBy} /> },
                  {
                    term: words.aside.album,
                    detail:
                      album === undefined ? (
                        words.meta.noAlbum
                      ) : (
                        <Link href={paths.albums(album.id)}>{album.name}</Link>
                      ),
                  },
                ]}
              />
            </Card>
            <Card title={words.aside.palette}>
              {version.palette.length === 0 ? (
                <Text size="sm" tone="secondary">
                  {words.aside.noPalette}
                </Text>
              ) : (
                <Stack gap={3}>
                  <Text size="sm" tone="secondary">
                    {words.aside.paletteAbout}
                  </Text>
                  <Stack gap={2}>
                    {version.palette.map((colour) => (
                      <Swatch key={colour} colour={colour} detail />
                    ))}
                  </Stack>
                </Stack>
              )}
            </Card>
            {covers.length === 0 ? null : (
              <Card title={words.aside.usedBy}>
                <Stack gap={2}>
                  {covers.map((episode) => (
                    <Link key={episode.id} href={paths.episode(episode.id)}>
                      {words.aside.episode(episode.number, episode.title)}
                    </Link>
                  ))}
                </Stack>
              </Card>
            )}
          </>
        }
      >
        <Stack gap={5}>
          {!live ? (
            <Alert
              tone="warning"
              title={words.deleted.title}
              action={
                <Button
                  variant="soft"
                  size="sm"
                  label={words.deleted.restore}
                  onClick={() => acts.restore([picture.id])}
                />
              }
              secondaryAction={
                <Button
                  variant="ghost"
                  tone="danger"
                  size="sm"
                  label={words.deleted.purge}
                  onClick={() => acts.purge([picture.id])}
                />
              }
            >
              {words.deleted.body}
            </Alert>
          ) : null}
          {lost ? (
            <Alert
              tone="danger"
              title={words.lost.title}
              action={
                <Link
                  href={paths.add(picture.albumId)}
                  variant="button"
                  buttonVariant="soft"
                  size="sm"
                >
                  {words.lost.add}
                </Link>
              }
              secondaryAction={
                live ? (
                  <Button
                    variant="ghost"
                    tone="danger"
                    size="sm"
                    label={words.lost.delete}
                    onClick={() => acts.trash([picture.id])}
                  />
                ) : undefined
              }
            >
              {words.lost.body}
            </Alert>
          ) : null}
          <PictureImage
            picture={picture}
            aspectRatio={Math.max(NARROWEST, version.width / version.height)}
            fit="contain"
            eager
            loadingLabel={words.loading}
            onClick={lost ? undefined : openLarge}
          />
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { value: 'details', label: words.tabs.details },
              { value: 'versions', label: words.tabs.versions, count: picture.versions.length },
            ]}
          >
            <Tabs.Content value="details">
              <Stack gap={5}>
                <FormField
                  label={words.details.description}
                  description={words.details.descriptionHelp}
                >
                  <InlineEdit
                    label={words.details.description}
                    value={picture.alt}
                    placeholder={words.details.descriptionPlaceholder}
                    maxLength={200}
                    disabled={!live}
                    messages={{
                      edit: words.details.descriptionEdit,
                      save: words.details.save,
                      cancel: words.details.cancel,
                    }}
                    onCommit={(alt) =>
                      dispatch({ type: 'describePicture', id: picture.id, alt: alt.trim() })
                    }
                  />
                </FormField>
                <FormField label={words.details.tags} description={words.details.tagsHelp}>
                  <TagInput
                    value={picture.tags}
                    disabled={!live}
                    placeholder={words.details.tagPlaceholder}
                    validate={tagFault}
                    removeLabel={LIBRARY.tag.remove}
                    max={12}
                    onChange={(next) => {
                      const clean = [...new Set(next.map(cleanTag).filter((tag) => tag !== ''))]
                      dispatch({
                        type: 'tag',
                        ids: [picture.id],
                        add: clean,
                        remove: picture.tags.filter((tag) => !clean.includes(tag)),
                      })
                    }}
                  />
                </FormField>
                <Collapsible label={words.details.technical}>
                  <DescriptionList
                    orientation="horizontal"
                    items={[
                      {
                        term: words.details.file,
                        detail:
                          version.source.kind === 'art'
                            ? words.details.fileArt
                            : version.source.kind === 'blob'
                              ? words.details.fileBlob
                              : words.details.fileMissing,
                      },
                      {
                        term: words.details.pixels,
                        detail: words.details.megapixels(megapixels),
                      },
                      {
                        term: words.details.id,
                        detail: (
                          <Inline gap={2} align="center">
                            <Code>{picture.id}</Code>
                            <CopyButton
                              size="sm"
                              value={picture.id}
                              label={words.details.copyId}
                              copiedLabel={words.details.copied}
                            />
                          </Inline>
                        ),
                      },
                      {
                        term: words.details.link,
                        detail: (
                          <Inline gap={2} align="center">
                            <Code>{paths.photo(picture.id)}</Code>
                            <CopyButton
                              size="sm"
                              value={link}
                              label={words.details.copyLink}
                              copiedLabel={words.details.copied}
                            />
                          </Inline>
                        ),
                      },
                    ]}
                  />
                </Collapsible>
              </Stack>
            </Tabs.Content>
            <Tabs.Content value="versions">
              <Versions picture={picture} />
            </Tabs.Content>
          </Tabs>
        </Stack>
      </DetailPage>
      <Lightbox
        label={LIBRARY.lightbox.label}
        images={images}
        open={large.open}
        index={large.index ?? Math.max(0, around.index)}
        onOpenChange={(open) => setLarge({ open, index: open ? large.index : null })}
        onIndexChange={(index) => setLarge({ open: true, index })}
        messages={{
          close: LIBRARY.lightbox.close,
          previous: LIBRARY.lightbox.previous,
          next: LIBRARY.lightbox.next,
          position: LIBRARY.lightbox.position,
        }}
      />
      {acts.dialogs}
    </>
  )
}
