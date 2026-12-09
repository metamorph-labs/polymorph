// Emitted from a screen spec (`polymorph-screen/1`): `SignInView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `SignInView` shows. `loadStatus` says which of the four load states it is in.
struct SignInModel {
  enum Refusal: String {
    case none, wrong, provider
  }

  var loadStatus: PMLoadStatus
  /// The screen's words.
  var words: SignInWords
  /// The stand-in provider's words.
  var provider: ProviderWords
  var email: String
  var emailError: String?
  var password: String
  var passwordError: String?
  /// Why the last try did not sign in.
  var refusal: Refusal
  var providing: Bool
  /// The stand-in's button, with the person.
  var continueAs: String
  var resetting: Bool
}

/// The code the app supplies to `SignInView`, one closure per action.
struct SignInActions {
  let onEmailChange: @MainActor (String) -> Void
  let onPasswordChange: @MainActor (String) -> Void
  /// Signs in with the email and password.
  let onSubmit: @MainActor () -> Void
  let onForgot: @MainActor () -> Void
  let onSignUp: @MainActor () -> Void
  /// Signs in as Marta.
  let onDemo: @MainActor () -> Void
  /// Opens the stand-in for the provider.
  let onProvider: @MainActor () -> Void
  let onCloseProvider: @MainActor () -> Void
  let onProvidingChange: @MainActor (Bool) -> Void
  /// Signs in as the stand-in's person.
  let onContinue: @MainActor () -> Void
  let onResettingChange: @MainActor (Bool) -> Void
  /// Puts the demo back as it started.
  let onReset: @MainActor () -> Void
}

/// Sign in to Fennel with an email and a password, with the stand-in provider, or as Marta, the
/// made-up illustrator; and put the demo back as it started.
@MainActor
struct SignInView: View {
  let model: SignInModel
  let actions: SignInActions

  var body: some View {
    PMAuthPage(
      props: .init(
        loadStatus: model.loadStatus,
        title: model.words.title,
        brand: AnyView(
          PMBadge(props: .init(variant: .solid, tone: .accent, icon: .ledger, children: "Fennel"))
        ),
        onSubmit: actions.onSubmit,
        cardFooter: AnyView(
          PMInline(
            props: .init(
              gap: .s2,
              align: .center,
              wrap: true,
              children: AnyView(
                Group {
                  PMText(
                    props: .init(
                      size: .sm,
                      tone: .secondary,
                      children: AnyView(Text(verbatim: model.words.none))
                    )
                  )
                  PMButton(
                    props: .init(
                      label: model.words.signUp,
                      appearance: .ghostAccent,
                      size: .sm,
                      onClick: actions.onSignUp
                    )
                  )
                }
              )
            )
          )
        ),
        footer: AnyView(
          PMConfirmDialog(
            props: .init(
              title: model.words.resetTitle,
              confirmLabel: model.words.resetConfirm,
              onConfirm: actions.onReset,
              description: model.words.resetDescription,
              tone: .danger,
              trigger: AnyView(
                PMButton(
                  props: .init(
                    label: model.words.resetTrigger,
                    appearance: .ghostNeutral,
                    size: .sm,
                    icon: .refresh
                  )
                )
              ),
              open: model.resetting,
              onOpenChange: actions.onResettingChange
            )
          )
        ),
        description: AnyView(Text(verbatim: model.words.description)),
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s4,
              children: AnyView(
                Group {
                  switch model.refusal {
                  case .wrong:
                    PMAlert(
                      props: .init(
                        tone: .danger,
                        title: model.words.wrongTitle,
                        children: AnyView(Text(verbatim: model.words.wrongBody))
                      )
                    )
                  case .provider:
                    PMAlert(
                      props: .init(
                        tone: .info,
                        title: model.words.providerTitle,
                        children: AnyView(Text(verbatim: model.words.providerBody))
                      )
                    )
                  default:
                    EmptyView()
                  }
                  PMFormField(
                    props: .init(
                      label: model.words.email,
                      error: model.emailError,
                      children: AnyView(
                        PMInput(
                          props: .init(
                            value: model.email,
                            onChange: actions.onEmailChange,
                            type: .email,
                            autoComplete: "email"
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: model.words.password,
                      labelEnd: AnyView(
                        PMButton(
                          props: .init(
                            label: model.words.forgot,
                            appearance: .ghostAccent,
                            size: .sm,
                            onClick: actions.onForgot
                          )
                        )
                      ),
                      error: model.passwordError,
                      children: AnyView(
                        PMPasswordInput(
                          props: .init(
                            toggleLabel: "Show the password",
                            value: model.password,
                            onChange: actions.onPasswordChange,
                            autoComplete: .currentPassword
                          )
                        )
                      )
                    )
                  )
                  PMButton(props: .init(label: model.words.submit, icon: .signin, type: .submit))
                  PMSeparator(props: .init(label: model.provider.or))
                  PMProviderButton(
                    props: .init(
                      provider: .google,
                      label: model.provider.google,
                      onClick: actions.onProvider
                    )
                  )
                  PMCard(
                    props: .init(
                      title: model.words.demoTitle,
                      description: model.words.demoBody,
                      children: AnyView(
                        PMButton(
                          props: .init(
                            label: model.words.demoAction,
                            appearance: .outlineNeutral,
                            icon: .user,
                            onClick: actions.onDemo
                          )
                        )
                      )
                    )
                  )
                  PMDialog(
                    props: .init(
                      title: model.provider.title,
                      open: model.providing,
                      onOpenChange: actions.onProvidingChange,
                      description: model.provider.description,
                      footer: AnyView(
                        PMInline(
                          props: .init(
                            gap: .s2,
                            justify: .end,
                            wrap: true,
                            children: AnyView(
                              Group {
                                PMButton(
                                  props: .init(
                                    label: model.provider.cancel,
                                    appearance: .outlineNeutral,
                                    onClick: actions.onCloseProvider
                                  )
                                )
                                PMButton(
                                  props: .init(label: model.continueAs, onClick: actions.onContinue)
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

extension SignInActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onEmailChange: { _ in },
    onPasswordChange: { _ in },
    onSubmit: {},
    onForgot: {},
    onSignUp: {},
    onDemo: {},
    onProvider: {},
    onCloseProvider: {},
    onProvidingChange: { _ in },
    onContinue: {},
    onResettingChange: { _ in },
    onReset: {}
  )
}
