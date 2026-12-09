// Emitted from a screen spec (`polymorph-screen/1`): `LockView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `LockView` shows. `loadStatus` says which of the four load states it is in.
struct LockModel {
  var loadStatus: PMLoadStatus
  /// The page's words.
  var words: LockWords
  /// The desk is locked, with the person's first name.
  var title: String
  /// The PIN every account starts with, while the person still holds it.
  var hint: String?
  var pin: String
  /// Why the PIN was refused, after an unlock that failed.
  var pinError: String?
}

/// The code the app supplies to `LockView`, one closure per action.
struct LockActions {
  let onPinChange: @MainActor (String) -> Void
  /// Unlocks, or says why it cannot.
  let onSubmit: @MainActor () -> Void
  let onSignOut: @MainActor () -> Void
}

/// The locked desk: the person stays signed in and their work is kept, and nothing else is drawn
/// until they enter their own PIN. Signing out is the other way on, for a desk somebody else takes
/// over.
@MainActor
struct LockView: View {
  let model: LockModel
  let actions: LockActions

  var body: some View {
    PMAuthPage(
      props: .init(
        loadStatus: model.loadStatus,
        title: model.title,
        brand: AnyView(
          PMBadge(props: .init(variant: .solid, tone: .accent, children: model.words.product))
        ),
        onSubmit: actions.onSubmit,
        description: AnyView(Text(verbatim: model.words.description)),
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s6,
              children: AnyView(
                Group {
                  PMFormField(
                    props: .init(
                      label: model.words.pin,
                      description: model.hint,
                      error: model.pinError,
                      required: true,
                      id: "pin",
                      children: AnyView(
                        PMPasswordInput(
                          props: .init(
                            toggleLabel: model.words.show,
                            value: model.pin,
                            onChange: actions.onPinChange,
                            autoComplete: .currentPassword
                          )
                        )
                      )
                    )
                  )
                  PMStack(
                    props: .init(
                      gap: .s3,
                      children: AnyView(
                        Group {
                          PMButton(
                            props: .init(label: model.words.submit, icon: .unlocked, type: .submit)
                          )
                          PMButton(
                            props: .init(
                              label: model.words.signOut,
                              appearance: .ghostNeutral,
                              onClick: actions.onSignOut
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

extension LockActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onPinChange: { _ in },
    onSubmit: {},
    onSignOut: {}
  )
}
