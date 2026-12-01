// SettingsPage (`design/archetypes/settings-page.md`): the settings screen. The
// page header and the SettingsRow groups in one readable column, the gutter
// between header and groups and between groups. No actions row: settings apply
// at once, and a screen that needs a save bar is a FormPage.
//
// The load status (`design/native/screen-contract.md`): `loading` draws
// Skeleton rows in place of the groups, `failed` a danger Alert in their place,
// and `empty` is `ready`.
//
// `backLabel` and `onBack` are the header's way back, drawn above the title
// when both are given: a section of settings reached from the list of them.

import PolymorphTokens
import SwiftUI

public struct PMSettingsPage: PMSettingsPageRendering {
  @Environment(\.pmTheme) private var theme
  private let props: PMSettingsPageProps

  public init(props: PMSettingsPageProps) {
    self.props = props
  }

  public var body: some View {
    let space = theme.defaultDensity.space
    let status = props.loadStatus

    PMPage(measure: PMRecipe.settingsPageMeasure, member: "SettingsPage", status: status) {
      PMPageHeader(
        props: PMPageHeaderProps(
          title: props.title, backLabel: props.backLabel, onBack: props.onBack,
          description: props.description))
      switch status {
      case .ready, .empty:
        props.children
      case .loading:
        PMPagePanel {
          PMPageSkeletonRows().padding(space.s6)
        }
      case .failed(let message):
        PMPageFailure(message: message, onRetry: props.onRetry)
      }
    }
  }
}

/// SettingsPage's states: the four load states, over two groups, each naming
/// what its body holds (`contains`).
public struct SettingsPageStates: PMStates {
  public let member = "SettingsPage"

  public init() {}

  private static let title = "Settings"
  private static let description = "How this workspace behaves for everyone in it."
  private static let failure = "Settings could not be loaded."

  private func row(_ label: String, _ control: String) -> some View {
    PMSettingsRow(
      props: PMSettingsRowProps(
        label: label,
        control: AnyView(
          PMButton(props: PMButtonProps(label: control, appearance: .outlineNeutral, size: .sm)))))
  }

  private func groups() -> PMContent {
    AnyView(
      Group {
        PMSettingsRow.Group(
          props: PMSettingsRowGroupProps(
            title: "Notifications",
            children: AnyView(Group { row("Email digests", "On"); row("Mobile push", "Off") })))
        PMSettingsRow.Group(
          props: PMSettingsRowGroupProps(
            title: "Data", children: AnyView(row("Export data", "Download"))))
      })
  }

  private func page(_ status: PMLoadStatus) -> some View {
    PMSettingsPage(
      props: PMSettingsPageProps(
        loadStatus: status, onRetry: {}, title: Self.title, description: Self.description,
        children: groups())
    )
  }

  public var entries: [PMStateEntry] {
    [
      PMStateEntry("ready", expect: ["status": "ready", "contains": "SettingsRow"]) {
        page(.ready)
      },
      PMStateEntry("loading", expect: ["status": "loading", "contains": "Skeleton"]) {
        page(.loading)
      },
      PMStateEntry("empty", expect: ["status": "empty", "contains": "SettingsRow"]) {
        page(.empty)
      },
      PMStateEntry("failed", expect: ["status": "failed", "contains": "Alert"]) {
        page(.failed(message: Self.failure))
      },
      PMStateEntry(
        "a way back — the back above the title, before the h1",
        expect: [
          "status": "ready", "contains": "Button[variant=ghost tone=neutral size=sm],SettingsRow",
        ]
      ) {
        PMSettingsPage(
          props: PMSettingsPageProps(
            loadStatus: .ready, title: "Notifications", backLabel: "Back to settings",
            onBack: {},
            children: AnyView(
              PMSettingsRow.Group(
                props: PMSettingsRowGroupProps(
                  title: "Email", children: AnyView(row("Daily digest", "On")))))))
      },
    ]
  }
}
