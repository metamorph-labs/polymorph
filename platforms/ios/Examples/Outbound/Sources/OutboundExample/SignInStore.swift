// Sign in: a phone number, then a six-digit code. Any number of seven digits
// or more is sent a code and any six digits verify it, and Google or
// Microsoft signs in at once: the demo has no account behind it. Apple signs
// in when Apple's own flow answers, which needs the Sign in with Apple
// capability the demo's target does not have. Both steps are one screen
// emitted from `Screens/sign-in.json`.

import Foundation
import Observation
import PolymorphUI

@MainActor @Observable
final class SignInStore {
  typealias Step = SignInModel.Step

  private let app: AppModel
  /// The name of the picture that opens the card.
  private let picture: String
  private(set) var step: Step = .phone
  var phone = ""
  var code = ""
  private(set) var phoneError: String?
  private(set) var codeError: String?

  init(app: AppModel, picture: String = "") {
    self.app = app
    self.picture = picture
  }

  /// `data.json` has no words for a refused step, so these two are the app's.
  static let phoneFault = "Enter your phone number"
  static let codeFault = "Enter the six-digit code"

  /// Moves to the code step when the number has enough digits.
  func sendCode() {
    guard phone.filter(\.isNumber).count >= 7 else {
      phoneError = Self.phoneFault
      return
    }
    phoneError = nil
    code = ""
    step = .code
  }

  /// Signs in when the code is six digits.
  func verify() {
    guard code.count == 6, code.allSatisfy(\.isNumber) else {
      codeError = Self.codeFault
      return
    }
    codeError = nil
    app.signIn()
  }

  func back() {
    codeError = nil
    step = .phone
  }

  /// What Apple's flow answered: a credential signs in, and an error, the
  /// person's own cancel included, leaves the screen as it was.
  func appleAnswered(signedIn: Bool) {
    if signedIn { app.signIn() }
  }

  var model: SignInModel {
    SignInModel(
      loadStatus: .ready, step: step, picture: picture, phone: phone, phoneError: phoneError,
      code: code, codeError: codeError)
  }

  var actions: SignInActions {
    SignInActions(
      onSubmit: {
        switch self.step {
        case .phone: self.sendCode()
        case .code: self.verify()
        }
      },
      onPhoneChange: {
        self.phone = $0
        self.phoneError = nil
      },
      onGoogle: { self.app.signIn() },
      onMicrosoft: { self.app.signIn() },
      onCodeChange: {
        self.code = $0
        self.codeError = nil
      },
      onCodeComplete: { _ in self.verify() },
      onBack: { self.back() })
  }
}
