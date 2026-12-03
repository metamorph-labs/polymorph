import {
  addDays,
  addMonths,
  daysBetween,
  instantOf,
  monthDays,
  monthOf,
  weekdayOf,
} from '../logic/time'
import type {
  Appointment,
  AppointmentStatus,
  CancelReason,
  Clinic,
  Consent,
  Data,
  DayPart,
  Patient,
  Service,
  ServiceGroup,
  Shift,
  Staff,
  WaitlistEntry,
} from './types'

/**
 * The seeded clinics, built against a day and a minute of it. The same day and minute always
 * build the same data, because every choice comes from one seeded generator.
 */

/** A small deterministic generator: the same seed gives the same run of numbers. */
function generator(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = state
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

const h = (hour: number, minute = 0) => hour * 60 + minute

const CLINICS: Clinic[] = [
  {
    id: 'harbour',
    name: 'Harbour Street',
    address: '14 Harbour Street, Lindenbury LR1 4QD',
    phone: '+441632960114',
    hours: [
      null,
      { open: h(8), close: h(18, 30) },
      { open: h(8), close: h(18, 30) },
      { open: h(8), close: h(18, 30) },
      { open: h(8), close: h(18, 30) },
      { open: h(8), close: h(18, 30) },
      { open: h(9), close: h(13) },
    ],
    rooms: [
      { id: 'harbour-1', name: 'Room 1' },
      { id: 'harbour-2', name: 'Room 2' },
      { id: 'harbour-3', name: 'Room 3' },
      { id: 'harbour-treatment', name: 'Treatment room' },
      { id: 'harbour-studio', name: 'Physio studio' },
    ],
  },
  {
    id: 'mill',
    name: 'Mill Lane',
    address: '2 Mill Lane, Lindenbury LR3 8TB',
    phone: '+441632960127',
    hours: [
      null,
      { open: h(8, 30), close: h(17, 30) },
      { open: h(8, 30), close: h(17, 30) },
      { open: h(8, 30), close: h(17, 30) },
      { open: h(8, 30), close: h(17, 30) },
      { open: h(8, 30), close: h(16) },
      null,
    ],
    rooms: [
      { id: 'mill-1', name: 'Consulting 1' },
      { id: 'mill-2', name: 'Consulting 2' },
      { id: 'mill-nurse', name: 'Nurse room' },
      { id: 'mill-gym', name: 'Rehab gym' },
    ],
  },
  {
    id: 'northgate',
    name: 'Northgate',
    address: '61 Northgate, Lindenbury LR2 9HN',
    phone: '+441632960139',
    hours: [
      { open: h(10), close: h(14) },
      { open: h(9), close: h(19) },
      { open: h(9), close: h(20) },
      { open: h(9), close: h(19) },
      { open: h(9), close: h(20) },
      { open: h(9), close: h(19) },
      { open: h(9), close: h(14) },
    ],
    rooms: [
      { id: 'northgate-a', name: 'Room A' },
      { id: 'northgate-b', name: 'Room B' },
      { id: 'northgate-c', name: 'Room C' },
    ],
  },
]

const SERVICES: Service[] = [
  { id: 'gp', name: 'GP consultation', group: 'general', minutes: 15, price: 4500 },
  { id: 'gp-long', name: 'Extended consultation', group: 'general', minutes: 30, price: 8000 },
  { id: 'gp-phone', name: 'Telephone review', group: 'general', minutes: 10, price: 2500 },
  { id: 'meds', name: 'Medication review', group: 'general', minutes: 20, price: 4000 },
  { id: 'bloods', name: 'Blood test', group: 'nursing', minutes: 10, price: 2000 },
  { id: 'vaccine', name: 'Vaccination', group: 'nursing', minutes: 10, price: 3000 },
  { id: 'dressing', name: 'Wound dressing', group: 'nursing', minutes: 20, price: 3500 },
  { id: 'health-check', name: 'Health check', group: 'nursing', minutes: 30, price: 6000 },
  { id: 'physio-new', name: 'Physio assessment', group: 'physio', minutes: 45, price: 7000 },
  { id: 'physio', name: 'Physio follow-up', group: 'physio', minutes: 30, price: 5000 },
  { id: 'massage', name: 'Sports massage', group: 'physio', minutes: 45, price: 5500 },
  { id: 'counselling', name: 'Counselling session', group: 'wellbeing', minutes: 50, price: 6500 },
  { id: 'dietitian', name: 'Dietitian consultation', group: 'wellbeing', minutes: 40, price: 6000 },
  { id: 'wellbeing', name: 'Wellbeing review', group: 'wellbeing', minutes: 30, price: 4500 },
]

const STAFF: Staff[] = [
  {
    id: 'priya',
    name: 'Priya Raman',
    role: 'receptionist',
    title: 'Receptionist',
    clinicIds: ['harbour'],
    groups: [],
    hours: 37,
  },
  {
    id: 'tomas',
    name: 'Dr Tomas Adeyemi',
    role: 'practitioner',
    title: 'GP',
    clinicIds: ['harbour', 'mill'],
    groups: ['general'],
    hours: 38,
  },
  {
    id: 'helen',
    name: 'Helen Marsh',
    role: 'manager',
    title: 'Practice manager',
    clinicIds: ['harbour', 'mill', 'northgate'],
    groups: [],
    hours: 40,
  },
  {
    id: 'ingrid',
    name: 'Dr Ingrid Solberg',
    role: 'practitioner',
    title: 'GP',
    clinicIds: ['harbour'],
    groups: ['general'],
    hours: 36,
  },
  {
    id: 'samir',
    name: 'Dr Samir Haddad',
    role: 'practitioner',
    title: 'GP',
    clinicIds: ['northgate', 'mill'],
    groups: ['general'],
    hours: 36,
  },
  {
    id: 'maeve',
    name: 'Maeve Donnelly',
    role: 'practitioner',
    title: 'Practice nurse',
    clinicIds: ['harbour'],
    groups: ['nursing'],
    hours: 32,
  },
  {
    id: 'kofi',
    name: 'Kofi Mensah',
    role: 'practitioner',
    title: 'Practice nurse',
    clinicIds: ['mill', 'northgate'],
    groups: ['nursing'],
    hours: 38,
  },
  {
    id: 'lucia',
    name: 'Lucia Ferrante',
    role: 'practitioner',
    title: 'Physiotherapist',
    clinicIds: ['harbour', 'northgate'],
    groups: ['physio'],
    hours: 32,
  },
  {
    id: 'ben',
    name: 'Ben Okonjo',
    role: 'practitioner',
    title: 'Physiotherapist',
    clinicIds: ['mill'],
    groups: ['physio'],
    hours: 24,
  },
  {
    id: 'anneli',
    name: 'Anneli Virtanen',
    role: 'practitioner',
    title: 'Counsellor',
    clinicIds: ['harbour', 'mill'],
    groups: ['wellbeing'],
    hours: 24,
  },
  {
    id: 'ravi',
    name: 'Ravi Chandran',
    role: 'practitioner',
    title: 'Dietitian',
    clinicIds: ['northgate'],
    groups: ['wellbeing'],
    hours: 20,
  },
  {
    id: 'owen',
    name: 'Owen Castell',
    role: 'receptionist',
    title: 'Receptionist',
    clinicIds: ['mill', 'northgate'],
    groups: [],
    hours: 37,
  },
]

type Pattern = Partial<Record<number, [clinicId: string, start: number, end: number]>>

/** Each person's usual week: weekday (Sunday is 0) to the clinic and the hours they work there. */
const WEEKS: Record<string, Pattern> = {
  priya: {
    1: ['harbour', h(8), h(16, 30)],
    2: ['harbour', h(8), h(16, 30)],
    3: ['harbour', h(8), h(16, 30)],
    4: ['harbour', h(8), h(16, 30)],
    5: ['harbour', h(10), h(18, 30)],
  },
  owen: {
    1: ['mill', h(8, 30), h(17, 30)],
    2: ['northgate', h(9), h(17)],
    3: ['mill', h(8, 30), h(17, 30)],
    4: ['northgate', h(12), h(20)],
    6: ['northgate', h(9), h(14)],
  },
  helen: {
    1: ['harbour', h(9), h(17)],
    2: ['mill', h(9), h(17)],
    3: ['harbour', h(9), h(17)],
    4: ['harbour', h(9), h(17)],
    5: ['northgate', h(9), h(17)],
  },
  tomas: {
    1: ['harbour', h(8), h(16)],
    2: ['harbour', h(8), h(16)],
    3: ['mill', h(8, 30), h(17, 30)],
    4: ['harbour', h(8), h(18)],
    5: ['mill', h(8, 30), h(16)],
  },
  ingrid: {
    1: ['harbour', h(10, 30), h(18, 30)],
    2: ['harbour', h(10, 30), h(18, 30)],
    3: ['harbour', h(8), h(16)],
    4: ['harbour', h(8), h(14)],
    5: ['harbour', h(8), h(16)],
    6: ['harbour', h(9), h(13)],
  },
  samir: {
    0: ['northgate', h(10), h(14)],
    1: ['northgate', h(9), h(17)],
    2: ['mill', h(8, 30), h(17, 30)],
    3: ['northgate', h(11), h(19)],
    4: ['northgate', h(12), h(20)],
  },
  maeve: {
    1: ['harbour', h(8), h(15)],
    2: ['harbour', h(8), h(15)],
    3: ['harbour', h(8), h(15)],
    4: ['harbour', h(8), h(15)],
    6: ['harbour', h(9), h(13)],
  },
  kofi: {
    1: ['mill', h(8, 30), h(17, 30)],
    2: ['northgate', h(12), h(20)],
    4: ['mill', h(8, 30), h(17, 30)],
    5: ['northgate', h(9), h(17)],
    6: ['northgate', h(9), h(14)],
  },
  lucia: {
    1: ['harbour', h(9), h(17)],
    3: ['harbour', h(9), h(17)],
    4: ['northgate', h(9), h(17)],
    5: ['harbour', h(9), h(17)],
  },
  ben: { 1: ['mill', h(9), h(17)], 3: ['mill', h(9), h(17)], 4: ['mill', h(9), h(17)] },
  anneli: {
    2: ['harbour', h(9), h(17)],
    3: ['mill', h(9), h(17)],
    4: ['harbour', h(9), h(17)],
  },
  ravi: {
    0: ['northgate', h(10), h(14)],
    2: ['northgate', h(10), h(18)],
    5: ['northgate', h(9), h(17)],
  },
}

/** Leave, as days from today: the person, the first day and how many days. */
const LEAVE: readonly [staffId: string, from: number, days: number][] = [
  ['maeve', -23, 2],
  ['ben', -11, 1],
  ['lucia', 5, 3],
  ['anneli', 12, 1],
  ['tomas', 25, 5],
  ['samir', 39, 4],
  ['kofi', -37, 3],
]

const FIRST_NAMES = [
  'Amara',
  'Noah',
  'Isla',
  'Mateo',
  'Freya',
  'Kwame',
  'Elin',
  'Rohan',
  'Nadia',
  'Callum',
  'Yuki',
  'Sofia',
  'Idris',
  'Greta',
  'Hamza',
  'Orla',
  'Luca',
  'Zainab',
  'Finn',
  'Mei',
  'Jonas',
  'Aoife',
  'Darius',
  'Leila',
  'Oscar',
  'Tamsin',
  'Emeka',
  'Ruth',
  'Pablo',
  'Niamh',
  'Arjun',
  'Hattie',
  'Ivo',
  'Esme',
  'Tariq',
  'Beatrix',
  'Soren',
  'Lin',
  'Marcus',
  'Edie',
  'Babajide',
  'Clara',
  'Stefan',
  'Winnie',
  'Anwar',
  'Joan',
  'Dylan',
  'Maud',
  'Reuben',
  'Saoirse',
  'Hugo',
  'Ottilie',
  'Nikhil',
  'Agnes',
  'Caleb',
  'Thea',
]

const LAST_NAMES = [
  'Okafor',
  'Whitlock',
  'Brennan',
  'Sandhu',
  'Marchetti',
  'Lindqvist',
  'Ashby',
  'Nakamura',
  'Petrov',
  'Hollis',
  'Abara',
  'Greaves',
  'Farrow',
  'Iqbal',
  'Thorne',
  'Castellanos',
  'Wynne',
  'Baptiste',
  'Kessler',
  'Mwangi',
  'Rowntree',
  'Dalgaard',
  'Pemberton',
  'Osei',
  'Vance',
  'Halloran',
  'Szabo',
  'Quigley',
  'Tanaka',
  'Merriweather',
  'Bose',
  'Carrow',
  'Elwood',
  'Fenwick',
  'Gallo',
  'Hartigan',
  'Ilves',
  'Jarrah',
  'Kowalczyk',
  'Lachance',
  'Moffat',
  'Nwosu',
  'Oyelaran',
  'Prentice',
  'Rahimi',
  'Skelton',
  'Tindall',
  'Underhill',
  'Varga',
  'Westbrook',
  'Yardley',
  'Zielinski',
  'Ambrose',
  'Birch',
  'Colby',
  'Dunmore',
  'Easton',
  'Flint',
]

const STREETS = [
  'Alder Close',
  'Brook Road',
  'Chandlers Row',
  'Dovecote Lane',
  'Elm Terrace',
  'Foundry Street',
  'Glebe Road',
  'Hawthorn Way',
  'Ivy Court',
  'Kiln Lane',
  'Larch Avenue',
  'Mariners Walk',
  'Orchard Rise',
  'Quay Street',
  'Ropewalk',
  'Saltmarsh Road',
  'Tannery Yard',
  'Weavers Row',
]

export const CONDITIONS = [
  'Asthma',
  'Diabetes',
  'High blood pressure',
  'Heart condition',
  'Epilepsy',
  'Arthritis',
  'Thyroid condition',
  'Anxiety or depression',
  'Migraine',
  'Chronic back pain',
] as const

const MEDICATIONS = [
  'Salbutamol',
  'Metformin',
  'Ramipril',
  'Atorvastatin',
  'Levothyroxine',
  'Sertraline',
  'Omeprazole',
  'Amlodipine',
  'Naproxen',
  'Vitamin D',
]

const ALLERGIES = ['Penicillin', 'Latex', 'Ibuprofen', 'Peanuts', 'Elastoplast', 'Codeine']
const RELATIONS = ['Partner', 'Mother', 'Father', 'Daughter', 'Son', 'Sister', 'Brother', 'Friend']

const NOTES = [
  'Prefers morning appointments before work.',
  'Uses the step-free entrance. Allow a few extra minutes.',
  'Asked for a call rather than a text for reminders.',
  'Brings a carer to appointments. Happy for them to sit in.',
  'Hard of hearing in the left ear. Speak from the right side.',
  'Nervous about blood tests. Offer to lie down.',
  'Often runs ten minutes late from the school run.',
  'Requested a female practitioner where possible.',
  'Interpreter booked for longer consultations (Polish).',
  'Moved house in the autumn. Address confirmed at the desk.',
  'Paid the outstanding balance at the last visit.',
  'Would like results posted, not emailed.',
]

const VISIT_NOTES = [
  '',
  '',
  '',
  '',
  'Follow-up from last month.',
  'Bring the current medication list.',
  'Fasting bloods: nothing to eat from midnight.',
  'Patient asked for the first slot of the day.',
  'Needs a fit note.',
  'Results to discuss.',
  'Second session of six.',
  'Referred by the nurse.',
]

const pad = (value: number, width: number) => String(value).padStart(width, '0')

function pick<Item>(random: () => number, items: readonly Item[]): Item {
  return items[Math.floor(random() * items.length)] as Item
}

function some<Item>(random: () => number, items: readonly Item[], chance: number): Item[] {
  return items.filter(() => random() < chance)
}

function buildPatients(today: string, random: () => number): Patient[] {
  const seen = new Set<string>()
  const patients: Patient[] = []
  while (patients.length < 320) {
    const first = pick(random, FIRST_NAMES)
    const last = pick(random, LAST_NAMES)
    const name = `${first} ${last}`
    if (seen.has(name)) continue
    seen.add(name)
    const index = patients.length
    const age = Math.floor(random() * random() * 60 + random() * 34)
    const dob = addDays(today, -(age * 365 + Math.floor(random() * 364) + 40))
    const adult = age >= 18
    const conditions = some(random, CONDITIONS, age > 50 ? 0.16 : 0.05)
    const consents: Consent[] = [
      'privacy',
      'treatment',
      ...some(random, ['reminders', 'sharing', 'research'] as const, 0.6),
    ]
    const noteCount = random() < 0.28 ? 1 + Math.floor(random() * 3) : 0
    const registered = addDays(today, -Math.floor(random() * 1400 + 20))
    patients.push({
      id: `p-${pad(index + 1, 4)}`,
      first,
      last,
      preferred: random() < 0.12 ? first.slice(0, 3) : '',
      dob,
      sex: random() < 0.5 ? 'female' : random() < 0.94 ? 'male' : 'unsaid',
      phone: `+447700900${pad(Math.floor(random() * 1000), 3)}`,
      email: random() < 0.86 ? `${first.toLowerCase()}.${last.toLowerCase()}@example.org` : '',
      address: `${1 + Math.floor(random() * 88)} ${pick(random, STREETS)}, Lindenbury`,
      postcode: `LR${1 + Math.floor(random() * 6)} ${1 + Math.floor(random() * 9)}${pick(random, ['AB', 'DN', 'HQ', 'JT', 'PX', 'RW'])}`,
      emergencyName: `${pick(random, FIRST_NAMES)} ${random() < 0.6 ? last : pick(random, LAST_NAMES)}`,
      emergencyRelation: adult ? pick(random, RELATIONS) : pick(random, ['Mother', 'Father']),
      emergencyPhone: `+447700900${pad(Math.floor(random() * 1000), 3)}`,
      conditions,
      allergies: random() < 0.14 ? pick(random, ALLERGIES) : '',
      medications: conditions.length === 0 ? [] : some(random, MEDICATIONS, 0.22),
      smoking: random() < 0.72 ? 'never' : random() < 0.6 ? 'former' : 'current',
      consents,
      clinicId: pick(random, ['harbour', 'harbour', 'mill', 'northgate']),
      registered,
      notes: Array.from({ length: noteCount }, (_, note) => {
        const day = addDays(today, -Math.floor(random() * 200 + 2))
        return {
          id: `n-${index}-${note}`,
          at: new Date(instantOf(day, h(9) + Math.floor(random() * 480))).toISOString(),
          authorId: pick(random, ['priya', 'owen', 'helen', 'maeve']),
          text: pick(random, NOTES),
        }
      }).sort((a, b) => (a.at < b.at ? 1 : -1)),
    })
  }
  // One record fails its first load, so the error state has a way in.
  const flaky = patients[11]
  if (flaky !== undefined) flaky.flaky = true
  return patients
}

function buildShifts(today: string): Shift[] {
  const shifts: Shift[] = []
  const thisMonth = monthOf(today)
  const leave = new Map<string, true>()
  for (const [staffId, from, days] of LEAVE) {
    for (let offset = 0; offset < days; offset += 1) {
      leave.set(`${staffId}:${addDays(today, from + offset)}`, true)
    }
  }
  for (let offset = -2; offset <= 2; offset += 1) {
    const month = addMonths(thisMonth, offset)
    // The furthest month is still being planned: it is a draft.
    const state = offset === 2 ? 'draft' : 'published'
    for (const day of monthDays(month)) {
      for (const person of STAFF) {
        const usual = WEEKS[person.id]?.[weekdayOf(day)]
        if (usual === undefined) continue
        const [clinicId, start, end] = usual
        const onLeave = leave.has(`${person.id}:${day}`)
        shifts.push({
          id: `s-${person.id}-${day}`,
          staffId: person.id,
          clinicId,
          day,
          start,
          end,
          kind: onLeave ? 'leave' : 'shift',
          state,
        })
      }
    }
  }
  return shifts
}

const ROOM_HINT: Record<ServiceGroup, RegExp> = {
  general: /Room|Consulting/,
  nursing: /Treatment|Nurse/,
  physio: /Physio|gym/,
  wellbeing: /Room 3|Consulting 2|Room C/,
}

/** The room each practitioner uses on a day at a clinic: the kind they need first, then any free. */
function roomsFor(shifts: readonly Shift[]): Map<string, string> {
  const rooms = new Map<string, string>()
  const taken = new Map<string, Set<string>>()
  for (const shift of shifts) {
    if (shift.kind !== 'shift') continue
    const person = STAFF.find((entry) => entry.id === shift.staffId)
    const clinic = CLINICS.find((entry) => entry.id === shift.clinicId)
    const group = person?.groups[0]
    if (person === undefined || clinic === undefined || group === undefined) continue
    const key = `${shift.clinicId}:${shift.day}`
    const used = taken.get(key) ?? new Set<string>()
    taken.set(key, used)
    const free = clinic.rooms.filter((room) => !used.has(room.id))
    const room =
      free.find((entry) => ROOM_HINT[group].test(entry.name)) ?? free[0] ?? clinic.rooms[0]
    if (room === undefined) continue
    used.add(room.id)
    rooms.set(shift.id, room.id)
  }
  return rooms
}

function fillChance(distance: number): number {
  if (distance < 0) return 0.82
  if (distance === 0) return 0.9
  if (distance <= 3) return 0.74
  if (distance <= 7) return 0.58
  if (distance <= 14) return 0.4
  if (distance <= 30) return 0.22
  return 0.08
}

function buildAppointments(
  today: string,
  nowMinute: number,
  shifts: readonly Shift[],
  patients: readonly Patient[],
  random: () => number,
): Appointment[] {
  const appointments: Appointment[] = []
  const rooms = roomsFor(shifts)
  const from = addDays(today, -61)
  const until = addDays(today, 61)
  const busyPatients = new Set<string>()
  // A few patients miss far more visits than the rest, so the manager's table has something to say.
  const unreliable = new Set(
    patients.filter((_, index) => index % 37 === 5).map((entry) => entry.id),
  )
  const byClinic = new Map<string, Patient[]>()
  for (const patient of patients) {
    byClinic.set(patient.clinicId, [...(byClinic.get(patient.clinicId) ?? []), patient])
  }
  let count = 0

  for (const shift of shifts) {
    if (shift.kind !== 'shift' || shift.state !== 'published') continue
    if (shift.day < from || shift.day > until) continue
    const person = STAFF.find((entry) => entry.id === shift.staffId)
    const roomId = rooms.get(shift.id)
    if (person === undefined || roomId === undefined || person.groups.length === 0) continue
    const offered = SERVICES.filter((service) => person.groups.includes(service.group))
    const distance = daysBetween(today, shift.day)
    const chance = fillChance(distance)
    const lunch = shift.end - shift.start > 360 ? h(12, 30) : -1
    let minute = shift.start

    while (minute < shift.end) {
      if (lunch !== -1 && minute >= lunch && minute < lunch + 45) {
        minute = lunch + 45
        continue
      }
      const service = pick(random, offered)
      const end = minute + service.minutes
      const intoLunch = lunch !== -1 && minute < lunch && end > lunch
      if (end > shift.end || intoLunch) {
        minute += 5
        continue
      }
      if (random() > chance) {
        minute += 15
        continue
      }
      const local = byClinic.get(shift.clinicId) ?? patients
      let patient = pick(random, random() < 0.75 ? local : patients)
      for (let tries = 0; tries < 6 && busyPatients.has(`${patient.id}:${shift.day}`); tries += 1) {
        patient = pick(random, patients)
      }
      busyPatients.add(`${patient.id}:${shift.day}`)

      let status: AppointmentStatus = 'booked'
      const roll = random()
      const missChance = unreliable.has(patient.id) ? 0.42 : 0.045
      if (distance < 0) {
        status =
          roll < missChance ? 'no-show' : roll < missChance + 0.07 ? 'cancelled' : 'completed'
      } else if (distance === 0) {
        if (end <= nowMinute) status = roll < missChance ? 'no-show' : 'completed'
        else if (minute <= nowMinute) status = 'arrived'
        else if (minute - nowMinute <= 25) status = roll < 0.55 ? 'arrived' : 'booked'
        else status = roll < 0.03 ? 'cancelled' : 'booked'
      } else {
        status = roll < 0.04 ? 'cancelled' : 'booked'
      }

      const bookedDay = addDays(shift.day, -(1 + Math.floor(random() * 18)))
      const bookedAt = new Date(
        instantOf(bookedDay, h(9) + Math.floor(random() * 480)),
      ).toISOString()
      const desk = shift.clinicId === 'harbour' ? 'priya' : 'owen'
      const history: Appointment['history'] = [{ at: bookedAt, actorId: desk, kind: 'booked' }]
      const startAt = new Date(instantOf(shift.day, minute)).toISOString()
      if (status === 'arrived' || status === 'completed') {
        history.push({
          at: new Date(instantOf(shift.day, Math.max(0, minute - 6))).toISOString(),
          actorId: desk,
          kind: 'arrived',
        })
      }
      if (status === 'completed') {
        history.push({
          at: new Date(instantOf(shift.day, end)).toISOString(),
          actorId: person.id,
          kind: 'completed',
        })
      }
      if (status === 'no-show') history.push({ at: startAt, actorId: desk, kind: 'no-show' })
      let cancelReason: CancelReason | undefined
      if (status === 'cancelled') {
        cancelReason = pick(random, ['patient', 'patient', 'unwell', 'clinic', 'other'] as const)
        const cancelDay = addDays(shift.day, -Math.floor(random() * 3))
        history.push({
          at: new Date(instantOf(cancelDay, h(8, 30) + Math.floor(random() * 60))).toISOString(),
          actorId: desk,
          kind: 'cancelled',
        })
      }

      count += 1
      appointments.push({
        id: `a-${count.toString(36)}`,
        patientId: patient.id,
        staffId: person.id,
        clinicId: shift.clinicId,
        roomId,
        serviceId: service.id,
        day: shift.day,
        start: minute,
        minutes: service.minutes,
        status,
        ...(cancelReason === undefined ? {} : { cancelReason }),
        note: pick(random, VISIT_NOTES),
        reminder: patient.consents.includes('reminders'),
        history,
      })
      // A cancelled visit gave its time back, so the next one may take it.
      if (status !== 'cancelled') {
        busyPatients.add(`${patient.id}:${shift.day}`)
        minute = end
      } else {
        busyPatients.delete(`${patient.id}:${shift.day}`)
      }
    }
  }
  return appointments
}

function buildWaitlist(today: string, patients: readonly Patient[]): WaitlistEntry[] {
  const wants: readonly [
    patient: number,
    clinicId: string,
    serviceId: string,
    staffId: string | null,
    parts: DayPart[],
    note: string,
    daysAgo: number,
  ][] = [
    [
      3,
      'harbour',
      'physio',
      'lucia',
      ['morning'],
      'Knee is flaring up again. Any morning this week.',
      2,
    ],
    [
      17,
      'harbour',
      'gp',
      null,
      ['morning', 'afternoon'],
      'Would like to be seen before the weekend.',
      1,
    ],
    [
      42,
      'harbour',
      'counselling',
      'anneli',
      ['afternoon'],
      'Can do Tuesdays and Thursdays after 2.',
      6,
    ],
    [
      58,
      'mill',
      'physio-new',
      'ben',
      ['morning', 'afternoon'],
      'Shoulder, referred by Dr Adeyemi.',
      4,
    ],
    [77, 'northgate', 'dietitian', null, ['evening'], 'Works days. Evenings or Sunday only.', 9],
    [
      101,
      'harbour',
      'health-check',
      'maeve',
      ['morning'],
      'Needs the check before a new job starts.',
      3,
    ],
    [133, 'mill', 'gp-long', 'tomas', ['afternoon'], 'Asked for Dr Adeyemi by name.', 5],
    [164, 'northgate', 'bloods', null, ['morning'], 'Fasting test, so as early as possible.', 1],
  ]
  return wants.flatMap(([index, clinicId, serviceId, staffId, parts, note, daysAgo]) => {
    const patient = patients[index]
    if (patient === undefined) return []
    return [
      {
        id: `w-${index}`,
        patientId: patient.id,
        clinicId,
        serviceId,
        staffId,
        parts,
        note,
        added: addDays(today, -daysAgo),
      },
    ]
  })
}

/** The seeded world on a day, with the day's visits marked as they stand at a minute of it. */
export function buildData(today: string, nowMinute: number): Data {
  const random = generator(20261203)
  const patients = buildPatients(today, random)
  const shifts = buildShifts(today)
  const appointments = buildAppointments(today, nowMinute, shifts, patients, random)
  return {
    today,
    minute: nowMinute,
    clinics: CLINICS,
    services: SERVICES,
    staff: STAFF,
    patients,
    appointments,
    shifts,
    waitlist: buildWaitlist(today, patients),
  }
}
