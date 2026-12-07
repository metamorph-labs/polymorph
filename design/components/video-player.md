# VideoPlayer

Plays one video: a product walkthrough, a lesson, a screen recording attached to a ticket. It is
AudioPlayer with a picture. It takes AudioPlayer's props for the same things, writes the same
words through the same `messages` shape, writes the same clock and spoken position, and keeps
AudioPlayer's toggle and scrubber with their keys. The picture adds a box that keeps its ratio
while the video loads, a poster, captions the app supplies, the volume, full screen, and a bar
of controls over the bottom of the picture that fades while the video plays.

It plays a native `<video>` element without `controls`. The browser's own controls are drawn by
the browser, differ in every engine and take no token, so a product that used them would show
controls no theme reaches. It has no substrate of its own: the toggle and the toggles beside it
are Button, the scrubber and the volume are Slider, and the spinner is Spinner, composed, so
their keys, names and recipes are theirs. The engine's `clockTime` and `spokenDuration` write
its times, as they write AudioPlayer's, and its keys, its caption track and full screen are
decided by the engine's `videoKey`, `captionTrackIndex`, `followCaptions` and
`toggleFillScreen`, so every framework's player behaves alike.

It is **not AudioPlayer**, which plays a recording with no picture in one row and has no
volume, because the reader's device has one. A video's sound is set apart from the page's other
sounds, often muted, so the player has a mute toggle and a volume slider. It is **not Image**,
which shows a still picture, nor **Lightbox**, which opens pictures large over the page; a
player fills the screen with the browser's full screen. It has no playback speed, no
picture-in-picture, no download, no chapters, no quality choice and no playlist: each is a
decision with a surface of its own that no consumer has asked for, and the browser's own
picture-in-picture stays the reader's where the browser offers it. It does not play from code:
there is no `autoPlay`, because a browser refuses a start with sound that no press asked for,
and a muted video that starts by itself moves on a page whose reader did not ask it to.

## Anatomy

```
[root <div role="group">, named by label]
  [stage <div>]                                  the box, at aspectRatio; a press plays and pauses
    [video <video preload="metadata" playsinline>]   no controls; absent when src is empty
      [<track>]*                                 one per entry of tracks
    [busy <span>]                                Spinner, while the video waits for data
    [failure <span>]                             Icon error + messages.failed; only when failed
  [overlay <div>]                                over the bottom of the stage
    [captions <p>]                               the showing cues' words, while captions are on
    [controls <div>]                             the bar
      [scrubber — Slider]                        absent when failed
        [held <span aria-hidden>]                what the browser holds past the thumb
      [row]
        [toggle — Button soft · accent · iconOnly · sm]   run ⇄ pause, refresh once ended
        [time <span aria-hidden>]                elapsed / total; absent when failed
        [mute — Button ghost · neutral · iconOnly · sm · pressed]   absent when failed
        [volume — Slider]                        absent when failed; leaves a narrow row first
        [captions toggle — Button ghost · neutral · iconOnly · sm · pressed]   only with tracks
        [fullscreen — Button ghost · neutral · iconOnly · sm · pressed]   only where the page can
```

## API

```ts
interface CaptionTrack {
  src: string // the WebVTT file's URL, on the page's origin or on one that allows it
  srcLang: string // the language the words are in, as a BCP 47 tag: "en", "de-DE"
  label: string // the track's name in its own language: "English", "Deutsch"
  kind?: 'captions' | 'subtitles' // default "captions", which also write the sounds; subtitles write the speech alone
}

interface VideoPlayerMessages {
  play: string // the toggle's name while not playing; default "Play"
  pause: string // the toggle's name while playing; default "Pause"
  replay: string // the toggle's name once the video has ended; default "Play again"
  scrubber: string // the scrubber's name; default "Playback position"
  position: (elapsed: string, total: string) => string // the scrubber's spoken value; default "{elapsed} of {total}"
  volume: string // the volume slider's name; default "Volume"
  mute: string // the mute toggle's name; default "Mute"
  captions: string // the captions toggle's name; default "Captions"
  fullscreen: string // the full-screen toggle's name; default "Full screen"
  loading: string // the spinner's name while the video waits for data; default "Loading"
  failed: string // said over the picture when the video cannot be loaded; default "The video could not be loaded"
}

interface VideoPlayerProps {
  src: string // the video's URL; an empty string is the failed state, because there is nothing to load
  label: string // names the player, which is a group: "Walkthrough: setting up billing"
  poster?: string // a picture shown before the video plays: a frame of it, or a title card
  aspectRatio?: number // width over height of the box; default 16 / 9
  tracks?: CaptionTrack[] // caption files; absent or empty draws no captions toggle
  duration?: number // the video's length in seconds, shown before the file gives its own
  locale?: string // the locale of the clock, the spoken lengths and the volume, and of the captions chosen
  messages?: VideoPlayerMessages // the localization seam: every word the member writes itself
  onPlay?: () => void // the video started playing
  onEnded?: () => void // the video played to its end
  onPositionChange?: (seconds: number) => void // the position the player shows changed, in whole seconds
}
```

`src`, `label`, `duration`, `locale`, `onPlay`, `onEnded` and `onPositionChange` are
AudioPlayer's, with AudioPlayer's meaning (`audio-player.md`). `label` is required, because a
page with two players needs to tell them apart, and only the app knows what each video is.
There is no `position`, `playing`, `muted` or `volume` prop and no way to move, start, mute or
fill the screen from code: a video plays and changes when the reader presses its controls, and
a browser may refuse a start without a press in any case.

**`aspectRatio`** is the box's width over its height, as Image's is. The box is as wide as its
container and holds the ratio before the video loads, so the page below it does not move when
the file arrives. The video sits inside the box whole (`object-fit: contain`), so a video of
another ratio leaves the box's fill showing beside or above it, and nothing is cropped. Without
a ratio the box is 16:9, the ratio of most screen recordings and walkthroughs: a box must exist
before the file says its size, or the page moves.

**`poster`** is the video element's `poster`, unchanged. It shows until the video plays. A video
with no poster shows its first frame once the browser has read it, and the box's fill before.

**`tracks`** are the video's caption files, in WebVTT, each a `<track>` of the video element. A
video with speech needs captions (WCAG 1.2.2), and only the app has the words, so it passes
them. The captions toggle shows one track: the first whose `srcLang` is in the language of
`locale` (or of the runtime's locale), else the first. An app that offers several languages puts
the track for each reader's language in `tracks`, or orders them. A file on another origin is
loaded only if that origin allows it, because the member sets no `crossorigin`.

**Localization.** The member has eleven strings of its own, and an app passes every key or none,
so one player never mixes two languages. `position` joins two lengths that `Intl` has already
written in `locale`, as AudioPlayer's does, and the volume is `Intl`'s percentage in `locale`.
`label` is the app's.

Attributes: root `data-state="playing" | "ended" | "failed"`, as AudioPlayer's: a player that
is not playing, whether its file has loaded or not, is the rest state and carries none, and
`failed` comes first. Root `data-controls="hidden"` while the controls are faded; shown is the
rest state. The parts carry `data-video-player-part="stage" | "time" | "scrubber" | "volume" |
"controls" | "captions" | "busy" | "failure"`, so a test finds them in every renderer.

## Behaviour

- **Loading.** The element asks for the file's metadata (`preload="metadata"`), so the length is
  known before the reader presses anything, and the rest of the file is fetched as it plays. The
  box shows the poster, or the box's fill until the first frame is read. A file that settled
  before the member listened, as one can under server rendering, is read from the element once
  the member is in the document. `playsinline` keeps a phone from taking the whole screen with
  its own player on the first press.
- **The length, the scrubber and the position** are AudioPlayer's: the file's finite length,
  else `duration`, else unknown; whole seconds; the scrubber disabled while the length is
  unknown or under a second; the clock following the thumb while it is dragged and the video
  moving when it is let go; `onPositionChange` each time the position the clock shows changes,
  never for the first draw.
- **What the browser holds** past the position is drawn on the scrubber's track, from just past
  the thumb to the end of the held stretch, in the grey Slider draws a disabled range in. It
  never covers the thumb or its focus mark. It is decorative: how much is held is the browser's
  business, and the scrubber's value is the position.
- **The toggle** plays the video when it is paused and pauses it when it plays, and after the
  end plays it from the start. Its name says what a press will do, so it changes: "Play" while
  paused, "Pause" while playing, "Play again" once ended, with the glyph. It is not a toggle with
  one name and `aria-pressed`, for AudioPlayer's reason: the presses are different acts.
- **Mute, captions and full screen** are states the player stays in, so each is a Button with one
  name and `pressed`, announced as on or off (the WAI-ARIA button pattern's toggle). Mute turns
  the video's sound off and on; its glyph is a speaker, crossed while muted. Sound turned back on
  at no volume comes back whole. The captions toggle is drawn only when `tracks` has an entry.
  The full-screen toggle is drawn only where the page can fill the screen: a frame the page did
  not allow it in cannot.
- **The volume** is a Slider from 0 to 100 percent, with a step of 10, named `messages.volume`,
  whose spoken value is the percentage in `locale`. It shows 0 while muted. A move to 0 mutes the
  video, and a move above 0 turns the sound on at that volume.
- **Captions.** While the captions toggle is on, the words of the showing cues of the chosen
  track are drawn over the picture, centred above the controls, on the overlay surface, one cue
  to a line. The member draws them, not the browser: every track is `hidden` or `disabled`, never
  `showing`, because the browser would draw the words at the bottom of the picture, under the
  controls, in a style no token reaches. A cue's markup (`<v>`, `<i>`) is read as its text.
- **Full screen** fills the screen with the player, so its own controls stay on it, and the
  picture fills the player. Escape, the browser's own, leaves it, and the toggle follows. Where
  only the video can fill the screen, as on an iPhone, the platform's player takes it with its
  own controls and gives the video back when the reader closes it.
- **A press on the picture** with a mouse or a pen plays and pauses, as the toggle does. A tap
  on a touch screen shows the controls when they are faded and puts them away when they are
  shown, and never pauses: a finger that lands on a playing video is looking for its controls.
- **The controls fade** while the video plays, a few seconds (`VIDEO_CONTROLS_REST_MS`, three)
  after the pointer last moved over the player, and come back when it moves. They stay while the
  video is paused, has ended or failed, while the pointer rests on the bar, and while focus is
  inside the player from the keyboard, so a reader who works the player from the keyboard never
  loses sight of what has focus. Faded controls take no pointer and stay in the document, so a
  Tab into the player reaches the toggle and brings them back. The pointer is hidden over the
  picture while they are faded.
- **Waiting for data.** While the video means to play and waits for data, a Spinner named
  `messages.loading` is drawn over the centre of the picture, on the overlay surface. Its status
  region mounts with its words in it, so it says nothing on its own each time the video stalls.
- **One at a time.** When a player starts, every other VideoPlayer and AudioPlayer on the page
  pauses, in whatever framework it is drawn (`pauseOtherPlayers`). Media the application plays
  itself is left alone.
- **A failure.** When the file cannot be loaded, the failure words, with the error glyph, are
  drawn over the centre of the picture, and the bar keeps the toggle alone, described by those
  words. The toggle stays enabled: a press asks for the file again, because a failure is about
  one request, as in AudioPlayer. With an empty `src` there is nothing to ask for, so the toggle
  is disabled and the words are there from the first render.
- **A new `src`** starts from nothing: not playing, at zero, with the new file's length to come.
- **Leaving the page.** A player that unmounts while it plays stops, because a media element
  removed from the document pauses.

## Keyboard

The player's keys work while focus is anywhere inside it, so they work from each of its
controls. A part that gives a key a meaning of its own keeps it: Space presses a focused Button,
and the arrows move a focused Slider. A key held with Control, Alt or Meta is the browser's.

| Key | Does |
| --- | --- |
| Space | plays and pauses; on a Button, presses that Button |
| K | plays and pauses |
| Left and Right arrows | move the video back and forward five seconds (`VIDEO_SEEK_STEP`); on a Slider, move that Slider. In a right-to-left player the left arrow moves forward, as it moves the scrubber's thumb |
| Up and Down arrows | raise and lower the volume ten percent (`VIDEO_VOLUME_STEP`); on a Slider, they are that Slider's, which a renderer's Slider may leave unused |
| M | mutes and turns the sound back on |
| C | turns the captions on and off, when the video has tracks |
| F | fills the screen and leaves it, where the page can |

The scrubber's own keys are AudioPlayer's and Slider's: an arrow moves one second, Page Up and
Page Down ten, Home and End to the ends. The volume slider's left and right arrows move its step. The letters
are YouTube's and the browsers' own media players', which readers of video already know, and
the player takes no letter it does not list.

## On iOS and Android

The video is the platform's own player view (`AVPlayer` through AVKit's player, Media3 on
Android), with the platform's own controls, captions, full screen and picture-in-picture,
because a native member behaves like the platform's own control. The props that carry over are
`src`, `label`, `poster`, `aspectRatio`, `tracks`, `duration` and the three callbacks. The keys
are the web's: a phone's player is pressed, and a hardware keyboard reaches the platform's own
player shortcuts.

## Recipes (exact tokens)

The Buttons, the Sliders and the Spinner are drawn by their own recipes (`button.md`,
`slider.md`, `spinner.md`). This member's recipe lays out the box and the bar, draws the time,
the captions, the failure and what the browser holds, and fades the bar. Every surface over the
picture is the overlay surface, because the picture under it can be any colour, and the surface
is what its contrast is measured on, as Lightbox's controls are.

| Part | Tokens |
| --- | --- |
| root | `position: relative` · full width · `container-type: inline-size`. No border, radius or shadow of its own: a lesson sits in a Card or a page's column. `cursor: none` while the controls are faded |
| stage | full width · `aspect-ratio` set inline from `aspectRatio`, data that no token holds · bg `--pm-bg-subtle` where the picture does not reach, as Image's placeholder fills a frame |
| video | fills the stage · `object-fit: contain` |
| stage in full screen | the player fills the screen, the stage fills the player, and the stage draws no fill, so the browser's dark backdrop is the letterbox |
| overlay | against the bottom of the stage · a column · gap `--pm-space-2` · takes no pointer |
| captions | `text.md` · `--pm-text-primary` · centred · bg `--pm-bg-overlay` · padding `--pm-space-1` `--pm-space-3` · radius `--pm-radius-sm` · at most the stage less `--pm-space-4` on each side · a cue's line breaks kept |
| controls | bg `--pm-bg-overlay` · top border `1px` `--pm-border-subtle` · padding `0` `--pm-space-3` `--pm-space-2` · the fade: `opacity` over `--pm-motion-duration-surface` · `--pm-motion-easing-standard` |
| scrubber | full width of the bar |
| held | over the track: `--pm-space-2` tall · `--pm-border-default` · radius `--pm-radius-pill` · starts past the thumb (`--pm-space-5`, Slider's thumb) and its focus mark (`--pm-space-1` + `--pm-focus-width`) |
| row | gap `--pm-space-2` · centred on the cross axis |
| toggle | Button `soft` · `accent` · `iconOnly` · `sm`, AudioPlayer's toggle at the bar's size |
| time | `text.sm` · `--pm-text-secondary` · `font-variant-numeric: var(--pm-font-numeric)` · gap `--pm-space-1` · never wraps; divider `--pm-text-muted` |
| mute, captions toggle, fullscreen | Button `ghost` · `neutral` · `iconOnly` · `sm` · `pressed`, at the row's end, gap `--pm-space-1` |
| volume | `--pm-space-10` wide; gone in a player under `24rem`, the first part to leave the row |
| busy | Spinner `md` · `--pm-text-secondary` · bg `--pm-bg-overlay` · border `1px` `--pm-border-subtle` · radius `--pm-radius-pill` · `--pm-shadow-transient` · padding `--pm-space-2` |
| failure | `text.sm` · `--pm-text-secondary` · glyph `--pm-danger-text` · gap `--pm-space-2` · bg `--pm-bg-overlay` · border `1px` `--pm-border-subtle` · radius `--pm-radius-md` · `--pm-shadow-transient` · padding `--pm-space-2` `--pm-space-3` |
| glass (`depth: glass`) | captions, controls, busy and failure take Dialog's glass pane: `--pm-material-surface` with the material's blur |

**At 320 pixels** the row holds the toggle, the time, the mute toggle, the captions toggle and
the full-screen toggle: four `sm` Buttons and an hour-long clock fit with room to spare. The
volume slider leaves first, under `24rem`, because the mute toggle, the device's own volume and
the arrow keys remain. The scrubber has a row of its own above, so it keeps the bar's width.

## States

| Entry | Render | Expect |
| --- | --- | --- |
| rest | a six-second walkthrough with `duration={6}` and a poster | no `data-state` · the group named by `label` |
| the file's own length | the same video, no `duration` | no `data-state` · the scrubber enabled once the file gives its length |
| captions | two caption tracks, English and German, `locale="en-US"` | the captions toggle, not pressed |
| localized | `locale="de-DE"`, German `messages` and the same tracks | the words, the spoken position and the volume in German |
| two players | a 4:3 box beside a 16:9 one, in a Grid | each box at its own ratio |
| failed | `src=""` | `data-state="failed"` · the toggle disabled · the failure words |

`requiredSelectors`: `[data-controls='hidden']` and `:fullscreen`. Playing, ended, waiting for
data, the faded controls and full screen follow a press, the file's own events, the pointer's
rest and the browser, which no prop reaches; the recipe draws the faded controls and full
screen. The Buttons and the Sliders style their own hover, focus, press and pressed state. The
member's tests play a real video for the rest.

## Motion

The controls fade in and out on `opacity`, at `--pm-motion-duration-surface` with
`--pm-motion-easing-standard`. The fade moves nothing, so reduced motion leaves it as it is,
and at motion `none` the duration is zero and the controls come and go at once. The Spinner
turns as Spinner does. The thumb and the clock move once a second while the video plays, which
is the video's position and not a transition, as in AudioPlayer. Nothing announces it.

## Icons

`run` (play), `pause` and `refresh` (play again) on the toggle; `volume` and `muted` on the
mute toggle; `captions`; `fullscreen` and `fullscreen-exit`; `error` beside the failure words;
and Spinner's `loading`. All are decorative: every control is named by `messages`, and the
failure by its words.

## A11y

The root is a group named by `label`, so a reader hears which video a player is before its
controls. Inside it, in reading order: the scrubber, a slider named `messages.scrubber` whose
`aria-valuetext` is the spoken position, as AudioPlayer's; the toggle, named `messages.play`,
`messages.pause` or `messages.replay`; the mute toggle; the volume, a slider named
`messages.volume` whose value is spoken as a percentage; and the captions and full-screen
toggles. Mute, captions and full screen are each a button with its one name and `aria-pressed`.
The reading order follows the bar's rows: the scrubber is above the Buttons.

The time is hidden from assistive technology, because the scrubber's value says the same, and
it is not a live region, because a clock read out every second interrupts every other
announcement. The video element has no `controls`. The captions are text in the page while they
show, and not a live region: a reader who hears the video hears its speech. A video with speech
needs captions (WCAG 1.2.2), and the spec cannot supply them: the app passes `tracks`. A video
whose picture says what its sound does not needs an audio description or a text alternative
beside the player, which is the app's too (WCAG 1.2.3, 1.2.5).

Faded controls are still in the document and in the accessibility tree: focus that enters the
player from the keyboard brings them back, and they never fade while it is inside. Every control
meets the target size: each Button is `--pm-control-height-sm` square, and each Slider's row is
that tall.

When the file fails, the words are text in the group and the toggle's description, so a reader
who reaches the toggle hears why nothing plays.

```contract
role root group
name root from label
role toggle button when rest
key Enter activates on toggle when rest
key Space activates on toggle when rest
key k activates on toggle when rest
role scrubber slider when rest
key Space activates on scrubber when rest
key ArrowRight increments on scrubber when rest
key PageUp increments on scrubber when rest
key End increments on scrubber when rest
role volume slider when rest
key ArrowLeft decrements on volume when rest
role mute button when rest
key m selects on mute when rest
key c selects on captions when captions
key f selects on fullscreen when rest
attr root data-state=failed when failed
attr toggle data-disabled when failed
```

## Agent

An agent reads AudioPlayer's states: whether the video is playing, whether it failed to load,
the position and the video's length, both in whole seconds as the clock shows them (the length
is 0 while neither the file nor `duration` gives one). The picture adds two: whether the sound
is muted and whether captions are on, which an assistant that answers "is this playing with
sound" or "can I read along" needs. It does not play, pause, move, mute, turn on captions or
fill the screen: a video plays and changes when a person presses its controls, and a browser may
refuse a start or full screen that no press asked for. The controls are the player's own parts,
so the player withholds them, and an agent sees one VideoPlayer, named by its `label`, where a
person sees one player.

```agent
state playing boolean as root data-state=playing
state failed boolean as root data-state=failed
state position number
state duration number
state muted boolean as mute aria-pressed
state captions boolean as captions aria-pressed when captions
withholds contents
```
