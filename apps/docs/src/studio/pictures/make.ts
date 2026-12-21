import { deflate, pdfBytes, type PdfDocument, type PdfPage } from './pdf'
import { pngOf, rasterize, rgbOf, type FramePicture } from './raster'

/**
 * Making the files: a PNG of one frame, and a PDF of several. Studio loads this module the first
 * time a picture is saved, so its page does not carry it until then.
 */

/** The scale a PDF's pictures are drawn at: twice the screen's size, sharp on a dense display. */
export const PDF_SCALE = 2

/** A frame's picture as a PNG, `scale` pixels for each CSS pixel, cut at the frame's height. */
export async function pngFile(picture: FramePicture, scale: number, height: number): Promise<Blob> {
  return pngOf(await rasterize(picture, scale, height))
}

/** A frame's picture as a page of a PDF, drawn at the frame's size in points. */
export async function pdfPage(
  picture: FramePicture,
  page: { title: string; detail?: string; height: number },
): Promise<PdfPage> {
  const canvas = await rasterize(picture, PDF_SCALE, page.height)
  const deflated = await deflate(rgbOf(canvas))
  return {
    title: page.title,
    ...(page.detail === undefined ? {} : { detail: page.detail }),
    picture: { width: canvas.width, height: canvas.height, deflated },
    width: canvas.width / PDF_SCALE,
    height: canvas.height / PDF_SCALE,
  }
}

/** The PDF of the pages. */
export const pdfFile = (document: PdfDocument): Blob =>
  new Blob([pdfBytes(document)], { type: 'application/pdf' })
