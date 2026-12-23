import {
  LIMITS,
  readableSize,
  type Asset,
  type AssetKind,
  type Operation,
  type Project,
} from '@polymorph/project'
import type { FileRejection, FileUploadItem } from '@polymorph/react-ui'
import {
  Alert,
  Badge,
  Button,
  FileUpload,
  FormField,
  Grid,
  Heading,
  Image,
  InlineEdit,
  List,
  RadioGroup,
  Select,
  Stack,
  Tabs,
  Text,
} from '@polymorph/react-ui'
import { useEffect, useMemo, useState } from 'react'

import { IconTile } from '../../harness/studio/IconTile'
import { sheetPairing } from '../sheet/members'
import type { StudioSlotProps } from '../shell/slots'
import { lookTitle } from '../state/pairing-words'
import {
  faceOf,
  FONT_SLOTS,
  freeIconName,
  houseRoles,
  projectIcons,
  readAsset,
  replaceEntry,
  setSlot,
  slotFamilies,
  slotsUsing,
  usersOf,
  type PickedFile,
} from './files'

/**
 * The brand's files: fonts, icons and images a person adds to the project. Each kind has its own
 * tab. A file is read and checked as it is added, and one Studio cannot use is listed with the
 * reason, so the person can fix it and add it again.
 *
 * Fonts go into the font slots of the system the design panel edits. A font's licence may not
 * allow sharing the file, so each font says whether it may be shared, and the panel warns about
 * one that may not. An icon named after a house icon draws that icon everywhere in the product's
 * screens; any other name is an icon of the product's own. Images are what a screen's Image
 * shows.
 */

/** What each kind's field accepts and says. */
const KINDS: Record<AssetKind, { accept: string; title: string; hint: string }> = {
  font: {
    accept: '.woff2,.woff,.ttf,.otf',
    title: 'Add font files',
    hint: `WOFF2, WOFF, TTF or OTF, up to ${readableSize(LIMITS.font)} each`,
  },
  icon: {
    accept: '.svg',
    title: 'Add icons',
    hint: `SVG on a 24 by 24 grid, up to ${readableSize(LIMITS.icon)} each`,
  },
  image: {
    accept: '.png,.jpg,.jpeg,.gif,.webp,.avif,.svg',
    title: 'Add images',
    hint: `PNG, JPEG, GIF, WebP, AVIF or SVG, up to ${readableSize(LIMITS.image)} each`,
  },
}

const KIND_NAMES: Record<AssetKind, [string, string]> = {
  font: ['font', 'fonts'],
  icon: ['icon', 'icons'],
  image: ['image', 'images'],
}

const REJECTED: Record<FileRejection['reason'], (name: string, kind: AssetKind) => string> = {
  type: (name, kind) => `${name} is not a file this tab takes. ${KINDS[kind].hint}.`,
  size: (name, kind) => `${name} is too large. ${KINDS[kind].hint}.`,
  count: (name) => `${name} was one file too many.`,
}

const SHARING = [
  { value: 'yes', label: 'Yes, its licence lets me share the file' },
  { value: 'no', label: 'No, or I’m not sure' },
]

/** A row for a file Studio did not take, with the reason. Its id is new each time. */
const refuse = (name: string, message: string): FileUploadItem => ({
  id: `refused-${crypto.randomUUID()}`,
  name,
  status: 'error',
  message,
  retryable: false,
})

/** The bytes of each file, read in the order they came. */
const pick = (files: File[]): Promise<PickedFile[]> =>
  Promise.all(
    files.map(async (file) => ({
      name: file.name,
      bytes: new Uint8Array(await file.arrayBuffer()),
    })),
  )

/** Object addresses for the project's images, made once per image and let go when it goes. */
function useImageAddresses(project: Project): Map<string, string> {
  const images = useMemo(
    () =>
      Object.values(project.assets)
        .filter((asset) => asset.kind === 'image')
        .map((asset) => ({ asset, bytes: project.files[asset.id] })),
    [project.assets, project.files],
  )
  const addresses = useMemo(() => {
    const made = new Map<string, string>()
    for (const { asset, bytes } of images) {
      if (bytes === undefined) continue
      const type = asset.file.endsWith('.svg') ? 'image/svg+xml' : ''
      made.set(asset.id, URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type })))
    }
    return made
  }, [images])
  useEffect(
    () => () => {
      for (const address of addresses.values()) URL.revokeObjectURL(address)
    },
    [addresses],
  )
  return addresses
}

export function AssetsPanel({ project, writable, dispatch, view, registry }: StudioSlotProps) {
  const [tab, setTab] = useState<AssetKind>('font')
  const [refused, setRefused] = useState<FileUploadItem[]>([])
  const [sharing, setSharing] = useState<string | undefined>()
  const [fault, setFault] = useState<string | null>(null)
  const [renameFault, setRenameFault] = useState<Record<string, string>>({})
  const pairing = sheetPairing(project, view.pairing)
  const system = project.systems[pairing.system]
  const of = (kind: AssetKind) =>
    Object.values(project.assets)
      .filter((asset) => asset.kind === kind)
      .sort((a, b) => a.name.localeCompare(b.name))
  const fonts = of('font')
  const icons = of('icon')
  const images = of('image')
  const drawings = useMemo(
    () => projectIcons({ assets: project.assets, files: project.files }, registry).drawings,
    [project.assets, project.files, registry],
  )
  const house = houseRoles(registry)
  const addresses = useImageAddresses(project)

  async function add(kind: AssetKind, files: File[]) {
    setFault(null)
    const picked = await pick(files)
    let working = project
    const ops: Operation[] = []
    const rows: FileUploadItem[] = []
    for (const file of picked) {
      const read = readAsset(working, kind, file, {
        ...(kind === 'font' && sharing !== undefined ? { shareable: sharing === 'yes' } : {}),
      })
      if (!read.ok) {
        rows.push(refuse(file.name, read.fault))
        continue
      }
      ops.push(read.op)
      // The next file's name is free of this one's.
      working = {
        ...working,
        assets: { ...working.assets, [read.asset.id]: read.asset },
      }
    }
    if (ops.length > 0) {
      const [one, many] = KIND_NAMES[kind]
      const done = dispatch(ops, {
        label:
          ops.length === 1
            ? `Add the ${one} ${picked[0]?.name ?? ''}`.trim()
            : `Add ${String(ops.length)} ${many}`,
      })
      if (!done.ok) {
        const reason = done.faults.map((each) => each.message).join(' ')
        for (const op of ops) {
          if (op.type === 'asset.add') rows.push(refuse(op.asset.file, reason))
        }
      }
    }
    setRefused((before) => [...before, ...rows])
  }

  function reject(kind: AssetKind, rejections: FileRejection[]) {
    setRefused((before) => [
      ...before,
      ...rejections.map((each) =>
        refuse(each.file.name, REJECTED[each.reason](each.file.name, kind)),
      ),
    ])
  }

  function remove(asset: Asset) {
    setFault(null)
    const users = usersOf(project, asset.id)
    if (users.length > 0) {
      setFault(
        `${asset.name} is on ${users.join(', ')}. Take it off ${users.length === 1 ? 'that screen' : 'those screens'} first.`,
      )
      return
    }
    if (asset.kind === 'font') {
      const family = asset.family ?? ''
      const others = fonts.filter((font) => font.id !== asset.id && font.family === family)
      const slots = Object.values(project.systems).flatMap((each) =>
        slotsUsing(each, family).map((slot) => `${slot.toLowerCase()} in ${each.name}`),
      )
      if (others.length === 0 && slots.length > 0) {
        setFault(
          `${family} is the font for ${slots.join(' and ')}. Choose another font there first.`,
        )
        return
      }
    }
    const done = dispatch([{ type: 'asset.remove', id: asset.id }], {
      label: `Remove the ${KIND_NAMES[asset.kind][0]} ${asset.name}`,
    })
    if (!done.ok) setFault(done.faults.map((each) => each.message).join(' '))
  }

  function share(asset: Asset, shareable: boolean) {
    const ops = replaceEntry(project, { ...asset, shareable })
    if (ops.length === 0) return
    dispatch(ops, {
      label: shareable
        ? `Mark ${asset.name} as shareable`
        : `Mark ${asset.name} as not for sharing`,
    })
  }

  function rename(asset: Asset, typed: string) {
    const name = freeIconName(project, typed, asset.id)
    if (name === asset.name) return
    if (usersOf(project, asset.id).length > 0) {
      setRenameFault((before) => ({
        ...before,
        [asset.id]: 'A screen shows this icon, so its name stays. Add it again under the new name.',
      }))
      return
    }
    setRenameFault((before) => ({ ...before, [asset.id]: '' }))
    dispatch(replaceEntry(project, { ...asset, name }), {
      label: `Rename the icon ${asset.name} to ${name}`,
    })
  }

  const field = (kind: AssetKind) => (
    <FileUpload
      title={KINDS[kind].title}
      hint={KINDS[kind].hint}
      accept={KINDS[kind].accept}
      maxSize={LIMITS[kind]}
      multiple
      disabled={!writable}
      files={refused}
      onFilesAdd={(files) => void add(kind, files)}
      onReject={(rejections) => reject(kind, rejections)}
      onRemove={(id) => setRefused((before) => before.filter((row) => row.id !== id))}
    />
  )

  const families = system === undefined ? null : slotFamilies(system)
  const ownFamilies = [...new Set(fonts.map((font) => font.family ?? ''))].filter(Boolean)

  return (
    <Stack gap={5}>
      {fault === null ? null : (
        <Alert tone="warning" onDismiss={() => setFault(null)} dismissLabel="Dismiss">
          {fault}
        </Alert>
      )}
      <Tabs
        tabs={[
          { value: 'font', label: 'Fonts', count: fonts.length },
          { value: 'icon', label: 'Icons', count: icons.length },
          { value: 'image', label: 'Images', count: images.length },
        ]}
        value={tab}
        onChange={(value) => {
          setTab(value as AssetKind)
          setRefused([])
        }}
      >
        <Tabs.Content value="font">
          <Stack gap={5}>
            <Text size="sm" tone="secondary">
              Add your brand’s font files, then choose where each is used.
            </Text>
            <FormField
              label="Can these fonts be shared?"
              description="A font’s licence says who may have the file. Studio keeps the file in your project, and it goes wherever your project or its export goes."
            >
              <RadioGroup
                options={SHARING}
                {...(sharing === undefined ? {} : { value: sharing })}
                onChange={setSharing}
                disabled={!writable}
              />
            </FormField>
            {sharing === 'no' ? (
              <Alert tone="warning" title="Keep this project to people the licence covers">
                Only share your project, or its export, with people the font’s licence allows to
                have the file.
              </Alert>
            ) : null}
            {field('font')}
            {fonts.length === 0 ? null : (
              <List label="Your fonts">
                {fonts.map((font) => {
                  const face = faceOf(font.file)
                  return (
                    <List.Item
                      key={font.id}
                      title={font.family ?? font.name}
                      description={`${font.file} · ${readableSize(project.files[font.id]?.length ?? 0)} · weight ${face.weight}${face.style === 'italic' ? ', italic' : ''}`}
                      meta={
                        font.shareable === true
                          ? 'May be shared'
                          : font.shareable === false
                            ? 'Not for sharing'
                            : 'Sharing not known'
                      }
                      trailingActions={[
                        {
                          id: 'share',
                          label:
                            font.shareable === true
                              ? 'Mark as not for sharing'
                              : 'Mark as shareable',
                          disabled: !writable,
                          onSelect: () => share(font, font.shareable !== true),
                        },
                        {
                          id: 'remove',
                          label: 'Remove',
                          disabled: !writable,
                          onSelect: () => remove(font),
                        },
                      ]}
                      actionsLabel={(title) => `Actions for ${title}`}
                    />
                  )
                })}
              </List>
            )}
            {fonts.some((font) => font.shareable !== true) ? (
              <Alert tone="warning" title="Some fonts may not be shareable">
                Check each font’s licence before you share this project or its export.
              </Alert>
            ) : null}
            {system === undefined || families === null ? null : (
              <Stack gap={3}>
                <Heading level={3} size="md">
                  {`Fonts in ${lookTitle(system.name, project)}`}
                </Heading>
                <Grid columns={2} minColumns={1} gap={4}>
                  {FONT_SLOTS.map((slot) => (
                    <FormField key={slot.role} label={slot.label} description={slot.hint}>
                      <Select
                        options={[...new Set([families[slot.role], ...ownFamilies])].map(
                          (family) => ({
                            value: family,
                            label: family,
                          }),
                        )}
                        value={families[slot.role]}
                        disabled={!writable}
                        onChange={(family) => {
                          if (family === null || family === families[slot.role]) return
                          dispatch([setSlot(system, slot.role, family)], {
                            label: `${slot.label} in ${family}`,
                          })
                        }}
                      />
                    </FormField>
                  ))}
                </Grid>
              </Stack>
            )}
          </Stack>
        </Tabs.Content>

        <Tabs.Content value="icon">
          <Stack gap={5}>
            <Text size="sm" tone="secondary">
              Name an icon after one of ours, such as delete or search, and it replaces ours
              everywhere. Any other name adds an icon of your own.
            </Text>
            {field('icon')}
            {icons.length === 0 ? null : (
              <Grid columns={4} minColumns={2} gap={4}>
                {icons.map((icon) => {
                  const drawing = drawings[icon.name]
                  return (
                    <Stack key={icon.id} gap={2} align="start">
                      {drawing === undefined ? (
                        <Text size="sm" tone="secondary">
                          Can’t be drawn
                        </Text>
                      ) : (
                        <IconTile drawing={drawing} label={icon.name} />
                      )}
                      <InlineEdit
                        label="Icon name"
                        value={icon.name}
                        disabled={!writable}
                        maxLength={60}
                        {...(renameFault[icon.id] ? { error: renameFault[icon.id] } : {})}
                        onCommit={(value) => rename(icon, value)}
                      />
                      <Badge tone={house.has(icon.name) ? 'accent' : 'neutral'} variant="soft">
                        {house.has(icon.name) ? 'Replaces ours' : 'Your own'}
                      </Badge>
                      <Button
                        variant="ghost"
                        tone="danger"
                        size="sm"
                        label={`Remove ${icon.name}`}
                        disabled={!writable}
                        onClick={() => remove(icon)}
                      />
                    </Stack>
                  )
                })}
              </Grid>
            )}
          </Stack>
        </Tabs.Content>

        <Tabs.Content value="image">
          <Stack gap={5}>
            <Text size="sm" tone="secondary">
              Logos, photos and pictures your screens show.
            </Text>
            {field('image')}
            {images.length === 0 ? null : (
              <Grid columns={3} minColumns={1} gap={4}>
                {images.map((image) => {
                  const address = addresses.get(image.id)
                  return (
                    <Stack key={image.id} gap={2}>
                      {address === undefined ? null : (
                        <Image src={address} alt={image.name} aspectRatio={4 / 3} fit="contain" />
                      )}
                      <Text size="sm">{image.name}</Text>
                      <Text size="sm" tone="secondary">
                        {`${image.file} · ${readableSize(project.files[image.id]?.length ?? 0)}`}
                      </Text>
                      <Button
                        variant="ghost"
                        tone="danger"
                        size="sm"
                        label={`Remove ${image.name}`}
                        disabled={!writable}
                        onClick={() => remove(image)}
                      />
                    </Stack>
                  )
                })}
              </Grid>
            )}
          </Stack>
        </Tabs.Content>
      </Tabs>
    </Stack>
  )
}
