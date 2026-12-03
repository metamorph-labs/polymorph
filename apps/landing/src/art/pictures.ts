/**
 * The drawings the site shows: one SVG beside this module for each. The build gives each file
 * its own address, so a drawing is a file of its own and not text in a script.
 */
const files = import.meta.glob<string>('./*.svg', { eager: true, query: '?url', import: 'default' })

export type PictureName =
  | 'invoice-editor'
  | 'dashboard'
  | 'reminders'
  | 'pay-page'
  | 'time'
  | 'tax-summary'
  | 'paid-stack'
  | 'mark'

const ALT: Record<PictureName, string> = {
  'invoice-editor':
    'An invoice for Tidewater Coffee with three lines, tax and a total of 2,841 euros and 30 cents.',
  dashboard:
    'The Fennel dashboard: four numbers, a bar chart of income over twelve months and a list of five unpaid invoices.',
  reminders:
    'A schedule of four reminders for one invoice: three sent, and a late fee notice that goes out tomorrow.',
  'pay-page':
    'A phone showing what a client sees: the amount, the lines and two ways to pay, with a note that it was paid by card.',
  time: 'A week of tracked hours for four projects with a running timer, and a button that bills the hours to an invoice.',
  'tax-summary':
    'A tax summary for one quarter: invoiced, paid, VAT collected and expenses, with exports as PDF and CSV.',
  'paid-stack': 'Three invoices in a loose stack, the top one stamped paid.',
  mark: 'Fennel',
}

export interface Picture {
  src: string
  alt: string
}

export function picture(name: PictureName): Picture {
  return { src: files[`./${name}.svg`] ?? '', alt: ALT[name] }
}

/** The width over the height every product picture is drawn at. */
export const PICTURE_RATIO = 1200 / 750
