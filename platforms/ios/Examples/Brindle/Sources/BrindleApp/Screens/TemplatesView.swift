// Emitted from a screen spec (`polymorph-screen/1`): `TemplatesView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `TemplatesView` shows. `loadStatus` says which of the four load states it is in.
struct TemplatesModel {
  var loadStatus: PMLoadStatus
  var templates: [TemplateRow]
  var emptyState: PMEmptyStateProps
}

/// The code the app supplies to `TemplatesView`, one closure per action.
struct TemplatesActions {
  /// Opens the new-page form on a template.
  let onUse: @MainActor (String) -> Void
  /// Opens the new-page form on a blank page.
  let onBlank: @MainActor () -> Void
  let onRetry: @MainActor () -> Void
}

/// The templates a page can start from, each with the headings it starts with, and the way to start
/// a page from one.
@MainActor
struct TemplatesView: View {
  let model: TemplatesModel
  let actions: TemplatesActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: "Templates",
        emptyState: model.emptyState,
        description: "A page that starts with the right headings gets finished. Pick one and write over it.",
        actions: AnyView(
          PMButton(
            props: .init(
              label: "Start from a blank page",
              appearance: .outlineNeutral,
              icon: .add,
              onClick: actions.onBlank
            )
          )
        ),
        body: .bare,
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s5,
              children: AnyView(
                ForEach(model.templates, id: \.id) { template in
                  PMCard(
                    props: .init(
                      title: template.name,
                      description: template.summary,
                      leading: AnyView(PMIcon(props: .init(name: template.icon))),
                      children: AnyView(
                        PMStack(
                          props: .init(
                            gap: .s4,
                            children: AnyView(
                              Group {
                                PMText(
                                  props: .init(
                                    size: .sm,
                                    tone: .secondary,
                                    children: AnyView(Text(verbatim: template.outline))
                                  )
                                )
                                PMInline(
                                  props: .init(
                                    children: AnyView(
                                      PMButton(
                                        props: .init(
                                          label: "Use this template",
                                          appearance: .outlineAccent,
                                          trailingIcon: .next,
                                          onClick: { actions.onUse(template.id) }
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
              )
            )
          )
        )
      )
    )
  }
}

extension TemplatesActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onUse: { _ in },
    onBlank: {},
    onRetry: {}
  )
}
