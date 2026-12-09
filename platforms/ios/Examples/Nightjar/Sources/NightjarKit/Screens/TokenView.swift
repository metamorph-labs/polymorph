// Emitted from a screen spec (`polymorph-screen/1`): `TokenView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `TokenView` shows. `loadStatus` says which of the four load states it is in.
struct TokenModel {
  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: AccessWords
  var title: String
  var meta: String
  var expired: Bool
  var scopes: [String]
  var facts: [PMDescriptionListItem]
  var rotating: Bool
  var rotateTitle: String
  var revoking: Bool
  var revokeTitle: String
  var cancel: String
}

/// The code the app supplies to `TokenView`, one closure per action.
struct TokenActions {
  let onReveal: @MainActor () -> Void
  /// Asks to confirm rotating it.
  let onRotate: @MainActor () -> Void
  /// Asks to confirm revoking it.
  let onRevoke: @MainActor () -> Void
  let onRotatingChange: @MainActor (Bool) -> Void
  let onConfirmRotate: @MainActor () -> Void
  let onRevokingChange: @MainActor (Bool) -> Void
  let onConfirmRevoke: @MainActor () -> Void
  /// Loads the screen again after it failed.
  let onRetry: @MainActor () -> Void
}

/// One API token: what it can do, who made it, when it was last used, and the ways to see, replace
/// or end it.
@MainActor
struct TokenView: View {
  let model: TokenModel
  let actions: TokenActions

  var body: some View {
    PMDetailPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.title,
        meta: AnyView(
          PMStack(
            props: .init(
              gap: .s2,
              children: AnyView(
                Group {
                  PMInline(
                    props: .init(
                      gap: .s1,
                      wrap: true,
                      children: AnyView(
                        Group {
                          if model.expired {
                            PMBadge(props: .init(tone: .danger, children: model.words.expired))
                          }
                          ForEach(model.scopes, id: \.self) { scope in
                            PMBadge(props: .init(variant: .outline, children: scope))
                          }
                        }
                      )
                    )
                  )
                  PMText(
                    props: .init(
                      size: .sm,
                      tone: .secondary,
                      children: AnyView(Text(verbatim: model.meta))
                    )
                  )
                }
              )
            )
          )
        ),
        actions: AnyView(
          PMInline(
            props: .init(
              gap: .s2,
              wrap: true,
              children: AnyView(
                Group {
                  PMButton(
                    props: .init(
                      label: model.words.reveal,
                      appearance: .solidAccent,
                      icon: .key,
                      onClick: actions.onReveal
                    )
                  )
                  PMButton(
                    props: .init(
                      label: model.words.rotate,
                      appearance: .outlineNeutral,
                      icon: .refresh,
                      onClick: actions.onRotate
                    )
                  )
                  PMButton(
                    props: .init(
                      label: model.words.revoke,
                      appearance: .outlineDanger,
                      icon: .delete,
                      onClick: actions.onRevoke
                    )
                  )
                }
              )
            )
          )
        ),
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
                  PMConfirmDialog(
                    props: .init(
                      title: model.rotateTitle,
                      confirmLabel: model.words.rotateConfirm,
                      onConfirm: actions.onConfirmRotate,
                      description: model.words.rotateBody,
                      tone: .accent,
                      cancelLabel: model.cancel,
                      open: model.rotating,
                      onOpenChange: actions.onRotatingChange
                    )
                  )
                  PMConfirmDialog(
                    props: .init(
                      title: model.revokeTitle,
                      confirmLabel: model.words.revokeConfirm,
                      onConfirm: actions.onConfirmRevoke,
                      description: model.words.revokeBody,
                      tone: .danger,
                      cancelLabel: model.cancel,
                      open: model.revoking,
                      onOpenChange: actions.onRevokingChange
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

extension TokenActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onReveal: {},
    onRotate: {},
    onRevoke: {},
    onRotatingChange: { _ in },
    onConfirmRotate: {},
    onRevokingChange: { _ in },
    onConfirmRevoke: {},
    onRetry: {}
  )
}
