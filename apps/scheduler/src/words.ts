import type {
  AppointmentStatus,
  CancelReason,
  Consent,
  DayPart,
  Role,
  ServiceGroup,
  Sex,
  Smoking,
} from './data/types'

/**
 * Every word a person reads in Linden Desk, in one place. A screen binds these and writes none of
 * its own, so the product's voice is edited here.
 */

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

const product = {
  name: 'Linden Desk',
  group: 'Linden Row Clinics',
}

const common = {
  noRoom: 'No room',
  anyone: 'Anyone available',
  allClinics: 'All clinics',
  clinic: 'Clinic',
  cancel: 'Cancel',
  close: 'Close',
  save: 'Save',
  retry: 'Try again',
  loading: 'Loading',
  unknownPatient: 'Removed patient',
  unknownService: 'Removed service',
  unknownPerson: 'Someone who has left',
  age: (years: number) => (years < 1 ? 'Under 1' : `${years}`),
  years: (years: number) => (years < 1 ? 'under a year old' : `${years} years old`),
  visits: (count: number) => plural(count, 'visit', 'visits'),
}

const undo = {
  action: 'Undo',
  undone: (label: string) => `Undone: ${label}`,
}

const roles: Record<Role, string> = {
  receptionist: 'Front desk',
  practitioner: 'Practitioner',
  manager: 'Practice manager',
}

const status: Record<AppointmentStatus, string> = {
  booked: 'Booked',
  arrived: 'Arrived',
  completed: 'Seen',
  'no-show': 'No-show',
  cancelled: 'Cancelled',
}

const late = (minutes: number) => `${minutes} min late`

const groups: Record<ServiceGroup, string> = {
  general: 'General practice',
  nursing: 'Nursing',
  physio: 'Physiotherapy',
  wellbeing: 'Wellbeing',
}

const dayParts: Record<DayPart, string> = {
  morning: 'Mornings',
  afternoon: 'Afternoons',
  evening: 'Evenings',
}

const cancelReasons: Record<CancelReason, string> = {
  patient: 'The patient asked to cancel',
  unwell: 'The patient is too unwell to attend',
  clinic: 'The clinic had to cancel',
  duplicate: 'Booked twice by mistake',
  other: 'Something else',
}

const sexes: Record<Sex, string> = {
  female: 'Female',
  male: 'Male',
  other: 'Another term',
  unsaid: 'Prefer not to say',
}

const smoking: Record<Smoking, string> = {
  never: 'Never smoked',
  former: 'Used to smoke',
  current: 'Smokes now',
}

const consents: Record<Consent, { label: string; description: string }> = {
  privacy: {
    label: 'I have read the privacy notice',
    description: 'How the clinics keep and use this record.',
  },
  treatment: {
    label: 'I agree to be examined and treated',
    description: 'A practitioner still asks before each treatment.',
  },
  reminders: {
    label: 'Text and email reminders',
    description: 'A reminder two days before each visit.',
  },
  sharing: {
    label: 'Share my record with my own GP',
    description: 'A summary after each visit, sent securely.',
  },
  research: {
    label: 'Anonymous use in clinic audits',
    description: 'Counts only. Nothing that names you.',
  },
}

/** Why a time cannot be booked, in the words the form shows at the top and at the field. */
const refusal = {
  past: 'That time has already gone. Choose a time later than now.',
  closed: (clinic: string, weekday: string) => `${clinic} is closed on ${weekday}s.`,
  beforeOpen: (clinic: string, open: string) =>
    `${clinic} opens at ${open} that day. Choose a time from ${open}.`,
  afterClose: (clinic: string, close: string) =>
    `The visit would run past ${close}, when ${clinic} closes. Choose an earlier time.`,
  leave: (who: string) => `${who} is on leave that day.`,
  elsewhere: (who: string, clinic: string) => `${who} is working at ${clinic} that day.`,
  offRota: (who: string) => `${who} is not on the rota that day.`,
  outsideShift: (who: string, span: string) =>
    `${who} works ${span} that day. Choose a time inside it.`,
  clash: (who: string, span: string, patient: string) =>
    `${who} is with ${patient} from ${span}. Choose a time that does not overlap.`,
  patientClash: (patient: string, span: string, what: string) =>
    `${patient} already has ${what} from ${span} that day.`,
  noRoom: 'Every room is in use at that time.',
}

const shell = {
  primaryNavigation: 'Main',
  expandSidebar: 'Expand the sidebar',
  collapseSidebar: 'Collapse the sidebar',
  openNavigation: 'Open navigation',
  closeNavigation: 'Close navigation',
  skipToContent: 'Skip to the page',
  location: 'Where you are',
  book: 'Book a visit',
  help: 'Help',
  helpMenu: { shortcuts: 'Keyboard shortcuts', tour: 'Take the tour again' },
  account: (name: string) => `${name}, your account`,
  accountMenu: { settings: 'Settings', rota: 'Your rota', signOut: 'Sign out' },
  signOutTitle: 'Sign out of Linden Desk?',
  signOutBody: 'Everything you changed stays in this browser. You can sign in as someone else.',
  signOutConfirm: 'Sign out',
  signOutCancel: 'Stay signed in',
  draftBanner: (month: string, changes: number) =>
    `The rota for ${month} has ${plural(changes, 'unpublished change', 'unpublished changes')}. Staff see it once you publish.`,
  draftBannerAction: 'Review the rota',
  notFoundTitle: 'Nothing at this address',
  notFoundBody: 'The page may have moved, or the link was mistyped.',
  notFoundAction: 'Go to today',
  notYoursTitle: 'This page is for other roles',
  notYoursBody: (who: string) => `It is kept for ${who}. Sign in as one of them to see it.`,
  notYoursWho: { desk: 'the front desk and the practice manager', manage: 'the practice manager' },
}

const nav = {
  today: 'Today',
  calendar: 'Calendar',
  patients: 'Patients',
  waitlist: 'Waiting list',
  rota: 'Rota',
  clinics: 'Clinics',
  insights: 'Insights',
  settings: 'Settings',
  book: 'Book a visit',
  newPatient: 'Register a patient',
  editPatient: 'Edit details',
}

const shortcuts = {
  title: 'Keyboard shortcuts',
  description: 'Single keys act when you are not typing in a field.',
  close: 'Close',
  then: 'then',
  groups: {
    go: 'Go to',
    act: 'Do',
    calendar: 'In the calendar',
  },
  go: (page: string) => `Go to ${page}`,
  book: 'Book a visit',
  find: 'Find a patient',
  help: 'Show this list',
  previous: 'Previous day, week or month',
  next: 'Next day, week or month',
  today: 'Back to today',
  views: 'Day, week or month',
}

const signIn = {
  title: 'Welcome to Linden Desk',
  description: 'The front desk of Linden Row Clinics: the diary, the rota and patient intake.',
  demoTitle: 'This is a demonstration',
  demo: 'Every patient, member of staff and clinic here is invented. Nothing you type leaves this browser.',
  accounts: 'Sign in as',
  accountDetail: (role: string, clinic: string) => `${role} · ${clinic}`,
  submit: 'Sign in',
  continueAs: (name: string) => `Continue as ${name}`,
  footer: 'No password is needed. Choose a role to see what it sees.',
  pictureAlt: '',
}

const today = {
  greeting: (part: 'morning' | 'afternoon' | 'evening', name: string) => `Good ${part}, ${name}`,
  description: (day: string, clinic: string) => `${day} at ${clinic}`,
  yourDescription: (day: string) => `${day}. Your own visits, across the clinics.`,
  clinic: 'Clinic',
  stats: {
    booked: 'Visits today',
    bookedHelp: (left: number) => `${left} still to come`,
    waiting: 'In the waiting room',
    waitingHelp: 'Checked in, not yet seen',
    seen: 'Seen',
    missed: 'No-shows',
    missedHelp: (late: number) =>
      late === 0 ? 'Nobody is late' : `${plural(late, 'person is', 'people are')} late now`,
    free: 'Free time left',
    freeHelp: 'Across everyone on today',
    loading: 'Loading the day',
  },
  groupBy: 'Show the day by',
  byStaff: 'Practitioner',
  byRoom: 'Room',
  dayTitle: 'The day',
  yourDay: 'Your day',
  column: (done: number, held: number) => `${done} of ${held} done`,
  columnProgress: (name: string) => `${name}: visits done`,
  shift: (span: string) => `On ${span}`,
  roomEmpty: 'Not in use today',
  free: 'Free',
  freeDetail: (span: string, length: string) => `${span} · ${length}`,
  bookGap: 'Book',
  bookGapLabel: (who: string, time: string) => `Book ${who} at ${time}`,
  visit: (time: string, patient: string) => `${time} · ${patient}`,
  visitDetail: (service: string, length: string) => `${service} · ${length}`,
  visitList: (name: string) => `${name}'s visits`,
  roomList: (name: string) => `Visits in ${name}`,
  arrivals: 'Arrivals',
  arrivalsList: 'Visits due next',
  arrivalsEmpty: 'Nobody else is due today.',
  arrivalDetail: (who: string, room: string) => `${who} · ${room}`,
  checkIn: 'Check in',
  checkInLabel: (patient: string) => `Check in ${patient}`,
  waitlist: 'Waiting list',
  waitlistList: 'People waiting for a time',
  waitlistEmpty: 'Nobody is waiting for a time.',
  waitlistAll: 'Open the waiting list',
  waiting: (service: string, days: number) =>
    `${service} · waiting ${days === 0 ? 'since today' : plural(days, 'day', 'days')}`,
  progress: 'How the day is going',
  progressLabel: (done: number, held: number) => `${done} of ${held} visits done`,
  closedTitle: (clinic: string) => `${clinic} is closed today`,
  closedBody: 'Choose another clinic above, or look ahead in the calendar.',
  closedAction: 'Open the calendar',
  noStaffTitle: 'Nobody is on the rota here today',
  noStaffBody: 'The clinic is open but no practitioner has a shift.',
  noVisitsTitle: 'You have no visits today',
  noVisitsBody: 'Your next shift is on the rota.',
  noVisitsAction: 'See your rota',
  next: 'Next patient',
  nextEmpty: 'Nobody else is booked with you today.',
  clockTitle: (kind: 'back' | 'forward') =>
    kind === 'back' ? 'The clocks go back today' : 'The clocks go forward today',
  clockBody: (kind: 'back' | 'forward', at: string, by: string) =>
    kind === 'back'
      ? `At ${at} the clocks go back ${by}, so today is an hour longer. Visit times are clinic time.`
      : `At ${at} the clocks go forward ${by}, so today is an hour shorter. Visit times are clinic time.`,
}

const tour = {
  next: 'Next',
  previous: 'Back',
  done: 'Start working',
  close: 'Skip the tour',
  position: (position: number, count: number) => `${position} of ${count}`,
  steps: {
    welcome: {
      title: 'Welcome to the desk',
      body: 'Four things to know before the first patient walks in. It takes half a minute, and you can skip it.',
    },
    day: {
      title: 'The day, person by person',
      body: 'Each card is one practitioner or one room. Press a visit to check it in, move it or cancel it. Free time has a Book button.',
    },
    arrivals: {
      title: 'Who is due next',
      body: 'The next visits across the clinic, in time order. Check someone in the moment they arrive.',
    },
    book: {
      title: 'Book from anywhere',
      body: 'Find the patient, choose the service, and Linden Desk finds the first free times for you. Press B on any page.',
    },
    help: {
      title: 'Shortcuts and this tour',
      body: 'The help menu lists every key, and takes this tour again whenever you like.',
    },
  },
}

const visit = {
  description: (service: string, day: string, span: string) => `${service} · ${day}, ${span}`,
  close: 'Close visit',
  missing: 'This visit is no longer in the diary.',
  when: 'When',
  whenDetail: (day: string, span: string, length: string) => `${day}, ${span} (${length})`,
  with: 'With',
  where: 'Where',
  whereDetail: (clinic: string, room: string) => `${clinic} · ${room}`,
  service: 'Service',
  serviceDetail: (name: string, price: string) => `${name} · ${price}`,
  patient: 'Patient',
  patientDetail: (age: string, phone: string) => `${age} · ${phone}`,
  reminder: 'Reminder',
  reminderOn: 'A reminder goes out two days before',
  reminderOff: 'No reminder',
  cancelled: 'Cancelled because',
  note: 'Note for the visit',
  notePlaceholder: 'Anything the practitioner should know',
  noteSaved: 'Note saved',
  history: 'History',
  historyLabel: 'What has happened to this visit',
  events: {
    booked: 'Booked',
    arrived: 'Checked in',
    completed: 'Seen',
    'no-show': 'Marked as a no-show',
    cancelled: 'Cancelled',
    moved: 'Moved',
    restored: 'Put back',
  },
  eventBy: (who: string) => `by ${who}`,
  record: 'Open the patient record',
  checkIn: 'Check in',
  undoCheckIn: 'Undo check-in',
  complete: 'Mark as seen',
  noShow: 'Mark as no-show',
  undoNoShow: 'They did come',
  reopen: 'Not seen yet',
  move: 'Move',
  cancel: 'Cancel visit',
  restore: 'Put the visit back',
  restoreRefused: 'The time has been taken since. Book a new time instead.',
  bookAgain: 'Book a new time',
  more: 'More',
  lateAlert: (minutes: number, phone: string) =>
    `${minutes} minutes late and not checked in. Their number is ${phone}.`,
  said: {
    arrived: (patient: string) => `${patient} is checked in`,
    booked: (patient: string) => `${patient} is back to booked`,
    completed: (patient: string) => `${patient} is marked as seen`,
    'no-show': (patient: string) => `${patient} is marked as a no-show`,
    restored: (patient: string) => `${patient}'s visit is back in the diary`,
  },
}

const cancelVisit = {
  title: 'Cancel this visit?',
  description: (patient: string, day: string, time: string) =>
    `${patient}, ${day} at ${time}. The time goes back to the diary.`,
  reason: 'Why is it being cancelled?',
  reasonRequired: 'Choose why the visit is being cancelled.',
  note: 'Anything to add',
  noteRequired: 'Say what happened, so the next person at the desk knows.',
  noteHelp: 'Kept with the visit.',
  keep: 'Keep the visit',
  confirm: 'Cancel the visit',
  said: (patient: string) => `${patient}'s visit is cancelled`,
}

const offer = {
  title: 'Offer the freed time?',
  description: (day: string, span: string, who: string) =>
    `${day}, ${span} with ${who} is free again. These people are waiting for a time like it.`,
  list: 'People this time fits',
  detail: (service: string, days: number) =>
    `${service} · waiting ${days === 0 ? 'since today' : plural(days, 'day', 'days')}`,
  give: 'Offer',
  giveLabel: (patient: string) => `Offer the time to ${patient}`,
  skip: 'Leave it free',
  said: (patient: string, time: string) =>
    `${patient} has the ${time} time, and is off the waiting list`,
}

const move = {
  title: 'Move this visit',
  description: (patient: string, service: string, length: string) =>
    `${patient} · ${service} · ${length}`,
  day: 'Day',
  dayRequired: 'Choose the day to move the visit to.',
  time: 'Start time',
  timeRequired: 'Type the time the visit starts.',
  timeHelp: (clinic: string, span: string) => `${clinic} is open ${span} that day.`,
  timeClosed: (clinic: string) => `${clinic} is closed that day.`,
  staff: 'Practitioner',
  same: 'That is where the visit already is. Choose a different day, time or practitioner.',
  free: 'Next free times',
  freeList: 'Free times, earliest first',
  freeNone: 'No free time in the next six weeks.',
  freePick: (day: string, time: string, who: string) => `${day}, ${time} · ${who}`,
  keep: 'Leave it',
  confirm: 'Move the visit',
  said: (patient: string, day: string, time: string) => `${patient} is moved to ${day} at ${time}`,
  detail: (day: string, time: string) => `From ${day} at ${time}`,
}

const patients = {
  hover: {
    born: (date: string, years: number) => `Born ${date} · ${years < 1 ? 'under 1' : years}`,
    noNext: 'No visit booked',
    next: (day: string, time: string, service: string) => `Next: ${service}, ${day} at ${time}`,
    allergy: (what: string) => `Allergy: ${what}`,
  },
}

const calendar = {
  description: (clinic: string, count: number) => `${clinic} · ${plural(count, 'visit', 'visits')}`,
  weekTitle: (first: string, last: string) => `${first} – ${last}`,
  view: 'View',
  views: { day: 'Day', week: 'Week', month: 'Month' },
  previous: { day: 'Previous day', week: 'Previous week', month: 'Previous month' },
  next: { day: 'Next day', week: 'Next week', month: 'Next month' },
  today: 'Today',
  goTo: 'Go to a date',
  goToLabel: 'Choose a date to show',
  book: 'Book a visit',
  clinic: 'Clinic',
  staff: 'Practitioner',
  everyone: 'Everyone',
  status: 'Status',
  anyStatus: 'Any status',
  results: (shown: number, total: number) =>
    shown === total ? plural(total, 'visit', 'visits') : `${shown} of ${plural(total, 'visit', 'visits')}`,
  clear: 'Clear filters',
  filters: 'Filters',
  dayTable: (day: string) => `Visits on ${day}`,
  columns: {
    time: 'Time',
    patient: 'Patient',
    service: 'Service',
    staff: 'With',
    room: 'Room',
    status: 'Status',
  },
  openVisit: (time: string, patient: string) => `${time}, ${patient}: open the visit`,
  roomAt: (room: string, clinic: string) => `${room}, ${clinic}`,
  cancelled: (count: number) => plural(count, 'cancelled visit', 'cancelled visits'),
  cancelledList: 'Cancelled visits',
  emptyDayTitle: 'No visits on this day',
  emptyDayBody: 'Nothing is booked yet. Free time is waiting.',
  closedTitle: (clinic: string) => `${clinic} is closed on this day`,
  closedBody: 'Step to another day, or choose another clinic.',
  emptyFilterTitle: 'No visit matches',
  emptyFilterBody: 'Nobody matches these filters on this day.',
  emptyWeekTitle: 'Nobody is on the rota this week',
  emptyWeekBody: 'No shifts are published for these days.',
  rotaLink: 'Open the rota',
  weekTable: 'The week by practitioner',
  person: 'Practitioner',
  dayHeader: (weekday: string, day: number) => `${weekday} ${day}`,
  openDay: (day: string) => `Open ${day}`,
  cellVisits: (count: number) => plural(count, 'visit', 'visits'),
  leave: 'Leave',
  off: 'Off',
  total: 'All visits',
  monthTable: (month: string) => `${month}, week by week`,
  monthVisits: (count: number) => (count === 0 ? 'No visits' : plural(count, 'visit', 'visits')),
  closed: 'Closed',
  todayMark: 'Today',
  clockTitle: (kind: 'back' | 'forward', day: string) =>
    kind === 'back' ? `The clocks go back on ${day}` : `The clocks go forward on ${day}`,
  clockBody: (kind: 'back' | 'forward', at: string, hours: string) =>
    kind === 'back'
      ? `At ${at} they go back an hour, so that day lasts ${hours}. Every visit keeps its clinic time.`
      : `At ${at} they go forward an hour, so that day lasts ${hours}. Every visit keeps its clinic time.`,
}

/** The one object every screen reads. */
export const WORDS = {
  product,
  common,
  undo,
  roles,
  status,
  late,
  groups,
  dayParts,
  cancelReasons,
  sexes,
  smoking,
  consents,
  refusal,
  shell,
  nav,
  shortcuts,
  signIn,
  today,
  tour,
  visit,
  cancelVisit,
  offer,
  move,
  patients,
  calendar,
}
