// Making and opening an account, as the web's account pages do: sign up with
// a password whose strength is shown as it is typed, or with the stand-in
// provider; the six-digit code, shown on the screen because nothing is sent;
// sign in (emitted from `Screens/sign-in.json`); and a password reset in two
// steps. Sign up, the code and the reset are written by hand: each changes
// which fields it draws as the person goes, and the strength hints follow the
// password on every key.

import PolymorphUI
import SwiftUI

// MARK: Sign in

struct SignInRoute: View {
  @Environment(AppModel.self) private var app
  @State private var email = ""
  @State private var password = ""
  @State private var tried = false
  @State private var refusal = SignInModel.Refusal.none
  @State private var providing = false
  @State private var resetting = false

  var body: some View {
    let words = app.words.signIn
    let provider = app.words.provider
    SignInView(
      model: SignInModel(
        loadStatus: .ready, words: words, provider: provider, email: email,
        emailError: tried && Check.trimmed(email).isEmpty ? words.emailMissing : nil,
        password: password,
        passwordError: tried && password.isEmpty ? words.passwordMissing : nil,
        refusal: refusal, providing: providing,
        continueAs: provider.continueAs(provider.name, provider.email), resetting: resetting),
      actions: SignInActions(
        onEmailChange: {
          email = $0
          refusal = .none
        },
        onPasswordChange: {
          password = $0
          refusal = .none
        },
        onSubmit: submit,
        onForgot: { app.router.entry = [.reset] },
        onSignUp: { app.router.entry = [.signUp] },
        onDemo: {
          app.store.signInDemo()
          enter()
        },
        onProvider: { providing = true },
        onCloseProvider: { providing = false },
        onProvidingChange: { providing = $0 },
        onContinue: {
          providing = false
          app.store.continueWithProvider(
            name: provider.name, email: provider.email, wanted: app.wanted)
          enter()
        },
        onResettingChange: { resetting = $0 },
        onReset: {
          resetting = false
          app.store.reset()
          app.announce(words.resetDone, tone: .success)
        }))
  }

  private func submit() {
    tried = true
    guard !Check.trimmed(email).isEmpty, !password.isEmpty else { return }
    switch app.store.signIn(email: email, password: password) {
    case .signedIn: enter()
    case .wrong: refusal = .wrong
    case .providerOnly: refusal = .provider
    }
  }

  private func enter() {
    let name = app.store.account?.name ?? ""
    app.entered()
    app.announce(app.words.signIn.welcome(name))
  }
}

// MARK: Shared parts

/// The strength of a password as it is typed: a bar, its level in words, and the four hints with
/// whether each is met.
struct StrengthHint: View {
  @Environment(AppModel.self) private var app
  let password: String

  var body: some View {
    let words = app.words.password
    let strength = Password.strength(password)
    let level = words.levels[strength.score]
    let tone: PMProgressTone =
      switch strength.score {
      case 0, 1: .danger
      case 2: .accent
      default: .accent
      }
    PMStack(gap: .s2) {
      PMProgress(value: Double(strength.score) * 25, label: words.says(level), tone: tone)
      PMList(label: words.strength) {
        hint(words.length, strength.length)
        hint(words.mixed, strength.mixed)
        hint(words.digit, strength.digit)
        hint(words.symbol, strength.symbol)
      }
    }
  }

  private func hint(_ text: String, _ met: Bool) -> some View {
    PMList.Item(
      title: text, meta: met ? app.words.password.met : app.words.password.open,
      leading: { PMIcon(name: met ? .success : .indeterminate) })
  }
}

/// The stand-in for a sign-in provider: it says nothing is contacted and signs in as a made-up
/// person.
struct ProviderStandIn: View {
  @Environment(AppModel.self) private var app
  @Binding var open: Bool
  let onContinue: () -> Void

  var body: some View {
    let words = app.words.provider
    PMDialog(
      title: words.title, open: open, onOpenChange: { open = $0 },
      description: words.description,
      footer: {
        PMInline(gap: .s2, justify: .end, wrap: true) {
          PMButton(label: words.cancel, appearance: .outlineNeutral, onClick: { open = false })
          PMButton(
            label: words.continueAs(words.name, words.email), appearance: .solidAccent,
            onClick: {
              open = false
              onContinue()
            })
        }
      }
    ) { EmptyView() }
  }
}

// MARK: Sign up

struct SignUpScreen: View {
  @Environment(AppModel.self) private var app
  @State private var name = ""
  @State private var email = ""
  @State private var password = ""
  @State private var agreed = false
  @State private var tried = false
  @State private var providing = false
  @State private var taken: String?

  private var faults: [(field: String, text: String)] {
    let words = app.words.signUp
    var faults: [(String, String)] = []
    if Check.trimmed(name).isEmpty { faults.append(("name", words.nameMissing)) }
    if Check.trimmed(email).isEmpty {
      faults.append(("email", words.emailMissing))
    } else if !Check.isEmail(email) {
      faults.append(("email", words.emailInvalid))
    } else if taken == Check.normalEmail(email) {
      faults.append(("email", words.emailTaken))
    }
    let strength = Password.strength(password)
    if password.isEmpty {
      faults.append(("password", words.passwordMissing))
    } else if !strength.length {
      faults.append(("password", words.passwordShort))
    } else if strength.score < 2 {
      faults.append(("password", words.passwordWeak))
    }
    if !agreed { faults.append(("terms", words.termsMissing)) }
    return faults
  }

  private func fault(_ field: String) -> String? {
    tried ? faults.first { $0.field == field }?.text : nil
  }

  var body: some View {
    let words = app.words.signUp
    let shown = tried ? faults : []
    PMAuthPage(
      loadStatus: .ready, title: words.title,
      brand: { FennelBrand() },
      onSubmit: submit,
      cardFooter: {
        PMInline(gap: .s2, align: .center, wrap: true) {
          PMText(size: .sm, tone: .secondary) { Text(words.have) }
          PMButton(
            label: words.signIn, appearance: .ghostAccent, size: .sm,
            onClick: { app.router.entry = [.signIn] })
        }
      },
      description: {
        Text(
          app.wanted.flatMap { $0 == .free ? nil : words.plan(app.store.catalog.plan($0).name) }
            ?? words.description)
      }
    ) {
      PMStack(gap: .s4) {
        if !shown.isEmpty {
          PMErrorSummary(
            title: words.summary(shown.count),
            errors: shown.map { PMErrorSummaryError(label: $0.text, fieldId: $0.field) })
        }
        PMFormField(label: words.name, error: fault("name"), required: true) {
          PMInput(value: name, onChange: { name = $0 }, autoComplete: "name")
        }
        PMFormField(
          label: words.email, description: words.emailDescription, error: fault("email"),
          required: true
        ) {
          PMInput(
            value: email,
            onChange: {
              email = $0
              taken = nil
            }, type: .email, autoComplete: "email")
        }
        PMFormField(label: words.password, error: fault("password"), required: true) {
          PMStack(gap: .s2) {
            PMPasswordInput(
              toggleLabel: app.words.password.show, value: password, onChange: { password = $0 },
              autoComplete: .newPassword)
            StrengthHint(password: password)
          }
        }
        PMCheckbox(
          label: words.terms, checked: agreed ? .checked : .unchecked,
          onCheckedChange: { agreed = $0 == .checked }, invalid: fault("terms") != nil)
        PMButton(label: words.submit, appearance: .solidAccent, type: .submit)
        PMSeparator(label: app.words.provider.or)
        PMProviderButton(
          provider: .google, label: app.words.provider.google, onClick: { providing = true })
        ProviderStandIn(open: $providing) {
          app.store.continueWithProvider(
            name: app.words.provider.name, email: app.words.provider.email, wanted: app.wanted)
          app.entered()
        }
      }
    }
  }

  private func submit() {
    tried = true
    if Check.isEmail(email), app.store.taken(email) { taken = Check.normalEmail(email) }
    guard faults.isEmpty else { return }
    app.store.signUp(name: name, email: email, password: password, wanted: app.wanted)
    app.router.entry = [.verify]
  }
}

/// The product's name as the account screens draw it above their card.
struct FennelBrand: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    PMBadge(app.words.product, variant: .solid, tone: .accent, icon: .ledger)
  }
}

// MARK: The code

struct VerifyScreen: View {
  @Environment(AppModel.self) private var app
  @State private var code = ""
  @State private var wrong = false

  var body: some View {
    let words = app.words.verify
    let store = app.store
    if let pending = store.state.pending, pending.purpose == .verify,
      let account = store.pendingAccount
    {
      PMAuthPage(
        loadStatus: .ready, title: words.title,
        brand: { FennelBrand() },
        backAction: {
          PMButton(
            label: words.change, appearance: .ghostNeutral, size: .sm, icon: .back,
            onClick: { app.router.entry = [.signUp] })
        },
        onSubmit: { confirm(code) },
        description: { Text(words.description(account.email)) }
      ) {
        PMStack(gap: .s4) {
          PMAlert(
            tone: .info, title: words.demoTitle,
            action: {
              PMCopyButton(value: pending.code, label: words.copy, copiedLabel: words.copied)
            }
          ) { Text(words.demoBody(Check.spaced(pending.code))) }
          PMFormField(label: words.code, error: wrong ? words.wrong : nil) {
            PMOTPInput(
              length: .length6, value: code,
              onChange: {
                code = $0
                wrong = false
              }, onComplete: { confirm($0) }, invalid: wrong)
          }
          PMButton(label: words.submit, appearance: .solidAccent, type: .submit)
          PMButton(
            label: words.resend, appearance: .outlineNeutral, icon: .refresh,
            onClick: {
              store.resend()
              code = ""
              wrong = false
              app.announce(words.resent)
            })
        }
      }
    } else {
      PMAuthPage(
        loadStatus: .ready, title: words.none, brand: { FennelBrand() },
        description: { Text(words.noneBody) }
      ) {
        PMButton(
          label: app.words.signUp.title, appearance: .solidAccent,
          onClick: { app.router.entry = [.signUp] })
      }
    }
  }

  private func confirm(_ code: String) {
    guard code.count == 6 else {
      wrong = true
      return
    }
    if app.store.verify(code) {
      app.entered()
    } else {
      wrong = true
    }
  }
}

// MARK: A new password

struct ResetScreen: View {
  @Environment(AppModel.self) private var app
  @State private var email = ""
  @State private var emailError: String?
  @State private var code = ""
  @State private var codeWrong = false
  @State private var password = ""
  @State private var passwordError: String?

  var body: some View {
    let words = app.words.reset
    let store = app.store
    if let pending = store.state.pending, pending.purpose == .reset,
      let account = store.state.accounts.first(where: { $0.id == pending.accountId })
    {
      PMAuthPage(
        loadStatus: .ready, title: words.step2Title,
        brand: { FennelBrand() },
        backAction: {
          PMButton(
            label: words.back, appearance: .ghostNeutral, size: .sm, icon: .back,
            onClick: {
              store.state.pending = nil
              app.router.entry = [.signIn]
            })
        },
        onSubmit: { finish(pending.code) },
        description: { Text(words.step2(account.email)) }
      ) {
        PMStack(gap: .s4) {
          PMAlert(
            tone: .info, title: app.words.verify.demoTitle,
            action: {
              PMCopyButton(
                value: pending.code, label: app.words.verify.copy,
                copiedLabel: app.words.verify.copied)
            }
          ) { Text(app.words.verify.demoBody(Check.spaced(pending.code))) }
          PMFormField(label: words.code, error: codeWrong ? words.codeWrong : nil) {
            PMOTPInput(
              length: .length6, value: code,
              onChange: {
                code = $0
                codeWrong = false
              }, invalid: codeWrong)
          }
          PMFormField(label: words.newPassword, error: passwordError) {
            PMStack(gap: .s2) {
              PMPasswordInput(
                toggleLabel: app.words.password.show, value: password,
                onChange: {
                  password = $0
                  passwordError = nil
                }, autoComplete: .newPassword)
              StrengthHint(password: password)
            }
          }
          PMButton(label: words.submit, appearance: .solidAccent, type: .submit)
        }
      }
    } else {
      PMAuthPage(
        loadStatus: .ready, title: words.title,
        brand: { FennelBrand() },
        backAction: {
          PMButton(
            label: words.back, appearance: .ghostNeutral, size: .sm, icon: .back,
            onClick: { app.router.entry = [.signIn] })
        },
        onSubmit: start,
        description: { Text(words.description) }
      ) {
        PMStack(gap: .s4) {
          PMFormField(label: words.email, error: emailError) {
            PMInput(
              value: email,
              onChange: {
                email = $0
                emailError = nil
              }, type: .email, autoComplete: "email")
          }
          PMButton(label: words.send, appearance: .solidAccent, type: .submit)
        }
      }
    }
  }

  private func start() {
    let words = app.words.reset
    guard !Check.trimmed(email).isEmpty else {
      emailError = words.emailMissing
      return
    }
    switch app.store.startReset(email) {
    case .sent: emailError = nil
    case .unknown: emailError = words.unknown
    case .providerOnly: emailError = words.providerOnly
    }
  }

  private func finish(_ expected: String) {
    let words = app.words.signUp
    let strength = Password.strength(password)
    if password.isEmpty {
      passwordError = words.passwordMissing
    } else if !strength.length {
      passwordError = words.passwordShort
    } else if strength.score < 2 {
      passwordError = words.passwordWeak
    } else {
      passwordError = nil
    }
    codeWrong = code != expected
    guard !codeWrong, passwordError == nil else { return }
    if app.store.finishReset(code: code, password: password) {
      app.entered()
      app.announce(app.words.reset.done, tone: .success)
    }
  }
}
