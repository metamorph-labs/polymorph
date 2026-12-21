import type { Frame } from '@polymorph/project'
import {
  Alert,
  Button,
  Dialog,
  List,
  Progress,
  SegmentedControl,
  Stack,
  Text,
  toast,
} from '@polymorph/react-ui'
import { useEffect, useRef, useState } from 'react'

import { PicturePreview } from '../../harness/studio/notes/PicturePreview'
import { ScreenFrame, type ScreenFrameHandle } from '../../harness/studio/ScreenFrame'
import type { StudioSlotProps } from '../shell/slots'
import { downloadFile } from '../storage/file'
import { pngName } from './order'
import { frameDrawing, frameName } from './request'
import { closePictures, usePictureRequest, type PictureRequest } from './store'

/**
 * The picture dialog: "Save as picture" makes a PNG of one frame at 1× or 2×, and "Save as PDF"
 * makes one page for each frame, in reading order, each with its screen's name. Each frame is
 * drawn in the dialog, under its system, in the state, mode and direction it shows on the
 * canvas, and the picture is taken of that drawing in the browser. Nothing is sent anywhere.
 *
 * The page draws the dialog once, and it opens when a picture is asked for (`store.ts`). The code
 * that makes the files is loaded the first time one is saved.
 */
export interface PictureDialogProps extends StudioSlotProps {
  /** Hands a file to the person: a download, unless a test or the page gives its own. */
  download?: (name: string, file: Blob) => void
}

/** How long one frame may take to draw before the picture gives up on it, in milliseconds. */
const DRAW_LIMIT = 30_000

export function PictureDialog({ project, download = downloadFile }: PictureDialogProps) {
  const request = usePictureRequest()
  if (request === null) return null
  const frames = (request.kind === 'png' ? [request.frame] : request.frames).flatMap((id) => {
    const frame = project.canvas.frames.find((each) => each.id === id)
    return frame === undefined ? [] : [frame]
  })
  // The request is keyed by what it asks for, so a new request starts the dialog afresh.
  const key = request.kind === 'png' ? request.frame : request.frames.join(',')
  return request.kind === 'png' || frames.length === 1 ? (
    <PngDialog key={key} project={project} frame={frames[0] ?? null} download={download} />
  ) : (
    <PdfDialog key={key} project={project} frames={frames} request={request} download={download} />
  )
}

/** A frame drawn in the dialog, with a way to wait for its drawing and to take its picture. */
function useDrawnFrame() {
  const handle = useRef<ScreenFrameHandle>(null)
  const waiting = useRef<{ key: string; resolve: () => void } | null>(null)
  const drawn = useRef(new Set<string>())

  /** Resolves once the frame drawn under `key` has drawn, or rejects after the limit. */
  const whenDrawn = (key: string, name: string) =>
    new Promise<void>((resolve, reject) => {
      if (drawn.current.has(key)) {
        resolve()
        return
      }
      const timer = window.setTimeout(() => {
        waiting.current = null
        reject(new Error(`${name} took too long to draw.`))
      }, DRAW_LIMIT)
      waiting.current = {
        key,
        resolve: () => {
          window.clearTimeout(timer)
          resolve()
        },
      }
    })

  /** What the frame drawn under `key` calls once it has drawn. */
  const onDrawn = (key: string) => () => {
    drawn.current.add(key)
    if (waiting.current?.key === key) {
      waiting.current.resolve()
      waiting.current = null
    }
  }

  return { handle, whenDrawn, onDrawn }
}

/** One frame drawn to fit the dialog. */
function DrawnFrame({
  project,
  frame,
  handle,
  onDrawn,
}: {
  project: StudioSlotProps['project']
  frame: Frame
  handle: React.RefObject<ScreenFrameHandle | null>
  onDrawn: () => void
}) {
  const drawing = frameDrawing(project, frame)
  if (!drawing.ok) {
    return (
      <Alert tone="warning" title={`${drawing.name} can’t be drawn`}>
        {drawing.reason}
      </Alert>
    )
  }
  return (
    <PicturePreview>
      <ScreenFrame
        ref={handle}
        request={drawing.request}
        device={frame.width}
        height={frame.height}
        fit="contain"
        title={`${drawing.name}, being pictured`}
        label={`${String(frame.width)} × ${String(frame.height)}`}
        onDrawn={onDrawn}
      />
    </PicturePreview>
  )
}

function PngDialog({
  project,
  frame,
  download,
}: {
  project: StudioSlotProps['project']
  frame: Frame | null
  download: (name: string, file: Blob) => void
}) {
  const [scale, setScale] = useState(2)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const { handle, onDrawn } = useDrawnFrame()
  const name = frame === null ? 'This frame' : frameName(project, frame)
  const canDraw = frame !== null && frameDrawing(project, frame).ok

  async function save() {
    if (frame === null || handle.current === null) return
    setBusy(true)
    try {
      const picture = await handle.current.snapshot()
      const make = await import('./make')
      const file = await make.pngFile(picture, scale, frame.height)
      const named = pngName(project, frame, scale)
      download(named, file)
      closePictures()
      toast({ tone: 'success', title: `Saved ${named}` })
    } catch (error) {
      toast({
        tone: 'danger',
        title: 'The picture couldn’t be made',
        description: error instanceof Error ? error.message : String(error),
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) closePictures()
      }}
      title={`Save “${name}” as a picture`}
      description="A PNG of the frame as the canvas shows it, made in your browser."
      footer={
        <>
          <Button variant="outline" tone="neutral" label="Cancel" onClick={closePictures} />
          <Button
            variant="solid"
            icon="download"
            label="Save picture"
            loading={busy}
            disabled={!ready || !canDraw}
            onClick={() => void save()}
          />
        </>
      }
    >
      <Stack gap={4}>
        {frame === null ? (
          <Text size="sm" tone="secondary">
            This frame is no longer on the canvas.
          </Text>
        ) : (
          <>
            <DrawnFrame
              project={project}
              frame={frame}
              handle={handle}
              onDrawn={() => {
                onDrawn('png')()
                setReady(true)
              }}
            />
            <SegmentedControl
              label="Size"
              value={String(scale)}
              onChange={(value) => setScale(value === '1' ? 1 : 2)}
              options={[1, 2].map((each) => ({
                value: String(each),
                label: `${String(each)}× · ${String(frame.width * each)} × ${String(frame.height * each)}`,
              }))}
            />
          </>
        )}
      </Stack>
    </Dialog>
  )
}

function PdfDialog({
  project,
  frames,
  request,
  download,
}: {
  project: StudioSlotProps['project']
  frames: readonly Frame[]
  request: Extract<PictureRequest, { kind: 'pdf' }>
  download: (name: string, file: Blob) => void
}) {
  const [page, setPage] = useState<number | null>(null)
  const { handle, whenDrawn, onDrawn } = useDrawnFrame()
  const stopped = useRef(false)
  useEffect(
    () => () => {
      stopped.current = true
    },
    [],
  )

  const drawable = frames.filter((frame) => frameDrawing(project, frame).ok)
  const left = frames.length - drawable.length

  async function save() {
    stopped.current = false
    try {
      const make = await import('./make')
      const pages = []
      for (let index = 0; index < drawable.length; index++) {
        const frame = drawable[index]!
        setPage(index)
        const name = frameName(project, frame)
        await whenDrawn(`${frame.id}:${String(index)}`, name)
        if (stopped.current) return
        const picture = await handle.current!.snapshot()
        pages.push(
          await make.pdfPage(picture, {
            title: name,
            detail: `${String(frame.width)} × ${String(frame.height)}${frame.mode === 'dark' ? ', dark' : ''}`,
            height: frame.height,
          }),
        )
        if (stopped.current) return
      }
      download(request.name, make.pdfFile({ title: request.name.replace(/\.pdf$/, ''), pages }))
      closePictures()
      toast({ tone: 'success', title: `Saved ${request.name}` })
    } catch (error) {
      setPage(null)
      toast({
        tone: 'danger',
        title: 'The PDF couldn’t be made',
        description: error instanceof Error ? error.message : String(error),
      })
    }
  }

  const making = page !== null
  const current = making ? drawable[page] : undefined

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) closePictures()
      }}
      title={
        request.group === undefined
          ? `Save ${String(frames.length)} screens as a PDF`
          : `Save “${request.group}” as a PDF`
      }
      description="One page for each frame, in reading order, each with its screen’s name. It’s made in your browser."
      footer={
        <>
          <Button variant="outline" tone="neutral" label="Cancel" onClick={closePictures} />
          <Button
            variant="solid"
            icon="download"
            label="Save PDF"
            loading={making}
            disabled={drawable.length === 0}
            onClick={() => void save()}
          />
        </>
      }
    >
      <Stack gap={4}>
        {making && current !== undefined ? (
          <Stack gap={3}>
            <Progress label="Making the PDF" value={(page / drawable.length) * 100} />
            <Text size="sm" tone="secondary">
              {`Drawing ${frameName(project, current)}, page ${String(page + 1)} of ${String(drawable.length)}`}
            </Text>
            <DrawnFrame
              key={`${current.id}:${String(page)}`}
              project={project}
              frame={current}
              handle={handle}
              onDrawn={onDrawn(`${current.id}:${String(page)}`)}
            />
          </Stack>
        ) : (
          <List label="Pages">
            {frames.map((frame, index) => (
              <List.Item
                key={frame.id}
                title={`${String(index + 1)}. ${frameName(project, frame)}`}
                meta={`${String(frame.width)} × ${String(frame.height)}`}
              />
            ))}
          </List>
        )}
        {left === 0 ? null : (
          <Alert
            tone="warning"
            title={left === 1 ? 'One frame is left out' : `${String(left)} frames are left out`}
          >
            Their screens or looks can’t be drawn right now.
          </Alert>
        )}
      </Stack>
    </Dialog>
  )
}
