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
        actions: AnyView(
          PMButton(props: .init(icon: .comment, label: "Reply", onClick: actions.onReply))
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
        backLabel: "Back to inbox",
        children: AnyView(
          PMStack(
            props: .init(
              children: AnyView(
                Group {
                  ForEach(model.replies, id: \.id) { reply in
                    PMCard(
                      props: .init(
                        children: AnyView(
                          PMStack(
                            props: .init(
                              children: AnyView(
                                Group {
                                  PMInline(
                                    props: .init(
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
                                                children: "Internal note",
                                                tone: .neutral,
                                                variant: .outline
                                              )
                                            )
                                          }
                                        }
                                      ),
                                      gap: .s2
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
                                            icon: .quote,
                                            label: "Quote",
                                            onClick: { actions.onQuote(reply.id) },
                                            size: .sm,
                                            appearance: .ghostNeutral
                                          )
                                        )
                                      )
                                    )
                                  )
                                }
                              ),
                              gap: .s3
                            )
                          )
                        )
                      )
                    )
                  }
                  composer
                }
              ),
              gap: .s4
            )
          )
        ),
        meta: AnyView(
          Group {
            switch model.status {
            case .open:
              PMBadge(props: .init(children: "Open", tone: .info, variant: .soft))
            case .waiting:
              PMBadge(
                props: .init(children: "Waiting on the customer", tone: .warning, variant: .soft)
              )
            case .solved:
              PMBadge(props: .init(children: "Solved", tone: .success, variant: .soft))
            }
            if model.isAssigned {
              PMInline(
                props: .init(
                  align: .center,
                  children: AnyView(
                    Group {
                      PMAvatar(props: .init(name: model.assignee, size: .sm))
                      PMText(props: .init(children: AnyView(Text(verbatim: model.assignee))))
                    }
                  ),
                  gap: .s2
                )
              )
            } else {
              PMText(
                props: .init(children: AnyView(Text(verbatim: "Unassigned")), tone: .secondary)
              )
            }
          }
        ),
        onBack: actions.onBack,
        title: model.subject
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
