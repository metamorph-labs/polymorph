// Book a visit: the sheet's model and actions for the emitted flow
// (`Screens/book.json`). The draft lives on the desk, so closing the sheet or
// relaunching the app carries on at the same step; the sheet holds only
// whether the last press was refused and whether the time was taken.

import PolymorphUI
import SwiftUI

/// The booking flow's words.
struct BookWords {
  var title = Words.book.title
  var description = Words.book.description
  var cancel = Words.book.cancel
  var next = Words.book.next
  var previous = Words.book.previous
  var submit = Words.book.submit
  var startAgain = Words.book.startAgain
  var resumed = Words.book.resumed
  var taken = Words.book.confirm.taken
  var errors = Words.book.errors
  var patientTitle = Words.book.patient.title
  var patient = Words.book.patient.field
  var patientHelp = Words.book.patient.help
  var patientPlaceholder = Words.book.patient.placeholder
  var patientNone = Words.book.patient.none
  var registerHelp = Words.book.patient.registerHelp
  var register = Words.book.patient.register
  var serviceTitle = Words.book.service.title
  var clinic = Words.book.service.clinic
  var service = Words.book.service.field
  var servicePlaceholder = Words.book.service.placeholder
  var staff = Words.book.staff.field
  var timeTitle = Words.book.time.title
  var from = Words.book.time.from
  var fromHelp = Words.book.time.fromHelp
  var found = Words.book.time.found
  var noneTitle = Words.book.time.noneTitle
  var none = Words.book.time.none
  var own = Words.book.time.own
  var ownDay = Words.book.time.ownDay
  var ownStart = Words.book.time.ownStart
  var ownLength = Words.book.time.ownLength
  var ownLengthHelp = Words.book.time.ownLengthHelp
  var confirmTitle = Words.book.confirm.title
  var fromWaitlist = Words.book.confirm.fromWaitlist
  var note = Words.book.confirm.note
  var notePlaceholder = Words.book.confirm.notePlaceholder
  var reminder = Words.book.confirm.reminder
}

/// A day of the clinics' calendar as the date fields take it, and back.
enum CalendarDays {
  static func date(_ day: String) -> PMCalendarDate {
    let parts = day.split(separator: "-").compactMap { Double($0) }
    guard parts.count == 3 else { return PMCalendarDate(year: 1970, month: 1, day: 1) }
    return PMCalendarDate(year: parts[0], month: parts[1], day: parts[2])
  }

  static func day(_ date: PMCalendarDate) -> String {
    String(format: "%04d-%02d-%02d", Int(date.year), Int(date.month), Int(date.day))
  }

  static func time(_ minute: Int) -> PMTime {
    PMTime(hour: Double(minute / 60), minute: Double(minute % 60), second: 0, millisecond: 0)
  }

  static func minute(_ time: PMTime) -> Int {
    Int(time.hour) * 60 + Int(time.minute)
  }

  /// The locale the date and time fields read: the person's region, with the
  /// clock they chose written into it, because a screen spec cannot hand
  /// TimeInput its `hourCycle`.
  static func locale(_ format: Format) -> String {
    "\(format.region.rawValue)-u-hc-\(format.hourCycle == 12 ? "h12" : "h23")"
  }
}

struct BookRoute: View {
  @Environment(Desk.self) private var desk
  /// Whether the last press was refused, so the step shows its errors.
  @State private var tried = false
  /// Whether the time chosen was taken before the booking was made.
  @State private var taken = false
  /// Whether the sheet opened on a booking left part-way, read once as it opens.
  @State private var resumed: Bool?
  /// The flow as it was when it booked, drawn while the sheet closes.
  @State private var closing: BookModel?

  var body: some View {
    Group {
      if let closing {
        BookView(model: closing, actions: .inert)
      } else {
        let flow = BookingFlow(desk: desk)
        BookView(model: model(flow), actions: actions)
          .id(flow.shown)
      }
    }
    .onAppear {
      guard resumed == nil else { return }
      resumed = BookingHandoff.resumes(desk.bookingDraft)
      BookingHandoff.preset = false
      BookingHandoff.opened = true
      if desk.bookingDraft == nil { desk.bookingDraft = desk.newBookingDraft() }
    }
    .onDisappear { BookingHandoff.left = desk.bookingDraft }
    .task { await desk.load("book") }
  }

  private func model(_ flow: BookingFlow) -> BookModel {
    let shown = flow.shown
    let errors = tried || flow.interrupted ? flow.errors(shown) : []
    let at = { (id: String) in errors.first { $0.fieldId == id }?.label }
    let format = desk.format
    let draft = flow.draft
    let service = flow.service
    let stage: BookModel.Stage =
      switch shown {
      case .patient: .patient
      case .service: .service
      case .time: .time
      case .confirm: .confirm
      }
    let remindable = flow.remindable
    return BookModel(
      loadStatus: desk.shown(desk.isLoaded("book") ? .ready : .loading),
      words: BookWords(),
      stage: stage,
      steps: Words.book.steps.enumerated().map { index, label in
        PMStep(label: label, error: index == shown.rawValue && !errors.isEmpty)
      },
      stepIndex: Double(shown.rawValue),
      resumed: (resumed ?? false) && shown != .patient,
      taken: taken || (shown == .time && flow.interrupted),
      errors: errors.map { PMErrorSummaryError(label: $0.label, fieldId: $0.fieldId) },
      patientOptions: shown == .patient ? patientOptions : [],
      patientId: draft.patientId,
      patientError: at(BookField.patient),
      hasPatient: flow.patient != nil,
      patientDetails: Self.items(flow.patientLines),
      clinicOptions: desk.clinics.map { .option(PMSelectOption(value: $0.id, label: $0.name)) },
      clinicId: flow.clinicId,
      serviceOptions: serviceOptions,
      serviceId: service?.id,
      serviceError: at(BookField.service),
      hasService: service != nil,
      staffOptions: shown == .service
        ? flow.staffChoices.map { PMRadioOption(value: $0.value, label: $0.label) } : [],
      staffId: draft.staffId ?? "",
      staffError: at(BookField.staff),
      own: draft.own,
      today: CalendarDays.date(desk.today),
      locale: CalendarDays.locale(format),
      firstDayOfWeek: PMFirstDayOfWeek(rawValue: format.firstDay) ?? .firstDayOfWeek1,
      from: CalendarDays.date(flow.from),
      hasFound: !flow.found.isEmpty,
      found: flow.found.map { slot in
        PMChoiceCardOption(
          value: slot.key,
          label: Words.book.time.slot(format.day(slot.day, today: desk.today), format.time(slot.start)),
          description: desk.personName(slot.staffId))
      },
      foundHelp: service.map {
        Words.book.time.foundHelp($0.name, Format.duration($0.minutes))
      } ?? "",
      slot: flow.chosen?.key ?? "",
      slotError: at(BookField.slot),
      ownDay: draft.day.map(CalendarDays.date),
      ownDayError: at(BookField.ownDay),
      ownStart: draft.ownStart.map(CalendarDays.time),
      ownStartError: at(BookField.ownStart),
      ownLength: Double(flow.minutes * 60),
      ownLengthError: at(BookField.ownLength),
      ownHours: flow.hoursLine,
      summary: Self.items(flow.summaryLines),
      fromWaitlist: draft.waitlistId != nil,
      note: draft.note,
      reminder: draft.reminder && remindable ? .checked : .unchecked,
      reminderOff: !remindable,
      reminderHelp: remindable ? nil : Words.book.confirm.reminderOff)
  }

  private static func items(_ lines: [(term: String, detail: String)]) -> [PMDescriptionListItem] {
    lines.map { PMDescriptionListItem(term: $0.term, detail: AnyView(Text(verbatim: $0.detail))) }
  }

  /// Every patient, by surname, with what tells two of one name apart.
  private var patientOptions: [PMComboboxOption] {
    let format = desk.format
    return desk.patientsByName().map { patient in
      PMComboboxOption(
        value: patient.id, label: patient.name,
        description: Words.book.patient.option(format.date(patient.dob), Format.phone(patient.phone)))
    }
  }

  /// The services under their kind of visit, each with its length and price.
  private var serviceOptions: [PMSelectOptionEntry] {
    ServiceGroup.allCases.compactMap { group in
      let services = desk.services.filter { $0.group == group }
      guard !services.isEmpty else { return nil }
      return .group(
        PMSelectOptionGroup(
          label: Words.group(group),
          options: services.map {
            PMSelectOption(
              value: $0.id, label: $0.name,
              description: Words.book.service.option(
                Format.duration($0.minutes), desk.format.money($0.price)))
          }))
    }
  }

  // MARK: Actions

  /// Changes the draft and keeps it.
  private func set(_ change: (inout BookingDraft) -> Void) {
    var draft = desk.bookingDraft ?? desk.newBookingDraft()
    change(&draft)
    desk.bookingDraft = draft
  }

  private func go(to step: BookingStep) {
    tried = false
    taken = false
    set { $0.step = step.rawValue }
  }

  private func submit() {
    let flow = BookingFlow(desk: desk)
    let shown = flow.shown
    guard flow.errors(shown).isEmpty else {
      tried = true
      return
    }
    guard shown == .confirm else {
      go(to: BookingStep(rawValue: shown.rawValue + 1) ?? .confirm)
      return
    }
    let last = model(flow)
    guard let visit = flow.book() else {
      taken = true
      tried = false
      set {
        $0.step = BookingStep.time.rawValue
        $0.slot = nil
      }
      return
    }
    closing = last
    let router = desk.router
    router.dismiss()
    // A booking that answers the entry shown takes it off the list, so the
    // entry's page goes too.
    if case .entry(let id)? = router.stack(router.tab).last, id == flow.draft.waitlistId {
      router.back()
    }
    router.open(.visit(visit.id))
  }

  private var actions: BookActions {
    BookActions(
      onRetry: { desk.retry() },
      onStepSelect: { index in
        guard let step = BookingStep(rawValue: Int(index)) else { return }
        go(to: step)
      },
      onStartAgain: {
        tried = false
        taken = false
        resumed = false
        desk.bookingDraft = desk.newBookingDraft()
      },
      onSubmit: submit,
      onPrevious: {
        let shown = BookingFlow(desk: desk).shown
        go(to: BookingStep(rawValue: shown.rawValue - 1) ?? .patient)
      },
      onCancel: { desk.router.dismiss() },
      onPatientChange: { id in set { $0.patientId = id } },
      onRegister: { _ in
        BookingHandoff.registering = true
        desk.router.present(.intake(nil))
      },
      onClinicChange: { id in
        guard let id else { return }
        set {
          $0.clinicId = id
          $0.staffId = "any"
          $0.slot = nil
        }
      },
      onServiceChange: { id in
        set { draft in
          // A practitioner already chosen stays when they offer the new service there.
          let keeps =
            desk.service(id).map { service in
              Schedule.offering(
                desk.diary, service, at: desk.clinic(draft.clinicId)?.id ?? desk.clinicId)
                .contains { $0.id == draft.staffId }
            } ?? false
          draft.serviceId = id
          draft.staffId = keeps ? draft.staffId : "any"
          draft.slot = nil
          draft.ownMinutes = nil
        }
      },
      onStaffChange: { id in
        set {
          $0.staffId = id
          $0.slot = nil
        }
      },
      onOwnChange: { open in
        tried = false
        set {
          $0.own = open
          $0.day = $0.day ?? desk.today
        }
      },
      isClosed: { date in
        // Asked for every day the calendar draws, so it reads the clinic and finds no times.
        guard let clinic = desk.clinic(desk.bookingDraft?.clinicId) ?? desk.clinic(desk.clinicId)
        else { return false }
        return Schedule.hours(clinic, on: CalendarDays.day(date)) == nil
      },
      onFromChange: { date in
        set {
          $0.day = date.map(CalendarDays.day)
          $0.slot = nil
        }
      },
      onSlotChange: { key in set { $0.slot = key } },
      onOwnDayChange: { date in set { $0.day = date.map(CalendarDays.day) } },
      onOwnStartChange: { time in set { $0.ownStart = time.map(CalendarDays.minute) } },
      onOwnLengthChange: { seconds in
        set { $0.ownMinutes = seconds.map { Int(($0 / 60).rounded()) } }
      },
      onNoteChange: { note in set { $0.note = note } },
      onReminderChange: { checked in set { $0.reminder = checked == .checked } })
  }
}
