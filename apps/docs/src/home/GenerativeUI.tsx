import {
  Button,
  Card,
  ChatMessage,
  ChatThread,
  Inline,
  PromptInput,
  Stack,
  StreamingText,
  Text,
} from '@polymorph/react-ui'
import {
  Badge as ScreenBadge,
  BarChart as ScreenBarChart,
  Button as ScreenButton,
  Card as ScreenCard,
  Checkbox as ScreenCheckbox,
  ChoiceCard as ScreenChoiceCard,
  DescriptionList as ScreenDescriptionList,
  FormField as ScreenFormField,
  Inline as ScreenInline,
  Input as ScreenInput,
  NumberInput as ScreenNumberInput,
  Select as ScreenSelect,
  Stack as ScreenStack,
  Text as ScreenText,
} from '@polymorph/react-ui/screen'
import {
  createScreenMembers,
  SelectiveScreenView,
  type ScreenAction,
} from '@polymorph/react/screen'
import { useCallback, useEffect, useRef, useState } from 'react'

import { ChatBox } from '../harness/ChatBox'

/**
 * A recorded conversation with a planning assistant whose replies are screens. Each reply is a
 * sentence and a screen document, and the document is drawn by `ScreenView`, the renderer a
 * product uses for a model's answer, while it streams in. The reader fills the form and picks a
 * venue, and each press comes back as an action that starts the next reply, as it would reach a
 * model. The replies are written here, because the site calls no model.
 */

const MEMBERS = createScreenMembers({
  Badge: ScreenBadge,
  BarChart: ScreenBarChart,
  Button: ScreenButton,
  Card: ScreenCard,
  Checkbox: ScreenCheckbox,
  ChoiceCard: ScreenChoiceCard,
  DescriptionList: ScreenDescriptionList,
  FormField: ScreenFormField,
  Inline: ScreenInline,
  Input: ScreenInput,
  NumberInput: ScreenNumberInput,
  Select: ScreenSelect,
  Stack: ScreenStack,
  Text: ScreenText,
})

const ASSISTANT = 'Planner'
const PERSON = 'You'
const FIRST_PROMPT = 'Plan a team offsite in Lisbon for 12 people in March'

const WEEKS = [
  { value: 'mar-9', label: 'Week of 9 March', dates: '9–13 March' },
  { value: 'mar-16', label: 'Week of 16 March', dates: '16–20 March' },
  { value: 'mar-23', label: 'Week of 23 March', dates: '23–27 March' },
] as const

const BUDGETS = [
  { value: 'lean', label: 'Lean' },
  { value: 'mid', label: 'Mid-range' },
  { value: 'premium', label: 'Premium' },
] as const

const VENUES = [
  {
    value: 'casa-do-rio',
    label: 'Casa do Rio',
    description: 'Riverside · 14 rooms · €310 each',
    price: 310,
  },
  {
    value: 'quinta-azul',
    label: 'Quinta Azul',
    description: 'Sintra hills · garden · €285 each',
    price: 285,
  },
  {
    value: 'lx-studio',
    label: 'LX Studio',
    description: 'Loft for 20 · hotel close by · €240 each',
    price: 240,
  },
] as const

/** An object a prop holds, such as an option, as the screen format writes it. */
function object(fields: object): object {
  return { $object: fields }
}

/** A document as a model writes it: the screen format, as text. */
function screen(name: string, purpose: string, inputs: object[], root: object): string {
  return JSON.stringify({ spec: 'polymorph-screen/1', name, purpose, inputs, root }, null, 1)
}

const DETAILS = screen(
  'OffsiteDetails',
  'Asks for what the venue search needs.',
  [{ name: 'onFind', type: '() => void' }],
  {
    component: 'Card',
    props: { title: 'Your offsite' },
    children: [
      {
        component: 'Stack',
        props: { gap: 4 },
        children: [
          {
            component: 'FormField',
            props: { label: 'City' },
            children: [{ component: 'Input', props: { name: 'city', defaultValue: 'Lisbon' } }],
          },
          {
            component: 'FormField',
            props: { label: 'People' },
            children: [
              {
                component: 'NumberInput',
                props: { name: 'people', defaultValue: 12, min: 2, max: 60 },
              },
            ],
          },
          {
            component: 'FormField',
            props: { label: 'When' },
            children: [
              {
                component: 'Select',
                props: {
                  name: 'week',
                  value: 'mar-16',
                  options: WEEKS.map(({ value, label }) => object({ value, label })),
                },
              },
            ],
          },
          {
            component: 'FormField',
            props: { label: 'Budget' },
            children: [
              {
                component: 'Select',
                props: {
                  name: 'budget',
                  value: 'mid',
                  options: BUDGETS.map((budget) => object(budget)),
                },
              },
            ],
          },
          {
            component: 'Checkbox',
            props: { name: 'flights', label: 'Include flights', defaultChecked: true },
          },
          {
            component: 'Inline',
            props: { justify: 'end' },
            children: [
              { component: 'Button', props: { label: 'Find venues', onClick: { $: 'onFind' } } },
            ],
          },
        ],
      },
    ],
  },
)

const CHOICES = screen(
  'Venues',
  'Offers the venues that fit, and holds the one picked.',
  [
    { name: 'onPick', type: '(value: string) => void' },
    { name: 'onHold', type: '() => void' },
  ],
  {
    component: 'Stack',
    props: { gap: 4 },
    children: [
      {
        component: 'Card',
        props: { title: 'Cost per person' },
        children: [
          {
            component: 'BarChart',
            props: {
              label: 'Cost per person at each venue, with flights',
              orientation: 'horizontal',
              mode: 'stacked',
              size: 'sm',
              data: VENUES.map(({ label, price }) =>
                object({ venue: label, stay: price, flights: 180 }),
              ),
              series: [
                object({ key: 'stay', label: 'Venue' }),
                object({ key: 'flights', label: 'Flights' }),
              ],
              x: object({ key: 'venue' }),
              y: object({
                label: 'Euros',
                format: object({ style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }),
              }),
            },
          },
        ],
      },
      {
        component: 'ChoiceCard',
        props: {
          label: 'Venues',
          mode: 'single',
          columns: 3,
          defaultValue: 'casa-do-rio',
          options: VENUES.map(({ value, label, description }) =>
            object({ value, label, description }),
          ),
          onChange: { $: 'onPick' },
        },
      },
      {
        component: 'Inline',
        props: { justify: 'end' },
        children: [
          { component: 'Button', props: { label: 'Hold this venue', onClick: { $: 'onHold' } } },
        ],
      },
    ],
  },
)

interface Brief {
  people: number
  dates: string
  flights: boolean
}

function held(venue: (typeof VENUES)[number], brief: Brief): string {
  const estimate = venue.price * brief.people + (brief.flights ? 180 * brief.people : 0)
  return screen('VenueHeld', 'Confirms the hold and what it covers.', [], {
    component: 'Card',
    props: { title: `${venue.label} is held` },
    children: [
      {
        component: 'Stack',
        props: { gap: 4 },
        children: [
          {
            component: 'Inline',
            children: [
              { component: 'Badge', props: { tone: 'success' }, children: ['Held for 48 hours'] },
            ],
          },
          {
            component: 'DescriptionList',
            props: {
              items: [
                object({ term: 'Dates', detail: brief.dates }),
                object({ term: 'People', detail: String(brief.people) }),
                object({
                  term: 'Estimate',
                  detail: `€${estimate.toLocaleString('en-GB')}${brief.flights ? ' with flights' : ''}`,
                }),
              ],
            },
          },
          {
            component: 'Text',
            props: { tone: 'secondary' },
            children: ['Nothing is paid until you confirm. Reply here to change anything.'],
          },
        ],
      },
    ],
  })
}

type Turn =
  | { id: number; role: 'user'; text: string }
  | { id: number; role: 'assistant'; prose: string; document?: string; shown: number }

/** How many characters of a reply arrive per tick, and how often. */
const CHUNK = 48
const TICK_MS = 30

function reducedMotion(): boolean {
  return (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function lengthOf(turn: Turn): number {
  return turn.role === 'assistant' ? turn.prose.length + (turn.document?.length ?? 0) : 0
}

function Reply({
  turn,
  onAction,
}: {
  turn: Extract<Turn, { role: 'assistant' }>
  onAction: (action: ScreenAction) => void
}) {
  const prose = turn.prose.slice(0, turn.shown)
  const proseDone = turn.shown >= turn.prose.length
  const documentShown = Math.max(0, turn.shown - turn.prose.length)
  const text = turn.document?.slice(0, documentShown) ?? ''
  return (
    <Stack gap={4}>
      <StreamingText streaming={!proseDone}>{prose}</StreamingText>
      {turn.document !== undefined && text !== '' ? (
        <SelectiveScreenView
          text={text}
          streaming={documentShown < turn.document.length}
          members={MEMBERS}
          onAction={onAction}
          onFault={(fault) => {
            if (import.meta.env.DEV) console.warn('generative UI demo:', fault.path, fault.message)
          }}
        />
      ) : null}
    </Stack>
  )
}

export function GenerativeUI() {
  const [turns, setTurns] = useState<Turn[]>([])
  const [draft, setDraft] = useState(FIRST_PROMPT)
  const brief = useRef<Brief>({ people: 12, dates: '16–20 March', flights: true })
  const pick = useRef<string>('casa-do-rio')
  const nextId = useRef(0)

  const streaming = turns.some((turn) => turn.role === 'assistant' && turn.shown < lengthOf(turn))

  // One tick moves the reply that is still arriving.
  useEffect(() => {
    if (!streaming) return
    const step = reducedMotion() ? Number.POSITIVE_INFINITY : CHUNK
    const timer = window.setInterval(() => {
      setTurns((current) =>
        current.map((turn) =>
          turn.role === 'assistant' && turn.shown < lengthOf(turn)
            ? { ...turn, shown: Math.min(lengthOf(turn), turn.shown + step) }
            : turn,
        ),
      )
    }, TICK_MS)
    return () => {
      window.clearInterval(timer)
    }
  }, [streaming])

  const say = useCallback((text: string, prose: string, document?: string) => {
    setTurns((current) => [
      ...current,
      { id: nextId.current++, role: 'user', text },
      {
        id: nextId.current++,
        role: 'assistant',
        prose,
        ...(document === undefined ? {} : { document }),
        shown: 0,
      },
    ])
  }, [])

  const finish = useCallback(() => {
    setTurns((current) =>
      current.map((turn) =>
        turn.role === 'assistant' ? { ...turn, shown: lengthOf(turn) } : turn,
      ),
    )
  }, [])

  const count = useRef(0)
  useEffect(() => {
    count.current = turns.length
  }, [turns.length])

  const send = useCallback(
    (text: string) => {
      setDraft('')
      if (count.current === 0) {
        say(text, 'Happy to. A few details first, then I’ll find venues that fit.', DETAILS)
      } else {
        say(
          text,
          'This is a demo to show you how agents can generate UI on the fly. Please click the buttons above, or start over.',
        )
      }
    },
    [say],
  )

  const onAction = useCallback(
    (action: ScreenAction) => {
      if (action.name === 'onFind') {
        const values = action.values as Record<string, unknown>
        const people = Number(values['people'] ?? 12) || 12
        const week = WEEKS.find((option) => option.value === values['week']) ?? WEEKS[1]
        const budget = BUDGETS.find((option) => option.value === values['budget']) ?? BUDGETS[1]
        const flights = values['flights'] !== false && values['flights'] !== 'false'
        brief.current = { people, dates: week.dates, flights }
        say(
          `${people} people, ${week.label.toLowerCase()}, ${budget.label.toLowerCase()} budget${flights ? ', with flights' : ''}.`,
          'Three venues fit. Here’s what each costs a person, flights included. Pick one and I’ll hold it while you decide.',
          CHOICES,
        )
      } else if (action.name === 'onPick') {
        const value = action.args[0]
        if (typeof value === 'string') pick.current = value
      } else if (action.name === 'onHold') {
        const venue = VENUES.find((option) => option.value === pick.current) ?? VENUES[0]
        say(`Hold ${venue.label}.`, 'Done.', held(venue, brief.current))
      }
    },
    [say],
  )

  const startOver = () => {
    setTurns([])
    setDraft(FIRST_PROMPT)
    pick.current = 'casa-do-rio'
  }

  // The conversation starts by itself the first time a reader reaches it.
  const started = useRef(false)
  const onSeen = () => {
    if (started.current) return
    started.current = true
    window.setTimeout(() => {
      if (count.current === 0) send(FIRST_PROMPT)
    }, 900)
  }

  return (
    <Stack gap={3}>
      <Card>
        <ChatBox
          onSeen={onSeen}
          thread={
            <ChatThread label="A conversation with a planning assistant" streaming={streaming}>
              {turns.map((turn) =>
                turn.role === 'user' ? (
                  <ChatMessage key={turn.id} role="user" author={PERSON}>
                    <Text>{turn.text}</Text>
                  </ChatMessage>
                ) : (
                  <ChatMessage key={turn.id} role="assistant" author={ASSISTANT}>
                    <Reply turn={turn} onAction={onAction} />
                  </ChatMessage>
                ),
              )}
            </ChatThread>
          }
          composer={
            <PromptInput
              label="Message"
              placeholder="Ask the planner"
              value={draft}
              onChange={setDraft}
              onSubmit={send}
              streaming={streaming}
              onStop={finish}
            />
          }
        />
      </Card>
      <Inline justify="end">
        <Button variant="ghost" tone="neutral" label="Start over" onClick={startOver} />
      </Inline>
    </Stack>
  )
}
