import type { ChecklistStep, EpisodeState } from './types'

/**
 * The show as it is written down before the seed gives it dates and ids: twelve audio postcards,
 * each under a minute. A chapter is a title and a share of the episode's length. A line is who
 * speaks and what they say; the seed spreads the lines over the length.
 */

export const SHOW = {
  name: 'Tideline Postcards',
  tagline: 'One audio postcard from the shore, every Friday morning.',
}

export interface EpisodeScript {
  id: string
  number: number
  title: string
  summary: string
  state: EpisodeState
  /** Seconds of sound, or 0 for an episode with none. */
  seconds: number
  /** Days from now: behind for a published episode, ahead for a scheduled one. */
  days: number
  guest: string | null
  cover: string | null
  chapters: [title: string, share: number][]
  lines: [speaker: 'host' | 'guest', text: string][]
  /** The show notes: paragraphs, then the places and things mentioned. */
  notes: { lead: string; body: string; mentions: string[] } | null
  done: ChecklistStep[]
  plays: number
  /** Extra takes beside the one the episode plays: name and seconds. */
  takes: [name: string, seconds: number][]
  files: [name: string, bytes: number][]
}

const ALL: ChecklistStep[] = ['script', 'recorded', 'edited', 'notes', 'cover', 'approved']

export const EPISODES: EpisodeScript[] = [
  {
    id: 'kelp-forest',
    number: 1,
    title: 'Kelp forest at slack water',
    summary:
      'Bram Achterberg rows us over his kelp lines in the ten minutes when the tide stands still.',
    state: 'published',
    seconds: 48,
    days: -63,
    guest: 'Bram Achterberg',
    cover: 'kelp-cove',
    chapters: [
      ['Oars in', 0.2],
      ['Over the lines', 0.35],
      ['Slack water', 0.3],
      ['Sign-off', 0.15],
    ],
    lines: [
      ['host', 'It is ten to seven and the cove is as flat as a table.'],
      ['host', 'Bram is rowing. I am holding the recorder over the side.'],
      ['guest', 'Listen now. That creak is the long line taking the weight.'],
      ['guest', 'Sugar kelp grows a hand a week in March. You can nearly hear it.'],
      ['host', 'The tide has stopped. Nothing is going in and nothing is going out.'],
      ['guest', 'Ten minutes of this, twice a day. It is the only time I can check the knots.'],
      ['host', 'A cormorant comes up beside us, looks at the microphone, and goes down again.'],
      ['host', 'This has been a postcard from the kelp forest. Wish you were here.'],
    ],
    notes: {
      lead: 'Recorded from a rowing boat in the cove below the coast path, at the turn of the tide.',
      body: 'Bram farms sugar kelp on long lines that hang two metres under the surface. At slack water the lines hang straight down and he can check every knot by hand. The creak in the second half is the mooring, not the boat.',
      mentions: [
        'The cove below the coast path',
        'Sugar kelp, Saccharina latissima',
        'A hydrophone on four metres of cable',
      ],
    },
    done: ALL,
    plays: 4812,
    takes: [['Shore ambience, spare', 22]],
    files: [['bram-release-form.pdf', 184_300]],
  },
  {
    id: 'last-ferry',
    number: 2,
    title: 'The last ferry of the evening',
    summary:
      'Odile Ferreira takes the 21:40 across the estuary and counts the lights on the far side.',
    state: 'published',
    seconds: 44,
    days: -56,
    guest: 'Odile Ferreira',
    cover: 'harbour-wall',
    chapters: [
      ['Ramp up', 0.25],
      ['Mid-channel', 0.45],
      ['The far side', 0.3],
    ],
    lines: [
      ['host', 'The ramp comes up with a sound like a slow zip.'],
      ['guest', 'Eleven cars, two bicycles and a dog tonight. The dog comes every Thursday.'],
      ['host', 'From the bridge you can see both shores at once.'],
      ['guest', 'I count the lights on the far side. If the chip shop is dark, we are late.'],
      ['guest', 'Mid-channel the engine note drops. That is the current, pushing back.'],
      ['host', 'The chip shop is lit. We are on time.'],
      ['host', 'A postcard from the last ferry. Goodnight.'],
    ],
    notes: {
      lead: 'Recorded on the bridge of the estuary ferry, with the window open.',
      body: 'Odile has piloted the crossing for nineteen years. The low note in the middle of the piece is the engine working against the ebb.',
      mentions: ['The 21:40 crossing', 'The chip shop on the far quay'],
    },
    done: ALL,
    plays: 3977,
    takes: [],
    files: [],
  },
  {
    id: 'shipping-forecast',
    number: 3,
    title: 'Shipping forecast, read slowly',
    summary:
      'Jun reads one sea area from the forecast at a quarter of the usual speed, over the harbour at dawn.',
    state: 'published',
    seconds: 52,
    days: -49,
    guest: null,
    cover: 'forecast-radio',
    chapters: [
      ['Tuning in', 0.2],
      ['The reading', 0.55],
      ['Static', 0.25],
    ],
    lines: [
      ['host', 'The radio on the harbour office windowsill has been on since nineteen eighty.'],
      ['host', 'Here is one sea area, read slowly enough to picture it.'],
      ['host', 'South-west, four or five. Occasionally six at first.'],
      ['host', 'Rain later. Good. Occasionally poor.'],
      ['host', 'Every word is a decision somebody on a boat is making right now.'],
      ['host', 'The dial goes back to static. The gulls take over.'],
      ['host', 'A postcard from the harbour office. Mind how you go.'],
    ],
    notes: {
      lead: 'One sea area, read at a quarter of the usual pace.',
      body: 'The words are ours, written in the manner of a forecast. The radio is real and still lives on the harbour office windowsill.',
      mentions: ['The harbour office windowsill', 'A portable radio older than the host'],
    },
    done: ALL,
    plays: 6120,
    takes: [['Reading, faster', 31]],
    files: [['forecast-script.txt', 2_140]],
  },
  {
    id: 'fog-signal',
    number: 4,
    title: 'Fog signal',
    summary: 'Sunniva Dahl sounds the horn at Gull Point and explains why two seconds matter.',
    state: 'published',
    seconds: 40,
    days: -42,
    guest: 'Sunniva Dahl',
    cover: 'low-tide-flats',
    chapters: [
      ['Into the fog', 0.3],
      ['Two seconds', 0.4],
      ['All clear', 0.3],
    ],
    lines: [
      ['host', 'You cannot see the end of the path. You can barely see the gate.'],
      ['guest', 'One blast every thirty seconds. Two seconds long. Not three.'],
      [
        'guest',
        'A skipper counts it. Two seconds means Gull Point. Three means the next light up the coast.',
      ],
      ['host', 'Here it comes.'],
      ['host', 'I felt that in my teeth.'],
      ['guest', 'When the far buoy comes back into view, I switch it off and put the kettle on.'],
      ['host', 'A postcard from the fog. Stay where you are until it lifts.'],
    ],
    notes: {
      lead: 'Recorded at the foot of the lighthouse on a morning with forty metres of visibility.',
      body: 'The horn sounds for two seconds in every thirty. Sunniva is the last keeper on this stretch who still switches it by hand.',
      mentions: ['Gull Point light', 'The far buoy'],
    },
    done: ALL,
    plays: 5544,
    takes: [],
    files: [['sunniva-release-form.pdf', 179_800]],
  },
  {
    id: 'no-nails',
    number: 5,
    title: 'A boat with no nails',
    summary: 'Kofi Mensah-Lund knocks a plank home with a mallet and lets the wood answer.',
    state: 'published',
    seconds: 56,
    days: -35,
    guest: 'Kofi Mensah-Lund',
    cover: 'brush-test',
    chapters: [
      ['The shed', 0.2],
      ['Steam', 0.25],
      ['The mallet', 0.4],
      ['Sign-off', 0.15],
    ],
    lines: [
      ['host', 'The shed smells of tar and wet oak.'],
      ['guest', 'This plank has been in the steam box for an hour. It bends like a belt now.'],
      ['guest', 'No nails. Wooden pegs, and the swelling of the wood does the rest.'],
      ['host', 'He lines it up by eye. There is no pencil mark anywhere.'],
      ['guest', 'Listen to the note. Dull means a gap. A ring means it is home.'],
      ['host', 'Three knocks. The third one rings.'],
      ['guest', 'That one will still be tight when I am not.'],
      ['host', 'A postcard from the boat shed. Mind the tar.'],
    ],
    notes: {
      lead: 'Recorded in the boat shed at the top of the slip.',
      body: 'Kofi builds clinker boats with wooden pegs called trenails. The change in the mallet note near the end is a plank seating.',
      mentions: [
        'The boat shed at the top of the slip',
        'Trenails',
        'A steam box made from a drainpipe',
      ],
    },
    done: ALL,
    plays: 3310,
    takes: [['Mallet only, close mic', 18]],
    files: [],
  },
  {
    id: 'oystercatchers',
    number: 6,
    title: 'What the oystercatchers say',
    summary: 'Forty birds, one mudflat, and an argument about whose turn it is.',
    state: 'published',
    seconds: 38,
    days: -21,
    guest: null,
    cover: 'reed-bed',
    chapters: [
      ['The flat', 0.3],
      ['The argument', 0.5],
      ['Lift-off', 0.2],
    ],
    lines: [
      ['host', 'They are black and white with an orange bill, and they are furious.'],
      ['host', 'I counted forty. They counted me first.'],
      ['host', 'One starts, then the whole line takes it up, like a rumour.'],
      ['host', 'I think this one is about a cockle.'],
      ['host', 'A dog on the sea wall, and all forty go up at once.'],
      ['host', 'A postcard from the mudflat. They have not settled it.'],
    ],
    notes: {
      lead: 'Recorded from the sea wall at half tide, with a long lens and a longer microphone.',
      body: 'Oystercatchers pipe in groups to hold a feeding patch. Nobody was harmed, though one cockle was eaten.',
      mentions: ['The sea wall', 'A parabolic microphone borrowed from the bird club'],
    },
    done: ALL,
    plays: 2890,
    takes: [],
    files: [],
  },
  {
    id: 'night-swim',
    number: 7,
    title: 'Night swim, new moon',
    summary: 'The swimming club goes in off the slip with no moon, and the water lights up.',
    state: 'published',
    seconds: 46,
    days: -7,
    guest: null,
    cover: 'night-tarn',
    chapters: [
      ['On the slip', 0.25],
      ['In', 0.25],
      ['The glow', 0.35],
      ['Out', 0.15],
    ],
    lines: [
      ['host', 'There is no moon and I cannot see my own feet.'],
      ['host', 'Nine of them, in bobble hats, walking into the sea.'],
      ['host', 'Somebody always shouts. Tonight it is me.'],
      ['host', 'Every stroke leaves a green trail. The water is lighting up where we touch it.'],
      ['host', 'It is plankton, they tell me. It still feels like a trick.'],
      ['host', 'Flasks on the slip. Nobody can do their buttons up.'],
      ['host', 'A postcard from the dark. Bring a towel.'],
    ],
    notes: {
      lead: 'Recorded with a waterproof recorder on a float, towed behind the slowest swimmer.',
      body: 'The glow is bioluminescent plankton, brightest in late summer on a moonless night.',
      mentions: ['The slip below the swimming club', 'A recorder in a dry bag'],
    },
    done: ALL,
    plays: 1408,
    takes: [],
    files: [],
  },
  {
    id: 'terns',
    number: 8,
    title: 'Terns over the saltmarsh',
    summary: 'The colony comes back from the fishing grounds at first light, all at once.',
    state: 'scheduled',
    seconds: 42,
    days: 2,
    guest: null,
    cover: 'saltmarsh-first-light',
    chapters: [
      ['Before light', 0.3],
      ['The return', 0.5],
      ['Sign-off', 0.2],
    ],
    lines: [
      ['host', 'Half past four. The marsh is the colour of a pencil drawing.'],
      ['host', 'One call from the east, thin as a wire.'],
      ['host', 'Then all of them, low over the creek, each with a fish.'],
      ['host', 'They do not land. They hover and drop it and go again.'],
      ['host', 'By five the sun is up and you would never know.'],
      ['host', 'A postcard from the saltmarsh. Set an alarm.'],
    ],
    notes: {
      lead: 'Recorded from the hide at the east end of the marsh.',
      body: 'Common terns feed their chicks on sand eels. The return at first light lasts about four minutes.',
      mentions: ['The hide at the east creek', 'Sand eels'],
    },
    done: ['script', 'recorded', 'edited', 'notes', 'cover'],
    plays: 0,
    takes: [['Creek ambience, wide', 27]],
    files: [],
  },
  {
    id: 'rope-walk',
    number: 9,
    title: 'The rope walk',
    summary: 'A quarter mile of shed where rope is still laid by walking backwards.',
    state: 'scheduled',
    seconds: 50,
    days: 9,
    guest: null,
    cover: 'net-weave',
    chapters: [
      ['The long shed', 0.3],
      ['Walking back', 0.45],
      ['The twist', 0.25],
    ],
    lines: [
      ['host', 'The shed is so long that the far door is a bright dot.'],
      ['host', 'Three strands on three hooks, and a man walking backwards.'],
      ['host', 'Every step puts a turn in. He has done this walk for thirty years.'],
      ['host', 'The strands close up with a sound like tearing paper.'],
      ['host', 'At the far door he lets go, and the rope holds its own twist.'],
      ['host', 'A postcard from the rope walk. Mind the hooks.'],
    ],
    notes: {
      lead: 'Recorded in the rope walk behind the chandlery.',
      body: 'Laid rope gets its strength from opposing twists. The tearing sound is the three strands closing.',
      mentions: ['The chandlery', 'Three-strand manila'],
    },
    done: ['script', 'recorded', 'edited', 'cover'],
    plays: 0,
    takes: [],
    files: [],
  },
  {
    id: 'low-tide-treasures',
    number: 10,
    title: 'Low tide treasures',
    summary: 'What the spring tide leaves on the flats, listed by a seven-year-old.',
    state: 'draft',
    seconds: 36,
    days: 16,
    guest: null,
    cover: 'shingle-close',
    chapters: [
      ['The list', 0.6],
      ['The best one', 0.4],
    ],
    lines: [
      ['host', 'The tide is as far out as it goes all year.'],
      ['host', 'My guide is seven and has a bucket.'],
      ['host', 'A razor shell. A mermaid’s purse. A boot.'],
      ['host', 'The boot is the best one, she says. It has a crab in it.'],
      ['host', 'A postcard from the flats. Put it back when you are done.'],
    ],
    notes: {
      lead: 'Recorded on the lowest tide of the spring.',
      body: 'Still needs a release from the guide’s parents and a second pass on the wind noise.',
      mentions: ['The flats beyond the second groyne'],
    },
    done: ['script', 'recorded'],
    plays: 0,
    takes: [['Bucket and footsteps', 14]],
    files: [],
  },
  {
    id: 'storm-glass',
    number: 11,
    title: 'Storm glass',
    summary: 'The barometer in the harbour office drops, and the town changes its plans.',
    state: 'draft',
    seconds: 0,
    days: 23,
    guest: null,
    cover: 'halftone-swell',
    chapters: [],
    lines: [],
    notes: {
      lead: 'An idea so far: the hour before a gale, told through one barometer.',
      body: 'Two takes of the halyards on the moorings are in. Neither is chosen as the episode’s audio yet.',
      mentions: ['The harbour office barometer'],
    },
    done: ['script'],
    plays: 0,
    takes: [
      ['Halyards, first go', 24],
      ['Halyards, wind up', 33],
    ],
    files: [],
  },
  {
    id: 'untitled',
    number: 12,
    title: 'Untitled postcard',
    summary: '',
    state: 'draft',
    seconds: 0,
    days: 30,
    guest: null,
    cover: null,
    chapters: [],
    lines: [],
    notes: null,
    done: [],
    plays: 0,
    takes: [],
    files: [],
  },
]
