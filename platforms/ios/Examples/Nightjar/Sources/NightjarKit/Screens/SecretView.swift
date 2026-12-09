// Emitted from a screen spec (`polymorph-screen/1`): `SecretView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `SecretView` shows. `loadStatus` says which of the four load states it is in.
struct SecretModel {
  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: AccessWords
  var title: String
  var secret: String
  /// The commands that sign the CLI in with the token.
  var usage: String
  var copied: String
}

/// The code the app supplies to `SecretView`, one closure per action.
struct SecretActions {
  let onDone: @MainActor () -> Void
  let onRetry: @MainActor () -> Void
}

/// A token's secret, shown once after it is made or rotated, or when its owner asks for it.
@MainActor
struct SecretView: View {
  let model: SecretModel
  let actions: SecretActions

  var body: some View {
    PMFormPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.title,
        actions: AnyView(
          PMButton(props: .init(label: model.words.done, icon: .confirm, type: .submit))
        ),
        onSubmit: actions.onDone,
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s5,
              children: AnyView(
                Group {
                  PMAlert(
                    props: .init(
                      tone: .warning,
                      children: AnyView(Text(verbatim: model.words.secretDescription))
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: model.words.field,
                      children: AnyView(
                        PMInline(
                          props: .init(
                            gap: .s2,
                            align: .center,
                            children: AnyView(
                              Group {
                                PMPasswordInput(
                                  props: .init(
                                    toggleLabel: model.words.toggle,
                                    value: model.secret,
                                    readOnly: true,
                                    ariaLabel: model.words.field
                                  )
                                )
                                PMCopyButton(
                                  props: .init(
                                    value: model.secret,
                                    label: model.words.copySecret,
                                    copiedLabel: model.copied
                                  )
                                )
                              }
                            )
                          )
                        )
                      )
                    )
                  )
                  PMStack(
                    props: .init(
                      gap: .s2,
                      children: AnyView(
                        Group {
                          PMText(
                            props: .init(
                              size: .sm,
                              tone: .secondary,
                              children: AnyView(Text(verbatim: model.words.usage))
                            )
                          )
                          PMCodeBlock(
                            props: .init(
                              label: model.words.usage,
                              copyLabel: model.words.copyUsage,
                              copiedLabel: model.copied,
                              children: model.usage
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
}

extension SecretActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onDone: {},
    onRetry: {}
  )
}
