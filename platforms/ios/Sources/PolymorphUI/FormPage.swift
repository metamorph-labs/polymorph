// FormPage (`design/archetypes/form-page.md`): the create and edit screen. The
// page header, the cards of fields, and the committing row of actions, in a
// reading column narrower than a list's, because fields wider than the measure
// are hard to scan. The actions row is anchored: a rule above it connects the
// commit to the column it commits, under every theme. A leading action
// (`leadingAction`), such as a destructive tertiary "Delete…", is a group of
// its own at the row's start, and the actions stay together at its end; where
// both do not fit on one line, the actions wrap to a line of their own under
// it, still at the end.
//
// The load status (`design/native/screen-contract.md`): `loading` draws
// Skeletons over the cards and disables the actions row; `failed` puts a
// danger Alert above the cards, which keep what the person typed; `empty` is
// `ready`, because a blank form is its own empty form. The cards are drawn in
// every state at one place in the view tree, hidden while loading, so a change
// of status never rebuilds them: a field keeps its draft and its focus.
//
// `backLabel` and `onBack` are the header's way back, drawn above the title
// when both are given.
//
// Submitting: Return in a field submits through `onSubmit`, as Enter does in
// the web's `<form>`, and so does a `submit` Button in `actions`, which the web
// puts inside the form. A SwiftUI button belongs to no form, so the page hands
// `onSubmit` to the buttons in its actions row (`pmSubmitAction`). A handler
// that refuses the submit marks fields invalid, and once the page is drawn
// with the errors the first invalid field takes focus: keyboard focus for a
// field that takes text, VoiceOver's for any other.
//
// An ErrorSummary's link to `#<id>` moves focus to the control of the
// FormField whose `id` it names, as the web's fragment link focuses the
// control with that id: the page reads the link through the environment's
// `openURL` and hands the fields a focus request (`PMFieldFocusRequest`). A
// link to anywhere else goes on to the app's own `openURL`.

import PolymorphTokens
import SwiftUI

public struct PMFormPage: PMFormPageRendering {
  @Environment(\.pmTheme) private var theme
  @Environment(\.openURL) private var openURL
  @State private var focusRequest: PMFieldFocusRequest?
  /// The invalid fields, in the order they are drawn.
  @State private var invalid: [Namespace.ID] = []
  private let props: PMFormPageProps

  public init(props: PMFormPageProps) {
    self.props = props
  }

  public var body: some View {
    let space = theme.defaultDensity.space
    let status = props.loadStatus
    let (loading, failure): (Bool, String?) =
      switch status {
      case .loading: (true, nil)
      case .ready, .empty: (false, nil)
      case .failed(let message): (false, message)
      }

    PMPage(measure: PMRecipe.formPageMeasure, member: "FormPage", status: status) {
      PMPageHeader(
        props: PMPageHeaderProps(
          title: props.title, backLabel: props.backLabel, onBack: props.onBack,
          description: props.description))
      if let failure {
        // Above the cards, which keep what the person typed.
        PMPageFailure(message: failure, onRetry: props.onRetry)
      }
      ZStack(alignment: .top) {
        cards
          .opacity(loading ? 0 : 1)
          .accessibilityHidden(loading)
          .allowsHitTesting(!loading)
        if loading {
          PMPagePanel {
            PMPageSkeletonRows(rows: 3).padding(space.s6)
          }
        }
      }
      actionsRow
      .padding(.top, space.s5)
      .overlay(alignment: .top) { PMRule(theme.colors.borderSubtle) }
      .disabled(loading)
    }
  }

  /// The committing row: the actions at its end. With `leadingAction` it is a
  /// wrapping row (`form-page.md`): the leading action at the start and the
  /// actions at the end of one line while both fit, and the actions at the
  /// end of a line of their own under it when they do not.
  @ViewBuilder
  private var actionsRow: some View {
    let space = theme.defaultDensity.space
    let actions = props.actions
      .environment(\.pmSubmitAction, props.onSubmit.map { _ in submit })
    if let leading = props.leadingAction {
      ViewThatFits(in: .horizontal) {
        HStack(spacing: space.s3) {
          leading
          Spacer(minLength: 0)
          actions
        }
        VStack(alignment: .leading, spacing: space.s3) {
          leading
          actions.frame(maxWidth: .infinity, alignment: .trailing)
        }
      }
    } else {
      HStack(spacing: space.s3) {
        Spacer(minLength: 0)
        actions
      }
    }
  }

  /// The cards of fields; Return in a field submits, and a link to a field
  /// moves focus to its control.
  private var cards: some View {
    VStack(alignment: .leading, spacing: theme.defaultDensity.space.s6) {
      props.children
    }
    .frame(maxWidth: .infinity, alignment: .topLeading)
    .onSubmit { submit() }
    .onPreferenceChange(PMInvalidFieldsKey.self) { invalid = $0 }
    .environment(\.pmFieldFocusRequest, focusRequest)
    .environment(\.openURL, OpenURLAction(handler: open))
  }

  /// Submits through `onSubmit`. A handler that refuses marks fields invalid,
  /// and once the page is drawn with the errors the first invalid field takes
  /// focus, as the web's form focuses it (`form-page.md`, A11y).
  private func submit() {
    guard let onSubmit = props.onSubmit else { return }
    onSubmit()
    // The errors the handler set are drawn, and the fields report them, before
    // the main queue runs this.
    DispatchQueue.main.async {
      guard let first = invalid.first else { return }
      focusRequest = PMFieldFocusRequest(place: first, serial: (focusRequest?.serial ?? 0) + 1)
    }
  }

  /// A link to `#<id>` asks the field `id` names for focus; any other link
  /// goes on to the app's `openURL`.
  private func open(_ url: URL) -> OpenURLAction.Result {
    guard let id = PMFieldFocusRequest.fieldId(of: url) else {
      openURL(url)
      return .handled
    }
    focusRequest = PMFieldFocusRequest(id: id, serial: (focusRequest?.serial ?? 0) + 1)
    return .handled
  }
}

/// FormPage's states: the four load states, the failed one keeping its fields.
/// Each names what its body holds (`contains`): the fields while they show,
/// the Skeletons while loading, and the Alert above the fields when loading
/// failed.
public struct FormPageStates: PMStates {
  public let member = "FormPage"

  public init() {}

  private static let title = "New ticket"
  private static let description = "Describe the problem; we reply within a day."
  private static let create = "Create ticket"
  private static let cancel = "Cancel"
  private static let subject = "Subject"
  private static let typed = "Refund for a duplicate charge"
  private static let fields = [("Customer", "Ada Lovelace"), ("Plan", "Business")]
  private static let failure = "The ticket could not be saved. Try again in a moment."

  private func card() -> PMContent {
    AnyView(
      PMCard(
        props: PMCardProps(
          children: AnyView(
            PMStack(
              props: PMStackProps(
                gap: .s5,
                children: AnyView(
                  Group {
                    PMFormField(
                      props: PMFormFieldProps(
                        label: Self.subject,
                        children: AnyView(
                          PMInput(props: PMInputProps(defaultValue: Self.typed)))))
                    PMDescriptionList(
                      props: PMDescriptionListProps(
                        items: Self.fields.map {
                          PMDescriptionListItem(term: $0.0, detail: AnyView(Text($0.1)))
                        }))
                  })))))))
  }

  private func page(_ status: PMLoadStatus) -> some View {
    PMFormPage(
      props: PMFormPageProps(
        loadStatus: status,
        onRetry: {},
        title: Self.title,
        actions: actions(),
        description: Self.description,
        onSubmit: {},
        children: card())
    )
  }

  private func actions() -> PMContent {
    AnyView(
      Group {
        PMButton(props: PMButtonProps(label: Self.cancel, appearance: .ghostNeutral))
        PMButton(props: PMButtonProps(label: Self.create, type: .submit))
      })
  }

  public var entries: [PMStateEntry] {
    [
      PMStateEntry("ready", expect: ["status": "ready", "contains": "FormField,Input"]) {
        page(.ready)
      },
      PMStateEntry("loading", expect: ["status": "loading", "contains": "Skeleton"]) {
        page(.loading)
      },
      PMStateEntry("empty", expect: ["status": "empty", "contains": "FormField,Input"]) {
        page(.empty)
      },
      PMStateEntry(
        "failed, the fields kept", expect: ["status": "failed", "contains": "Alert,Input"]
      ) {
        page(.failed(message: Self.failure))
      },
      PMStateEntry(
        "a way back — the back above the title, before the h1",
        expect: [
          "status": "ready", "contains": "Button[variant=ghost tone=neutral size=sm],FormField,Input",
        ]
      ) {
        PMFormPage(
          props: PMFormPageProps(
            loadStatus: .ready, title: "Edit ticket", actions: actions(),
            backLabel: "Back to T-2041", onBack: {}, onSubmit: {}, children: card()))
      },
    ]
  }
}
