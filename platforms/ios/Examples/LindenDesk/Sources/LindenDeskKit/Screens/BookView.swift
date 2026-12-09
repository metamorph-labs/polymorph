// Emitted from a screen spec (`polymorph-screen/1`): `BookView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `BookView` shows. `loadStatus` says which of the four load states it is in.
struct BookModel {
  enum Stage: String {
    case patient, service, time, confirm
  }

  var loadStatus: PMLoadStatus
  /// The flow's words.
  var words: BookWords
  /// The step shown.
  var stage: Stage
  /// The four steps, the one shown marked when it is refused.
  var steps: [PMStep]
  /// The step shown, counted from 0.
  var stepIndex: Double
  /// Whether the sheet opened on a booking left part-way.
  var resumed: Bool
  /// Whether the time chosen was taken before the booking was made.
  var taken: Bool
  /// What the last press refused; empty while nothing is refused.
  var errors: [PMErrorSummaryError]
  /// Every patient, with their date of birth and phone.
  var patientOptions: [PMComboboxOption]
  var patientId: String?
  var patientError: String?
  var hasPatient: Bool
  /// The chosen patient's birth, phone, clinic, allergies and next visit.
  var patientDetails: [PMDescriptionListItem]
  var clinicOptions: [PMSelectOptionEntry]
  var clinicId: String?
  /// The services under their kind of visit, each with its length and price.
  var serviceOptions: [PMSelectOptionEntry]
  var serviceId: String?
  var serviceError: String?
  var hasService: Bool
  /// Anyone available, then each practitioner who offers the service there, with their next free
  /// time.
  var staffOptions: [PMRadioOption]
  var staffId: String
  var staffError: String?
  /// Whether the time is typed by hand.
  var own: Bool
  /// No visit is booked before today.
  var today: PMCalendarDate
  /// The region the person chose, with the clock they chose, for days and times.
  var locale: String
  var firstDayOfWeek: PMFirstDayOfWeek
  /// The day the search for free times starts.
  var from: PMCalendarDate?
  /// Whether any free time was found.
  var hasFound: Bool
  /// The first free times, each with who it is with.
  var found: [PMChoiceCardOption]
  /// The service and how long each time is.
  var foundHelp: String
  var slot: String
  var slotError: String?
  var ownDay: PMCalendarDate?
  var ownDayError: String?
  var ownStart: PMTime?
  var ownStartError: String?
  /// The visit's length in seconds.
  var ownLength: Double?
  var ownLengthError: String?
  /// The clinic's hours on the day typed, or that it is closed.
  var ownHours: String
  /// The visit as it will be booked.
  var summary: [PMDescriptionListItem]
  /// Whether the booking answers a waiting-list entry.
  var fromWaitlist: Bool
  var note: String
  var reminder: PMCheckedState
  /// Whether the patient has refused reminders.
  var reminderOff: Bool
  var reminderHelp: String?
}

/// The code the app supplies to `BookView`, one closure per action.
struct BookActions {
  /// Loads the flow again after a failure.
  let onRetry: @MainActor () -> Void
  /// Goes back to a step already done.
  let onStepSelect: @MainActor (Double) -> Void
  /// Throws the draft away and starts from the first step.
  let onStartAgain: @MainActor () -> Void
  /// Checks the step, then moves on, or books on the last step.
  let onSubmit: @MainActor () -> Void
  /// The step before.
  let onPrevious: @MainActor () -> Void
  /// Closes the sheet. The draft stays for next time.
  let onCancel: @MainActor () -> Void
  let onPatientChange: @MainActor (String?) -> Void
  /// Registers someone new; the booking waits for them.
  let onRegister: @MainActor (String) -> Void
  let onClinicChange: @MainActor (String?) -> Void
  let onServiceChange: @MainActor (String?) -> Void
  let onStaffChange: @MainActor (String) -> Void
  let onOwnChange: @MainActor (Bool) -> Void
  /// Whether the clinic is closed that day.
  let isClosed: @MainActor (PMCalendarDate) -> Bool
  let onFromChange: @MainActor (PMCalendarDate?) -> Void
  let onSlotChange: @MainActor (String) -> Void
  let onOwnDayChange: @MainActor (PMCalendarDate?) -> Void
  let onOwnStartChange: @MainActor (PMTime?) -> Void
  let onOwnLengthChange: @MainActor (Double?) -> Void
  let onNoteChange: @MainActor (String) -> Void
  let onReminderChange: @MainActor (PMCheckedState) -> Void
}

/// Booking a visit, in four steps over one kept draft: the patient, the service with its clinic and
/// practitioner, a found or typed time, then the check before booking. Every refusal is listed at
/// the top and said at its field.
@MainActor
struct BookView: View {
  let model: BookModel
  let actions: BookActions

  var body: some View {
    PMFormPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        actions: AnyView(
          Group {
            switch model.stage {
            case .patient:
              PMButton(props: .init(label: model.words.next, trailingIcon: .forward, type: .submit))
            case .service:
              PMButton(
                props: .init(
                  label: model.words.previous,
                  appearance: .outlineNeutral,
                  onClick: actions.onPrevious
                )
              )
              PMButton(props: .init(label: model.words.next, trailingIcon: .forward, type: .submit))
            case .time:
              PMButton(
                props: .init(
                  label: model.words.previous,
                  appearance: .outlineNeutral,
                  onClick: actions.onPrevious
                )
              )
              PMButton(props: .init(label: model.words.next, trailingIcon: .forward, type: .submit))
            case .confirm:
              PMButton(
                props: .init(
                  label: model.words.previous,
                  appearance: .outlineNeutral,
                  onClick: actions.onPrevious
                )
              )
              PMButton(props: .init(label: model.words.submit, icon: .confirm, type: .submit))
            }
          }
        ),
        description: model.words.description,
        leadingAction: AnyView(
          PMButton(
            props: .init(
              label: model.words.cancel,
              appearance: .ghostNeutral,
              onClick: actions.onCancel
            )
          )
        ),
        onSubmit: actions.onSubmit,
        children: AnyView(
          Group {
            PMStepper(
              props: .init(
                steps: model.steps,
                activeIndex: model.stepIndex,
                onStepSelect: actions.onStepSelect
              )
            )
            if model.resumed {
              PMAlert(
                props: .init(
                  tone: .info,
                  action: AnyView(
                    PMButton(
                      props: .init(
                        label: model.words.startAgain,
                        appearance: .ghostAccent,
                        size: .sm,
                        onClick: actions.onStartAgain
                      )
                    )
                  ),
                  children: AnyView(Text(verbatim: model.words.resumed))
                )
              )
            }
            if model.taken {
              PMAlert(
                props: .init(tone: .warning, children: AnyView(Text(verbatim: model.words.taken)))
              )
            }
            PMErrorSummary(props: .init(title: model.words.errors, errors: model.errors))
            switch model.stage {
            case .patient:
              PMCard(
                props: .init(
                  title: model.words.patientTitle,
                  children: AnyView(
                    PMStack(
                      props: .init(
                        gap: .s5,
                        children: AnyView(
                          Group {
                            PMFormField(
                              props: .init(
                                label: model.words.patient,
                                description: model.words.patientHelp,
                                error: model.patientError,
                                required: true,
                                id: "book-patient",
                                children: AnyView(
                                  PMCombobox(
                                    props: .init(
                                      options: model.patientOptions,
                                      value: model.patientId,
                                      onChange: actions.onPatientChange,
                                      emptyMessage: model.words.patientNone,
                                      clearable: true,
                                      placeholder: model.words.patientPlaceholder
                                    )
                                  )
                                )
                              )
                            )
                            if model.hasPatient {
                              PMDescriptionList(props: .init(items: model.patientDetails))
                            } else {
                              PMStack(
                                props: .init(
                                  gap: .s2,
                                  children: AnyView(
                                    Group {
                                      PMText(
                                        props: .init(
                                          size: .sm,
                                          tone: .secondary,
                                          children: AnyView(
                                            Text(verbatim: model.words.registerHelp)
                                          )
                                        )
                                      )
                                      PMLink(
                                        props: .init(
                                          href: "/patients/new",
                                          onNavigate: actions.onRegister,
                                          variant: .standalone,
                                          children: model.words.register
                                        )
                                      )
                                    }
                                  )
                                )
                              )
                            }
                          }
                        )
                      )
                    )
                  )
                )
              )
            case .service:
              PMCard(
                props: .init(
                  title: model.words.serviceTitle,
                  children: AnyView(
                    PMStack(
                      props: .init(
                        gap: .s5,
                        children: AnyView(
                          Group {
                            PMFormField(
                              props: .init(
                                label: model.words.clinic,
                                id: "book-clinic",
                                children: AnyView(
                                  PMSelect(
                                    props: .init(
                                      options: model.clinicOptions,
                                      value: model.clinicId,
                                      onChange: actions.onClinicChange
                                    )
                                  )
                                )
                              )
                            )
                            PMFormField(
                              props: .init(
                                label: model.words.service,
                                error: model.serviceError,
                                required: true,
                                id: "book-service",
                                children: AnyView(
                                  PMSelect(
                                    props: .init(
                                      options: model.serviceOptions,
                                      placeholder: model.words.servicePlaceholder,
                                      value: model.serviceId,
                                      onChange: actions.onServiceChange
                                    )
                                  )
                                )
                              )
                            )
                            if model.hasService {
                              PMFormField(
                                props: .init(
                                  label: model.words.staff,
                                  error: model.staffError,
                                  required: true,
                                  id: "book-staff",
                                  children: AnyView(
                                    PMRadioGroup(
                                      props: .init(
                                        options: model.staffOptions,
                                        value: model.staffId,
                                        onChange: actions.onStaffChange
                                      )
                                    )
                                  )
                                )
                              )
                            }
                          }
                        )
                      )
                    )
                  )
                )
              )
            case .time:
              PMCard(
                props: .init(
                  title: model.words.timeTitle,
                  children: AnyView(
                    PMStack(
                      props: .init(
                        gap: .s5,
                        children: AnyView(
                          Group {
                            if !model.own {
                              PMStack(
                                props: .init(
                                  gap: .s5,
                                  children: AnyView(
                                    Group {
                                      PMFormField(
                                        props: .init(
                                          label: model.words.from,
                                          description: model.words.fromHelp,
                                          id: "book-from",
                                          children: AnyView(
                                            PMDatePicker(
                                              props: .init(
                                                value: model.from,
                                                onChange: actions.onFromChange,
                                                minValue: model.today,
                                                isDateUnavailable: actions.isClosed,
                                                locale: model.locale,
                                                firstDayOfWeek: model.firstDayOfWeek
                                              )
                                            )
                                          )
                                        )
                                      )
                                      if model.hasFound {
                                        PMFormField(
                                          props: .init(
                                            label: model.words.found,
                                            description: model.foundHelp,
                                            error: model.slotError,
                                            required: true,
                                            id: "book-slot",
                                            children: AnyView(
                                              PMChoiceCard(
                                                props: .init(
                                                  options: model.found,
                                                  label: model.words.found,
                                                  value: model.slot,
                                                  onChange: actions.onSlotChange,
                                                  columns: .columns2
                                                )
                                              )
                                            )
                                          )
                                        )
                                      } else {
                                        PMAlert(
                                          props: .init(
                                            tone: .warning,
                                            title: model.words.noneTitle,
                                            children: AnyView(Text(verbatim: model.words.none))
                                          )
                                        )
                                      }
                                    }
                                  )
                                )
                              )
                            }
                            PMCollapsible(
                              props: .init(
                                label: model.words.own,
                                open: model.own,
                                onOpenChange: actions.onOwnChange,
                                children: AnyView(
                                  PMStack(
                                    props: .init(
                                      gap: .s5,
                                      children: AnyView(
                                        Group {
                                          PMFormField(
                                            props: .init(
                                              label: model.words.ownDay,
                                              error: model.ownDayError,
                                              required: true,
                                              id: "book-own-day",
                                              children: AnyView(
                                                PMDatePicker(
                                                  props: .init(
                                                    value: model.ownDay,
                                                    onChange: actions.onOwnDayChange,
                                                    minValue: model.today,
                                                    locale: model.locale,
                                                    firstDayOfWeek: model.firstDayOfWeek
                                                  )
                                                )
                                              )
                                            )
                                          )
                                          PMFormField(
                                            props: .init(
                                              label: model.words.ownStart,
                                              error: model.ownStartError,
                                              required: true,
                                              id: "book-own-start",
                                              children: AnyView(
                                                PMTimeInput(
                                                  props: .init(
                                                    value: model.ownStart,
                                                    onChange: actions.onOwnStartChange,
                                                    locale: model.locale
                                                  )
                                                )
                                              )
                                            )
                                          )
                                          PMFormField(
                                            props: .init(
                                              label: model.words.ownLength,
                                              description: model.words.ownLengthHelp,
                                              error: model.ownLengthError,
                                              id: "book-own-length",
                                              children: AnyView(
                                                PMDurationInput(
                                                  props: .init(
                                                    value: model.ownLength,
                                                    onChange: actions.onOwnLengthChange,
                                                    units: [.hours, .minutes],
                                                    min: 300,
                                                    max: 14400,
                                                    locale: model.locale
                                                  )
                                                )
                                              )
                                            )
                                          )
                                          PMText(
                                            props: .init(
                                              size: .sm,
                                              tone: .secondary,
                                              children: AnyView(Text(verbatim: model.ownHours))
                                            )
                                          )
                                        }
                                      )
                                    )
                                  )
                                )
                              )
                            )
                          }
                        )
                      )
                    )
                  )
                )
              )
            case .confirm:
              PMCard(
                props: .init(
                  title: model.words.confirmTitle,
                  children: AnyView(
                    PMStack(
                      props: .init(
                        gap: .s5,
                        children: AnyView(
                          Group {
                            PMDescriptionList(props: .init(items: model.summary))
                            if model.fromWaitlist {
                              PMAlert(
                                props: .init(
                                  tone: .info,
                                  children: AnyView(Text(verbatim: model.words.fromWaitlist))
                                )
                              )
                            }
                            PMFormField(
                              props: .init(
                                label: model.words.note,
                                id: "book-note",
                                children: AnyView(
                                  PMTextarea(
                                    props: .init(
                                      rows: 2,
                                      value: model.note,
                                      onChange: actions.onNoteChange,
                                      placeholder: model.words.notePlaceholder,
                                      autosize: true
                                    )
                                  )
                                )
                              )
                            )
                            PMFormField(
                              props: .init(
                                label: model.words.reminder,
                                description: model.reminderHelp,
                                id: "book-reminder",
                                children: AnyView(
                                  PMCheckbox(
                                    props: .init(
                                      checked: model.reminder,
                                      onCheckedChange: actions.onReminderChange,
                                      disabled: model.reminderOff
                                    )
                                  )
                                )
                              )
                            )
                          }
                        )
                      )
                    )
                  )
                )
              )
            }
          }
        )
      )
    )
  }
}

extension BookActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onRetry: {},
    onStepSelect: { _ in },
    onStartAgain: {},
    onSubmit: {},
    onPrevious: {},
    onCancel: {},
    onPatientChange: { _ in },
    onRegister: { _ in },
    onClinicChange: { _ in },
    onServiceChange: { _ in },
    onStaffChange: { _ in },
    onOwnChange: { _ in },
    isClosed: { _ in false },
    onFromChange: { _ in },
    onSlotChange: { _ in },
    onOwnDayChange: { _ in },
    onOwnStartChange: { _ in },
    onOwnLengthChange: { _ in },
    onNoteChange: { _ in },
    onReminderChange: { _ in }
  )
}
