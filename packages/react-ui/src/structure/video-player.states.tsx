import { type ComponentStates } from '@polymorph/react'
import { Grid } from '../layout/Grid'
import { VideoPlayer, type CaptionTrack, type VideoPlayerMessages } from './VideoPlayer'

/** States fixture, from `design/components/video-player.md`'s States table. */

/**
 * A six-second video as a `data:` URL: a 96×54 picture with a square that
 * moves one step a second, at one frame a second, encoded as VP8 in WebM,
 * which Chromium, Firefox and WebKit all decode. It is 888 bytes, so no video
 * file is kept in the repository. The generated fixtures and the conformance
 * law write the same bytes.
 */
const CLIP =
  'data:video/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAANIEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHWTbuMU6uEElTDZ1OsggEnTbuMU6uEHFO7a1OsggMy7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsCrXsYMPQkBNgIxMYXZmNjEuMS4xMDBXQYxMYXZmNjEuMS4xMDBEiYhAt3AAAAAAABZUrmvMrgEAAAAAAABD14EBc8WIE1OsMHFdBVScgQAitZyDdW5kiIEAhoVWX1ZQOIOBASPjg4Q7msoA4JSwgWC6gTaagQJVsIhVt4ECVbiBAhJUw2f6c3OfY8CAZ8iZRaOHRU5DT0RFUkSHjExhdmY2MS4xLjEwMHNz1WPAi2PFiBNTrDBxXQVUZ8igRaOHRU5DT0RFUkSHk0xhdmM2MS4zLjEwMCBsaWJ2cHhnyKFFo4hEVVJBVElPTkSHkzAwOjAwOjA2LjAwMDAwMDAwMAAfQ7Z1QYbngQCjQKqBAACAEAkAnQEqYAA2AAEHCIWFiJmEiAYCAuOGu/mf4gbFjwG6Ps/7wH8B/AHUA8//dmf9g/gIgkIDmcgM5XH6Axnth/sKJ3LsC7BecPHpLBwWwJUAAP7+R1D/+5xA8fDbFu7Iz8ORFZvHQwJlLSxrP8m5FzndAAXc/0qZ/ttV7DibLIigEaHqua7M6vS8ZOzP5zWkIfxG/CzZ0scDftslNsTv8p9qVcf58KOmgQPoALECAAcQ7AAYB2/wNQJh5oAB9skp2rST5P7tjbUjqm+EfgCjpYEH0ACRAgAHEOwAGAAZNAf0AAGZMnMPKoJwRP7tjbUjqm+EfgCjpoELuACxAgAHEOwAGAAZNf/0AAJalnb5ms0oRUD+7Y21I6pvhH4Ao7aBD6AAEQMABxDsABgIANKR9BbcAVGSrQQ32i1drMFo/u2NtHg5ig+vHXxAlDFxrfbyAAAAAACjpYETiACxAgAHEOwAGAAZOA/0AAM63pvPp4yqDcz+7Y20eDmKCKAcU7trkbuPs4EAt4r3gQHxggGm8IED'

/** The video's first frame as a title card, which shows before the video plays. */
const POSTER =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">' +
      '<rect width="320" height="180" fill="#1e3a60"/>' +
      '<rect y="112" width="320" height="28" fill="#406896"/>' +
      '<rect x="26" y="40" width="54" height="54" fill="#ecb040"/>' +
      '</svg>',
  )

/** A caption file of the video's six seconds, as a `data:` URL. */
const vtt = (lines: readonly [string, string]) =>
  'data:text/vtt;charset=utf-8,' +
  encodeURIComponent(
    `WEBVTT\n\n00:00.000 --> 00:03.000\n${lines[0]}\n\n00:03.000 --> 00:06.000\n${lines[1]}\n`,
  )

const TRACKS: CaptionTrack[] = [
  {
    src: vtt(['Open Billing from the sidebar.', 'Then choose a plan.']),
    srcLang: 'en',
    label: 'English',
  },
  {
    src: vtt(['Öffnen Sie „Abrechnung“ in der Seitenleiste.', 'Wählen Sie dann einen Tarif.']),
    srcLang: 'de',
    label: 'Deutsch',
  },
]

const GERMAN: VideoPlayerMessages = {
  play: 'Abspielen',
  pause: 'Pause',
  replay: 'Erneut abspielen',
  scrubber: 'Wiedergabeposition',
  position: (elapsed, total) => `${elapsed} von ${total}`,
  volume: 'Lautstärke',
  mute: 'Stumm',
  captions: 'Untertitel',
  fullscreen: 'Vollbild',
  loading: 'Wird geladen',
  failed: 'Das Video konnte nicht geladen werden',
}

export const states: ComponentStates = {
  component: 'VideoPlayer',

  entries: [
    {
      name: 'rest — a walkthrough whose length the app knows',
      render: () => (
        <VideoPlayer
          src={CLIP}
          poster={POSTER}
          duration={6}
          label="Walkthrough: setting up billing"
        />
      ),
      expect: { 'data-state': null, 'aria-label': 'Walkthrough: setting up billing' },
    },
    {
      name: 'the file’s own length — no duration passed',
      render: () => <VideoPlayer src={CLIP} label="Screen recording, ticket 4182" />,
      expect: { 'data-state': null },
    },
    {
      name: 'captions — a lesson with captions in two languages',
      render: () => (
        <VideoPlayer
          src={CLIP}
          poster={POSTER}
          duration={6}
          tracks={TRACKS}
          locale="en-US"
          label="Lesson 1: billing"
        />
      ),
      expect: { 'data-state': null },
    },
    {
      name: 'localized — the clock, the spoken position and the captions in German',
      render: () => (
        <VideoPlayer
          src={CLIP}
          poster={POSTER}
          duration={6}
          tracks={TRACKS}
          label="Lektion 1: Abrechnung"
          locale="de-DE"
          messages={GERMAN}
        />
      ),
    },
    {
      name: 'two players — a 4:3 box beside a 16:9 one, one playing at a time',
      render: () => (
        <Grid columns={2} gap={4}>
          <VideoPlayer
            src={CLIP}
            aspectRatio={4 / 3}
            duration={6}
            label="Screen recording, ticket 4182"
          />
          <VideoPlayer src={CLIP} poster={POSTER} duration={6} label="Walkthrough: invoices" />
        </Grid>
      ),
    },
    {
      name: 'failed — no video to load',
      render: () => (
        <VideoPlayer src="" poster={POSTER} duration={6} label="Walkthrough: setting up billing" />
      ),
      expect: { 'data-state': 'failed' },
    },
  ],

  /*
   * Playing, ended, waiting for data, the controls faded and full screen
   * follow a press, the file's own events, the pointer's rest and the
   * browser, which no prop reaches. The recipe draws the faded controls and
   * full screen, so their selectors are listed. The Buttons and the Sliders
   * style their own hover, focus and press. The member's tests play the
   * video.
   */
  requiredSelectors: ["[data-controls='hidden']", ':fullscreen'],
}
