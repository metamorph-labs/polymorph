import type { Project } from '@polymorph/project'
import { describe, expect, it } from 'vitest'

import { smallProject } from '../storage/project.fixture'
import { pictureKeys } from './commands'
import { fileName, framesInOrder, pdfName, pngName, readingOrder } from './order'
import { CAPTION, deflate, latinString, pdfBytes, unicodeString, type PdfPage } from './pdf'
import { frameName } from './request'
import { closePictures, pictureRequest, savePictures } from './store'

/**
 * Pictures of frames: which frames a PDF holds and in what order, what the files are called, and
 * the PDF writer's file, read back as a reader reads it: by the offsets in its table.
 */

const text = (bytes: Uint8Array) => new TextDecoder('latin1').decode(bytes)

describe('reading order', () => {
  it('reads rows from the top and each row from the left', () => {
    const frames = [
      { id: 'c', x: 0, y: 1000, height: 800 },
      { id: 'b', x: 500, y: 30, height: 800 },
      { id: 'a', x: 0, y: 0, height: 800 },
      { id: 'd', x: 500, y: 1000, height: 400 },
    ]
    expect(readingOrder(frames).map((frame) => frame.id)).toEqual(['a', 'b', 'c', 'd'])
  })

  it('starts a new row below the middle of the row’s first frame', () => {
    const frames = [
      { id: 'a', x: 500, y: 0, height: 100 },
      { id: 'b', x: 0, y: 60, height: 100 },
    ]
    expect(readingOrder(frames).map((frame) => frame.id)).toEqual(['a', 'b'])
  })

  it('keeps only the frames the project holds', () => {
    expect(framesInOrder(smallProject(), ['frm_gone0000', 'frm_welcome0'])).toHaveLength(1)
  })
})

describe('names', () => {
  it('names a frame by its screen, and by its state when the screen has several', () => {
    const project: Project = smallProject()
    const frame = project.canvas.frames[0]!
    expect(frameName(project, frame)).toBe('Welcome view')
    project.screens.scr_welcome0!.states = [
      { id: 'st_default0', name: 'Default', data: {} },
      { id: 'st_empty000', name: 'Empty', data: {} },
    ]
    expect(frameName(project, { ...frame, state: 'st_empty000' })).toBe('Welcome view, Empty')
  })

  it('names a PNG by its screen and its scale, and a PDF by its group or its count', () => {
    const project = smallProject()
    const frame = project.canvas.frames[0]!
    expect(pngName(project, frame, 1)).toBe('Welcome view.png')
    expect(pngName(project, frame, 2)).toBe('Welcome view@2x.png')
    expect(pdfName(project, 3)).toBe('Relay – 3 screens.pdf')
    project.canvas.groups.push({ id: 'grp_onboard0', name: 'Onboarding', frames: [frame.id] })
    expect(pdfName(project, 1, 'grp_onboard0')).toBe('Relay – Onboarding.pdf')
  })

  it('makes a name every system accepts', () => {
    expect(fileName('Sign in / up: "new"', 'png')).toBe('Sign in - up- -new-.png')
    expect(fileName('  ', 'pdf')).toBe('Picture.pdf')
  })
})

describe('the PDF writer', () => {
  it('writes text a reader draws in Helvetica, and every character in the outline', () => {
    expect(String.fromCharCode(...latinString('a (b) \\ é – 中'))).toBe('(a \\(b\\) \\\\ é \x96 ?)')
    expect(unicodeString('Aé中')).toBe('<FEFF004100E94E2D>')
  })

  it('compresses with deflate, which inflate reads back', async () => {
    const bytes = new Uint8Array(3000).map((_, at) => at % 7)
    const deflated = await deflate(bytes)
    expect(deflated.length).toBeLessThan(bytes.length)
    const stream = new Blob([deflated]).stream().pipeThrough(new DecompressionStream('deflate'))
    expect(new Uint8Array(await new Response(stream).arrayBuffer())).toEqual(bytes)
  })

  it('writes one page for each picture, an outline of their names and a table a reader follows', async () => {
    const picture = async (width: number, height: number) => ({
      width,
      height,
      deflated: await deflate(new Uint8Array(width * height * 3).fill(200)),
    })
    const pages: PdfPage[] = [
      { title: 'Sign in', detail: '390 × 844', picture: await picture(4, 8), width: 2, height: 4 },
      { title: 'Inbox, Empty', picture: await picture(6, 2), width: 3, height: 1 },
    ]
    const bytes = pdfBytes({ title: 'Relay – 2 screens', pages, at: new Date(0) })
    const file = text(bytes)

    expect(file.startsWith('%PDF-1.7\n%')).toBe(true)
    expect(file.trimEnd().endsWith('%%EOF')).toBe(true)

    // The table's offsets point at their objects.
    const start = Number(/startxref\n(\d+)\n/.exec(file)?.[1])
    expect(file.slice(start).startsWith('xref\n0 15\n')).toBe(true)
    const rows = file.slice(start).split('\n').slice(3, 17)
    rows.forEach((row, index) => {
      const offset = Number(row.slice(0, 10))
      expect(file.slice(offset).startsWith(`${String(index + 1)} 0 obj`)).toBe(true)
    })

    expect(file).toContain('/Type /Pages /Kids [7 0 R 11 0 R] /Count 2')
    expect(file).toContain(`/MediaBox [0 0 2 ${String(4 + CAPTION)}]`)
    expect(file).toContain(`/MediaBox [0 0 3 ${String(1 + CAPTION)}]`)
    expect(file).toContain('/Width 4 /Height 8 /ColorSpace /DeviceRGB')
    expect(file).toContain('(Sign in) Tj')
    expect(file).toContain('(390 \xd7 844) Tj')
    expect(file).toContain(`/Title ${unicodeString('Inbox, Empty')}`)
    expect(file).toContain(`/Title ${unicodeString('Relay – 2 screens')}`)
    expect(file).toContain('/CreationDate (D:19700101000000Z)')

    // Each stream's length is the bytes between its keywords.
    for (const match of file.matchAll(/\/Length (\d+) >>\nstream\n/g)) {
      const from = match.index + match[0].length
      expect(file.slice(from + Number(match[1]), from + Number(match[1]) + 10)).toBe('\nendstream')
    }
  })
})

describe('asking for a picture', () => {
  const keys = { key: 'E', metaKey: true, ctrlKey: false, shiftKey: true, altKey: false }

  it('asks for a PNG of one frame and a PDF of several, from Shift, Command and E', () => {
    const project = smallProject()
    project.canvas.frames.push({ ...project.canvas.frames[0]!, id: 'frm_second00', x: 500 })
    const slot = { project } as Parameters<ReturnType<typeof pictureKeys>['run']>[2]
    expect(pictureKeys(() => ['frm_welcome0']).run(keys, null, slot)).toBe(true)
    expect(pictureRequest()).toEqual({ kind: 'png', frame: 'frm_welcome0' })
    expect(pictureKeys(() => ['frm_second00', 'frm_welcome0']).run(keys, null, slot)).toBe(true)
    expect(pictureRequest()).toEqual({
      kind: 'pdf',
      frames: ['frm_welcome0', 'frm_second00'],
      name: 'Relay – 2 screens.pdf',
    })
    closePictures()
    expect(pictureKeys(() => []).run(keys, null, slot)).toBe(false)
    expect(pictureKeys(() => ['frm_welcome0']).run({ ...keys, shiftKey: false }, null, slot)).toBe(
      false,
    )
    expect(savePictures(project, ['frm_gone0000'])).toBe(false)
    expect(pictureRequest()).toBeNull()
  })
})
