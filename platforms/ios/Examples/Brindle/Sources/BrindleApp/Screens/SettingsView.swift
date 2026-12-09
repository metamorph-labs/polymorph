// Emitted from a screen spec (`polymorph-screen/1`): `SettingsView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `SettingsView` shows. `loadStatus` says which of the four load states it is in.
struct SettingsModel {
  var loadStatus: PMLoadStatus
  var theme: String?
  var themeOptions: [PMSelectOptionEntry]
  var density: String?
  var densityOptions: [PMSelectOptionEntry]
  var mode: String
  var modeOptions: [PMSegmentedControlOption]
  var startPage: String?
  var startPageOptions: [PMSelectOptionEntry]
  var homeSpace: String?
  var homeSpaceOptions: [PMSelectOptionEntry]
  var textSize: String?
  var textSizeOptions: [PMSelectOptionEntry]
  var showContents: Bool
  var review: String?
  var reviewOptions: [PMSelectOptionEntry]
  var showResolved: Bool
  var followEdit: Bool
  var followComment: Bool
  /// How many recent searches are kept.
  var searchesHelp: String
  var noSearches: Bool
  var resetting: Bool
  /// Who is signed in, in words.
  var signedInAs: String
  var signingOut: Bool
}

/// The code the app supplies to `SettingsView`, one closure per action.
struct SettingsActions {
  let onThemeChange: @MainActor (String?) -> Void
  let onDensityChange: @MainActor (String?) -> Void
  let onModeChange: @MainActor (String) -> Void
  let onStartPageChange: @MainActor (String?) -> Void
  let onHomeSpaceChange: @MainActor (String?) -> Void
  let onTextSizeChange: @MainActor (String?) -> Void
  let onShowContentsChange: @MainActor (Bool) -> Void
  let onReviewChange: @MainActor (String?) -> Void
  let onShowResolvedChange: @MainActor (Bool) -> Void
  let onFollowEditChange: @MainActor (Bool) -> Void
  let onFollowCommentChange: @MainActor (Bool) -> Void
  let onClearSearches: @MainActor () -> Void
  let onResettingChange: @MainActor (Bool) -> Void
  let onReset: @MainActor () -> Void
  let onConfirmReset: @MainActor () -> Void
  let onSigningOutChange: @MainActor (Bool) -> Void
  let onSignOut: @MainActor () -> Void
  let onConfirmSignOut: @MainActor () -> Void
  let onRetry: @MainActor () -> Void
}

/// Brindle's settings: how it looks and where it opens, how pages read, what the person follows,
/// their data, and signing out.
@MainActor
struct SettingsView: View {
  let model: SettingsModel
  let actions: SettingsActions

  var body: some View {
    PMSettingsPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: "Settings",
        description: "How Brindle looks and reads. Each change applies as you make it.",
        children: AnyView(
          Group {
            PMSettingsRow.Group(
              props: .init(
                title: "Appearance",
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: "Theme",
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.themeOptions,
                              value: model.theme,
                              onChange: actions.onThemeChange,
                              ariaLabel: "Theme"
                            )
                          )
                        ),
                        description: "The typeface, the shapes and the colour of the whole wiki."
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: "Mode",
                        control: AnyView(
                          PMSegmentedControl(
                            props: .init(
                              options: model.modeOptions,
                              label: "Mode",
                              value: model.mode,
                              onChange: actions.onModeChange
                            )
                          )
                        )
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: "Density",
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.densityOptions,
                              value: model.density,
                              onChange: actions.onDensityChange,
                              ariaLabel: "Density"
                            )
                          )
                        ),
                        description: "How much room each row and control takes."
                      )
                    )
                  }
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: "Where Brindle opens",
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: "After you sign in",
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.startPageOptions,
                              value: model.startPage,
                              onChange: actions.onStartPageChange,
                              ariaLabel: "After you sign in"
                            )
                          )
                        ),
                        description: "The page you land on."
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: "Your space",
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.homeSpaceOptions,
                              value: model.homeSpace,
                              onChange: actions.onHomeSpaceChange,
                              ariaLabel: "Your space"
                            )
                          )
                        ),
                        description: "The space new pages start in, and the one Brindle can open on."
                      )
                    )
                  }
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: "Reading",
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: "Text size",
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.textSizeOptions,
                              value: model.textSize,
                              onChange: actions.onTextSizeChange,
                              ariaLabel: "Text size"
                            )
                          )
                        ),
                        description: "The size of a page’s words."
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: "Show the table of contents",
                        control: AnyView(
                          PMSwitch(
                            props: .init(
                              checked: model.showContents,
                              onCheckedChange: actions.onShowContentsChange,
                              ariaLabel: "Show the table of contents"
                            )
                          )
                        ),
                        description: "Above a page with two headings or more."
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: "Ask whether a page is still right after",
                        control: AnyView(
                          PMSelect(
                            props: .init(
                              options: model.reviewOptions,
                              value: model.review,
                              onChange: actions.onReviewChange,
                              ariaLabel: "Ask whether a page is still right after"
                            )
                          )
                        ),
                        description: "A page nobody has confirmed for this long shows a notice."
                      )
                    )
                  }
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: "Comments and following",
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: "Open resolved threads",
                        control: AnyView(
                          PMSwitch(
                            props: .init(
                              checked: model.showResolved,
                              onCheckedChange: actions.onShowResolvedChange,
                              ariaLabel: "Open resolved threads"
                            )
                          )
                        ),
                        description: "Show resolved threads unfolded in a page’s comments."
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: "Follow pages you edit",
                        control: AnyView(
                          PMSwitch(
                            props: .init(
                              checked: model.followEdit,
                              onCheckedChange: actions.onFollowEditChange,
                              ariaLabel: "Follow pages you edit"
                            )
                          )
                        ),
                        description: "Publishing a page adds it to the pages you follow."
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: "Follow pages you comment on",
                        control: AnyView(
                          PMSwitch(
                            props: .init(
                              checked: model.followComment,
                              onCheckedChange: actions.onFollowCommentChange,
                              ariaLabel: "Follow pages you comment on"
                            )
                          )
                        ),
                        description: "Commenting on a page adds it to the pages you follow."
                      )
                    )
                  }
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: "Your data",
                children: AnyView(
                  Group {
                    PMSettingsRow(
                      props: .init(
                        label: "Recent searches",
                        control: AnyView(
                          PMButton(
                            props: .init(
                              label: "Clear them",
                              appearance: .outlineNeutral,
                              disabled: model.noSearches,
                              onClick: actions.onClearSearches
                            )
                          )
                        ),
                        description: model.searchesHelp
                      )
                    )
                    PMSettingsRow(
                      props: .init(
                        label: "Reset the demo data",
                        control: AnyView(
                          PMConfirmDialog(
                            props: .init(
                              title: "Reset the demo data?",
                              confirmLabel: "Reset everything",
                              onConfirm: actions.onConfirmReset,
                              description: "Everything you wrote, moved, archived or changed here is replaced by the pages the demo started with.",
                              tone: .danger,
                              cancelLabel: "Cancel",
                              trigger: AnyView(
                                PMButton(
                                  props: .init(
                                    label: "Reset the demo data",
                                    appearance: .outlineDanger,
                                    icon: .refresh,
                                    onClick: actions.onReset
                                  )
                                )
                              ),
                              open: model.resetting,
                              onOpenChange: actions.onResettingChange
                            )
                          )
                        ),
                        description: "Puts every page, comment, draft and setting back as the demo started. The theme and the mode stay, and you stay signed in."
                      )
                    )
                  }
                )
              )
            )
            PMSettingsRow.Group(
              props: .init(
                title: "Account",
                children: AnyView(
                  PMSettingsRow(
                    props: .init(
                      label: "Sign out",
                      control: AnyView(
                        PMConfirmDialog(
                          props: .init(
                            title: "Sign out of Brindle?",
                            confirmLabel: "Sign out",
                            onConfirm: actions.onConfirmSignOut,
                            description: "Your pages, drafts and settings stay on this phone.",
                            tone: .danger,
                            cancelLabel: "Stay",
                            trigger: AnyView(
                              PMButton(
                                props: .init(
                                  label: "Sign out",
                                  appearance: .outlineNeutral,
                                  icon: .signout,
                                  onClick: actions.onSignOut
                                )
                              )
                            ),
                            open: model.signingOut,
                            onOpenChange: actions.onSigningOutChange
                          )
                        )
                      ),
                      description: model.signedInAs
                    )
                  )
                )
              )
            )
          }
        )
      )
    )
  }
}

extension SettingsActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onThemeChange: { _ in },
    onDensityChange: { _ in },
    onModeChange: { _ in },
    onStartPageChange: { _ in },
    onHomeSpaceChange: { _ in },
    onTextSizeChange: { _ in },
    onShowContentsChange: { _ in },
    onReviewChange: { _ in },
    onShowResolvedChange: { _ in },
    onFollowEditChange: { _ in },
    onFollowCommentChange: { _ in },
    onClearSearches: {},
    onResettingChange: { _ in },
    onReset: {},
    onConfirmReset: {},
    onSigningOutChange: { _ in },
    onSignOut: {},
    onConfirmSignOut: {},
    onRetry: {}
  )
}
