// A patient's record, pushed from the list or from a visit: who they are, the
// visits booked and kept, the desk's notes, and their details, medical history
// and consents, as a DetailPage with three Tabs. The desk and the manager edit
// the record, book for the patient and delete them from the actions Menu;
// anyone adds a note, and deletes their own. Written by hand: the record's
// first load can fail for one seeded patient, each visit row opens a visit,
// each note asks before it goes, and the Menu opens two sheets and a
// confirmation, which is state a screen spec does not hold.

import PolymorphUI
import SwiftUI

struct PatientScreen: View {
  @Environment(Desk.self) private var desk
  let id: String
  @State private var tab = "visits"
  /// Whether this load failed, as the seeded flaky record's first one does.
  @State private var failed = false
  @State private var retrying = false
  @State private var note = ""
  @State private var noteTried = false
  @State private var deleting = false
  @State private var pastPage = 1
  /// The record as it was when this page deleted it, drawn while the page leaves.
  @State private var leaving: Patient?

  init(id: String) {
    self.id = id
  }

  /// The page's first load in the session, which each record has of its own.
  private var page: String { "patient:\(id)" }

  var body: some View {
    if let patient = desk.patient(id) ?? leaving {
      record(patient)
        .task(id: id) { await load() }
    } else {
      missing
    }
  }

  private func load() async {
    await desk.load(page)
    if desk.failsFirstLoad(id) {
      desk.markFailed(id)
      failed = true
    }
  }

  private var status: PMLoadStatus {
    if retrying || !desk.isLoaded(page) { return .loading }
    return failed ? .failed(message: Words.patient.failed) : .ready
  }

  /// Loads the record again, which takes the moment a first load takes.
  private func retry() {
    desk.retry()
    guard failed else { return }
    failed = false
    retrying = true
    Task {
      try? await Task.sleep(for: desk.loadDelay)
      retrying = false
    }
  }

  // MARK: The page

  private func record(_ patient: Patient) -> some View {
    let visits = PatientVisits(patient.id, desk.appointments, now: desk.now)
    let words = Words.patient.self
    return PMDetailPage(
      loadStatus: desk.shown(status), onRetry: retry, title: patient.name,
      meta: { meta(patient) },
      actions: {
        if desk.can.desk, leaving == nil, status == .ready, desk.forced == nil {
          actions(patient)
        }
      }
    ) {
      PMTabs(
        tabs: [
          PMTabDescriptor(
            value: "visits", label: words.visitsTab, count: Double(visits.upcoming.count)),
          PMTabDescriptor(
            value: "notes", label: words.notesTab, count: Double(patient.notes.count)),
          PMTabDescriptor(value: "details", label: words.detailsTab),
        ],
        value: tab, onChange: { tab = $0 }
      ) {
        PMTabs.Content(value: "visits") { visitsTab(visits) }
        PMTabs.Content(value: "notes") { notesTab(patient) }
        PMTabs.Content(value: "details") { detailsTab(patient) }
      }
    }
  }

  @ViewBuilder
  private func meta(_ patient: Patient) -> some View {
    let words = Words.patient.self
    PMAvatar(name: patient.name, size: .lg)
    PMText(words.number(patient.id), size: .sm, tone: .secondary)
    PMText(
      Words.common.years(Days.age(born: patient.dob, on: desk.today)), size: .sm, tone: .secondary)
    if !patient.allergies.isEmpty {
      PMBadge(words.allergy(patient.allergies), tone: .warning, icon: .warning)
    }
    PMBadge(desk.clinic(patient.clinicId)?.name ?? Words.common.clinic, tone: .neutral)
    if !patient.consents.contains(.reminders) {
      PMBadge(words.noReminders, variant: .outline, tone: .neutral)
    }
  }

  /// The desk's commands on the record, behind one Menu, and the
  /// confirmation that deleting it asks for.
  private func actions(_ patient: Patient) -> some View {
    let words = Words.patient.self
    let own = desk.appointments.filter { $0.patientId == patient.id }.count
    return PMInline(gap: .s2, align: .center) {
      PMMenu(
        trigger: {
          PMButton(label: words.more, appearance: .outlineNeutral, icon: .overflow, iconOnly: true)
        },
        items: [
          .item(
            PMMenuItemEntry(
              label: words.edit, icon: .edit,
              onSelect: { desk.router.present(.intake(patient.id)) })),
          .item(
            PMMenuItemEntry(
              label: words.book, icon: .calendar,
              onSelect: {
                desk.startBooking {
                  $0.patientId = patient.id
                  $0.step = BookingStep.service.rawValue
                }
              })),
          .separator,
          .item(
            PMMenuItemEntry(
              label: words.delete, icon: .delete, tone: .danger, onSelect: { deleting = true })),
        ],
        align: .end)
      PMConfirmDialog(
        title: words.deleteTitle(patient.name), confirmLabel: words.deleteConfirm,
        onConfirm: {
          leaving = patient
          desk.deletePatient(patient.id)
          desk.router.back()
        },
        description: words.deleteBody(own), tone: .danger, cancelLabel: words.deleteCancel,
        open: deleting, onOpenChange: { deleting = $0 })
    }
  }

  // MARK: Visits

  @ViewBuilder
  private func visitsTab(_ visits: PatientVisits) -> some View {
    let words = Words.patient.self
    let pages = max(1, (visits.past.count + PatientVisits.perPage - 1) / PatientVisits.perPage)
    let shown = min(max(1, pastPage), pages)
    PMStack(gap: .s5) {
      PMCard(title: words.upcoming, headingLevel: .headingLevel2) {
        if visits.upcoming.isEmpty {
          PMText(words.noUpcoming, tone: .secondary)
        } else {
          PMList(label: words.upcomingList) {
            ForEach(visits.upcoming, id: \.id) { visitItem($0) }
          }
        }
      }
      PMCard(title: words.attendance, headingLevel: .headingLevel2) {
        if visits.due == 0 {
          PMText(words.attendanceNone, tone: .secondary)
        } else {
          PMStack(gap: .s3) {
            PMMeter(
              label: words.attendanceLabel,
              value: (Double(visits.missed) / Double(visits.due) * 100).rounded(), warning: 20,
              danger: 40, valueText: words.missedText(visits.missed, visits.due),
              messages: PMMeterMessages(warning: words.attendanceWarn, danger: words.attendanceBad))
            PMText(words.attendanceHelp, size: .sm, tone: .secondary)
          }
        }
      }
      PMCard(title: words.past, headingLevel: .headingLevel2) {
        if visits.past.isEmpty {
          PMText(words.noPast, tone: .secondary)
        } else {
          let start = (shown - 1) * PatientVisits.perPage
          PMStack(gap: .s4) {
            PMList(label: words.pastList) {
              ForEach(
                visits.past[start..<min(visits.past.count, start + PatientVisits.perPage)], id: \.id
              ) { visitItem($0) }
            }
            if pages > 1 {
              PMInline(justify: .end) {
                PMPagination(
                  page: Double(shown), pageCount: Double(pages),
                  onPageChange: { pastPage = Int($0) }, label: words.pastPages,
                  messages: PMPaginationMessages(
                    previous: Words.patients.previousPage, next: Words.patients.nextPage,
                    page: { Words.patients.page(Int($0)) }))
              }
            }
          }
        }
      }
    }
  }

  /// A visit as a row that opens it.
  private func visitItem(_ visit: Appointment) -> some View {
    let format = desk.format
    return PMList.Item(
      title: Words.patient.visit(
        format.day(visit.day, today: desk.today), format.time(visit.start)),
      description: Words.patient.visitDetail(
        desk.serviceName(visit.serviceId), desk.personName(visit.staffId),
        desk.clinic(visit.clinicId)?.name ?? Words.common.clinic),
      onSelect: { desk.router.open(.visit(visit.id)) },
      trailing: { PatientStatusBadge(status: visit.status) })
  }

  // MARK: Notes

  @ViewBuilder
  private func notesTab(_ patient: Patient) -> some View {
    let words = Words.patient.self
    let blank = note.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    PMStack(gap: .s5) {
      PMCard {
        PMStack(gap: .s4) {
          PMFormField(label: words.addNote, error: noteTried && blank ? words.noteRequired : nil) {
            PMTextarea(
              rows: 3, value: note, onChange: { note = $0 }, placeholder: words.notePlaceholder)
          }
          PMInline(justify: .end) {
            PMButton(
              label: words.saveNote, appearance: .softAccent, icon: .add,
              onClick: {
                if desk.addNote(note, to: patient.id) {
                  note = ""
                  noteTried = false
                } else {
                  noteTried = true
                }
              })
          }
        }
      }
      PMCard(title: words.notes, headingLevel: .headingLevel2) {
        if patient.notes.isEmpty {
          PMText(words.noNotes, tone: .secondary)
        } else {
          PMList(label: words.notesList) {
            ForEach(patient.notes, id: \.id) { entry in noteItem(entry, of: patient) }
          }
        }
      }
    }
  }

  private func noteItem(_ entry: PatientNote, of patient: Patient) -> some View {
    let words = Words.patient.self
    let when = desk.format.moment(entry.at)
    return PMList.Item(
      title: entry.text, description: words.noteBy(desk.personName(entry.authorId), when),
      trailing: {
        if desk.mayDelete(entry) {
          PMConfirmDialog(
            title: words.deleteNoteTitle, confirmLabel: words.deleteNoteConfirm,
            onConfirm: { desk.deleteNote(entry.id, of: patient.id) },
            description: words.deleteNoteBody, tone: .danger, cancelLabel: words.deleteNoteCancel,
            trigger: {
              PMButton(
                label: words.deleteNoteLabel(when), appearance: .ghostNeutral, size: .sm,
                icon: .delete, iconOnly: true)
            })
        }
      })
  }

  // MARK: Details

  @ViewBuilder
  private func detailsTab(_ patient: Patient) -> some View {
    let words = Words.patient.self
    PMStack(gap: .s5) {
      PMCard(title: words.contact, headingLevel: .headingLevel2) {
        PMDescriptionList(items: contact(patient))
      }
      PMCard(title: words.medical, headingLevel: .headingLevel2) {
        PMAccordion(items: medical(patient), defaultValue: ["conditions", "allergies"])
      }
      PMCard(title: words.consents, headingLevel: .headingLevel2) {
        PMDescriptionList(
          items: Consent.allCases.map { consent in
            PMDescriptionListItem(
              term: Words.consent(consent).label,
              detail: patient.consents.contains(consent)
                ? AnyView(PMBadge(words.consentGiven, tone: .success, icon: .confirm))
                : AnyView(PMBadge(words.consentNot, variant: .outline, tone: .neutral)))
          })
      }
    }
  }

  private func contact(_ patient: Patient) -> [PMDescriptionListItem] {
    let words = Words.patient.self
    let format = desk.format
    let years = Words.common.years(Days.age(born: patient.dob, on: desk.today))
    var rows: [(String, String)] = []
    if !patient.preferred.isEmpty { rows.append((words.known, patient.preferred)) }
    rows.append((words.born, words.bornDetail(format.date(patient.dob), years)))
    rows.append((words.sex, Words.sex(patient.sex)))
    rows.append((words.phone, Format.phone(patient.phone)))
    rows.append((words.email, patient.email.isEmpty ? words.noEmail : patient.email))
    rows.append((words.address, "\(patient.address), \(patient.postcode)"))
    rows.append(
      (
        words.emergency,
        words.emergencyDetail(
          patient.emergencyName, patient.emergencyRelation, Format.phone(patient.emergencyPhone))
      ))
    rows.append((words.clinic, desk.clinic(patient.clinicId)?.name ?? Words.common.clinic))
    rows.append((words.registered, format.date(patient.registered)))
    return rows.map { item(term: $0.0, $0.1) }
  }

  /// The medical history, conditions and allergies open, as the desk reads them first.
  private func medical(_ patient: Patient) -> [PMAccordionItem] {
    let words = Words.patient.self
    func listed(_ items: [String]) -> String {
      items.isEmpty ? words.noneRecorded : items.joined(separator: ", ")
    }
    let rows: [(String, String, String)] = [
      ("conditions", words.conditions, listed(patient.conditions)),
      (
        "allergies", words.allergies,
        patient.allergies.isEmpty ? words.noneRecorded : patient.allergies
      ),
      ("medications", words.medications, listed(patient.medications)),
      ("smoking", words.smoking, Words.smoking(patient.smoking)),
    ]
    return rows.map { PMAccordionItem(value: $0.0, label: $0.1, content: AnyView(PMText($0.2))) }
  }

  private func item(term: String, _ detail: String) -> PMDescriptionListItem {
    PMDescriptionListItem(term: term, detail: AnyView(PMText(detail)))
  }

  // MARK: A record that is not there

  /// The record was deleted, or the id names nobody.
  private var missing: some View {
    let words = Words.patient.self
    return PMDetailPage(loadStatus: .ready, title: words.missingPage) {
      PMEmptyState(
        title: words.missingTitle, icon: .search, description: words.missingBody,
        action: {
          PMButton(
            label: words.missingAction, appearance: .softAccent,
            onClick: { desk.router.show(.patients) })
        })
    }
  }
}

/// A visit's outcome as a word, as the web's StatusBadge draws it: a booked
/// visit in outline, the rest in their tone.
private struct PatientStatusBadge: View {
  let status: VisitStatus

  var body: some View {
    let tone: PMBadgeTone =
      switch status {
      case .booked, .cancelled: .neutral
      case .arrived: .info
      case .completed: .success
      case .noShow: .danger
      }
    PMBadge(Words.status(status), variant: status == .booked ? .outline : .soft, tone: tone)
  }
}
