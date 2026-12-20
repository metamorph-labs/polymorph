import { describe, expect, it } from 'vitest'

import type { Chapter } from '../data/types'
import { NOW, seed } from '../test/fixtures'
import {
  afterChapters,
  audioOf,
  blockerOf,
  byStart,
  chapterAt,
  chapterFault,
  clampTrim,
  lineAt,
  nextNumber,
  nextRelease,
  progressOf,
  secondsOf,
  takeSeconds,
} from './episodes'

const episodes = seed().episodes
const kelp = episodes.find((episode) => episode.id === 'kelp-forest')
const untitled = episodes.find((episode) => episode.id === 'untitled')

const chapter = (id: string, start: number, duration: number, title = 'Part'): Chapter => ({
  id,
  title,
  start,
  duration,
})

describe('an episode', () => {
  it('is as long as the take it plays, and has no length without one', () => {
    expect(kelp).toBeDefined()
    expect(untitled).toBeDefined()
    if (kelp === undefined || untitled === undefined) return
    const take = audioOf(kelp)
    expect(take).toBeDefined()
    expect(secondsOf(kelp)).toBe(take === undefined ? -1 : takeSeconds(take))
    expect(secondsOf(kelp)).toBeLessThan(60)
    expect(audioOf(untitled)).toBeUndefined()
    expect(secondsOf(untitled)).toBe(0)
  })

  it('measures a trimmed take by the part it keeps', () => {
    const take = kelp?.takes[0]
    if (take === undefined) throw new Error('the seed has no take')
    expect(takeSeconds({ ...take, trim: { start: 2, end: 9 } })).toBe(7)
    expect(takeSeconds({ ...take, trim: null })).toBe(take.sound.seconds)
  })

  it('says which line and which chapter a moment is in', () => {
    if (kelp === undefined) return
    const lines = byStart(kelp.transcript)
    const second = lines[1]
    expect(second).toBeDefined()
    if (second === undefined) return
    expect(lineAt(lines, second.start)?.id).toBe(second.id)
    expect(lineAt(lines, 9999)).toBeUndefined()
    const chapters = byStart(kelp.chapters)
    expect(chapterAt(chapters, 0)?.id).toBe(chapters[0]?.id)
    expect(chapterAt(chapters, 9999)).toBeUndefined()
  })

  it('keeps every seeded episode’s chapters and lines inside its length', () => {
    for (const episode of episodes) {
      const total = secondsOf(episode)
      if (total === 0) continue
      for (const held of episode.chapters) {
        expect(
          chapterFault(held, episode.chapters, total),
          `${episode.id}: ${held.title}`,
        ).toBeNull()
      }
      for (const line of episode.transcript) expect(line.end).toBeLessThanOrEqual(total + 0.5)
    }
  })

  it('refuses a chapter with no title, no length, an overlap or an end past the episode', () => {
    const others = [chapter('a', 0, 10), chapter('b', 10, 10)]
    expect(chapterFault(chapter('c', 20, 5, ' '), others, 40)).toBe('title')
    expect(chapterFault(chapter('c', 20, 0), others, 40)).toBe('length')
    expect(chapterFault(chapter('c', 38, 5), others, 40)).toBe('past-end')
    expect(chapterFault(chapter('c', 5, 10), others, 40)).toBe('overlap')
    expect(chapterFault(chapter('c', 20, 5), others, 40)).toBeNull()
    // A chapter is not in its own way, and an episode with no audio has no end.
    expect(chapterFault(chapter('a', 0, 10), others, 40)).toBeNull()
    expect(chapterFault(chapter('c', 500, 60), others, 0)).toBeNull()
    expect(afterChapters(others)).toBe(20)
    expect(afterChapters([])).toBe(0)
  })

  it('counts the production checklist and says what blocks a release', () => {
    if (kelp === undefined || untitled === undefined) return
    expect(progressOf(kelp)).toBe(100)
    expect(progressOf(untitled)).toBe(0)
    expect(blockerOf(kelp)).toBeNull()
    expect(blockerOf(untitled)).toBe('audio')
    expect(blockerOf({ ...kelp, title: ' ' })).toBe('title')
  })

  it('finds the next release and the next number', () => {
    const next = nextRelease(episodes, NOW)
    expect(next?.id).toBe('terns')
    expect(nextRelease(episodes, '2999-01-01T00:00:00.000Z')).toBeUndefined()
    expect(nextNumber(episodes)).toBe(13)
    expect(nextNumber([])).toBe(1)
  })

  it('holds a trim inside the recording with a second kept', () => {
    expect(clampTrim(-3, 99, 20)).toEqual({ start: 0, end: 20 })
    expect(clampTrim(8, 8, 20)).toEqual({ start: 8, end: 9 })
    expect(clampTrim(30, 40, 20)).toEqual({ start: 19, end: 20 })
    expect(clampTrim(0, 0, 0.4)).toEqual({ start: 0, end: 1 })
  })
})
