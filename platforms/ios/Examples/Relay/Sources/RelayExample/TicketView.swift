// Emitted from a screen spec (`polymorph-screen/1`): `TicketView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `TicketView` shows. `loadStatus` says which of the four load states it is in.
struct TicketModel {
  enum Status: String {
    case open, waiting, solved
  }

  var loadStatus: PMLoadStatus
  var subject: String
  /// Where the ticket stands; each status draws its own Badge.
  var status: Status
  var isAssigned: Bool
  /// Who handles it; empty while nobody does.
  var assignee: String
  /// Every reply, oldest first, each with an id the list keys it by.
  var replies: [Reply]
  var history: [PMTimelineEvent]
}

/// The code the app supplies to `TicketView`, one closure per action.
struct TicketActions {
  let onBack: @MainActor () -> Void
  let onReply: @MainActor () -> Void
  /// Starts a reply that quotes the one with this id.
  let onQuote: @MainActor (String) -> Void
}

/// One Relay ticket: its status and assignee, its replies in order, the reply form the app draws
/// under them, and its history beside them.
@MainActor
struct TicketView: View {
  let model: TicketModel
  let actions: TicketActions
  /// The reply form under the thread, which the app draws: it holds the draft and its attachments.
  let composer: PMContent

  var body: some View {
    PMDetailPage(
      props: .init(
        loadStatus: model.loadStatus,
        backLabel: "Back to inbox",
        onBack: actions.onBack,
        title: model.subject,
        meta: AnyView(
          Group {
            switch model.status {
            case .open:
              PMBadge(props: .init(variant: .soft, tone: .info, children: "Open"))
            case .waiting:
              PMBadge(
                props: .init(variant: .soft, tone: .warning, children: "Waiting on the customer")
              )
            case .solved:
              PMBadge(props: .init(variant: .soft, tone: .success, children: "Solved"))
            }
            if model.isAssigned {
              PMInline(
                props: .init(
                  gap: .s2,
                  align: .center,
                  children: AnyView(
                    Group {
                      PMAvatar(props: .init(name: model.assignee, size: .sm))
                      PMText(props: .init(children: AnyView(Text(verbatim: model.assignee))))
                    }
                  )
                )
              )
            } else {
              PMText(
                props: .init(tone: .secondary, children: AnyView(Text(verbatim: "Unassigned")))
              )
            }
          }
        ),
        actions: AnyView(
          PMButton(props: .init(label: "Reply", icon: .comment, onClick: actions.onReply))
        ),
        aside: AnyView(
          PMCard(
            props: .init(
              children: AnyView(
                PMTimeline(props: .init(events: model.history, label: "Ticket history"))
              )
            )
          )
        ),
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s4,
              children: AnyView(
                Group {
                  ForEach(model.replies, id: \.id) { reply in
                    PMCard(
                      props: .init(
                        children: AnyView(
                          PMStack(
                            props: .init(
                              gap: .s3,
                              children: AnyView(
                                Group {
                                  PMInline(
                                    props: .init(
                                      gap: .s2,
                                      align: .center,
                                      children: AnyView(
                                        Group {
                                          PMAvatar(props: .init(name: reply.author, size: .sm))
                                          PMText(
                                            props: .init(
                                              children: AnyView(Text(verbatim: reply.author))
                                            )
                                          )
                                          if reply.isInternal {
                                            PMBadge(
                                              props: .init(
                                                variant: .outline,
                                                tone: .neutral,
                                                children: "Internal note"
                                              )
                                            )
                                          }
                                        }
                                      )
                                    )
                                  )
                                  PMText(
                                    props: .init(children: AnyView(Text(verbatim: reply.body)))
                                  )
                                  PMInline(
                                    props: .init(
                                      children: AnyView(
                                        PMButton(
                                          props: .init(
                                            label: "Quote",
                                            appearance: .ghostNeutral,
                                            size: .sm,
                                            icon: .quote,
                                            onClick: { actions.onQuote(reply.id) }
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
                  composer
                }
              )
            )
          )
        )
      )
    )
  }
}

extension TicketActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onBack: {},
    onReply: {},
    onQuote: { _ in }
  )
}
