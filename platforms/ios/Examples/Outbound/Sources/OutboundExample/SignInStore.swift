// Sign in: a phone number, then a six-digit code. Any number of seven digits
// or more is sent a code and any six digits verify it, and either provider
// signs in at once: the demo has no account behind it. Each step is a screen
// emitted from its own spec (`Screens/sign-in-*.json`).

import Foundation
import Observation
import PolymorphUI

@MainActor @Observable
final class SignInStore {
  enum Step: Sendable {
    case phone, code
  }

  private let app: AppModel
  /// The address of the picture that opens the card.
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

  var phoneModel: SignInPhoneModel {
    SignInPhoneModel(
      loadStatus: .ready, picture: picture, phone: phone, phoneError: phoneError)
  }

  var phoneActions: SignInPhoneActions {
    SignInPhoneActions(
      onPhoneChange: {
        self.phone = $0
        self.phoneError = nil
      },
      onSendCode: { Editing.end { self.sendCode() } },
      onMicrosoft: { self.app.signIn() },
      onGoogle: { self.app.signIn() })
  }

  var codeModel: SignInCodeModel {
    SignInCodeModel(loadStatus: .ready, code: code, codeError: codeError)
  }

  var codeActions: SignInCodeActions {
    SignInCodeActions(
      onCodeChange: {
        self.code = $0
        self.codeError = nil
      },
      onCodeComplete: { _ in self.verify() },
      onVerify: { Editing.end { self.verify() } },
      onBack: { self.back() })
  }
}
