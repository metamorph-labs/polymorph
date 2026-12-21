/**
 * What Studio's page cannot do yet that the starter project needs: the rebuild law's one table of
 * known gaps (`rebuild.fixture.tsx`). The law rebuilds each starter screen through the page, once
 * with the pointer and once with the keys alone, and a step the page cannot take is made for it by
 * a stand-in, named here, so the rest of the screen is still built and compared. The law fails on a
 * gap this table does not name for that screen and run, and on an entry that no step meets, so the
 * table says exactly what is missing and shrinks as the page grows.
 *
 * Each entry says what a designer cannot do and why, in their words, and the screens (by the
 * starter's file name) and runs it is met on.
 */

export type Run = 'mouse' | 'keys'

export interface KnownGap {
  /** What a designer cannot do on the page. */
  what: string
  /** Why not, in a designer's words. */
  why: string
  /** The screens it is met on, by file name, and the runs on each. */
  on: Readonly<Record<string, readonly Run[]>>
}

const BOTH: readonly Run[] = ['mouse', 'keys']

export const KNOWN_GAPS = {
  'screen-data': {
    what: 'Give a screen its own data and actions',
    why: 'Studio has no place to add a piece of data with its type, such as the email a field shows, or an action a control runs, such as signing in. A screen gets data only as samples when a member needs it.',
    on: {
      'sign-in': BOTH,
      onboarding: BOTH,
      settings: BOTH,
      ticket: BOTH,
      inbox: BOTH,
      overview: BOTH,
      billing: BOTH,
      issue: BOTH,
      accounts: BOTH,
      assistant: BOTH,
    },
  },
  bind: {
    what: 'Show the screen’s data in a prop, or run one of its actions',
    why: 'The inspector shows a prop bound to the screen’s data but cannot bind one: a field’s value cannot be set to the email the screen holds, and a form’s submit cannot be set to its sign-in action.',
    on: {
      'sign-in': BOTH,
      onboarding: BOTH,
      settings: BOTH,
      ticket: BOTH,
      inbox: BOTH,
      overview: BOTH,
      billing: BOTH,
      issue: BOTH,
      accounts: BOTH,
      assistant: BOTH,
    },
  },
  'words-in-place': {
    what: 'Write words in a place that holds elements',
    why: 'A place such as a sign-in card’s description takes words or elements. The inspector lists it as a place for elements and offers no field for words.',
    on: { 'sign-in': BOTH },
  },
  'default-written': {
    what: 'Write a prop’s default out',
    why: 'Choosing a prop’s default in the inspector takes the prop off, since the member draws the same either way. The starter writes a few defaults out, such as a confirm dialog’s danger tone, which Studio would leave off.',
    on: { billing: BOTH, issue: BOTH },
  },
  'no-control': {
    what: 'Set a prop the inspector has no control for',
    why: 'The inspector offers a control for the props a member lists. A density scope lists none, so the element it draws as, such as a section, cannot be chosen.',
    on: { inbox: BOTH },
  },
  'object-with-elements': {
    what: 'Fill a prop that holds a group of fields with elements in it',
    why: 'A top bar’s trailing button or an empty state’s action sits in a group of fields. The layers show the elements inside, but nothing can be put there.',
    on: {
      onboarding: BOTH,
      inbox: BOTH,
      overview: BOTH,
      billing: BOTH,
      issue: BOTH,
      accounts: BOTH,
      assistant: BOTH,
    },
  },
  'structured-data': {
    what: 'Give an element data of its own, such as a chart’s series',
    why: 'The Data section edits data an element holds itself only once it holds some. A new chart’s series come as sample data the screen holds, and nothing turns them into the chart’s own.',
    on: { overview: BOTH, issue: BOTH },
  },
  'text-beside-elements': {
    what: 'Write words beside elements in one place',
    why: 'A place such as a card’s footer can hold words and a link side by side. Insert puts in members only, and the Text field writes an element’s own words.',
    on: { 'sign-in': BOTH },
  },
  repeat: {
    what: 'Repeat an element for each item of a list',
    why: 'Studio shows an element drawn for each item of the screen’s data, but has no way to make one.',
    on: { ticket: BOTH, billing: BOTH, accounts: BOTH, assistant: BOTH },
  },
  choose: {
    what: 'Show one element or another by the screen’s data',
    why: 'Studio shows elements chosen by a value of the screen’s data, but has no way to make the choice.',
    on: { ticket: BOTH },
  },
  'data-nothing': {
    what: 'Give a piece of a state’s data no value on purpose',
    why: 'A field left empty in a state’s data takes the sample again. There is no way to say a value is empty on purpose, such as no density chosen yet or no one assigned.',
    on: { settings: BOTH, ticket: BOTH },
  },
  'data-cell': {
    what: 'Type a value inside a row that holds a list or a group of fields',
    why: 'The rows editor shows such a cell as a count, such as “2 items”, and has no way into it, such as the change a stat shows under its number.',
    on: { overview: BOTH, accounts: BOTH },
  },
  'data-column': {
    what: 'Fill a column of rows whose type Studio cannot read',
    why: 'The rows editor adds a column from the fields the rows’ type names. Rows of a type Studio cannot read show only the columns they already hold.',
    on: {},
  },
  'data-take-out': {
    what: 'Take a piece of data out of one state',
    why: 'A state’s editor empties a value but cannot take it out of the state, so the state keeps a value the screen does not need there.',
    on: {},
  },
  'data-editor': {
    what: 'Type a value in the editor Studio gives it',
    why: 'Studio’s editor for this value does not take what the screen holds.',
    on: {},
  },
  'sample-data-left': {
    what: 'Take out sample data the screen no longer shows',
    why: 'A member that needs data brings a sample of its own. Once the member shows the screen’s own data, the sample stays, and Studio has no way to take it out.',
    on: {
      onboarding: BOTH,
      settings: BOTH,
      ticket: BOTH,
      inbox: BOTH,
      overview: BOTH,
      billing: BOTH,
      issue: BOTH,
      accounts: BOTH,
      assistant: BOTH,
    },
  },
} as const satisfies Record<string, KnownGap>

export type GapId = keyof typeof KNOWN_GAPS
