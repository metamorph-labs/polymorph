import { accessibilityFaults } from '@polymorph/engine/testing'
import type { Project } from '@polymorph/project'
import { toast, Toaster } from '@polymorph/react-ui'
import { setMode } from '@polymorph/theme'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'

// The screen page's code runs in the frame, outside this document's imports. It is imported here
// too, so a change to it runs this file when a plan runs only the tests a change reaches.
import '../../screen/frame'
import { installThemes } from '../../themes'
import { clear, drawPart } from '../blocks/parts.fixture'
import { loadStarter } from '../starter/starter'
import { CAPTION } from './pdf'
import { Pictures } from './Pictures'
import { frameName } from './request'
import { closePictures, saveGroupPdf, savePdf, savePicture } from './store'

/**
 * Pictures of the starter's frames, made in a real browser from the frames drawn in the dialog:
 * a PNG of Sign in at 1× and at 2×, and a PDF of two frames with one page each, in reading order,
 * each with its screen's name. Nothing is sent anywhere; the file is handed to `download`.
 */

let project: Project

beforeAll(async () => {
  await page.viewport(1280, 900)
  installThemes()
  setMode('light')
  project = await loadStarter()
})

afterEach(() => {
  toast.dismiss()
  closePictures()
  clear()
})

const SIGN_IN = 'frm_signin00'
const ONBOARDING = 'frm_onboard0'

/** The dialog as the page mounts it, loaded when a picture is asked for, with the files it hands over kept. */
function draw() {
  const files: { name: string; file: Blob }[] = []
  const drawn = drawPart(
    (props) => (
      <>
        <Pictures {...props} download={(name, file) => files.push({ name, file })} />
        <Toaster />
      </>
    ),
    project,
  )
  return { drawn, files }
}

/** A PNG's size, as the browser reads it. */
async function sizeOf(file: Blob) {
  const bitmap = await createImageBitmap(file)
  const size = { width: bitmap.width, height: bitmap.height }
  bitmap.close()
  return size
}

/** The share of sampled pixels that are not one colour: a drawn screen has text and shapes. */
async function varied(file: Blob) {
  const bitmap = await createImageBitmap(file)
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
  const context = canvas.getContext('2d')!
  context.drawImage(bitmap, 0, 0)
  const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height)
  const colours = new Set<number>()
  for (let at = 0; at < data.length; at += 4 * 101) {
    colours.add((data[at]! << 16) | (data[at + 1]! << 8) | data[at + 2]!)
  }
  return colours.size
}

describe('Save as picture', () => {
  it('makes a PNG of a frame at 1× and at 2×', { timeout: 90_000 }, async () => {
    const { drawn, files } = draw()
    const name = frameName(
      project,
      project.canvas.frames.find((each) => each.id === SIGN_IN)!,
    )
    savePicture(SIGN_IN)
    const dialog = page.getByRole('dialog', { name: `Save “${name}” as a picture` })
    await expect.element(dialog).toBeVisible()
    const save = page.getByRole('button', { name: 'Save picture' })
    await expect.element(save, { timeout: 30_000 }).toBeEnabled()
    expect(await accessibilityFaults(drawn.host.ownerDocument.body)).toEqual([])

    await userEvent.click(page.getByRole('radio', { name: /^1×/ }))
    await userEvent.click(save)
    await expect.poll(() => files.length, { timeout: 30_000 }).toBe(1)
    expect(files[0]!.name).toBe(`${name}.png`)
    expect(files[0]!.file.type).toBe('image/png')
    expect(await sizeOf(files[0]!.file)).toEqual({ width: 390, height: 844 })
    expect(await varied(files[0]!.file)).toBeGreaterThan(5)
    await expect.element(dialog).not.toBeInTheDocument()

    // 2× is the first choice.
    savePicture(SIGN_IN)
    await expect.element(save, { timeout: 30_000 }).toBeEnabled()
    await userEvent.click(save)
    await expect.poll(() => files.length, { timeout: 30_000 }).toBe(2)
    expect(files[1]!.name).toBe(`${name}@2x.png`)
    expect(await sizeOf(files[1]!.file)).toEqual({ width: 780, height: 1688 })
  })
})

describe('Save as PDF', () => {
  it(
    'makes one page for each frame, in reading order, with its screen’s name',
    { timeout: 120_000 },
    async () => {
      const { files } = draw()
      // Asked for in another order, the frames are read along their row from the left.
      savePdf(project, [ONBOARDING, SIGN_IN])
      const names = [SIGN_IN, ONBOARDING].map((id) =>
        frameName(
          project,
          project.canvas.frames.find((each) => each.id === id)!,
        ),
      )
      await expect
        .element(page.getByRole('dialog', { name: 'Save 2 screens as a PDF' }))
        .toBeVisible()
      const pages = page.getByRole('list', { name: 'Pages' })
      await expect.element(pages.getByText(`1. ${names[0]!}`)).toBeVisible()
      await expect.element(pages.getByText(`2. ${names[1]!}`)).toBeVisible()

      await userEvent.click(page.getByRole('button', { name: 'Save PDF' }))
      await expect.poll(() => files.length, { timeout: 90_000 }).toBe(1)
      expect(files[0]!.name).toBe('Starter – 2 screens.pdf')
      const file = new TextDecoder('latin1').decode(await files[0]!.file.arrayBuffer())

      expect(file.startsWith('%PDF-1.7')).toBe(true)
      expect(file).toContain('/Type /Pages /Kids [7 0 R 11 0 R] /Count 2')
      expect(file).toContain(`/MediaBox [0 0 390 ${String(844 + CAPTION)}]`)
      expect(file).toContain(`/MediaBox [0 0 1280 ${String(800 + CAPTION)}]`)
      expect(file).toContain('/Width 780 /Height 1688')
      expect(file).toContain('/Width 2560 /Height 1600')
      const captions = [...file.matchAll(/\/F2 16 Tf 0 g [\d.]+ [\d.]+ Td \((.*?)\) Tj/g)].map(
        (match) => match[1],
      )
      expect(captions).toEqual(names)
    },
  )

  it('names a group’s PDF after the group', { timeout: 30_000 }, async () => {
    draw()
    saveGroupPdf(project, 'grp_row00001')
    await expect.element(page.getByRole('dialog', { name: 'Save “Meter” as a PDF' })).toBeVisible()
    await userEvent.click(page.getByRole('button', { name: 'Cancel' }))
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument()
  })
})
