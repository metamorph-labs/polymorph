import {
  RICH_TEXT_FORMAT,
  type RichTextBlock,
  type RichTextDocument,
} from '@polymorph/engine/rich-text'

import { ART, CROPS } from '../art/pictures'
import { paths } from '../router'
import library from './albums.json'
import { EPISODES, type EpisodeScript } from './show'
import type {
  Account,
  Activity,
  Album,
  Episode,
  Person,
  Picture,
  Preferences,
  Seed,
  Take,
  Version,
} from './types'

/**
 * The studio a first visit finds: five people, the library drawn in `art/`, twelve albums, and a
 * show of twelve episodes. Every date is counted back or forward from `now`, so the seed reads as
 * current whenever it is built.
 */

export const DEFAULT_PREFERENCES: Preferences = {
  density: 'system',
  ratio: 'free',
  exportSize: 1600,
  maxMegabytes: 8,
  pageSize: 24,
  follow: true,
  confirmDelete: false,
}

/** The accent a new album starts with. */
export const DEFAULT_ACCENT: string = library.defaultAccent

/** The id of the picture whose file the library has lost. */
export const LOST_PICTURE = 'harbour-crane'

/** The id of the episode whose sound fails the first time it is asked for in a sitting. */
export const FLAKY_EPISODE = 'fog-signal'

export const PEOPLE: Person[] = [
  {
    id: 'mara',
    name: 'Mara Okafor',
    role: 'Producer',
    bio: 'Keeps the calendar, the budget and the kettle. Says yes to most ideas and no to wind noise.',
    joined: '2023-02-06',
  },
  {
    id: 'jun',
    name: 'Jun Ibarra',
    role: 'Host',
    bio: 'The voice on every postcard. Writes on the ferry and records before breakfast.',
    joined: '2023-02-06',
  },
  {
    id: 'tessa',
    name: 'Tessa Lindqvist',
    role: 'Photographer',
    bio: 'Shoots the shore in every weather and files her pictures the same evening.',
    joined: '2023-05-15',
  },
  {
    id: 'dev',
    name: 'Dev Rahman',
    role: 'Sound editor',
    bio: 'Cuts every episode to under a minute and has opinions about gulls.',
    joined: '2023-09-04',
  },
  {
    id: 'wren',
    name: 'Wren Castellano',
    role: 'Designer',
    bio: 'Draws the portraits and the covers, and keeps the surfaces album tidy.',
    joined: '2024-03-18',
  },
]

const DAY = 86_400_000

/** The instant a number of days before `now` (after it, when negative), at an hour of the day. */
function at(now: string, daysAgo: number, hour = 10, minute = 0): string {
  const date = new Date(new Date(now).getTime() - daysAgo * DAY)
  date.setUTCHours(hour, minute, 0, 0)
  return date.toISOString()
}

const hash = (text: string): number =>
  [...text].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7)

const BY_KIND: Record<string, string[]> = {
  landscape: ['tessa', 'tessa', 'tessa', 'jun'],
  portrait: ['wren'],
  product: ['mara', 'tessa'],
  texture: ['wren', 'wren', 'tessa'],
}

const STARRED = new Set([
  'lighthouse-gull-point',
  'col-at-dusk',
  'night-tarn',
  'saltmarsh-first-light',
  'portrait-mara',
  'guest-odile',
  'quarter-tiles',
  'enamel-mug',
  'kelp-cove',
  'pine-rows',
  'old-rangefinder',
])

const DELETED = new Map([
  ['oilcloth-check', 2],
  ['dune-sea', 5],
])

function buildPictures(now: string): Picture[] {
  const pictures = ART.map((art, index): Picture => {
    const people = BY_KIND[art.kind] ?? ['tessa']
    const by = people[hash(art.key) % people.length] ?? 'tessa'
    // The library fills over ten weeks, a few pictures on each shoot day.
    const daysAgo = 70 - Math.floor(index / 3) * 4 - (hash(art.key) % 3)
    const addedAt = at(now, daysAgo, 9 + (hash(art.key) % 9), (hash(art.name) % 4) * 15)
    const versions: Version[] = [
      {
        id: `${art.key}-v1`,
        source: { kind: 'art', key: art.key },
        width: art.width,
        height: art.height,
        bytes: art.bytes,
        type: 'image/svg+xml',
        palette: art.palette,
        at: addedAt,
        by,
        note: 'Original',
      },
    ]
    const crop = CROPS.find((held) => held.of === art.key)
    if (crop !== undefined) {
      versions.push({
        id: `${art.key}-v2`,
        source: { kind: 'art', key: crop.key },
        width: crop.width,
        height: crop.height,
        bytes: crop.bytes,
        type: 'image/svg+xml',
        palette: art.palette,
        at: at(now, Math.max(1, daysAgo - 6), 15, 20),
        by: 'wren',
        note: crop.note,
      })
    }
    const deleted = DELETED.get(art.key)
    return {
      id: art.key,
      name: art.name,
      alt: art.alt,
      albumId: art.album,
      tags: art.tags,
      starred: STARRED.has(art.key),
      addedBy: by,
      addedAt,
      takenAt: at(now, daysAgo + 1 + (hash(art.alt) % 5), 6 + (hash(art.alt) % 12), 30),
      deletedAt: deleted === undefined ? null : at(now, deleted, 16, 45),
      versions,
    }
  })
  const lostAt = at(now, 26, 17, 10)
  pictures.push({
    id: LOST_PICTURE,
    name: 'Harbour crane, dusk',
    alt: 'The harbour crane against an evening sky',
    albumId: 'tideline',
    tags: ['harbour', 'dusk'],
    starred: false,
    addedBy: 'tessa',
    addedAt: lostAt,
    takenAt: at(now, 27, 19, 40),
    deletedAt: null,
    versions: [
      {
        id: `${LOST_PICTURE}-v1`,
        source: { kind: 'missing' },
        width: 1500,
        height: 1000,
        bytes: 2_417_600,
        type: 'image/jpeg',
        palette: [],
        at: lostAt,
        by: 'tessa',
        note: 'Original',
      },
    ],
  })
  return pictures
}

function buildAlbums(now: string): Album[] {
  return library.albums.map((album) => ({
    id: album.id,
    name: album.name,
    description: album.description,
    accent: album.accent,
    coverId: album.cover,
    createdBy: album.by,
    createdAt: at(now, album.daysAgo, 11),
  }))
}

const text = (value: string, bold = false) =>
  bold
    ? { type: 'text' as const, text: value, marks: [{ type: 'bold' as const }] }
    : { type: 'text' as const, text: value }

function notesOf(script: EpisodeScript): RichTextDocument {
  if (script.notes === null) return { format: RICH_TEXT_FORMAT, blocks: [] }
  const blocks: RichTextBlock[] = [
    { type: 'paragraph', content: [text(script.notes.lead, true)] },
    { type: 'paragraph', content: [text(script.notes.body)] },
    { type: 'heading', level: 2, content: [text('Heard in this postcard')] },
    {
      type: 'list',
      ordered: false,
      items: script.notes.mentions.map((mention) => ({
        type: 'listItem',
        content: [{ type: 'paragraph', content: [text(mention)] }],
      })),
    },
  ]
  if (script.cover !== null) {
    blocks.push({
      type: 'paragraph',
      content: [
        text('The cover is in the library: '),
        {
          type: 'text',
          text: 'open the picture',
          marks: [{ type: 'link', href: paths.photo(script.cover) }],
        },
        text('.'),
      ],
    })
  }
  return { format: RICH_TEXT_FORMAT, blocks }
}

function buildEpisode(script: EpisodeScript, now: string): Episode {
  const when = at(now, -script.days, 7, 30)
  const takes: Take[] = []
  if (script.seconds > 0) {
    takes.push({
      id: `${script.id}-mix`,
      name: 'Final mix',
      by: 'dev',
      at: at(now, Math.max(1, -script.days + 3), 16),
      sound: { kind: 'synth', seed: hash(script.id), seconds: script.seconds },
      trim: null,
    })
  }
  script.takes.forEach(([name, seconds], index) => {
    takes.push({
      id: `${script.id}-take-${index + 1}`,
      name,
      by: index % 2 === 0 ? 'jun' : 'dev',
      at: at(now, Math.max(1, -script.days + 5 + index), 8 + index, 15),
      sound: { kind: 'synth', seed: hash(`${script.id}:${name}`), seconds },
      trim: null,
    })
  })

  let start = 0
  const chapters = script.chapters.map(([title, share], index) => {
    const last = index === script.chapters.length - 1
    const duration = last ? script.seconds - start : Math.round(script.seconds * share)
    const chapter = { id: `${script.id}-c${index + 1}`, title, start, duration }
    start += duration
    return chapter
  })

  // The lines share the time between the first second and the last two.
  const span = Math.max(0, script.seconds - 3)
  const each = script.lines.length === 0 ? 0 : span / script.lines.length
  const transcript = script.lines.map(([speaker, words], index) => ({
    id: `${script.id}-l${index + 1}`,
    speaker: speaker === 'host' ? 'Jun Ibarra' : (script.guest ?? 'Guest'),
    start: Math.round((1 + index * each) * 10) / 10,
    end: Math.round((1 + (index + 1) * each) * 10) / 10,
    text: words,
  }))

  return {
    id: script.id,
    number: script.number,
    title: script.title,
    summary: script.summary,
    state: script.state,
    publishAt: script.state === 'scheduled' ? when : null,
    publishedAt: script.state === 'published' ? when : null,
    hostId: 'jun',
    guests: script.guest === null ? [] : [script.guest],
    coverId: script.cover,
    audioTakeId: script.seconds > 0 ? `${script.id}-mix` : null,
    chapters,
    notes: notesOf(script),
    transcript,
    takes,
    files: script.files.map(([name, bytes], index) => ({
      id: `${script.id}-f${index + 1}`,
      name,
      bytes,
    })),
    done: script.done,
    updatedAt: at(now, script.state === 'published' ? -script.days : (hash(script.id) % 4) + 1, 14),
    plays: script.plays,
  }
}

function buildActivity(pictures: Picture[], episodes: Episode[], albums: Album[]): Activity[] {
  const acts: Activity[] = []
  // A shoot day is one entry: who added how many pictures.
  const shoots = new Map<string, Picture[]>()
  for (const picture of pictures) {
    const key = `${picture.addedBy}:${picture.addedAt.slice(0, 10)}`
    shoots.set(key, [...(shoots.get(key) ?? []), picture])
  }
  for (const [key, held] of shoots) {
    const first = held[0]
    if (first === undefined) continue
    acts.push({
      id: `added:${key}`,
      at: first.addedAt,
      by: first.addedBy,
      verb: 'added',
      subject: held.length === 1 ? first.name : `${held.length} pictures`,
      href: held.length === 1 ? paths.photo(first.id) : paths.library(),
    })
  }
  for (const picture of pictures) {
    const edit = picture.versions[1]
    if (edit !== undefined) {
      acts.push({
        id: `edited:${picture.id}`,
        at: edit.at,
        by: edit.by,
        verb: 'edited',
        subject: picture.name,
        href: paths.photo(picture.id),
      })
    }
    if (picture.deletedAt !== null) {
      acts.push({
        id: `deleted:${picture.id}`,
        at: picture.deletedAt,
        by: 'wren',
        verb: 'deleted',
        subject: picture.name,
        href: null,
      })
    }
  }
  for (const album of albums) {
    acts.push({
      id: `album:${album.id}`,
      at: album.createdAt,
      by: album.createdBy,
      verb: 'album',
      subject: album.name,
      href: paths.albums(album.id),
    })
  }
  for (const episode of episodes) {
    const href = paths.episode(episode.id)
    if (episode.publishedAt !== null) {
      acts.push({
        id: `published:${episode.id}`,
        at: episode.publishedAt,
        by: 'mara',
        verb: 'published',
        subject: episode.title,
        href,
      })
    } else if (episode.state === 'scheduled') {
      acts.push({
        id: `scheduled:${episode.id}`,
        at: episode.updatedAt,
        by: 'mara',
        verb: 'scheduled',
        subject: episode.title,
        href,
      })
    }
    for (const take of episode.takes) {
      acts.push({
        id: `recorded:${take.id}`,
        at: take.at,
        by: take.by,
        verb: 'recorded',
        subject: episode.title,
        href,
      })
    }
  }
  return acts.sort((a, b) => b.at.localeCompare(a.at))
}

export function buildSeed(now: string): Seed {
  const pictures = buildPictures(now)
  const albums = buildAlbums(now)
  const episodes = EPISODES.map((script) => buildEpisode(script, now))
  const accounts: Account[] = PEOPLE.map((person) => ({
    personId: person.id,
    preferences: DEFAULT_PREFERENCES,
  }))
  return {
    people: PEOPLE,
    pictures,
    albums,
    episodes,
    accounts,
    activity: buildActivity(pictures, episodes, albums).filter((act) => act.at <= now),
  }
}
