// The clinics: one clinic's opening hours, services and rooms, with the other clinics a press
// away (`apps/scheduler/src/screens/ClinicsPage.tsx`). Written by hand, because each tab is a
// list whose rows the manager edits in place: a weekday's hours in a Dialog, a service in its
// sheet, a room's name where it is written. The front desk reads the same page.

import PolymorphUI
import SwiftUI

struct ClinicsScreen: View {
  @Environment(Desk.self) private var desk
  /// The clinic shown; `nil` is the desk's own.
  @State private var chosen: String?
  @State private var tab = "hours"
  /// The weekday whose hours are being changed, Sunday 0.
  @State private var editing: Int?
  @State private var hours = HoursForm(nil)
  @State private var hoursTried = false
  @State private var newRoom = ""
  @State private var roomTried = false
  /// The room the manager asked to remove, waiting for the confirmation.
  @State private var removing: String?

  var body: some View {
    if !desk.can.desk {
      NotYoursScreen(page: Words.nav.clinics)
    } else if let clinic = desk.clinic(chosen ?? desk.clinicId) ?? desk.clinics.first {
      page(clinic)
    }
  }

  private func page(_ clinic: Clinic) -> some View {
    PMDetailPage(
      loadStatus: desk.shown(desk.isLoaded("clinics") ? .ready : .loading),
      onRetry: { desk.retry() },
      title: clinic.name,
      meta: {
        PMInline(gap: .s3, align: .center, wrap: true) {
          PMText(clinic.address, tone: .secondary)
          PMText(Format.phone(clinic.phone), tone: .secondary)
        }
      }
    ) {
      PMSectionNav(
        label: Words.clinics.nav,
        items: desk.clinics.map { PMSectionNavItem(label: $0.name, href: Self.href($0.id)) },
        current: Self.href(clinic.id),
        onNavigate: { href in
          chosen = String(href.dropFirst(Self.path.count))
          editing = nil
          removing = nil
          roomTried = false
        })
      if !desk.can.manage {
        PMAlert(Words.clinics.readOnly, tone: .info)
      }
      PMTabs(
        tabs: [
          PMTabDescriptor(value: "hours", label: Words.clinics.hours),
          PMTabDescriptor(
            value: "services", label: Words.clinics.services, count: Double(desk.services.count)),
          PMTabDescriptor(value: "rooms", label: Words.clinics.rooms, count: Double(clinic.rooms.count)),
        ],
        value: tab, onChange: { tab = $0 }
      ) {
        PMTabs.Content(value: "hours") { hoursTab(clinic) }
        PMTabs.Content(value: "services") { servicesTab(clinic) }
        PMTabs.Content(value: "rooms") { roomsTab(clinic) }
      }
    }
    .task { await desk.load("clinics") }
  }

  private static let path = "/clinics/"
  private static func href(_ id: String) -> String { path + id }

  // MARK: Opening hours

  private func hoursTab(_ clinic: Clinic) -> some View {
    let order = (0..<7).map { (desk.format.firstDay + $0) % 7 }
    return PMStack(gap: .s4) {
      PMText(Words.clinics.hoursHelp, size: .sm, tone: .secondary)
      PMSettingsRow.Group(title: Words.clinics.hours) {
        ForEach(order, id: \.self) { weekday in
          let name = desk.format.weekday(weekday, long: true)
          let open = clinic.hours.indices.contains(weekday) ? clinic.hours[weekday] : nil
          let stranded = desk.bookedOutside(clinicId: clinic.id, weekday: weekday)
          PMSettingsRow(
            label: name,
            control: {
              PMInline(gap: .s3, align: .center) {
                if let open {
                  PMText(Words.clinics.open(desk.format.time(open.open), desk.format.time(open.close)))
                } else {
                  PMBadge(Words.clinics.closed, variant: .outline, tone: .neutral)
                }
                if desk.can.manage {
                  PMButton(
                    label: Words.clinics.change, appearance: .ghostNeutral, size: .sm,
                    onClick: { start(weekday, hours: open) }, ariaLabel: Words.clinics.changeLabel(name))
                }
              }
            },
            description: stranded > 0 ? Words.clinics.outside(stranded, name) : nil)
        }
      }
      hoursDialog(clinic)
    }
  }

  private func start(_ weekday: Int, hours: DayHours?) {
    self.hours = HoursForm(hours)
    hoursTried = false
    editing = weekday
  }

  private func hoursDialog(_ clinic: Clinic) -> some View {
    let words = Words.clinics.hoursDialog.self
    let error = hoursTried ? hours.error : nil
    let name = editing.map { desk.format.weekday($0, long: true) } ?? ""
    return PMDialog(
      title: words.title(name, clinic.name),
      open: editing != nil,
      onOpenChange: { if !$0 { editing = nil } },
      footer: {
        PMButton(
          label: Words.common.cancel, appearance: .ghostNeutral, onClick: { editing = nil })
        PMButton(label: words.save, onClick: { saveHours(clinic) })
      },
      closeLabel: Words.common.close
    ) {
      PMStack(gap: .s5) {
        PMSwitch(label: words.isOpen, checked: hours.open, onCheckedChange: { hours.open = $0 })
        if hours.open {
          PMGrid(columns: .columns2, gap: .s5) {
            PMFormField(label: words.opens, error: error, required: true) {
              time(hours.from, invalid: error != nil) { hours.from = $0 }
            }
            PMFormField(label: words.closes, required: true) {
              time(hours.to, invalid: error != nil) { hours.to = $0 }
            }
          }
        }
      }
    }
  }

  private func saveHours(_ clinic: Clinic) {
    guard let weekday = editing else { return }
    guard hours.error == nil else {
      hoursTried = true
      return
    }
    desk.setHours(clinicId: clinic.id, weekday: weekday, hours: hours.hours)
    editing = nil
  }

  private func time(_ minute: Int?, invalid: Bool, _ set: @escaping @MainActor (Int?) -> Void)
    -> some View
  {
    PMTimeInput(
      value: minute.map { PMTime(hour: Double($0 / 60), minute: Double($0 % 60), second: 0, millisecond: 0) },
      onChange: { time in set(time.map { Int($0.hour) * 60 + Int($0.minute) }) },
      hourCycle: PMTimeInputHourCycle(rawValue: desk.format.hourCycle),
      locale: desk.prefs.region.rawValue,
      invalid: invalid)
  }

  // MARK: Services

  private func servicesTab(_ clinic: Clinic) -> some View {
    PMCard(title: Words.clinics.services, headingLevel: .headingLevel2) {
      PMStack(gap: .s4) {
        PMText(Words.clinics.servicesHelp, size: .sm, tone: .secondary)
        if desk.can.manage {
          PMButton(
            label: Words.clinics.addService, appearance: .softAccent, size: .sm, icon: .add,
            onClick: { desk.router.present(.service(nil)) })
        }
        PMList(label: Words.clinics.servicesList) {
          ForEach(desk.services) { service in
            let people = Schedule.offering(desk.diary, service, at: clinic.id).count
            let who = people == 0 ? Words.clinics.nobody : Words.clinics.people(people)
            PMList.Item(
              title: service.name,
              description: Words.clinics.serviceDetail(
                Words.group(service.group), Format.duration(service.minutes), who),
              meta: desk.format.money(service.price), onSelect: opener(service.id))
          }
        }
      }
    }
  }

  /// What pressing a service does: the manager opens its sheet; anyone else only reads it.
  private func opener(_ id: String) -> (@MainActor () -> Void)? {
    guard desk.can.manage else { return nil }
    let router = desk.router
    return { router.present(.service(id)) }
  }

  // MARK: Rooms

  private func roomsTab(_ clinic: Clinic) -> some View {
    PMCard(title: Words.clinics.rooms, headingLevel: .headingLevel2) {
      PMStack(gap: .s5) {
        PMText(Words.clinics.roomsHelp, size: .sm, tone: .secondary)
        if desk.can.manage {
          PMStack(gap: .s4) {
            ForEach(clinic.rooms) { room in
              PMStack(gap: .s1) {
                PMInline(gap: .s2, align: .center, justify: .between) {
                  PMInlineEdit(
                    value: room.name,
                    onCommit: { name in
                      if let refusal = desk.renameRoom(room.id, to: name, clinicId: clinic.id) {
                        desk.announce(desk.roomWords(refusal, room: room.name), tone: .warning)
                      }
                    },
                    label: Words.clinics.roomName(room.name), required: true, maxLength: 30)
                  PMButton(
                    label: Words.clinics.removeRoom(room.name), appearance: .ghostNeutral,
                    size: .sm, icon: .delete, iconOnly: true,
                    onClick: { askToRemove(room, clinic: clinic) })
                }
                PMText(
                  Words.clinics.roomVisits(desk.bookedIn(clinicId: clinic.id, roomId: room.id)),
                  size: .sm, tone: .secondary)
              }
            }
          }
          addRoom(clinic)
          PMConfirmDialog(
            title: Words.clinics.removeRoomTitle(desk.roomName(clinic.id, removing)),
            confirmLabel: Words.clinics.removeRoomConfirm,
            onConfirm: {
              if let removing { desk.removeRoom(removing, clinicId: clinic.id) }
              removing = nil
            },
            description: Words.clinics.removeRoomBody, tone: .danger,
            cancelLabel: Words.clinics.removeRoomCancel, open: removing != nil,
            onOpenChange: { if !$0 { removing = nil } })
        } else {
          PMList(label: Words.clinics.roomsList) {
            ForEach(clinic.rooms) { room in
              PMList.Item(
                title: room.name,
                description: Words.clinics.roomVisits(
                  desk.bookedIn(clinicId: clinic.id, roomId: room.id)))
            }
          }
        }
      }
    }
  }

  /// Asks to remove a room, or says why it cannot go.
  private func askToRemove(_ room: Room, clinic: Clinic) {
    if let refusal = desk.removalRefusal(clinicId: clinic.id, roomId: room.id) {
      desk.announce(desk.roomWords(refusal, room: room.name), tone: .warning)
    } else {
      removing = room.id
    }
  }

  private func addRoom(_ clinic: Clinic) -> some View {
    let refusal = roomTried ? desk.roomRefusal(name: newRoom, clinicId: clinic.id) : nil
    return PMInline(gap: .s3, align: .end, wrap: true) {
      PMFormField(
        label: Words.clinics.newRoom,
        error: refusal.map { desk.roomWords($0, room: newRoom) }
      ) {
        PMInput(
          invalid: refusal != nil, value: newRoom, onChange: { newRoom = $0 },
          placeholder: Words.clinics.newRoomPlaceholder, autoComplete: "off")
      }
      PMButton(
        label: Words.clinics.addRoom, appearance: .softAccent, icon: .add,
        onClick: {
          if desk.addRoom(newRoom, clinicId: clinic.id) == nil {
            newRoom = ""
            roomTried = false
          } else {
            roomTried = true
          }
        })
    }
  }
}
