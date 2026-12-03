import { useState } from 'react'

import {
  Alert,
  Card,
  ChoiceCard,
  Collapsible,
  DetailPage,
  FormField,
  ImageEditor,
  Inline,
  SegmentedControl,
  Select,
  Spinner,
  Stack,
  Text,
  toast,
} from '@polymorph/react-ui'

import type { Picture, Ratio, Version } from '../data/types'
import { currentOf, freeName } from '../logic/library'
import { Missing } from '../parts/Missing'
import { useShown } from '../parts/Picture'
import { goBack, navigate, paths, useParam } from '../router'
import { putBlob } from '../state/blobs'
import { measurePicture } from '../state/files'
import { pictureOf, preferencesOf, useStudio } from '../state/store'
import { PHOTO } from '../words'

const RATIOS: readonly Ratio[] = ['free', '1:1', '4:3', '3:2', '16:9', '4:5']
const SIZES = [800, 1200, 1600, 2400]

/** A ratio's width over its height. The free one is the picture's own. */
function numberOf(ratio: Ratio, version: Version): number {
  if (ratio === 'free') return version.width / version.height
  const [wide, tall] = ratio.split(':').map(Number)
  return (wide ?? 1) / (tall ?? 1)
}

/** The type the editor writes: the picture's own where the editor can, PNG for the rest. */
function exportTypeOf(type: string): 'image/png' | 'image/jpeg' | 'image/webp' {
  return type === 'image/jpeg' || type === 'image/webp' ? type : 'image/png'
}

interface EditorProps {
  picture: Picture
  src: string
}

function Editor({ picture, src }: EditorProps) {
  const { state, dispatch, now } = useStudio()
  const preferences = preferencesOf(state)
  const asked = useParam('ratio')
  const [ratio, setRatio] = useState<Ratio>(
    RATIOS.includes(asked as Ratio) ? (asked as Ratio) : preferences.ratio,
  )
  const asCopy = useParam('as') === 'copy'
  const [saveAs, setSaveAs] = useState(asCopy ? 'copy' : 'version')
  const [size, setSize] = useState(preferences.exportSize)
  const [failed, setFailed] = useState(false)
  const words = PHOTO.editor
  const version = currentOf(picture)
  const type = exportTypeOf(version.type)

  const save = async (image: Blob) => {
    setFailed(false)
    try {
      const measured = await measurePicture(image)
      const at = now()
      const stamp = Date.parse(at)
      const blobId = `edit-${picture.id}-${stamp}`
      await putBlob(blobId, image)
      const made: Version = {
        id: `${picture.id}-e${stamp}`,
        source: { kind: 'blob', id: blobId },
        width: measured.width,
        height: measured.height,
        bytes: image.size,
        type: image.type === '' ? type : image.type,
        palette: measured.palette,
        at,
        by: state.me ?? picture.addedBy,
        note: ratio === 'free' ? words.notes.reframed : words.notes.crop(ratio),
      }
      if (saveAs === 'copy') {
        const name = freeName(
          words.copyName(picture.name),
          state.pictures.map((held) => held.name),
        )
        const id = `copy-${picture.id}-${stamp}`
        dispatch({
          type: 'addPictures',
          at,
          pictures: [
            {
              ...picture,
              id,
              name,
              starred: false,
              addedBy: state.me ?? picture.addedBy,
              addedAt: at,
              versions: [{ ...made, id: `${id}-v1` }],
            },
          ],
        })
        toast.success(words.savedCopy(name), { durationMs: 5000 })
        navigate(paths.photo(id), { replace: true })
      } else {
        dispatch({ type: 'addVersion', id: picture.id, version: made })
        toast.success(words.savedVersion(picture.versions.length + 1), { durationMs: 5000 })
        navigate(paths.photo(picture.id), { replace: true })
      }
    } catch {
      setFailed(true)
    }
  }

  return (
    <DetailPage
      title={words.title(picture.name)}
      backLabel={words.back}
      onBack={() => goBack(paths.photo(picture.id))}
      aside={
        <>
          <Card>
            <Stack gap={5}>
              <ChoiceCard
                mode="single"
                label={words.saveAs}
                columns={1}
                value={saveAs}
                onChange={setSaveAs}
                options={[
                  { value: 'version', label: words.version, description: words.versionAbout },
                  { value: 'copy', label: words.copy, description: words.copyAbout },
                ]}
              />
              <FormField label={words.size} description={words.sizeHelp}>
                <Select
                  value={String(size)}
                  onChange={(value) => setSize(Number(value ?? size))}
                  options={SIZES.map((pixels) => ({
                    value: String(pixels),
                    label: words.sizes(pixels),
                  }))}
                />
              </FormField>
            </Stack>
          </Card>
          <Card>
            <Collapsible label={words.guide} defaultOpen>
              <Stack gap={3}>
                <Text size="sm" tone="secondary">
                  {words.guideBody}
                </Text>
                <Text size="sm" tone="secondary">
                  {words.straighten}
                </Text>
              </Stack>
            </Collapsible>
          </Card>
        </>
      }
    >
      <Stack gap={5}>
        {failed ? (
          <Alert tone="danger" onDismiss={() => setFailed(false)}>
            {words.failed}
          </Alert>
        ) : null}
        <Inline gap={3} align="center" wrap>
          <SegmentedControl
            label={words.crop}
            value={ratio}
            onChange={(value) => setRatio(value as Ratio)}
            options={RATIOS.map((value) => ({
              value,
              label: words.ratios[value] ?? value,
            }))}
          />
          <Text size="sm" tone="secondary">
            {words.cropHelp}
          </Text>
        </Inline>
        <ImageEditor
          src={src}
          aspectRatio={numberOf(ratio, version)}
          flip
          reset
          grid
          exportSize={size}
          exportType={type}
          onConfirm={save}
          onCancel={() => goBack(paths.photo(picture.id))}
          messages={{
            ...words.messages,
            confirm: saveAs === 'copy' ? words.messages.confirmCopy : words.messages.confirmVersion,
          }}
        />
      </Stack>
    </DetailPage>
  )
}

export interface EditPageProps {
  pictureId: string
}

/**
 * The editor for one picture: a crop shape, then the member's own framing by pointer or keys,
 * saved as a new version of the picture or as a copy beside it. The result is drawn in the
 * browser and kept there.
 */
export function EditPage({ pictureId }: EditPageProps) {
  const { state } = useStudio()
  const picture = pictureOf(state, pictureId)
  const shown = useShown(picture === undefined ? { kind: 'missing' } : currentOf(picture).source)
  const words = PHOTO.editor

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
  if (picture.deletedAt !== null || shown.status === 'missing') {
    const deleted = picture.deletedAt !== null
    return (
      <Missing
        title={deleted ? words.deletedTitle : words.lostTitle}
        body={deleted ? words.deletedBody : words.lostBody}
        href={paths.photo(picture.id)}
        action={words.toPicture}
      />
    )
  }
  if (shown.status === 'loading') {
    return (
      <DetailPage
        title={words.title(picture.name)}
        backLabel={words.back}
        onBack={() => goBack(paths.photo(picture.id))}
      >
        <Inline gap={3} align="center">
          <Spinner label={words.loading} />
          <Text tone="secondary">{words.loading}</Text>
        </Inline>
      </DetailPage>
    )
  }
  return <Editor key={picture.id} picture={picture} src={shown.url} />
}
