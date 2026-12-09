// PageHeader (`design/components/page-header.md`): the title, description and
// actions at the top of a working page. No size, variant or tone: the law keeps
// page headers alike. The title is the page's one top-level heading. The
// actions sit beside the text when both fit on one line, and wrap under it when
// they do not, as the web's wrapping row does; on a phone that is usually below.
// No border: the page body separates the header from what follows. A title
// that wraps keeps its words whole: at a text size where its longest word no
// longer fits the width, it stops growing (`PMWholeWords`), as the system's
// large title does.
//
// The actions are the app's Buttons in an Inline: at most one solid, the rest
// outline or ghost (the hierarchy law, held by review).
//
// With `backLabel` and `onBack` the header draws the page's way back
// (`PMPageBack`) on a row of its own above the title and the actions,
// `space.2` above the title because it belongs to it, and first in reading
// order. A page pushed onto a navigation stack passes neither, because the
// stack's bar draws the system's Back; with one of them alone nothing is
// drawn either, and the header is drawn as it is without them.

import PolymorphTokens
import SwiftUI

public struct PMPageHeader: PMPageHeaderRendering {
  @Environment(\.pmTheme) private var theme
  private let props: PMPageHeaderProps

  public init(props: PMPageHeaderProps) {
    self.props = props
  }

  public var body: some View {
    let space = theme.defaultDensity.space

    Group {
      if let backLabel = props.backLabel, let onBack = props.onBack {
        VStack(alignment: .leading, spacing: space.s2) {
          PMPageBack(label: backLabel, onBack: onBack)
          heading
        }
      } else {
        heading
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(.bottom, space.s6)
    .accessibilityElement(children: .contain)
    .pmMember("PageHeader", props.actions == nil ? [:] : ["actions": "true"])
  }

  /// The text and the actions: beside each other when both fit on one line,
  /// the actions under the text when they do not.
  @ViewBuilder
  private var heading: some View {
    let space = theme.defaultDensity.space
    if let actions = props.actions {
      ViewThatFits(in: .horizontal) {
        HStack(alignment: .top, spacing: space.s5) {
          text(wraps: false).fixedSize(horizontal: true, vertical: false)
          Spacer(minLength: 0)
          row(actions, wrap: false)
        }
        VStack(alignment: .leading, spacing: space.s4) {
          text(wraps: true)
          row(actions, wrap: true)
        }
      }
    } else {
      text(wraps: true)
    }
  }

  /// The title and the description; a title that `wraps` keeps its words whole.
  private func text(wraps: Bool) -> some View {
    let space = theme.defaultDensity.space
    let title = Text(props.title)
      .pmTextStyle(theme.text.text2xl)
      .foregroundStyle(theme.colors.textPrimary.color)
      .accessibilityAddTraits(.isHeader)
      .accessibilityHeading(.h1)
    return VStack(alignment: .leading, spacing: space.s2) {
      if wraps {
        PMWholeWords(text: props.title, style: theme.text.text2xl) { title }
      } else {
        title
      }
      if let description = props.description {
        Text(description)
          .pmTextStyle(theme.text.md)
          .foregroundStyle(theme.colors.textSecondary.color)
          // A line length, not a width: six of the largest space step.
          .frame(maxWidth: space.s10 * PMRecipe.pageHeaderMeasure, alignment: .leading)
      }
    }
    .multilineTextAlignment(.leading)
    .fixedSize(horizontal: false, vertical: true)
  }

  /// The actions in a row: beside the text, as wide as they are; under it,
  /// wrapping when the row is narrower than they are.
  private func row(_ actions: PMContent, wrap: Bool) -> some View {
    PMInline(props: PMInlineProps(gap: .s3, wrap: wrap, children: actions))
      .fixedSize(horizontal: !wrap, vertical: true)
  }
}

/// PageHeader's states, from the spec's States table.
public struct PageHeaderStates: PMStates {
  public let member = "PageHeader"

  public init() {}

  private static let title = "Tickets"
  private static let long = "Customer escalations awaiting a reply from the billing team"
  private static let description = "Everything customers have asked, newest first."
  private static let create = "New ticket"
  private static let export = "Export"
  private static let back = "Back to projects"
  private static let oldest = "Everything customers have asked for, oldest first."

  private func actions() -> PMContent {
    AnyView(
      Group {
        PMButton(props: PMButtonProps(label: Self.export, appearance: .ghostNeutral))
        PMButton(props: PMButtonProps(label: Self.create, icon: .add))
      })
  }

  public var entries: [PMStateEntry] {
    [
      PMStateEntry("title only") {
        PMPageHeader(props: PMPageHeaderProps(title: Self.title))
      },
      PMStateEntry("with description") {
        PMPageHeader(props: PMPageHeaderProps(title: Self.title, description: Self.description))
      },
      PMStateEntry("with actions", expect: ["actions": "true"]) {
        PMPageHeader(props: PMPageHeaderProps(title: Self.title, actions: actions()))
      },
      PMStateEntry("full", expect: ["actions": "true"]) {
        PMPageHeader(
          props: PMPageHeaderProps(
            title: Self.title, description: Self.description, actions: actions()))
      },
      PMStateEntry("long title and actions", expect: ["actions": "true"]) {
        PMPageHeader(props: PMPageHeaderProps(title: Self.long, actions: actions()))
      },
      PMStateEntry(
        "with a way back — the back above the title, before the h1",
        expect: ["actions": "true", "contains": "Button[variant=ghost tone=neutral size=sm]"]
      ) {
        PMPageHeader(
          props: PMPageHeaderProps(
            title: Self.title, backLabel: Self.back, onBack: {}, description: Self.oldest,
            actions: actions()))
      },
    ]
  }
}
