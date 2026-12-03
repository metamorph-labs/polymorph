import type { AttachmentKind } from './data/types'

/** The locale the product writes dates, times and sizes in. */
export const LOCALE = 'en-GB'

const DAY_MS = 86_400_000

const localDay = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

/** An instant as a list row writes it: the time today, the weekday this week, else the date. */
export function rowTime(at: string, now: string): string {
  const date = new Date(at)
  const today = new Date(now)
  if (localDay(date) === localDay(today)) {
    return new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit' }).format(date)
  }
  const age = today.getTime() - date.getTime()
  if (age > 0 && age < 6 * DAY_MS) {
    return new Intl.DateTimeFormat(LOCALE, { weekday: 'short' }).format(date)
  }
  if (date.getFullYear() === today.getFullYear()) {
    return new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short' }).format(date)
  }
  return new Intl.DateTimeFormat(LOCALE, {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
  }).format(date)
}

/** An instant in full: `Thu 3 Dec 2026, 14:05`. */
export function fullTime(at: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(at))
}

/** An instant as a moment to come: `Fri 4 Dec, 08:00`. */
export function whenText(at: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(at))
}

/** An ISO date as the person reads it: `Fri 4 Dec`. */
export function dayText(date: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`))
}

/** A size in bytes as a file's row writes it. */
export function sizeText(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const KIND_WORD: Record<AttachmentKind, string> = {
  picture: 'Picture',
  pdf: 'PDF',
  sheet: 'Spreadsheet',
  document: 'Document',
  archive: 'Archive',
  calendar: 'Calendar invite',
}

/** A file's type in a word. */
export const kindText = (kind: AttachmentKind): string => KIND_WORD[kind]

/** The kind of file a name's extension says it is. */
export function kindOf(name: string): AttachmentKind {
  const extension = name.split('.').pop()?.toLowerCase() ?? ''
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'heic'].includes(extension)) return 'picture'
  if (extension === 'pdf') return 'pdf'
  if (['xls', 'xlsx', 'csv', 'numbers'].includes(extension)) return 'sheet'
  if (['zip', 'tar', 'gz', '7z'].includes(extension)) return 'archive'
  if (extension === 'ics') return 'calendar'
  return 'document'
}

/** A whole number as the product writes a count. */
export const countText = (count: number): string => new Intl.NumberFormat(LOCALE).format(count)
