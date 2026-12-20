import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type Dispatch,
  type ReactNode,
} from 'react'

import { buildSeed, DEFAULT_PREFERENCES } from '../data/seed'
import type {
  Account,
  Activity,
  Album,
  Episode,
  Person,
  Picture,
  Preferences,
  Seed,
  Verb,
  Version,
} from '../data/types'
import { currentOf } from '../logic/library'
import { paths } from '../router'

/**
 * Everything a person changes in the studio: the pictures and their versions, the albums, the
 * episodes, and each account's preferences. It starts from the seed, is kept in `localStorage`
 * and survives a reload. The files themselves are in `blobs.ts`. What belongs to one sitting
 * (whether the first load has run, which seeded failure has happened) is not stored.
 */

export interface StudioState {
  /** The person signed in, or null. */
  me: string | null
  people: Person[]
  pictures: Picture[]
  albums: Album[]
  episodes: Episode[]
  accounts: Account[]
  /** Newest first. */
  activity: Activity[]
  /** Whether the studio has loaded once in this sitting. */
  loaded: boolean
  /** The seeded failures that have already happened in this sitting. */
  retried: string[]
}

/** The library as it was before an act, for its Undo. */
export interface Snapshot {
  pictures: Picture[]
  albums: Album[]
  episodes: Episode[]
}

export type Action =
  | { type: 'signIn'; personId: string }
  | { type: 'signOut' }
  | { type: 'loaded' }
  | { type: 'reset'; seed: Seed }
  | { type: 'retried'; id: string }
  | { type: 'preferences'; patch: Partial<Preferences> }
  | { type: 'put'; snapshot: Snapshot }
  | { type: 'addPictures'; pictures: Picture[]; at: string }
  | { type: 'renamePicture'; id: string; name: string }
  | { type: 'describePicture'; id: string; alt: string }
  | { type: 'star'; ids: string[]; starred: boolean }
  | { type: 'tag'; ids: string[]; add: string[]; remove: string[] }
  | { type: 'move'; ids: string[]; albumId: string | null; at: string }
  | { type: 'trash'; ids: string[]; at: string }
  | { type: 'restore'; ids: string[]; at: string }
  | { type: 'purge'; ids: string[] }
  | { type: 'addVersion'; id: string; version: Version }
  | { type: 'restoreVersion'; id: string; versionId: string; newId: string; at: string }
  | { type: 'createAlbum'; album: Album }
  | { type: 'patchAlbum'; id: string; patch: Partial<Album> }
  | { type: 'deleteAlbum'; id: string }
  | { type: 'createEpisode'; episode: Episode }
  | { type: 'patchEpisode'; id: string; patch: Partial<Episode>; at: string; log?: Verb }
  | { type: 'deleteEpisode'; id: string }

export function fromSeed(seed: Seed): StudioState {
  return {
    me: null,
    people: seed.people,
    pictures: seed.pictures,
    albums: seed.albums,
    episodes: seed.episodes,
    accounts: seed.accounts,
    activity: seed.activity,
    loaded: false,
    retried: [],
  }
}

/**
 * The state of a first visit. A build that sets `VITE_DEMO_START` to `signed-in` starts as the
 * demo person, who is the one the sign-in screen offers first. Any other build starts signed out.
 */
function firstState(seed: Seed): StudioState {
  const state = fromSeed(seed)
  if (import.meta.env.VITE_DEMO_START !== 'signed-in') return state
  return { ...state, me: seed.people[0]?.id ?? null }
}

/** The most activity the studio keeps. */
const ACTIVITY_KEPT = 200

function logged(
  state: StudioState,
  at: string,
  verb: Verb,
  subject: string,
  href: string | null,
): Activity[] {
  const entry: Activity = {
    id: `${verb}:${at}:${state.activity.length}`,
    at,
    by: state.me ?? '',
    verb,
    subject,
    href,
  }
  return [entry, ...state.activity].slice(0, ACTIVITY_KEPT)
}

const onPictures = (
  state: StudioState,
  ids: readonly string[],
  change: (picture: Picture) => Picture,
): Picture[] =>
  state.pictures.map((picture) => (ids.includes(picture.id) ? change(picture) : picture))

/** What a group of pictures is called in the activity: the one's name, or how many. */
function subjectOf(state: StudioState, ids: readonly string[]): string {
  const first = state.pictures.find((picture) => picture.id === ids[0])
  return ids.length === 1 && first !== undefined ? first.name : `${ids.length} pictures`
}

const hrefOf = (ids: readonly string[]): string =>
  ids.length === 1 && ids[0] !== undefined ? paths.photo(ids[0]) : paths.library()

export function reduce(state: StudioState, action: Action): StudioState {
  switch (action.type) {
    case 'signIn':
      return { ...state, me: action.personId }
    case 'signOut':
      return { ...state, me: null }
    case 'loaded':
      return { ...state, loaded: true }
    case 'reset':
      return { ...fromSeed(action.seed), me: state.me, loaded: true, retried: state.retried }
    case 'retried':
      return state.retried.includes(action.id)
        ? state
        : { ...state, retried: [...state.retried, action.id] }
    case 'preferences': {
      if (state.me === null) return state
      const mine = accountOf(state)
      const next = { ...mine, preferences: { ...mine.preferences, ...action.patch } }
      return {
        ...state,
        accounts: state.accounts.some((account) => account.personId === state.me)
          ? state.accounts.map((account) => (account.personId === state.me ? next : account))
          : [...state.accounts, next],
      }
    }
    case 'put':
      return { ...state, ...action.snapshot }
    case 'addPictures': {
      if (action.pictures.length === 0) return state
      const first = action.pictures[0]
      const one = action.pictures.length === 1 && first !== undefined
      return {
        ...state,
        pictures: [...action.pictures, ...state.pictures],
        activity: logged(
          state,
          action.at,
          'added',
          one ? first.name : `${action.pictures.length} pictures`,
          one ? paths.photo(first.id) : paths.library(),
        ),
      }
    }
    case 'renamePicture':
      return {
        ...state,
        pictures: onPictures(state, [action.id], (picture) => ({ ...picture, name: action.name })),
      }
    case 'describePicture':
      return {
        ...state,
        pictures: onPictures(state, [action.id], (picture) => ({ ...picture, alt: action.alt })),
      }
    case 'star':
      return {
        ...state,
        pictures: onPictures(state, action.ids, (picture) => ({
          ...picture,
          starred: action.starred,
        })),
      }
    case 'tag':
      return {
        ...state,
        pictures: onPictures(state, action.ids, (picture) => ({
          ...picture,
          tags: [
            ...picture.tags.filter((tag) => !action.remove.includes(tag)),
            ...action.add.filter((tag) => !picture.tags.includes(tag)),
          ],
        })),
      }
    case 'move':
      return {
        ...state,
        pictures: onPictures(state, action.ids, (picture) => ({
          ...picture,
          albumId: action.albumId,
        })),
        activity: logged(
          state,
          action.at,
          'moved',
          subjectOf(state, action.ids),
          hrefOf(action.ids),
        ),
      }
    case 'trash':
      return {
        ...state,
        pictures: onPictures(state, action.ids, (picture) => ({
          ...picture,
          deletedAt: action.at,
        })),
        // A deleted picture is no longer a cover.
        albums: state.albums.map((album) =>
          album.coverId !== null && action.ids.includes(album.coverId)
            ? { ...album, coverId: null }
            : album,
        ),
        activity: logged(state, action.at, 'deleted', subjectOf(state, action.ids), null),
      }
    case 'restore':
      return {
        ...state,
        pictures: onPictures(state, action.ids, (picture) => ({ ...picture, deletedAt: null })),
        activity: logged(
          state,
          action.at,
          'restored',
          subjectOf(state, action.ids),
          hrefOf(action.ids),
        ),
      }
    case 'purge':
      return {
        ...state,
        pictures: state.pictures.filter((picture) => !action.ids.includes(picture.id)),
        episodes: state.episodes.map((episode) =>
          episode.coverId !== null && action.ids.includes(episode.coverId)
            ? { ...episode, coverId: null }
            : episode,
        ),
      }
    case 'addVersion':
      return {
        ...state,
        pictures: onPictures(state, [action.id], (picture) => ({
          ...picture,
          versions: [...picture.versions, action.version],
        })),
        activity: logged(
          state,
          action.version.at,
          'edited',
          subjectOf(state, [action.id]),
          hrefOf([action.id]),
        ),
      }
    case 'restoreVersion':
      return {
        ...state,
        pictures: onPictures(state, [action.id], (picture) => {
          const old = picture.versions.find((version) => version.id === action.versionId)
          if (old === undefined || old.id === currentOf(picture).id) return picture
          const index = picture.versions.indexOf(old) + 1
          return {
            ...picture,
            versions: [
              ...picture.versions,
              {
                ...old,
                id: action.newId,
                at: action.at,
                by: state.me ?? old.by,
                note: `Restored version ${index}`,
              },
            ],
          }
        }),
      }
    case 'createAlbum':
      return {
        ...state,
        albums: [...state.albums, action.album],
        activity: logged(
          state,
          action.album.createdAt,
          'album',
          action.album.name,
          paths.albums(action.album.id),
        ),
      }
    case 'patchAlbum':
      return {
        ...state,
        albums: state.albums.map((album) =>
          album.id === action.id ? { ...album, ...action.patch, id: album.id } : album,
        ),
      }
    case 'deleteAlbum':
      return {
        ...state,
        albums: state.albums.filter((album) => album.id !== action.id),
        pictures: state.pictures.map((picture) =>
          picture.albumId === action.id ? { ...picture, albumId: null } : picture,
        ),
      }
    case 'createEpisode':
      return {
        ...state,
        episodes: [...state.episodes, action.episode],
        activity: logged(
          state,
          action.episode.updatedAt,
          'episode',
          action.episode.title,
          paths.episode(action.episode.id),
        ),
      }
    case 'patchEpisode': {
      const held = state.episodes.find((episode) => episode.id === action.id)
      if (held === undefined) return state
      const next = { ...held, ...action.patch, id: held.id, updatedAt: action.at }
      return {
        ...state,
        episodes: state.episodes.map((episode) => (episode.id === action.id ? next : episode)),
        activity:
          action.log === undefined
            ? state.activity
            : logged(state, action.at, action.log, next.title, paths.episode(next.id)),
      }
    }
    case 'deleteEpisode':
      return { ...state, episodes: state.episodes.filter((episode) => episode.id !== action.id) }
  }
}

const STORED = 'fernlight:studio:1'

type Stored = Omit<StudioState, 'loaded' | 'retried'>

/** The stored studio, or null when there is none or storage is refused. */
export function readStored(): Stored | null {
  try {
    const text = window.localStorage.getItem(STORED)
    if (text === null) return null
    const stored = JSON.parse(text) as Stored
    return Array.isArray(stored.pictures) &&
      Array.isArray(stored.episodes) &&
      Array.isArray(stored.accounts)
      ? stored
      : null
  } catch {
    return null
  }
}

function writeStored(state: StudioState): void {
  const { loaded: _loaded, retried: _retried, ...stored } = state
  try {
    window.localStorage.setItem(STORED, JSON.stringify(stored satisfies Stored))
  } catch {
    // Storage is full or refused. The sitting still holds the studio.
  }
}

/** How long the studio's waits are. A test passes short ones. */
export interface Pace {
  /** The first load of a sitting, and a retry of something that failed. */
  loadMs: number
  /** The least time one file takes to be read, so its progress can be seen. */
  fileMs: number
  /** The least time a sound takes to be made ready. */
  soundMs: number
}

export const PACE: Pace = { loadMs: 900, fileMs: 1100, soundMs: 450 }

interface StudioValue {
  state: StudioState
  dispatch: Dispatch<Action>
  /** The current instant, as an ISO string. */
  now: () => string
  pace: Pace
  /** Puts the seeded studio back. */
  reset: () => void
}

const StudioContext = createContext<StudioValue | null>(null)

export interface StudioProviderProps {
  children: ReactNode
  makeSeed?: (now: string) => Seed
  initial?: Partial<StudioState>
  pace?: Pace
  clock?: () => string
}

const systemClock = () => new Date().toISOString()

export function StudioProvider({
  children,
  makeSeed = buildSeed,
  initial,
  pace = PACE,
  clock = systemClock,
}: StudioProviderProps) {
  const [state, dispatch] = useReducer(reduce, undefined, (): StudioState => {
    const stored = initial === undefined ? readStored() : null
    const base =
      stored === null ? firstState(makeSeed(clock())) : { ...stored, loaded: false, retried: [] }
    return { ...base, ...initial }
  })

  useEffect(() => {
    writeStored(state)
  }, [state])

  const loaded = state.loaded
  const signedIn = state.me !== null
  useEffect(() => {
    if (loaded || !signedIn) return undefined
    const timer = window.setTimeout(() => dispatch({ type: 'loaded' }), pace.loadMs)
    return () => window.clearTimeout(timer)
  }, [loaded, signedIn, pace.loadMs])

  const reset = useCallback(() => {
    dispatch({ type: 'reset', seed: makeSeed(clock()) })
  }, [makeSeed, clock])

  const value = useMemo(
    () => ({ state, dispatch, now: clock, pace, reset }),
    [state, clock, pace, reset],
  )
  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>
}

export function useStudio(): StudioValue {
  const value = useContext(StudioContext)
  if (value === null) throw new Error('useStudio: no StudioProvider above')
  return value
}

/** The account of the person signed in. Signed out, it is an empty one. */
export function accountOf(state: StudioState): Account {
  return (
    state.accounts.find((account) => account.personId === state.me) ?? {
      personId: state.me ?? '',
      preferences: DEFAULT_PREFERENCES,
    }
  )
}

export const preferencesOf = (state: StudioState): Preferences => accountOf(state).preferences

export function personOf(state: StudioState, id: string): Person {
  return (
    state.people.find((person) => person.id === id) ?? {
      id,
      name: 'Someone who left',
      role: '',
      bio: '',
      joined: '',
    }
  )
}

export const pictureOf = (state: StudioState, id: string | null): Picture | undefined =>
  id === null ? undefined : state.pictures.find((picture) => picture.id === id)

export const albumOf = (state: StudioState, id: string | null): Album | undefined =>
  id === null ? undefined : state.albums.find((album) => album.id === id)

export const episodeOf = (state: StudioState, id: string): Episode | undefined =>
  state.episodes.find((episode) => episode.id === id)

/** The pictures that are not in Recently deleted. */
export const livePictures = (state: StudioState): Picture[] =>
  state.pictures.filter((picture) => picture.deletedAt === null)

/** An album's live pictures, newest first. */
export const picturesIn = (state: StudioState, albumId: string): Picture[] =>
  livePictures(state)
    .filter((picture) => picture.albumId === albumId)
    .sort((a, b) => b.addedAt.localeCompare(a.addedAt))

/** What the library and the show look like now, for an act's Undo. */
export const snapshotOf = (state: StudioState): Snapshot => ({
  pictures: state.pictures,
  albums: state.albums,
  episodes: state.episodes,
})

/** The ids of the stored files a set of pictures holds. */
export function blobIdsOf(pictures: readonly Picture[]): string[] {
  return pictures.flatMap((picture) =>
    picture.versions.flatMap((version) =>
      version.source.kind === 'blob' ? [version.source.id] : [],
    ),
  )
}

/** The bytes of the files this browser keeps for the studio: added and edited pictures, and recordings. */
export function storedBytes(state: StudioState): number {
  const pictures = state.pictures.reduce(
    (sum, picture) =>
      sum +
      picture.versions.reduce(
        (held, version) => held + (version.source.kind === 'blob' ? version.bytes : 0),
        0,
      ),
    0,
  )
  const takes = state.episodes.reduce(
    (sum, episode) =>
      sum +
      episode.takes.reduce(
        (held, take) => held + (take.sound.kind === 'blob' ? take.sound.bytes : 0),
        0,
      ),
    0,
  )
  return pictures + takes
}

/** The room the demo gives the files a person adds, in bytes. */
export const ALLOWANCE = 200_000_000
