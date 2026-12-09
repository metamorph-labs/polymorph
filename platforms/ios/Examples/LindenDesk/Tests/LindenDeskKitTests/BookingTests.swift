// Booking a visit: what each step refuses and in which words, the free times
// it finds, a time typed by hand, the step a draft that no longer holds goes
// back to, and the booking itself, which keeps the diary, clears the draft,
// takes the waiting-list entry it answers off the list and can be undone.

import Foundation
import XCTest

@testable import LindenDeskKit

@MainActor
final class BookingTests: XCTestCase {
  /// Wednesday 9 December 2026, 08:30 at the clinics.
  nonisolated static let wednesday = "2026-12-09"
  nonisolated static let morning = Days.instant(wednesday, 510)

  private func desk(lists: SeedLists = .bundled(), file: DeskFile? = nil) -> Desk {
    let desk = Desk(lists: lists, file: file, clock: { Self.morning }, loadDelay: .zero)
    desk.signIn("priya")
    BookingHandoff.preset = false
    BookingHandoff.registering = false
    BookingHandoff.opened = false
    BookingHandoff.left = nil
    return desk
  }

  /// A draft for a physio follow-up at Harbour Street with anyone, at the step given.
  private func physio(_ desk: Desk, step: BookingStep) throws -> BookingDraft {
    var draft = desk.newBookingDraft()
    draft.patientId = try XCTUnwrap(desk.patients.first).id
    draft.serviceId = "physio"
    draft.step = step.rawValue
    return draft
  }

  func testANewDraftStartsAtTheClinicTodayShowsWithAnyoneAvailable() {
    let desk = desk()
    let draft = desk.newBookingDraft()
    XCTAssertEqual(draft.clinicId, "harbour")
    XCTAssertEqual(draft.staffId, "any")
    XCTAssertEqual(draft.step, BookingStep.patient.rawValue)
    XCTAssertEqual(BookingFlow(desk: desk).shown, .patient)
  }

  func testEachStepRefusesUntilItsFieldsHold() throws {
    let desk = desk()
    var draft = desk.newBookingDraft()
    XCTAssertEqual(
      BookingFlow(desk: desk, draft: draft).errors(.patient),
      [FieldError(fieldId: BookField.patient, label: Words.book.patient.required)])
    draft.patientId = try XCTUnwrap(desk.patients.first).id
    XCTAssertEqual(BookingFlow(desk: desk, draft: draft).errors(.patient), [])

    XCTAssertEqual(
      BookingFlow(desk: desk, draft: draft).errors(.service),
      [FieldError(fieldId: BookField.service, label: Words.book.service.required)])
    draft.serviceId = "physio"
    XCTAssertEqual(BookingFlow(desk: desk, draft: draft).errors(.service), [])
    // Ben Okonjo gives physio at Mill Lane only.
    draft.staffId = "ben"
    XCTAssertEqual(
      BookingFlow(desk: desk, draft: draft).errors(.service),
      [FieldError(fieldId: BookField.staff, label: Words.book.staff.required)])
    draft.staffId = "lucia"
    XCTAssertEqual(BookingFlow(desk: desk, draft: draft).errors(.service), [])

    draft.step = BookingStep.time.rawValue
    XCTAssertEqual(
      BookingFlow(desk: desk, draft: draft).errors(.time),
      [FieldError(fieldId: BookField.slot, label: Words.book.time.required)])
    let first = try XCTUnwrap(BookingFlow(desk: desk, draft: draft).found.first)
    draft.slot = first.key
    XCTAssertEqual(BookingFlow(desk: desk, draft: draft).errors(.time), [])
    XCTAssertEqual(BookingFlow(desk: desk, draft: draft).picked, first)
  }

  func testAServiceNobodyGivesAtTheClinicIsRefusedInItsOwnWords() throws {
    var lists = SeedLists.bundled()
    lists.staff = lists.staff.map { person in
      var person = person
      if person.id == "lucia" { person.clinicIds = ["northgate"] }
      return person
    }
    let desk = desk(lists: lists)
    let draft = try physio(desk, step: .service)
    XCTAssertEqual(
      BookingFlow(desk: desk, draft: draft).errors(.service),
      [
        FieldError(
          fieldId: BookField.service,
          label: "Nobody at Harbour Street offers physio follow-up. Choose another clinic or another service.")
      ])
  }

  func testTheFoundTimesAreFreeWithSomeoneWhoGivesTheService() throws {
    let desk = desk()
    let flow = BookingFlow(desk: desk, draft: try physio(desk, step: .time))
    XCTAssertFalse(flow.found.isEmpty)
    XCTAssertLessThanOrEqual(flow.found.count, 8)
    for slot in flow.found {
      XCTAssertEqual(slot.clinicId, "harbour")
      XCTAssertEqual(slot.minutes, 30)
      XCTAssertTrue(flow.people.contains { $0.id == slot.staffId })
      let ask = SlotAsk(
        clinicId: slot.clinicId, staffId: slot.staffId, day: slot.day, start: slot.start,
        minutes: slot.minutes, patientId: flow.draft.patientId)
      XCTAssertNil(Schedule.check(desk.diary, ask, now: desk.now))
    }
    XCTAssertEqual(flow.found, flow.found.sorted { ($0.day, $0.start) <= ($1.day, $1.start) })
  }

  func testAFoundTimeIsNeverEarlierThanTheDayLookedFrom() throws {
    let desk = desk()
    var draft = try physio(desk, step: .time)
    draft.day = Days.add(Self.wednesday, 7)
    let flow = BookingFlow(desk: desk, draft: draft)
    XCTAssertFalse(flow.found.isEmpty)
    XCTAssertTrue(flow.found.allSatisfy { $0.day >= draft.day! })
  }

  func testATypedTimeIsRefusedWithTheWordsOfItsReason() throws {
    let desk = desk()
    var draft = try physio(desk, step: .time)
    draft.own = true

    // Harbour Street is closed on Sundays.
    draft.day = "2026-12-13"
    draft.ownStart = 600
    var errors = BookingFlow(desk: desk, draft: draft).errors(.time)
    XCTAssertEqual(errors.map(\.fieldId), [BookField.ownStart])
    XCTAssertEqual(errors.first?.label, "Harbour Street is closed on Sundays.")

    // Earlier than now.
    draft.day = Self.wednesday
    draft.ownStart = 480
    errors = BookingFlow(desk: desk, draft: draft).errors(.time)
    XCTAssertEqual(errors.first?.label, Words.refusal.past)

    // Before the clinic opens.
    draft.day = Days.add(Self.wednesday, 1)
    draft.ownStart = 420
    errors = BookingFlow(desk: desk, draft: draft).errors(.time)
    XCTAssertTrue(errors.first?.label.hasPrefix("Harbour Street opens at 08:00") ?? false)
    XCTAssertNil(BookingFlow(desk: desk, draft: draft).picked)
  }

  func testATypedTimeAsksForTheDayAndTheStartFirst() throws {
    let desk = desk()
    var draft = try physio(desk, step: .time)
    draft.own = true
    draft.day = nil
    XCTAssertEqual(
      BookingFlow(desk: desk, draft: draft).errors(.time).map(\.fieldId),
      [BookField.ownDay, BookField.ownStart])
  }

  func testATypedTimeGoesToWhoeverIsFreeWhenAnyoneWillDo() throws {
    let desk = desk()
    var draft = try physio(desk, step: .time)
    let free = try XCTUnwrap(BookingFlow(desk: desk, draft: draft).found.first)
    draft.own = true
    draft.day = free.day
    draft.ownStart = free.start
    let flow = BookingFlow(desk: desk, draft: draft)
    XCTAssertEqual(flow.errors(.time), [])
    XCTAssertEqual(flow.picked?.staffId, free.staffId)
    XCTAssertEqual(flow.picked?.minutes, 30)

    // A length typed by hand is the visit's.
    draft.ownMinutes = 45
    XCTAssertEqual(BookingFlow(desk: desk, draft: draft).minutes, 45)
  }

  func testTheStepShownGoesBackWhenATimeIsTakenAfterItWasChosen() throws {
    let desk = desk()
    var draft = try physio(desk, step: .time)
    let chosen = try XCTUnwrap(BookingFlow(desk: desk, draft: draft).found.first)
    draft.slot = chosen.key
    draft.step = BookingStep.confirm.rawValue
    XCTAssertEqual(BookingFlow(desk: desk, draft: draft).shown, .confirm)

    // Someone else takes the time.
    let other = try XCTUnwrap(desk.patients.last)
    let visit = try XCTUnwrap(
      desk.newVisit(
        patientId: other.id, serviceId: "physio", clinicId: "harbour", staffId: chosen.staffId,
        day: chosen.day, start: chosen.start, minutes: chosen.minutes))
    desk.book(visit, label: "taken")

    let flow = BookingFlow(desk: desk, draft: draft)
    XCTAssertEqual(flow.shown, .time)
    XCTAssertTrue(flow.interrupted)
    XCTAssertEqual(flow.errors(.time).map(\.fieldId), [BookField.slot])
  }

  func testTheStepShownGoesBackToThePatientWhenTheirRecordHasGone() throws {
    let desk = desk()
    var draft = try physio(desk, step: .confirm)
    draft.patientId = "nobody"
    XCTAssertEqual(BookingFlow(desk: desk, draft: draft).shown, .patient)
  }

  func testBookingKeepsTheVisitClearsTheDraftAndCanBeUndone() throws {
    let desk = desk()
    var draft = try physio(desk, step: .confirm)
    let chosen = try XCTUnwrap(BookingFlow(desk: desk, draft: draft).found.first)
    draft.slot = chosen.key
    draft.note = "  Left knee  "
    desk.bookingDraft = draft
    let before = desk.appointments.count

    let visit = try XCTUnwrap(BookingFlow(desk: desk).book())
    XCTAssertEqual(desk.appointments.count, before + 1)
    XCTAssertEqual(desk.visit(visit.id)?.day, chosen.day)
    XCTAssertEqual(desk.visit(visit.id)?.start, chosen.start)
    XCTAssertEqual(desk.visit(visit.id)?.staffId, chosen.staffId)
    XCTAssertEqual(desk.visit(visit.id)?.note, "Left knee")
    XCTAssertEqual(desk.visit(visit.id)?.status, .booked)
    XCTAssertNil(desk.bookingDraft)
    XCTAssertEqual(desk.notice?.undoable, true)
    let patient = try XCTUnwrap(desk.patient(draft.patientId))
    XCTAssertEqual(
      desk.notice?.title,
      Words.book.said(
        patient.name, desk.format.day(chosen.day, today: desk.today),
        desk.format.time(chosen.start)))

    desk.undo()
    XCTAssertNil(desk.visit(visit.id))
    XCTAssertEqual(desk.appointments.count, before)
  }

  func testAReminderGoesOnlyToAPatientWhoAgreedToThem() throws {
    let desk = desk()
    let refuses = try XCTUnwrap(desk.patients.first { !$0.consents.contains(.reminders) })
    var draft = try physio(desk, step: .time)
    draft.patientId = refuses.id
    draft.slot = try XCTUnwrap(BookingFlow(desk: desk, draft: draft).found.first).key
    draft.step = BookingStep.confirm.rawValue
    desk.bookingDraft = draft
    XCTAssertFalse(BookingFlow(desk: desk).remindable)
    let visit = try XCTUnwrap(BookingFlow(desk: desk).book())
    XCTAssertEqual(desk.visit(visit.id)?.reminder, false)
  }

  func testBookingThatAnswersAnEntryTakesItOffTheList() throws {
    let desk = desk()
    let entry = try XCTUnwrap(desk.waitlist.first { $0.clinicId == "harbour" })
    var draft = desk.newBookingDraft()
    draft.patientId = entry.patientId
    draft.serviceId = entry.serviceId
    draft.waitlistId = entry.id
    draft.step = BookingStep.time.rawValue
    draft.slot = try XCTUnwrap(BookingFlow(desk: desk, draft: draft).found.first).key
    draft.step = BookingStep.confirm.rawValue
    desk.bookingDraft = draft

    XCTAssertNotNil(BookingFlow(desk: desk).book())
    XCTAssertNil(desk.entry(entry.id))
    desk.undo()
    XCTAssertNotNil(desk.entry(entry.id))
  }

  func testTheConfirmationSaysWhatWillBeBooked() throws {
    let desk = desk()
    var draft = try physio(desk, step: .time)
    let chosen = try XCTUnwrap(BookingFlow(desk: desk, draft: draft).found.first)
    draft.slot = chosen.key
    draft.step = BookingStep.confirm.rawValue
    let lines = BookingFlow(desk: desk, draft: draft).summaryLines
    XCTAssertEqual(
      lines.map(\.term),
      [
        Words.book.confirm.patient, Words.book.confirm.service, Words.book.confirm.with,
        Words.book.confirm.when, Words.book.confirm.`where`, Words.book.confirm.price,
      ])
    XCTAssertEqual(lines[1].detail, "Physio follow-up · 30 min")
    XCTAssertEqual(lines[2].detail, desk.personName(chosen.staffId))
    XCTAssertTrue(lines[4].detail.hasPrefix("Harbour Street · "))
    XCTAssertEqual(lines[5].detail, "£50.00")
  }

  func testThePractitionerChoicesAreAnyoneThenWhoGivesTheServiceThere() throws {
    let desk = desk()
    let flow = BookingFlow(desk: desk, draft: try physio(desk, step: .service))
    XCTAssertEqual(flow.staffChoices.map(\.value), ["any", "lucia"])
    XCTAssertEqual(flow.staffChoices.first?.label, "Anyone available · Whoever is free first")
    XCTAssertTrue(flow.staffChoices[1].label.hasPrefix("Lucia Ferrante, "))
  }

  func testThePatientIsFoundByTheirSurname() {
    let desk = desk()
    let found = desk.patientsByName().filter { $0.name.localizedCaseInsensitiveContains("okafor") }
    XCTAssertFalse(found.isEmpty)
    XCTAssertTrue(found.allSatisfy { $0.last == "Okafor" })
  }

  func testAPresetStartsANewDraftAndNoneCarriesOnTheOneUnderWay() throws {
    let desk = desk()
    let patient = try XCTUnwrap(desk.patients.first)
    desk.startBooking { $0.patientId = patient.id }
    XCTAssertEqual(desk.bookingDraft?.patientId, patient.id)
    XCTAssertEqual(desk.bookingDraft?.clinicId, "harbour")
    XCTAssertEqual(desk.router.sheet, .book)
    XCTAssertTrue(BookingHandoff.preset)

    desk.router.dismiss()
    desk.bookingDraft?.step = BookingStep.time.rawValue
    desk.startBooking()
    XCTAssertEqual(desk.bookingDraft?.step, BookingStep.time.rawValue)
    XCTAssertEqual(desk.bookingDraft?.patientId, patient.id)
  }

  func testTheSheetSaysABookingCarriesOnOnlyWhenSomeoneLeftItPartWay() throws {
    let desk = desk()
    var draft = try physio(desk, step: .time)
    // Kept from before the app launched.
    XCTAssertTrue(BookingHandoff.resumes(draft))
    XCTAssertFalse(BookingHandoff.resumes(nil))
    XCTAssertFalse(BookingHandoff.resumes(desk.newBookingDraft()))
    // Just preset by another screen.
    BookingHandoff.preset = true
    XCTAssertFalse(BookingHandoff.resumes(draft))
    BookingHandoff.preset = false
    // Once the sheet has been open, only the draft it left carries on.
    BookingHandoff.opened = true
    BookingHandoff.left = draft
    XCTAssertTrue(BookingHandoff.resumes(draft))
    draft.patientId = desk.patients.last?.id
    XCTAssertFalse(BookingHandoff.resumes(draft))
  }

  func testARegisteredPatientIsTakenOnlyByABookingThatAskedForThem() throws {
    let desk = desk()
    desk.bookingDraft = desk.newBookingDraft()
    let patient = try XCTUnwrap(desk.patients.first)
    XCTAssertFalse(desk.pickUpRegistered(patient.id))
    XCTAssertNil(desk.bookingDraft?.patientId)

    BookingHandoff.registering = true
    XCTAssertTrue(desk.pickUpRegistered(patient.id))
    XCTAssertEqual(desk.bookingDraft?.patientId, patient.id)
    XCTAssertEqual(desk.bookingDraft?.step, BookingStep.service.rawValue)
    XCTAssertEqual(desk.router.sheet, .book)
    XCTAssertFalse(BookingHandoff.registering)
  }

  func testTheDraftIsKeptAcrossARelaunch() throws {
    let url = FileManager.default.temporaryDirectory
      .appendingPathComponent("linden-booking-\(UUID().uuidString).json")
    defer { try? FileManager.default.removeItem(at: url) }
    let first = desk(file: DeskFile(url: url))
    let draft = try physio(first, step: .time)
    first.bookingDraft = draft
    first.flush()

    let again = Desk(file: DeskFile(url: url), clock: { Self.morning }, loadDelay: .zero)
    XCTAssertEqual(again.bookingDraft, draft)
  }

  func testTheDateFieldsReadTheClinicsDaysAndTheClockChosen() {
    XCTAssertEqual(CalendarDays.day(CalendarDays.date("2026-03-07")), "2026-03-07")
    XCTAssertEqual(CalendarDays.minute(CalendarDays.time(545)), 545)
    XCTAssertEqual(CalendarDays.locale(Format(region: .gb)), "en-GB-u-hc-h23")
    XCTAssertEqual(CalendarDays.locale(Format(region: .gb, clock: .twelve)), "en-GB-u-hc-h12")
    XCTAssertEqual(CalendarDays.locale(Format(region: .us)), "en-US-u-hc-h12")
  }
}
