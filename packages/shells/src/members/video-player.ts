import { cond, describeMember, each, el, identity, js, lit, member, run, text } from '../dsl'

/**
 * A six-second video as a `data:` URL: a 96×54 picture with a square that
 * moves one step a second, at one frame a second, encoded as VP8 in WebM,
 * which Chromium, Firefox and WebKit all decode. It is 888 bytes, so no video
 * file is kept in the repository. The React fixture and the conformance law
 * write the same bytes.
 */
const CLIP =
  'data:video/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAANIEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHWTbuMU6uEElTDZ1OsggEnTbuMU6uEHFO7a1OsggMy7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsCrXsYMPQkBNgIxMYXZmNjEuMS4xMDBXQYxMYXZmNjEuMS4xMDBEiYhAt3AAAAAAABZUrmvMrgEAAAAAAABD14EBc8WIE1OsMHFdBVScgQAitZyDdW5kiIEAhoVWX1ZQOIOBASPjg4Q7msoA4JSwgWC6gTaagQJVsIhVt4ECVbiBAhJUw2f6c3OfY8CAZ8iZRaOHRU5DT0RFUkSHjExhdmY2MS4xLjEwMHNz1WPAi2PFiBNTrDBxXQVUZ8igRaOHRU5DT0RFUkSHk0xhdmM2MS4zLjEwMCBsaWJ2cHhnyKFFo4hEVVJBVElPTkSHkzAwOjAwOjA2LjAwMDAwMDAwMAAfQ7Z1QYbngQCjQKqBAACAEAkAnQEqYAA2AAEHCIWFiJmEiAYCAuOGu/mf4gbFjwG6Ps/7wH8B/AHUA8//dmf9g/gIgkIDmcgM5XH6Axnth/sKJ3LsC7BecPHpLBwWwJUAAP7+R1D/+5xA8fDbFu7Iz8ORFZvHQwJlLSxrP8m5FzndAAXc/0qZ/ttV7DibLIigEaHqua7M6vS8ZOzP5zWkIfxG/CzZ0scDftslNsTv8p9qVcf58KOmgQPoALECAAcQ7AAYB2/wNQJh5oAB9skp2rST5P7tjbUjqm+EfgCjpYEH0ACRAgAHEOwAGAAZNAf0AAGZMnMPKoJwRP7tjbUjqm+EfgCjpoELuACxAgAHEOwAGAAZNf/0AAJalnb5ms0oRUD+7Y21I6pvhH4Ao7aBD6AAEQMABxDsABgIANKR9BbcAVGSrQQ32i1drMFo/u2NtHg5ig+vHXxAlDFxrfbyAAAAAACjpYETiACxAgAHEOwAGAAZOA/0AAM63pvPp4yqDcz+7Y20eDmKCKAcU7trkbuPs4EAt4r3gQHxggGm8IED'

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
const vtt = (first: string, second: string) =>
  'data:text/vtt;charset=utf-8,' +
  encodeURIComponent(
    `WEBVTT\n\n00:00.000 --> 00:03.000\n${first}\n\n00:03.000 --> 00:06.000\n${second}\n`,
  )

const TRACKS = [
  {
    src: vtt('Open Billing from the sidebar.', 'Then choose a plan.'),
    srcLang: 'en',
    label: 'English',
  },
  {
    src: vtt('Öffnen Sie „Abrechnung“ in der Seitenleiste.', 'Wählen Sie dann einen Tarif.'),
    srcLang: 'de',
    label: 'Deutsch',
  },
]

const GERMAN = js(
  "{ play: 'Abspielen', pause: 'Pause', replay: 'Erneut abspielen', scrubber: 'Wiedergabeposition', position: (elapsed: string, total: string) => `${elapsed} von ${total}`, volume: 'Lautstärke', mute: 'Stumm', captions: 'Untertitel', fullscreen: 'Vollbild', loading: 'Wird geladen', failed: 'Das Video konnte nicht geladen werden' }",
)

/** The media element and the root, typed: a ref is typed as an element. */
const VIDEO = '(video as HTMLVideoElement | null | undefined)'
const ROOT = '(root as HTMLElement | null | undefined)'

/**
 * VideoPlayer (`design/components/video-player.md`): plays one video, a
 * walkthrough, a lesson or a screen recording, through a native `<video>`
 * element without `controls`. It is AudioPlayer with a picture: the toggle,
 * the scrubber and the time are AudioPlayer's, and the picture adds the box,
 * the poster, the captions, the volume, full screen and a bar that fades
 * while the video plays. The engine decides the keys (`videoKey`), the caption
 * track (`captionTrackIndex`, `followCaptions`), what the browser holds
 * (`bufferedEnd`), the volume's words (`volumeText`) and full screen
 * (`canFillScreen`, `fillsScreen`, `toggleFillScreen`), and pauses every other
 * player when one starts, so a React player and a player of this shell behave
 * alike.
 *
 * The scrubber's commit seeks to the second its last change reported, because
 * a controlled Zag slider reports the value it was given at its commit, as in
 * AudioPlayer. The controls' rest is a timer the effect on `wakes` sets again
 * each time the pointer moves.
 */
export default describeMember({
  member: 'VideoPlayer',
  dir: 'structure',
  recipe: 'structure/video-player',
  types: {
    // The words the member writes itself, localized by passing every key or none, so one
    // player never mixes two languages. The lengths and the volume are `Intl`'s words already.
    VideoPlayerMessages: `{
      /** The toggle's name while the video is not playing: "Play". */
      play: string
      /** The toggle's name while it plays: "Pause". */
      pause: string
      /** The toggle's name once the video has played to its end: "Play again". */
      replay: string
      /** The scrubber's name: "Playback position". */
      scrubber: string
      /** The scrubber's spoken value, from the elapsed and the total length. */
      position: (elapsed: string, total: string) => string
      /** The volume slider's name: "Volume". */
      volume: string
      /** The mute toggle's name: "Mute". */
      mute: string
      /** The captions toggle's name: "Captions". */
      captions: string
      /** The full-screen toggle's name: "Full screen". */
      fullscreen: string
      /** The spinner's name while the video waits for data: "Loading". */
      loading: string
      /** Said over the picture when the video cannot be loaded. */
      failed: string
    }`,
    // A file of timed words for the video, in WebVTT, which the captions toggle shows.
    CaptionTrack: `{
      /** The WebVTT file's URL, on the page's origin or one that allows it. */
      src: string
      /** The language the words are in, as a BCP 47 tag: \`en\`, \`de-DE\`. */
      srcLang: string
      /** The track's name in its own language: "English", "Deutsch". */
      label: string
      /** \`captions\` (the default) also write the sounds; \`subtitles\` write the speech alone. */
      kind?: 'captions' | 'subtitles'
    }`,
  },
  defaults: {
    tracks: '() => []',
    messages:
      "() => ({ play: 'Play', pause: 'Pause', replay: 'Play again', scrubber: 'Playback position', position: (elapsed: string, total: string) => `${elapsed} of ${total}`, volume: 'Volume', mute: 'Mute', captions: 'Captions', fullscreen: 'Full screen', loading: 'Loading', failed: 'The video could not be loaded' })",
  },
  state: {
    playing: 'false',
    finished: 'false',
    // Whole seconds, as the clock and the scrubber show them.
    elapsed: '0',
    // The file's own length, once it gives one.
    fileLength: 'null as number | null',
    // The `src` that failed, so a new `src` starts unfailed.
    failed: 'null as string | null',
    // The second the reader is dragging the scrubber to, until they let go.
    scrub: 'null as number | null',
    // The position last reported to the application: the one first drawn, which is zero.
    reported: '0',
    // Waiting for data while it means to play.
    buffering: 'false',
    // Seconds the browser holds from the position on.
    held: '0',
    muted: 'false',
    volume: '1',
    captionsOn: 'false',
    // The words of the showing caption cues.
    cue: "''",
    fullscreen: 'false',
    // Drawn until the browser says it cannot, as a frame the page did not allow it in.
    canFill: 'true',
    // The pointer moved over the player in the last few seconds; each move counts in `wakes`.
    awake: 'false',
    wakes: '0',
    // The pointer rests on the controls.
    hovering: 'false',
    // Focus is inside the player, put there or used by the keyboard.
    keyboardIn: 'false',
    // The last press on the player was a finger's.
    touched: 'false',
  },
  derived: {
    known:
      'fileLength ?? (duration !== undefined && Number.isFinite(duration) && duration > 0 ? duration : null)',
    // Whole seconds. A video under a second has nothing to move through.
    total: 'known === null ? 0 : Math.floor(known)',
    failing: "src === '' || failed === src",
    seekable: '!failing && total >= 1',
    position: 'finished ? total : Math.min(scrub ?? elapsed, total)',
    status: "failing ? 'failed' : playing ? 'playing' : finished ? 'ended' : undefined",
    loudness: 'muted ? 0 : Math.round(volume * 100)',
    chosen: 'captionTrackIndex(tracks, locale)',
    trackKey: "tracks.map((track) => track.src).join('\\n')",
    // The controls stay while the video is still, while the keyboard is in the player or the
    // pointer rests on them, and for a while after the pointer moves.
    shown: '!playing || failing || keyboardIn || hovering || awake',
    ratio:
      'aspectRatio !== undefined && Number.isFinite(aspectRatio) && aspectRatio > 0 ? aspectRatio : 16 / 9',
    played: 'total > 0 ? (position / total) * 100 : 0',
    heldPercent: 'total > 0 ? Math.min((held / total) * 100, 100) : 0',
    failureId: '`${uid}-failure`',
    spoken:
      '(second: number): string => known === null ? spokenDuration(second, locale) : messages.position(spokenDuration(second, locale), spokenDuration(total, locale))',
    spokenVolume: '(percent: number): string => volumeText(percent, locale)',
    learn: `(): void => { const element = ${VIDEO}; if (element == null) return; const seconds = element.duration; fileLength = Number.isFinite(seconds) && seconds > 0 ? seconds : null }`,
    hold: `(): void => { const element = ${VIDEO}; if (element != null) held = bufferedEnd(element) }`,
    // A new video starts from nothing, and a file that settled before the member listened
    // (its metadata, or its failure, under server rendering) is read from the element.
    settle: `(): void => { playing = false; finished = false; elapsed = 0; fileLength = null; scrub = null; buffering = false; held = 0; if (failed !== src) failed = null; const element = ${VIDEO}; if (element == null) return; if (element.error !== null) failed = src; else if (element.readyState >= 1) learn() }`,
    // A press on a failed player asks for the file again, because a failure is about one
    // request. A refused or interrupted start leaves the element paused, which the player shows.
    toggle: `(): void => { const element = ${VIDEO}; if (element == null) return; if (!element.paused) { element.pause(); return } if (failing) { failed = null; element.load() } element.play().catch(() => {}) }`,
    secondOf:
      "(value: number | [number, number]): number => (typeof value === 'number' ? value : value[0])",
    seek: `(second: number): void => { scrub = null; elapsed = second; finished = false; const element = ${VIDEO}; if (element != null) element.currentTime = second }`,
    loud: `(percent: number): void => { const element = ${VIDEO}; if (element == null) return; element.volume = percent / 100; element.muted = percent === 0 }`,
    // Sound back on at no volume would say nothing, so it comes back whole.
    mute: `(): void => { const element = ${VIDEO}; if (element == null) return; element.muted = !element.muted; if (!element.muted && element.volume === 0) element.volume = 1 }`,
    fill: `(): void => { const element = ${ROOT}; if (element != null) toggleFillScreen(element, ${VIDEO} ?? null) }`,
    // The player's keys, from anywhere inside it (`videoKey`).
    key: `(event: KeyboardEvent): void => { keyboardIn = true; const element = ${ROOT}; if (element == null || src === '') return; const action = videoKey(event, element); const present = !failing && ${VIDEO} != null; let handled = true; if (action === 'toggle') toggle(); else if ((action === 'back' || action === 'forward') && seekable) seek(Math.min(Math.max(position + (action === 'back' ? -VIDEO_SEEK_STEP : VIDEO_SEEK_STEP), 0), total)); else if ((action === 'louder' || action === 'quieter') && present) loud(Math.min(Math.max(loudness + (action === 'quieter' ? -VIDEO_VOLUME_STEP : VIDEO_VOLUME_STEP), 0), 100)); else if (action === 'mute' && present) mute(); else if (action === 'fullscreen' && present && canFill) fill(); else if (action === 'captions' && present && tracks.length > 0) captionsOn = !captionsOn; else handled = false; if (handled) event.preventDefault() }`,
    wake: '(): void => { awake = true; wakes = wakes + 1 }',
    sleep: '(): void => { awake = false; wakes = wakes + 1 }',
    // A press on the picture plays and pauses with a mouse. A touch shows the controls first, or
    // puts them away, and never pauses.
    pressPicture:
      '(): void => { if (!touched) { toggle(); wake() } else if (shown) sleep(); else wake() }',
    focusIn:
      "(event: FocusEvent): void => { keyboardIn = event.target instanceof Element && event.target.matches(':focus-visible') }",
    focusOut: `(event: FocusEvent): void => { const element = ${ROOT}; if (element == null || !(event.relatedTarget instanceof Node) || !element.contains(event.relatedTarget)) keyboardIn = false }`,
    pressed:
      "(event: PointerEvent): void => { touched = event.pointerType === 'touch'; if (touched) keyboardIn = false }",
    moved: "(event: PointerEvent): void => { if (event.pointerType !== 'touch') wake() }",
    left: "(event: PointerEvent): void => { if (event.pointerType !== 'touch') sleep() }",
    entered:
      "(event: PointerEvent): void => { if (event.pointerType !== 'touch') hovering = true }",
    started: `(): void => { playing = true; finished = false; const element = ${VIDEO}; if (element != null) pauseOtherPlayers(element); emit('play') }`,
    // A seek away from the end can be asked for before the event arrives.
    stopped: `(): void => { const element = ${VIDEO}; if (element != null && !element.ended) return; playing = false; buffering = false; finished = true; emit('ended') }`,
    ticked: `(): void => { const element = ${VIDEO}; if (element != null) elapsed = Math.floor(element.currentTime); hold() }`,
    sounded: `(): void => { const element = ${VIDEO}; if (element == null) return; muted = element.muted; volume = element.volume }`,
  },
  effects: [
    { watch: 'src', run: 'settle()' },
    // The position is reported when it differs from the one last reported, never on the first
    // draw, so the application hears each second the clock shows once, however a renderer
    // gathers the changes a seek makes in one turn.
    {
      watch: 'position',
      mount: false,
      run: "position !== reported && ((reported = position), emit('positionChange', position))",
    },
    // The caption track is the player's to draw, so the browser shows none.
    {
      watch: '[captionsOn, chosen, src, trackKey]',
      run: `${VIDEO} == null ? undefined : followCaptions(${VIDEO} as HTMLVideoElement, captionsOn ? chosen : -1, (words: string) => { cue = words })`,
      release: 'ran?.()',
    },
    // Whether the player can fill the screen, and whether it does: the reader may leave full
    // screen with the browser's own Escape.
    { run: `canFill = ${ROOT} != null && canFillScreen(${ROOT} as HTMLElement, ${VIDEO} ?? null)` },
    // The event comes from the element whose full screen changed, so another element's change
    // leaves the player as it is, unless that element took the screen from the player.
    {
      listen: 'fullscreenchange',
      run: `fullscreen = ${ROOT} != null && ($event.target === ${ROOT} || fullscreen) && fillsScreen(${ROOT} as HTMLElement)`,
    },
    // The controls fade a while after the pointer last moved over a playing video.
    { watch: 'wakes', mount: false, delay: 'VIDEO_CONTROLS_REST_MS', run: 'awake = false' },
  ],
  // The spec's `agent` fence. A video plays from a person's press, so an agent reads the player
  // and runs nothing, and the player's own controls are withheld.
  agent: {
    on: 'root',
    state: {
      playing: 'playing',
      failed: 'failing',
      position: 'position',
      duration: 'total',
      muted: 'muted',
      captions: 'captionsOn',
    },
    actions: {},
    withholds: 'root',
  },
  template: el(
    'div',
    {
      part: 'root',
      ref: 'root',
      class: ['root'],
      attrs: {
        role: lit('group'),
        'aria-label': 'label',
        'data-state': 'status',
        'data-controls': "shown ? undefined : 'hidden'",
        ...identity('VideoPlayer'),
      },
      on: {
        keydown: run('key($event)'),
        focusin: run('focusIn($event)'),
        focusout: run('focusOut($event)'),
        pointerdown: run('pressed($event)'),
        pointermove: run('moved($event)'),
        pointerleave: run('left($event)'),
      },
    },
    [
      el(
        'div',
        {
          part: 'stage',
          class: ['stage'],
          attrs: { 'data-video-player-part': lit('stage') },
          // Data, not a decision: the box's ratio is the app's.
          geometry: { 'aspect-ratio': 'ratio' },
          on: { click: run('pressPicture()') },
        },
        [
          // No `controls`: the browser draws nothing over the picture, and the parts below are
          // the player. `playsinline` keeps a phone from taking the screen on the first press.
          cond("src !== ''", [
            el(
              'video',
              {
                part: 'video',
                ref: 'video',
                class: ['video'],
                attrs: {
                  preload: lit('metadata'),
                  playsinline: 'true',
                  src: 'src',
                  poster: 'poster',
                },
                on: {
                  loadedmetadata: run('(learn(), hold())'),
                  durationchange: run('learn()'),
                  progress: run('hold()'),
                  timeupdate: run('ticked()'),
                  play: run('started()'),
                  pause: run('(playing = false, buffering = false)'),
                  waiting: run('buffering = true'),
                  playing: run('buffering = false'),
                  canplay: run('buffering = false'),
                  ended: run('stopped()'),
                  volumechange: run('sounded()'),
                  error: run('(failed = src, playing = false, buffering = false)'),
                },
              },
              [
                each('tracks', 'track', 'track.src', [
                  el('track', {
                    attrs: {
                      kind: "track.kind ?? 'captions'",
                      src: 'track.src',
                      srclang: 'track.srcLang',
                      label: 'track.label',
                    },
                  }),
                ]),
              ],
            ),
          ]),
          cond('buffering && !failing', [
            el(
              'span',
              { part: 'busy', class: ['busy'], attrs: { 'data-video-player-part': lit('busy') } },
              [member('Spinner', { label: 'messages.loading' })],
            ),
          ]),
          cond('failing', [
            el(
              'span',
              {
                part: 'failure',
                class: ['failure'],
                attrs: { id: 'failureId', 'data-video-player-part': lit('failure') },
              },
              [
                el('span', { class: ['failureGlyph'], attrs: { 'aria-hidden': lit('true') } }, [
                  member('Icon', { name: lit('error'), size: lit('sm') }),
                ]),
                el('span', {}, [text('messages.failed')]),
              ],
            ),
          ]),
        ],
      ),
      el('div', { part: 'overlay', class: ['overlay'] }, [
        cond("captionsOn && cue !== ''", [
          el(
            'p',
            {
              part: 'captions',
              class: ['captions'],
              attrs: { 'data-video-player-part': lit('captions') },
            },
            [text('cue')],
          ),
        ]),
        el(
          'div',
          {
            part: 'controls',
            class: ['controls'],
            attrs: { 'data-video-player-part': lit('controls') },
            on: { pointerenter: run('entered($event)'), pointerleave: run('hovering = false') },
          },
          [
            cond('!failing', [
              el(
                'span',
                {
                  part: 'scrubber',
                  class: ['scrubber'],
                  attrs: { 'data-video-player-part': lit('scrubber') },
                },
                [
                  member(
                    'Slider',
                    {
                      'aria-label': 'messages.scrubber',
                      min: '0',
                      max: 'seekable ? total : 1',
                      step: '1',
                      value: 'seekable ? position : 0',
                      disabled: '!seekable',
                      formatValue: 'spoken',
                    },
                    {
                      // Slider reports a pair under `range`, which this scrubber never sets, so its
                      // handlers take either and read the one value.
                      on: {
                        change: run(
                          '(value: number | [number, number]) => { scrub = secondOf(value) }',
                        ),
                        commit: run(
                          '(value: number | [number, number]) => seek(scrub ?? secondOf(value))',
                        ),
                      },
                    },
                  ),
                  // What the browser holds ahead of the thumb. Decorative: the scrubber's value is
                  // the position.
                  cond('seekable', [
                    el('span', {
                      part: 'held',
                      class: ['held'],
                      attrs: { 'aria-hidden': lit('true') },
                      geometry: {
                        '--pm-video-player-played': '`${played}`',
                        '--pm-video-player-held': '`${heldPercent}`',
                      },
                    }),
                  ]),
                ],
              ),
            ]),
            el('div', { part: 'row', class: ['row'] }, [
              // The name says what a press does, so it changes with the state.
              member(
                'Button',
                {
                  variant: lit('soft'),
                  tone: lit('accent'),
                  size: lit('sm'),
                  iconOnly: 'true',
                  icon: "playing ? 'pause' : finished ? 'refresh' : 'run'",
                  label: 'playing ? messages.pause : finished ? messages.replay : messages.play',
                  disabled: "src === ''",
                  'aria-describedby': 'failing ? failureId : undefined',
                },
                { on: { click: run('toggle()') } },
              ),
              cond('!failing', [
                // Hidden, because the scrubber says the same. Not live, because a clock read out
                // every second interrupts every other announcement.
                el(
                  'span',
                  {
                    part: 'time',
                    class: ['time'],
                    attrs: { 'data-video-player-part': lit('time'), 'aria-hidden': lit('true') },
                  },
                  [
                    el('span', {}, [text('clockTime(position, locale)')]),
                    cond('known !== null', [
                      el('span', { class: ['divider'] }, [text(lit('/'))]),
                      el('span', {}, [text('clockTime(total, locale)')]),
                    ]),
                  ],
                ),
                // Mute, captions and full screen are states the player stays in, so each is a
                // toggle with one name and its pressed state.
                el('span', { part: 'end', class: ['end'] }, [
                  el(
                    'span',
                    {
                      part: 'mute',
                      class: ['slot'],
                      attrs: { 'data-video-player-part': lit('mute') },
                    },
                    [
                      member(
                        'Button',
                        {
                          variant: lit('ghost'),
                          tone: lit('neutral'),
                          size: lit('sm'),
                          iconOnly: 'true',
                          icon: "muted || volume === 0 ? 'muted' : 'volume'",
                          label: 'messages.mute',
                          pressed: 'muted',
                        },
                        { on: { click: run('mute()') } },
                      ),
                    ],
                  ),
                  el(
                    'span',
                    {
                      part: 'volume',
                      class: ['volume'],
                      attrs: { 'data-video-player-part': lit('volume') },
                    },
                    [
                      member(
                        'Slider',
                        {
                          'aria-label': 'messages.volume',
                          min: '0',
                          max: '100',
                          step: 'VIDEO_VOLUME_STEP',
                          value: 'loudness',
                          formatValue: 'spokenVolume',
                        },
                        {
                          on: {
                            change: run(
                              '(value: number | [number, number]) => loud(secondOf(value))',
                            ),
                          },
                        },
                      ),
                    ],
                  ),
                  cond('tracks.length > 0', [
                    el(
                      'span',
                      {
                        part: 'captions-toggle',
                        class: ['slot'],
                        attrs: { 'data-video-player-part': lit('captions-toggle') },
                      },
                      [
                        member(
                          'Button',
                          {
                            variant: lit('ghost'),
                            tone: lit('neutral'),
                            size: lit('sm'),
                            iconOnly: 'true',
                            icon: lit('captions'),
                            label: 'messages.captions',
                            pressed: 'captionsOn',
                          },
                          { on: { click: run('captionsOn = !captionsOn') } },
                        ),
                      ],
                    ),
                  ]),
                  cond('canFill', [
                    el(
                      'span',
                      {
                        part: 'fullscreen',
                        class: ['slot'],
                        attrs: { 'data-video-player-part': lit('fullscreen') },
                      },
                      [
                        member(
                          'Button',
                          {
                            variant: lit('ghost'),
                            tone: lit('neutral'),
                            size: lit('sm'),
                            iconOnly: 'true',
                            icon: "fullscreen ? 'fullscreen-exit' : 'fullscreen'",
                            label: 'messages.fullscreen',
                            pressed: 'fullscreen',
                          },
                          { on: { click: run('fill()') } },
                        ),
                      ],
                    ),
                  ]),
                ]),
              ]),
            ]),
          ],
        ),
      ]),
    ],
  ),
  states: [
    {
      name: 'rest — a walkthrough whose length the app knows',
      props: { src: CLIP, poster: POSTER, duration: 6, label: 'Walkthrough: setting up billing' },
      expect: { 'data-state': null, 'aria-label': 'Walkthrough: setting up billing' },
    },
    {
      name: 'the file’s own length — no duration passed',
      props: { src: CLIP, label: 'Screen recording, ticket 4182' },
      expect: { 'data-state': null },
    },
    {
      name: 'captions — a lesson with captions in two languages',
      props: {
        src: CLIP,
        poster: POSTER,
        duration: 6,
        tracks: TRACKS,
        locale: 'en-US',
        label: 'Lesson 1: billing',
      },
      expect: { 'data-state': null },
    },
    {
      name: 'localized — the clock, the spoken position and the captions in German',
      props: {
        src: CLIP,
        poster: POSTER,
        duration: 6,
        tracks: TRACKS,
        label: 'Lektion 1: Abrechnung',
        locale: 'de-DE',
        messages: GERMAN,
      },
    },
    {
      name: 'two players — a 4:3 box beside a 16:9 one, one playing at a time',
      many: {
        within: { member: 'Grid', props: { columns: 2, gap: 4 } },
        each: [
          {
            props: {
              src: CLIP,
              aspectRatio: js('4 / 3'),
              duration: 6,
              label: 'Screen recording, ticket 4182',
            },
          },
          { props: { src: CLIP, poster: POSTER, duration: 6, label: 'Walkthrough: invoices' } },
        ],
      },
    },
    {
      name: 'failed — no video to load',
      props: { src: '', poster: POSTER, duration: 6, label: 'Walkthrough: setting up billing' },
      expect: { 'data-state': 'failed' },
    },
  ],
})
