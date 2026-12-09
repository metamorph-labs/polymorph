// Emitted from a screen spec (`polymorph-screen/1`): `HomeView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `HomeView` shows. `loadStatus` says which of the four load states it is in.
struct HomeModel {
  var loadStatus: PMLoadStatus
  /// The greeting, with the person's first name.
  var title: String
  /// Pages, changes this week, open threads, pages to check.
  var stats: [PMStatProps]
  /// Whether the first steps show: for an account that follows and stars nothing.
  var showWelcome: Bool
  /// Three pages most people read in their first week.
  var welcome: [PageRow]
  var hasDrafts: Bool
  /// The pages the person is still writing.
  var drafts: [PageRow]
  /// Each page's latest change, newest first.
  var recent: [PageRow]
  var hasFollowing: Bool
  /// The pages the person follows, last changed first.
  var following: [PageRow]
  var hasStarred: Bool
  var starred: [PageRow]
  var refreshing: Bool
}

/// The code the app supplies to `HomeView`, one closure per action.
struct HomeActions {
  /// Opens the new-page form.
  let onNewPage: @MainActor () -> Void
  let onHideWelcome: @MainActor () -> Void
  /// Opens the editor on a draft.
  let onOpenDraft: @MainActor (String) -> Void
  let onOpenPage: @MainActor (String) -> Void
  /// Opens every change.
  let onSeeAll: @MainActor () -> Void
  /// Opens the person's space.
  let onBrowse: @MainActor () -> Void
  let onRetry: @MainActor () -> Void
  let onRefresh: @MainActor () -> Void
}

/// Brindle's home: the wiki's numbers, what changed lately, the person's drafts, and the pages they
/// follow and star.
@MainActor
struct HomeView: View {
  let model: HomeModel
  let actions: HomeActions

  var body: some View {
    PMDashboard(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.title,
        primary: AnyView(
          Group {
            if model.showWelcome {
              PMDashboard.Panel(
                props: .init(
                  title: "New here? Start with these",
                  children: AnyView(
                    PMStack(
                      props: .init(
                        gap: .s4,
                        children: AnyView(
                          Group {
                            PMText(
                              props: .init(
                                tone: .secondary,
                                children: AnyView(
                                  Text(
                                    verbatim: "Three pages most people read in their first week."
                                  )
                                )
                              )
                            )
                            PMList(
                              props: .init(
                                label: "Pages to start with",
                                children: AnyView(
                                  ForEach(model.welcome, id: \.id) { row in
                                    PMList.Item(
                                      props: .init(
                                        title: row.title,
                                        description: row.description,
                                        onSelect: { actions.onOpenPage(row.id) }
                                      )
                                    )
                                  }
                                )
                              )
                            )
                            PMInline(
                              props: .init(
                                children: AnyView(
                                  PMButton(
                                    props: .init(
                                      label: "Hide these",
                                      appearance: .ghostNeutral,
                                      onClick: actions.onHideWelcome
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
            if model.hasDrafts {
              PMDashboard.Panel(
                props: .init(
                  title: "Your drafts",
                  children: AnyView(
                    PMList(
                      props: .init(
                        label: "Pages you are still writing",
                        children: AnyView(
                          ForEach(model.drafts, id: \.id) { row in
                            PMList.Item(
                              props: .init(
                                title: row.title,
                                description: row.description,
                                onSelect: { actions.onOpenDraft(row.id) },
                                leading: AnyView(
                                  PMBadge(props: .init(tone: .warning, children: "Draft"))
                                ),
                                trailing: AnyView(PMRelativeTime(props: .init(value: row.at)))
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
            PMDashboard.Panel(
              props: .init(
                title: "Recently changed",
                children: AnyView(
                  PMStack(
                    props: .init(
                      gap: .s4,
                      children: AnyView(
                        Group {
                          PMList(
                            props: .init(
                              label: "Pages that changed recently",
                              children: AnyView(
                                ForEach(model.recent, id: \.id) { row in
                                  PMList.Item(
                                    props: .init(
                                      title: row.title,
                                      description: row.description,
                                      onSelect: { actions.onOpenPage(row.id) },
                                      leading: AnyView(
                                        PMAvatar(props: .init(name: row.person, size: .sm))
                                      ),
                                      trailing: AnyView(PMRelativeTime(props: .init(value: row.at)))
                                    )
                                  )
                                }
                              )
                            )
                          )
                          PMInline(
                            props: .init(
                              children: AnyView(
                                PMButton(
                                  props: .init(
                                    label: "See every change",
                                    appearance: .outlineNeutral,
                                    trailingIcon: .next,
                                    onClick: actions.onSeeAll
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
        ),
        description: "What changed while you were away, and the pages you keep close.",
        actions: AnyView(
          PMButton(props: .init(label: "New page", icon: .add, onClick: actions.onNewPage))
        ),
        onRefresh: actions.onRefresh,
        refreshing: model.refreshing,
        refreshLabel: "Check for changes",
        stats: model.stats,
        secondary: AnyView(
          Group {
            PMDashboard.Panel(
              props: .init(
                title: "Following",
                children: AnyView(
                  Group {
                    if model.hasFollowing {
                      PMList(
                        props: .init(
                          label: "Pages you follow",
                          children: AnyView(
                            ForEach(model.following, id: \.id) { row in
                              PMList.Item(
                                props: .init(
                                  title: row.title,
                                  description: row.description,
                                  onSelect: { actions.onOpenPage(row.id) },
                                  trailing: AnyView(PMRelativeTime(props: .init(value: row.at)))
                                )
                              )
                            }
                          )
                        )
                      )
                    } else {
                      PMEmptyState(
                        props: .init(
                          title: "You follow nothing yet",
                          icon: .notification,
                          description: "Follow a page and its changes are listed here. Start with the page you would be lost without.",
                          action: AnyView(
                            PMButton(
                              props: .init(
                                label: "Browse your space",
                                appearance: .outlineNeutral,
                                onClick: actions.onBrowse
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
            PMDashboard.Panel(
              props: .init(
                title: "Starred",
                children: AnyView(
                  Group {
                    if model.hasStarred {
                      PMList(
                        props: .init(
                          label: "Pages you starred",
                          children: AnyView(
                            ForEach(model.starred, id: \.id) { row in
                              PMList.Item(
                                props: .init(
                                  title: row.title,
                                  description: row.description,
                                  onSelect: { actions.onOpenPage(row.id) }
                                )
                              )
                            }
                          )
                        )
                      )
                    } else {
                      PMEmptyState(
                        props: .init(
                          title: "No starred pages",
                          icon: .favorite,
                          description: "Star a page to keep it one tap away."
                        )
                      )
                    }
                  }
                )
              )
            )
          }
        )
      )
    )
  }
}

extension HomeActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onNewPage: {},
    onHideWelcome: {},
    onOpenDraft: { _ in },
    onOpenPage: { _ in },
    onSeeAll: {},
    onBrowse: {},
    onRetry: {},
    onRefresh: {}
  )
}
