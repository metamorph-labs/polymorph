// ProviderButton (`design/components/provider-button.md`): a Button preset for
// signing in with an identity provider. It is Button's outline/neutral cell by
// reference (`PMButtonStyle`), at every size and in every state, with the
// provider's mark in the icon slot (`PMBrandMark`, the foundation's: Google's
// four-colour "G", Microsoft's four squares, GitHub's mark in the text
// colour) and the label after it, on one line, cut with an ellipsis, or
// wrapped at the accessibility text sizes as Button's is. The cell
// is fixed, because a mark is legible and within its provider's terms only on
// a neutral surface. In a column it takes the column's width.
//
// `label` is the whole sentence the app's catalog writes ("Continue with
// Google"), never assembled here. While `loading` the spinner takes the
// mark's place, the label stays, and a press does nothing; the button reports
// "Loading" as its value. Disabled, the button is Button's disabled cell and
// the mark is desaturated and half transparent. A press first commits the
// field being edited, and a `submit` button submits the form it is in, as
// Button's do.
//
// `apple`, which only iOS draws (`design/platforms/ios.json`), is
// AuthenticationServices' own SignInWithAppleButton, because no Polymorph
// package may contain Apple's mark: Apple licenses it only to Apple Developer
// Program members, for their own apps (`provider-button.md`, Apple on iOS).
// The system draws the mark and one of Apple's three titles in the person's
// language, never `label`; the app chooses the title with `pmAppleSignIn`,
// `continue` by default. The button is as tall as a ProviderButton with the
// same label beside it, never under Apple's 30-point floor, and 140 points
// wide at the least; its corners are the theme's control radius, at most a
// capsule. It is Apple's white style in dark mode and its white outlined
// style in light mode, the outlined style beside the other providers' outline
// cell. A press commits the field being edited, runs `onClick`, then hands
// Apple's request to `pmAppleSignIn`'s `onRequest`, and Apple's answer comes
// back through its `onCompletion`; it never submits a form, because the answer
// arrives after the person signs in. Without `pmAppleSignIn` around it, the
// button is disabled, because a press would run Apple's flow and drop its
// answer. Disabled, it takes no presses and is half transparent, as a disabled
// mark is; loading, it takes no presses and reports "Loading", and is drawn
// unchanged, because Apple's button has no busy state to draw.

import AuthenticationServices
import PolymorphTokens
import SwiftUI

public struct PMProviderButton: PMProviderButtonRendering {
  @Environment(\.pmTheme) private var theme
  @Environment(\.pmSubmitAction) private var submitAction
  @Environment(\.dynamicTypeSize) private var typeSize
  @Environment(\.colorScheme) private var colorScheme
  @Environment(\.pmAppleSignIn) private var appleSignIn
  private let props: PMProviderButtonProps

  public init(props: PMProviderButtonProps) {
    self.props = props
  }

  public var body: some View {
    if props.provider == .apple {
      apple
    } else {
      marked
    }
  }

  /// Every provider but Apple: Button's outline/neutral cell with the mark.
  private var marked: some View {
    let size = props.size ?? .md
    let loading = props.loading ?? false
    let disabled = props.disabled ?? false

    return Button {
      guard !loading else { return }
      PMEditing.commit()
      props.onClick?()
      if props.type == .submit { submitAction?() }
    } label: {
      HStack(spacing: PMControlMetrics(size, theme).gap) {
        if loading {
          PMSpinGlyph(controlSize: size)
        } else {
          PMBrandMark(provider: props.provider, size: size, disabled: disabled)
        }
        Text(props.label)
          .pmButtonLine(wraps: typeSize.isAccessibilitySize)
      }
      .frame(maxWidth: .infinity)
    }
    .buttonStyle(
      PMButtonStyle(
        appearance: .outlineNeutral, controlSize: size, iconOnly: false, loading: loading,
        on: false)
    )
    .disabled(disabled)
    .keyboardShortcut(props.type == .submit ? .defaultAction : nil)
    .accessibilityLabel(Text(props.label))
    .modifier(PMProviderBusy(busy: loading))
    .pmMember("ProviderButton", attributes(size, loading: loading, disabled: disabled))
    // The button draws its label, so a settings row keeps it as the row's name.
    .preference(key: PMOwnNameKey.self, value: props.label)
  }

  /// Apple's own button, sized and rounded as the other providers' buttons are.
  private var apple: some View {
    let size = props.size ?? .md
    let metrics = PMControlMetrics(size, theme)
    let loading = props.loading ?? false
    let disabled = (props.disabled ?? false) || appleSignIn == nil

    // The label is never drawn: it sizes the row as it sizes a ProviderButton
    // beside this one, so Apple's button is never the shorter.
    return Text(props.label)
      .pmButtonLine(wraps: typeSize.isAccessibilitySize)
      .pmTextStyle(metrics.label)
      .padding(.horizontal, metrics.padding)
      .frame(
        minWidth: PMGeometry.appleButtonMinimumWidth, maxWidth: .infinity,
        minHeight: Swift.max(metrics.height, PMGeometry.appleButtonMinimumHeight)
      )
      .hidden()
      .overlay {
        SignInWithAppleButton(appleSignIn?.title ?? .continue) { request in
          PMEditing.commit()
          props.onClick?()
          appleSignIn?.onRequest(request)
        } onCompletion: { result in
          appleSignIn?.onCompletion(result)
        }
        .signInWithAppleButtonStyle(colorScheme == .dark ? .white : .whiteOutline)
        .clipShape(RoundedRectangle(cornerRadius: theme.radius.control))
      }
      // The room a Button takes in the layout: the hit target's height, the
      // button drawn at the control's height in it. UIKit still takes Apple's
      // taps over the button's own area.
      .frame(minHeight: theme.defaultDensity.hitTarget)
      .disabled(disabled || loading)
      .opacity(disabled ? PMRecipe.brandMarkDisabledOpacity : 1)
      .modifier(PMProviderBusy(busy: loading))
      // Apple's button is a UIKit control SwiftUI hosts, which UIKit
      // publishes itself and SwiftUI's identifier does not reach, so the
      // member's identity is on the group that contains it, as TimeInput's is.
      .accessibilityElement(children: .contain)
      .pmMember("ProviderButton", attributes(size, loading: loading, disabled: disabled))
  }

  private func attributes(_ size: PMControlSize, loading: Bool, disabled: Bool)
    -> [String: String]
  {
    var attributes = [
      "variant": "outline", "tone": "neutral", "size": size.rawValue,
      "provider": props.provider.rawValue,
    ]
    if loading { attributes["state"] = "loading" }
    if disabled { attributes["disabled"] = "true" }
    return attributes
  }
}

// MARK: - Apple

/// What an app does with Apple's sign-in: the title Apple's button shows, and
/// the handlers Apple's flow calls, which `pmAppleSignIn` puts around the
/// ProviderButtons whose provider is `apple`.
struct PMAppleSignIn {
  let title: SignInWithAppleButton.Label
  let onRequest: @MainActor (ASAuthorizationAppleIDRequest) -> Void
  let onCompletion: @MainActor (Result<ASAuthorization, any Error>) -> Void
}

private struct PMAppleSignInKey: EnvironmentKey {
  static let defaultValue: PMAppleSignIn? = nil
}

extension EnvironmentValues {
  var pmAppleSignIn: PMAppleSignIn? {
    get { self[PMAppleSignInKey.self] }
    set { self[PMAppleSignInKey.self] = newValue }
  }
}

extension View {
  /// Apple's sign-in for every ProviderButton inside whose provider is
  /// `apple` (`provider-button.md`, Apple on iOS). `title` is the one of
  /// Apple's three titles the button shows, in the person's language.
  /// `onRequest` fills the request Apple's button makes when it is pressed:
  /// the scopes to ask for and the nonce. `onCompletion` takes Apple's answer:
  /// the credential to send to the app's server, or the error, which is
  /// `ASAuthorizationError.canceled` when the person closes Apple's sheet.
  /// The app's target needs the Sign in with Apple capability.
  public func pmAppleSignIn(
    title: SignInWithAppleButton.Label = .continue,
    onRequest: @escaping @MainActor (ASAuthorizationAppleIDRequest) -> Void,
    onCompletion: @escaping @MainActor (Result<ASAuthorization, any Error>) -> Void
  ) -> some View {
    environment(
      \.pmAppleSignIn,
      PMAppleSignIn(title: title, onRequest: onRequest, onCompletion: onCompletion))
  }
}

/// While loading, the button's value is the spinner's label, as `aria-busy` is announced.
private struct PMProviderBusy: ViewModifier {
  let busy: Bool

  func body(content: Content) -> some View {
    if busy {
      content.accessibilityValue(Text(PMStrings.loading))
    } else {
      content
    }
  }
}

/// ProviderButton's states, from the spec's States table.
public struct ProviderButtonStates: PMStates {
  public let member = "ProviderButton"

  public init() {}

  private static let google = "Continue with Google"

  public var entries: [PMStateEntry] {
    let sizes = [PMControlSize.sm, .lg].map { size in
      PMStateEntry("size \(size.rawValue)", expect: ["size": size.rawValue]) {
        PMProviderButton(props: PMProviderButtonProps(provider: .google, label: Self.google, size: size))
      }
    }
    return [
      PMStateEntry(
        "google", expect: ["provider": "google", "variant": "outline", "tone": "neutral", "size": "md"]
      ) {
        PMProviderButton(props: PMProviderButtonProps(provider: .google, label: Self.google))
      },
      PMStateEntry("microsoft", expect: ["provider": "microsoft"]) {
        PMProviderButton(
          props: PMProviderButtonProps(provider: .microsoft, label: "Continue with Microsoft"))
      },
      PMStateEntry("github — the mark in the text colour", expect: ["provider": "github"]) {
        PMProviderButton(props: PMProviderButtonProps(provider: .github, label: "Continue with GitHub"))
      },
    ] + sizes + [
      PMStateEntry("loading", expect: ["state": "loading", "value": "Loading"]) {
        PMProviderButton(
          props: PMProviderButtonProps(provider: .google, label: Self.google, loading: true))
      },
      PMStateEntry("disabled — the mark desaturated", expect: ["disabled": "true"]) {
        PMProviderButton(
          props: PMProviderButtonProps(provider: .google, label: Self.google, disabled: true))
      },
      PMStateEntry("a chooser — each the column's width", expect: ["provider": "google"]) {
        ProviderChooser()
      },
      PMStateEntry("localized — a German sentence", expect: ["provider": "google"]) {
        PMProviderButton(props: PMProviderButtonProps(provider: .google, label: "Mit Google fortfahren"))
      },
      PMStateEntry("apple — Apple's own button, on iOS only", expect: ["provider": "apple"]) {
        PMProviderButton(props: PMProviderButtonProps(provider: .apple, label: "Continue with Apple"))
          .pmAppleSignIn(onRequest: { _ in }, onCompletion: { _ in })
      },
    ]
  }
}

/// Three providers in a column, `space-3` apart.
private struct ProviderChooser: View {
  @Environment(\.pmTheme) private var theme

  var body: some View {
    VStack(spacing: theme.defaultDensity.space.s3) {
      PMProviderButton(props: PMProviderButtonProps(provider: .google, label: "Continue with Google"))
      PMProviderButton(
        props: PMProviderButtonProps(provider: .microsoft, label: "Continue with Microsoft"))
      PMProviderButton(props: PMProviderButtonProps(provider: .github, label: "Continue with GitHub"))
    }
  }
}
