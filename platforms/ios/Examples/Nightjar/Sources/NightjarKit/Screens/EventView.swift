// Emitted from a screen spec (`polymorph-screen/1`): `EventView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `EventView` shows. `loadStatus` says which of the four load states it is in.
struct EventModel {
  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: AuditWords
  var title: String
  var sentence: String
  var facts: [PMDescriptionListItem]
  /// Whether what it was done to has a page.
  var hasTarget: Bool
  /// The entry as stored.
  var record: PMJSONValue
  var recordLabel: String
}

/// The code the app supplies to `EventView`, one closure per action.
struct EventActions {
  let onOpenTarget: @MainActor () -> Void
  /// Loads the screen again after it failed.
  let onRetry: @MainActor () -> Void
}

/// One audit entry: who did what to what, through what, from where, and the record as stored.
@MainActor
struct EventView: View {
  let model: EventModel
  let actions: EventActions

  var body: some View {
    PMDetailPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.title,
        meta: AnyView(
          PMText(props: .init(tone: .secondary, children: AnyView(Text(verbatim: model.sentence))))
        ),
        actions: model.hasTarget
          ? AnyView(
            PMButton(
              props: .init(
                label: model.words.openTarget,
                appearance: .outlineNeutral,
                icon: .forward,
                onClick: actions.onOpenTarget
              )
            )
          )
          : nil,
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s5,
              children: AnyView(
                Group {
                  PMCard(
                    props: .init(
                      children: AnyView(PMDescriptionList(props: .init(items: model.facts)))
                    )
                  )
                  PMCard(
                    props: .init(
                      title: model.words.record,
                      children: AnyView(
                        PMJsonTree(
                          props: .init(
                            data: model.record,
                            label: model.recordLabel,
                            defaultDepth: 2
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

extension EventActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onOpenTarget: {},
    onRetry: {}
  )
}
