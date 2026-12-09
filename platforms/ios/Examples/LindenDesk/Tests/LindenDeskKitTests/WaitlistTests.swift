// The waiting list: its order and its clinic filter, the words of a row, the
// times that fit an entry, booking one of them, taking someone off, and adding
// someone, with what the form refuses.

import Foundation
import XCTest

@testable import LindenDeskKit

@MainActor
final class WaitlistTests: XCTestCase {
  private func desk() -> Desk {
    let desk = Desk(file: nil, clock: { BookingTests.morning }, loadDelay: .zero)
    desk.signIn("priya")
    return desk
  }

  func testTheListIsTheLongestWaitingFirstAndFiltersByClinic() {
    let desk = desk()
    let all = desk.waiting(at: nil)
    XCTAssertEqual(all.count, desk.waitlist.count)
    XCTAssertEqual(all.map(\.added), all.map(\.added).sorted())
    let mill = desk.waiting(at: "mill")
    XCTAssertFalse(mill.isEmpty)
    XCTAssertTrue(mill.allSatisfy { $0.clinicId == "mill" })
    XCTAssertEqual(mill.count, desk.waitlist.filter { $0.clinicId == "mill" }.count)
  }

  func testARowSaysWhoWhatAndHowLongTheyHaveWaited() throws {
    let desk = desk()
    let entry = try XCTUnwrap(desk.waiting(at: nil).first)
    let row = try XCTUnwrap(desk.waitRows(at: nil).first)
    XCTAssertEqual(row.id, entry.id)
    XCTAssertEqual(row.name, desk.patientName(entry.patientId))
    let days = Days.between(entry.added, desk.today)
    XCTAssertEqual(row.detail, "\(desk.serviceName(entry.serviceId)) · waiting \(days) days")
    XCTAssertEqual(Words.waiting.item("Blood test", 0), "Blood test · added today")
    XCTAssertEqual(Words.waiting.item("Blood test", 1), "Blood test · waiting 1 day")
  }

  func testTheTimesThatFitKeepTheEntrysClinicPractitionerAndPartsOfTheDay() {
    let desk = desk()
    var found = 0
    for entry in desk.waitlist {
      let slots = desk.times(for: entry)
      found += slots.count
      XCTAssertLessThanOrEqual(slots.count, 5)
      for slot in slots {
        XCTAssertEqual(slot.clinicId, entry.clinicId)
        if let staffId = entry.staffId { XCTAssertEqual(slot.staffId, staffId) }
        if !entry.parts.isEmpty { XCTAssertTrue(entry.parts.contains(DayPart.of(slot.start))) }
        XCTAssertGreaterThanOrEqual(slot.day, desk.today)
      }
    }
    XCTAssertGreaterThan(found, 0)
  }

  func testBookingATimeTakesThemOffTheListAndUndoPutsThemBack() throws {
    let desk = desk()
    let entry = try XCTUnwrap(desk.waitlist.first { !desk.times(for: $0).isEmpty })
    let slot = try XCTUnwrap(desk.times(for: entry).first)
    let before = desk.appointments.count

    let visit = try XCTUnwrap(desk.book(entry: entry, at: slot))
    XCTAssertNil(desk.entry(entry.id))
    XCTAssertEqual(desk.appointments.count, before + 1)
    XCTAssertEqual(desk.visit(visit.id)?.patientId, entry.patientId)
    XCTAssertEqual(desk.visit(visit.id)?.serviceId, entry.serviceId)
    XCTAssertEqual(desk.visit(visit.id)?.note, entry.note)
    XCTAssertEqual(desk.notice?.undoable, true)
    XCTAssertTrue(desk.notice?.title.hasPrefix(desk.patientName(entry.patientId)) ?? false)

    desk.undo()
    XCTAssertNotNil(desk.entry(entry.id))
    XCTAssertNil(desk.visit(visit.id))
  }

  func testATimeTakenSinceItWasFoundIsNotBooked() throws {
    let desk = desk()
    let entry = try XCTUnwrap(desk.waitlist.first { !desk.times(for: $0).isEmpty })
    let slot = try XCTUnwrap(desk.times(for: entry).first)
    let other = try XCTUnwrap(desk.patients.first { $0.id != entry.patientId })
    let taken = try XCTUnwrap(
      desk.newVisit(
        patientId: other.id, serviceId: entry.serviceId, clinicId: slot.clinicId,
        staffId: slot.staffId, day: slot.day, start: slot.start, minutes: slot.minutes))
    desk.book(taken, label: "taken")

    XCTAssertNil(desk.book(entry: entry, at: slot))
    XCTAssertNotNil(desk.entry(entry.id))
  }

  func testTakingSomeoneOffCanBeUndone() throws {
    let desk = desk()
    let entry = try XCTUnwrap(desk.waitlist.first)
    desk.takeOff(entry: entry.id)
    XCTAssertNil(desk.entry(entry.id))
    XCTAssertEqual(desk.notice?.title, Words.waiting.removed(desk.patientName(entry.patientId)))
    desk.undo()
    XCTAssertEqual(desk.entry(entry.id), entry)
  }

  func testTheFormRefusesNobodyNoServiceAndASecondEntryForTheSameThing() throws {
    let desk = desk()
    XCTAssertEqual(
      desk.refusals(desk.newWaitDraft()),
      [
        FieldError(fieldId: WaitField.patient, label: Words.waitDialog.patientRequired),
        FieldError(fieldId: WaitField.service, label: Words.waitDialog.serviceRequired),
      ])

    let entry = try XCTUnwrap(desk.waitlist.first)
    var draft = desk.newWaitDraft(patientId: entry.patientId)
    draft.clinicId = entry.clinicId
    draft.serviceId = entry.serviceId
    let count = desk.waitlist.count
    XCTAssertEqual(
      desk.addToWaitlist(draft),
      [FieldError(fieldId: WaitField.service, label: Words.waitDialog.duplicate)])
    XCTAssertEqual(desk.waitlist.count, count)

    // The same person at another clinic is a new entry.
    draft.clinicId = entry.clinicId == "harbour" ? "mill" : "harbour"
    XCTAssertEqual(desk.refusals(draft), [])
  }

  func testAddingSomeoneKeepsWhatTheyAskedForAndCanBeUndone() throws {
    let desk = desk()
    let patient = try XCTUnwrap(desk.patients.first { person in
      !desk.waitlist.contains { $0.patientId == person.id }
    })
    var draft = desk.newWaitDraft(patientId: patient.id)
    draft.serviceId = "physio"
    draft.staffId = "lucia"
    draft.parts = [.evening, .morning]
    draft.note = "  Mornings before nine  "
    XCTAssertEqual(desk.addToWaitlist(draft), [])

    let entry = try XCTUnwrap(desk.waitlist.last)
    XCTAssertEqual(entry.patientId, patient.id)
    XCTAssertEqual(entry.clinicId, "harbour")
    XCTAssertEqual(entry.serviceId, "physio")
    XCTAssertEqual(entry.staffId, "lucia")
    XCTAssertEqual(entry.parts, [.morning, .evening])
    XCTAssertEqual(entry.note, "Mornings before nine")
    XCTAssertEqual(entry.added, desk.today)
    XCTAssertEqual(desk.notice?.title, Words.waitDialog.said(patient.name))
    XCTAssertEqual(desk.waiting(at: nil).last?.id, entry.id)

    desk.undo()
    XCTAssertNil(desk.entry(entry.id))
  }

  func testAPractitionerWhoDoesNotGiveTheServiceThereIsAnyone() throws {
    let desk = desk()
    let patient = try XCTUnwrap(desk.patients.first { person in
      !desk.waitlist.contains { $0.patientId == person.id }
    })
    var draft = desk.newWaitDraft(patientId: patient.id)
    draft.serviceId = "physio"
    // Ben Okonjo gives physio at Mill Lane only.
    draft.staffId = "ben"
    XCTAssertEqual(desk.addToWaitlist(draft), [])
    XCTAssertNil(desk.waitlist.last?.staffId)
  }
}
