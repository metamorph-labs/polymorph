// Emitted from a screen spec (`polymorph-screen/1`): `AccessView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `AccessView` shows. `loadStatus` says which of the four load states it is in.
struct AccessModel {
  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: AccessWords
  var tokens: [TokenRow]
  var emptyState: PMEmptyStateProps
  /// The commands that install the CLI and sign in.
  var setup: String
  var copied: String
}

/// The code the app supplies to `AccessView`, one closure per action.
struct AccessActions {
  let onOpen: @MainActor (String) -> Void
  let onCreate: @MainActor () -> Void
  /// Loads the screen again after it failed.
  let onRetry: @MainActor () -> Void
}

/// The API tokens: who made each and what it can do, and how to set up the command line.
@MainActor
struct AccessView: View {
  let model: AccessModel
  let actions: AccessActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        emptyState: model.emptyState,
        description: model.words.description,
        actions: AnyView(
          PMButton(
            props: .init(
              label: model.words.create,
              appearance: .solidAccent,
              icon: .add,
              onClick: actions.onCreate
            )
          )
        ),
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s5,
              children: AnyView(
                Group {
                  PMList(
                    props: .init(
                      label: model.words.list,
                      children: AnyView(
                        ForEach(model.tokens, id: \.id) { token in
                          PMList.Item(
                            props: .init(
                              title: token.title,
                              description: token.line,
                              meta: token.meta,
                              onSelect: { actions.onOpen(token.id) }
                            )
                          )
                        }
                      )
                    )
                  )
                  PMCard(
                    props: .init(
                      title: model.words.cliTitle,
                      children: AnyView(
                        PMStack(
                          props: .init(
                            gap: .s3,
                            children: AnyView(
                              Group {
                                PMText(
                                  props: .init(
                                    tone: .secondary,
                                    children: AnyView(Text(verbatim: model.words.cliBody))
                                  )
                                )
                                PMCodeBlock(
                                  props: .init(
                                    label: model.words.cliLabel,
                                    copyLabel: model.words.cliLabel,
                                    copiedLabel: model.copied,
                                    children: model.setup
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
  }
}

extension AccessActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onOpen: { _ in },
    onCreate: {},
    onRetry: {}
  )
}
