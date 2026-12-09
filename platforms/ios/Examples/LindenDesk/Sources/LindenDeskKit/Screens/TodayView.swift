// Emitted from a screen spec (`polymorph-screen/1`): `TodayView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `TodayView` shows. `loadStatus` says which of the four load states it is in.
struct TodayModel {
  enum DayShows: String {
    case columns, closed, noStaff, noVisits
  }

  var loadStatus: PMLoadStatus
  /// The page's words.
  var words: TodayWords
  /// The greeting, by the time of day and name.
  var title: String
  /// The day and the clinic shown.
  var description: String
  /// Visits, the waiting room, no-shows and free time.
  var stats: [PMStatProps]
  /// Whether the person books visits.
  var canBook: Bool
  /// Whether the day is one clinic's, which can be changed.
  var showClinic: Bool
  var clinicOptions: [PMSelectOptionEntry]
  var clinicId: String
  /// Whether the clocks change today.
  var hasClock: Bool
  var clockTitle: String
  var clockBody: String
  /// By practitioner or by room.
  var groupOptions: [PMSegmentedControlOption]
  var groupBy: String
  /// The day's cards, or why there are none: the clinic is closed, nobody is on, or the
  /// practitioner has no visits.
  var dayShows: DayShows
  var closedTitle: String
  /// One card a practitioner or room.
  var columns: [TodayColumn]
  /// The share of the day's visits over, out of 100.
  var progress: Double
  var progressLabel: String
  /// Arrivals and the waiting list for the desk; the next patient for a practitioner.
  var forDesk: Bool
  var hasArrivals: Bool
  /// The visits due next, in time order.
  var arrivals: [TodayArrival]
  var hasNext: Bool
  /// The practitioner's next patient.
  var next: TodayRow
  var hasWaiters: Bool
  /// The first people waiting at the clinic.
  var waiters: [WaitRow]
}

/// The code the app supplies to `TodayView`, one closure per action.
struct TodayActions {
  /// Loads the day again after a failure.
  let onRetry: @MainActor () -> Void
  /// Starts a booking.
  let onBook: @MainActor () -> Void
  let onClinicChange: @MainActor (String?) -> Void
  let onGroupBy: @MainActor (String) -> Void
  let onOpenCalendar: @MainActor () -> Void
  let onOpenRota: @MainActor () -> Void
  let onOpenVisit: @MainActor (String) -> Void
  /// Opens a visit, or books a free gap, by its row's id.
  let onOpenRow: @MainActor (String) -> Void
  let onCheckIn: @MainActor (String) -> Void
  /// Opens the next patient's visit.
  let onOpenNext: @MainActor () -> Void
  let onOpenEntry: @MainActor (String) -> Void
  let onOpenWaitlist: @MainActor () -> Void
}

/// The day at one clinic: its numbers, each practitioner's or room's visits with the free time
/// between them, who is due next with a way to check them in, and who is waiting for a time. A
/// practitioner sees their own day.
@MainActor
struct TodayView: View {
  let model: TodayModel
  let actions: TodayActions

  var body: some View {
    PMDashboard(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.title,
        primary: AnyView(
          PMStack(
            props: .init(
              gap: .s5,
              children: AnyView(
                Group {
                  if model.hasClock {
                    PMAlert(
                      props: .init(
                        tone: .info,
                        title: model.clockTitle,
                        children: AnyView(Text(verbatim: model.clockBody))
                      )
                    )
                  }
                  if model.forDesk {
                    PMSegmentedControl(
                      props: .init(
                        options: model.groupOptions,
                        label: model.words.groupBy,
                        value: model.groupBy,
                        onChange: actions.onGroupBy,
                        size: .sm
                      )
                    )
                  }
                  switch model.dayShows {
                  case .columns:
                    PMStack(
                      props: .init(
                        gap: .s5,
                        children: AnyView(
                          ForEach(model.columns, id: \.id) { column in
                            PMCard(
                              props: .init(
                                title: column.title,
                                headingLevel: .headingLevel2,
                                children: AnyView(
                                  PMStack(
                                    props: .init(
                                      gap: .s4,
                                      children: AnyView(
                                        Group {
                                          PMInline(
                                            props: .init(
                                              gap: .s3,
                                              align: .center,
                                              wrap: false,
                                              children: AnyView(
                                                Group {
                                                  if column.hasStaff {
                                                    PMAvatar(
                                                      props: .init(
                                                        name: column.avatarName,
                                                        size: .md
                                                      )
                                                    )
                                                  }
                                                  PMText(
                                                    props: .init(
                                                      size: .sm,
                                                      tone: .secondary,
                                                      children: AnyView(
                                                        Text(verbatim: column.detail)
                                                      )
                                                    )
                                                  )
                                                }
                                              )
                                            )
                                          )
                                          if column.hasProgress {
                                            PMStack(
                                              props: .init(
                                                gap: .s2,
                                                children: AnyView(
                                                  Group {
                                                    PMProgress(
                                                      props: .init(
                                                        value: column.progress,
                                                        label: column.progressLabel,
                                                        size: .sm
                                                      )
                                                    )
                                                    PMText(
                                                      props: .init(
                                                        size: .sm,
                                                        tone: .secondary,
                                                        children: AnyView(
                                                          Text(verbatim: column.doneText)
                                                        )
                                                      )
                                                    )
                                                  }
                                                )
                                              )
                                            )
                                          }
                                          PMList(
                                            props: .init(
                                              label: column.listLabel,
                                              children: AnyView(
                                                ForEach(column.rows, id: \.id) { row in
                                                  PMList.Item(
                                                    props: .init(
                                                      title: row.title,
                                                      description: row.description,
                                                      onSelect: { actions.onOpenRow(row.id) },
                                                      trailing: row.isVisit
                                                        ? AnyView(
                                                          PMBadge(
                                                            props: .init(
                                                              variant: row.variant,
                                                              tone: row.tone,
                                                              children: row.status
                                                            )
                                                          )
                                                        )
                                                        : !row.isVisit
                                                        ? AnyView(
                                                          Group {
                                                            if row.bookable {
                                                              PMButton(
                                                                props: .init(
                                                                  label: model.words.bookGap,
                                                                  appearance: .ghostAccent,
                                                                  size: .sm,
                                                                  onClick: { actions.onOpenRow(row.id) },
                                                                  ariaLabel: row.bookLabel
                                                                )
                                                              )
                                                            }
                                                          }
                                                        )
                                                        : nil
                                                    )
                                                  )
                                                }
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
                        )
                      )
                    )
                  case .closed:
                    PMEmptyState(
                      props: .init(
                        title: model.closedTitle,
                        icon: .calendar,
                        description: model.words.closedBody,
                        action: AnyView(
                          PMButton(
                            props: .init(
                              label: model.words.closedAction,
                              appearance: .softAccent,
                              onClick: actions.onOpenCalendar
                            )
                          )
                        )
                      )
                    )
                  case .noStaff:
                    PMEmptyState(
                      props: .init(
                        title: model.words.noStaffTitle,
                        icon: .team,
                        description: model.words.noStaffBody
                      )
                    )
                  case .noVisits:
                    PMEmptyState(
                      props: .init(
                        title: model.words.noVisitsTitle,
                        icon: .calendar,
                        description: model.words.noVisitsBody,
                        action: AnyView(
                          PMButton(
                            props: .init(
                              label: model.words.noVisitsAction,
                              appearance: .softAccent,
                              onClick: actions.onOpenRota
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
        ),
        description: model.description,
        actions: AnyView(
          PMInline(
            props: .init(
              gap: .s3,
              align: .center,
              wrap: true,
              children: AnyView(
                Group {
                  if model.canBook {
                    PMButton(
                      props: .init(label: model.words.book, icon: .add, onClick: actions.onBook)
                    )
                  }
                  if model.showClinic {
                    PMSelect(
                      props: .init(
                        options: model.clinicOptions,
                        value: model.clinicId,
                        onChange: actions.onClinicChange,
                        ariaLabel: model.words.clinic
                      )
                    )
                  }
                }
              )
            )
          )
        ),
        stats: model.stats,
        secondary: AnyView(
          Group {
            PMDashboard.Panel(
              props: .init(
                title: model.words.progress,
                children: AnyView(
                  PMStack(
                    props: .init(
                      gap: .s3,
                      children: AnyView(
                        Group {
                          PMProgress(
                            props: .init(value: model.progress, label: model.words.progress)
                          )
                          PMText(
                            props: .init(
                              size: .sm,
                              tone: .secondary,
                              children: AnyView(Text(verbatim: model.progressLabel))
                            )
                          )
                        }
                      )
                    )
                  )
                )
              )
            )
            if model.forDesk {
              PMDashboard.Panel(
                props: .init(
                  title: model.words.arrivals,
                  children: AnyView(
                    Group {
                      if model.hasArrivals {
                        PMList(
                          props: .init(
                            label: model.words.arrivalsList,
                            children: AnyView(
                              ForEach(model.arrivals, id: \.id) { arrival in
                                PMList.Item(
                                  props: .init(
                                    title: arrival.name,
                                    description: arrival.detail,
                                    onSelect: { actions.onOpenVisit(arrival.id) },
                                    trailing: AnyView(
                                      PMButton(
                                        props: .init(
                                          label: model.words.checkIn,
                                          appearance: .softAccent,
                                          size: .sm,
                                          onClick: { actions.onCheckIn(arrival.id) },
                                          ariaLabel: arrival.checkInLabel
                                        )
                                      )
                                    )
                                  )
                                )
                              }
                            )
                          )
                        )
                      } else {
                        PMText(
                          props: .init(
                            tone: .secondary,
                            children: AnyView(Text(verbatim: model.words.arrivalsEmpty))
                          )
                        )
                      }
                    }
                  )
                )
              )
            } else {
              PMDashboard.Panel(
                props: .init(
                  title: model.words.next,
                  children: AnyView(
                    Group {
                      if model.hasNext {
                        PMList(
                          props: .init(
                            label: model.words.next,
                            children: AnyView(
                              PMList.Item(
                                props: .init(
                                  title: model.next.title,
                                  description: model.next.description,
                                  onSelect: actions.onOpenNext,
                                  trailing: AnyView(
                                    PMBadge(
                                      props: .init(
                                        variant: model.next.variant,
                                        tone: model.next.tone,
                                        children: model.next.status
                                      )
                                    )
                                  )
                                )
                              )
                            )
                          )
                        )
                      } else {
                        PMText(
                          props: .init(
                            tone: .secondary,
                            children: AnyView(Text(verbatim: model.words.nextEmpty))
                          )
                        )
                      }
                    }
                  )
                )
              )
            }
            if model.forDesk {
              PMDashboard.Panel(
                props: .init(
                  title: model.words.waitlist,
                  children: AnyView(
                    PMStack(
                      props: .init(
                        gap: .s3,
                        children: AnyView(
                          Group {
                            if model.hasWaiters {
                              PMList(
                                props: .init(
                                  label: model.words.waitlistList,
                                  children: AnyView(
                                    ForEach(model.waiters, id: \.id) { waiter in
                                      PMList.Item(
                                        props: .init(
                                          title: waiter.name,
                                          description: waiter.detail,
                                          onSelect: { actions.onOpenEntry(waiter.id) }
                                        )
                                      )
                                    }
                                  )
                                )
                              )
                            } else {
                              PMText(
                                props: .init(
                                  tone: .secondary,
                                  children: AnyView(Text(verbatim: model.words.waitlistEmpty))
                                )
                              )
                            }
                            PMButton(
                              props: .init(
                                label: model.words.waitlistAll,
                                appearance: .ghostAccent,
                                onClick: actions.onOpenWaitlist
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

extension TodayActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onRetry: {},
    onBook: {},
    onClinicChange: { _ in },
    onGroupBy: { _ in },
    onOpenCalendar: {},
    onOpenRota: {},
    onOpenVisit: { _ in },
    onOpenRow: { _ in },
    onCheckIn: { _ in },
    onOpenNext: {},
    onOpenEntry: { _ in },
    onOpenWaitlist: {}
  )
}
