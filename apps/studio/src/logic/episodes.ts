import { CHECKLIST, type Chapter, type Episode, type Line, type Take } from '../data/types'

/** What the show's pages work out from an episode: its length, what is being said, what is wrong. */

/** How long a take plays for, in seconds: its trimmed part, or all of it. */
export function takeSeconds(take: Take): number {
  if (take.trim === null) return take.sound.seconds
  return Math.max(0, take.trim.end - take.trim.start)
}

/** The take an episode plays, or undefined when it has chosen none. */
export const audioOf = (episode: Episode): Take | undefined =>
  episode.takes.find((take) => take.id === episode.audioTakeId)

/** An episode's length in seconds. An episode with no audio has none. */
export function secondsOf(episode: Episode): number {
  const take = audioOf(episode)
  return take === undefined ? 0 : takeSeconds(take)
}

/** The line being spoken at a moment, or undefined between lines. */
export const lineAt = (transcript: readonly Line[], seconds: number): Line | undefined =>
  transcript.find((line) => seconds >= line.start && seconds < line.end)

/** The chapter a moment is in, or undefined outside every chapter. */
export const chapterAt = (chapters: readonly Chapter[], seconds: number): Chapter | undefined =>
  chapters.find((chapter) => seconds >= chapter.start && seconds < chapter.start + chapter.duration)

export const byStart = <T extends { start: number }>(list: readonly T[]): T[] =>
  [...list].sort((a, b) => a.start - b.start)

export type ChapterFault = 'title' | 'length' | 'past-end' | 'overlap'

/**
 * What is wrong with a chapter among the others, or null. `total` is the episode's length; an
 * episode with no audio has no end to run past.
 */
export function chapterFault(
  chapter: Chapter,
  others: readonly Chapter[],
  total: number,
): ChapterFault | null {
  if (chapter.title.trim() === '') return 'title'
  if (chapter.duration <= 0) return 'length'
  if (total > 0 && chapter.start + chapter.duration > total + 0.5) return 'past-end'
  const end = chapter.start + chapter.duration
  const clash = others.some(
    (other) =>
      other.id !== chapter.id && chapter.start < other.start + other.duration && other.start < end,
  )
  return clash ? 'overlap' : null
}

/** The first moment after every chapter, where a new chapter starts. */
export const afterChapters = (chapters: readonly Chapter[]): number =>
  chapters.reduce((end, chapter) => Math.max(end, chapter.start + chapter.duration), 0)

/** How much of the production checklist is done, from 0 to 100. */
export const progressOf = (episode: Episode): number =>
  Math.round((episode.done.length / CHECKLIST.length) * 100)

/** Why an episode cannot go out yet, or null when it can. */
export function blockerOf(episode: Episode): 'audio' | 'title' | null {
  if (episode.title.trim() === '') return 'title'
  if (audioOf(episode) === undefined) return 'audio'
  return null
}

/** The scheduled episode that goes out soonest after `now`, or undefined. */
export function nextRelease(episodes: readonly Episode[], now: string): Episode | undefined {
  return episodes
    .filter(
      (episode) =>
        episode.state === 'scheduled' && episode.publishAt !== null && episode.publishAt > now,
    )
    .sort((a, b) => (a.publishAt ?? '').localeCompare(b.publishAt ?? ''))[0]
}

/** The number a new episode takes: one more than the highest. */
export const nextNumber = (episodes: readonly Episode[]): number =>
  episodes.reduce((highest, episode) => Math.max(highest, episode.number), 0) + 1

/** A trim held inside a recording, with at least one second kept. */
export function clampTrim(
  start: number,
  end: number,
  seconds: number,
): { start: number; end: number } {
  const whole = Math.max(1, Math.floor(seconds))
  const from = Math.min(Math.max(0, Math.round(start)), whole - 1)
  const to = Math.min(whole, Math.max(from + 1, Math.round(end)))
  return { start: from, end: to }
}
