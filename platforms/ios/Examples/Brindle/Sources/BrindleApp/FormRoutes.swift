// The emitted forms' models and actions: Settings, the new-page form and
// sign-in. Each change in Settings applies at once and is kept with the
// account, as on the web.

import PolymorphUI
import SwiftUI

// MARK: - Settings

struct SettingsRoute: View {
  @Environment(AppModel.self) private var app
  @State private var resetting = false
  @State private var signingOut = false

  var body: some View {
    let prefs = app.prefs
    let option = { (value: String, label: String) in PMSelectOptionEntry.option(PMSelectOption(value: value, label: label)) }
    SettingsView(
      model: SettingsModel(
        loadStatus: app.shown("settings", .ready),
        theme: app.pairing,
        themeOptions: AppModel.pairings.map {
          option(AppModel.key($0), Words.Settings.theme($0.system))
        },
        density: prefs.density,
        densityOptions: ["system", "compact", "standard", "comfortable"].map {
          option($0, Words.Settings.density($0))
        },
        mode: app.mode.rawValue,
        modeOptions: Mode.allCases.map {
          PMSegmentedControlOption(value: $0.rawValue, label: Words.Settings.mode($0))
        },
        startPage: prefs.startPage.rawValue,
        startPageOptions: StartPage.allCases.map { option($0.rawValue, Words.Settings.start($0)) },
        homeSpace: prefs.homeSpace,
        homeSpaceOptions: app.spaces.map { option($0.id, $0.name) },
        textSize: prefs.textSize,
        textSizeOptions: ["md", "sm"].map { option($0, Words.Settings.size($0)) },
        showContents: prefs.showContents,
        review: String(prefs.reviewMonths),
        reviewOptions: [6, 12, 24].map { option(String($0), Words.Settings.months($0)) },
        showResolved: prefs.showResolved, followEdit: prefs.followOnEdit,
        followComment: prefs.followOnComment,
        searchesHelp: Words.Settings.searchesHelp(app.account.recentSearches.count),
        noSearches: app.account.recentSearches.isEmpty, resetting: resetting,
        signedInAs: Words.Settings.signOutHelp(app.person?.name ?? ""), signingOut: signingOut),
      actions: SettingsActions(
        onThemeChange: { if let value = $0 { app.pairing = value } },
        onDensityChange: { value in app.setPrefs { $0.density = value ?? "system" } },
        onModeChange: { app.mode = Mode(rawValue: $0) ?? .system },
        onStartPageChange: { value in
          app.setPrefs { $0.startPage = value.flatMap(StartPage.init(rawValue:)) ?? .home }
        },
        onHomeSpaceChange: { value in if let value { app.setPrefs { $0.homeSpace = value } } },
        onTextSizeChange: { value in app.setPrefs { $0.textSize = value ?? "md" } },
        onShowContentsChange: { value in app.setPrefs { $0.showContents = value } },
        onReviewChange: { value in
          app.setPrefs { $0.reviewMonths = value.flatMap { Int($0) } ?? 12 }
        },
        onShowResolvedChange: { value in app.setPrefs { $0.showResolved = value } },
        onFollowEditChange: { value in app.setPrefs { $0.followOnEdit = value } },
        onFollowCommentChange: { value in app.setPrefs { $0.followOnComment = value } },
        onClearSearches: { app.clearSearches() },
        onResettingChange: { resetting = $0 },
        onReset: { resetting = true },
        onConfirmReset: {
          resetting = false
          app.reset()
        },
        onSigningOutChange: { signingOut = $0 },
        onSignOut: { signingOut = true },
        onConfirmSignOut: {
          signingOut = false
          app.signOut()
        },
        onRetry: { app.retry() })
    )
    .task { await app.visit("settings") }
  }
}

// MARK: - New page

struct NewPageRoute: View {
  @Environment(AppModel.self) private var app
  let request: NewPageRequest
  @State private var template = "blank"
  @State private var space = "handbook"
  @State private var parent: String?
  @State private var title = ""
  @State private var tried = false
  @State private var started = false

  var body: some View {
    let missing = title.trimmingCharacters(in: .whitespaces).isEmpty
    NewPageView(
      model: NewPageModel(
        loadStatus: .ready, template: template,
        templateOptions: [
          PMChoiceCardOption(
            value: "blank", label: Words.NewPage.blank, description: Words.NewPage.blankSummary,
            icon: .document)
        ]
          + app.templates.map {
            PMChoiceCardOption(value: $0.id, label: $0.name, description: $0.summary, icon: $0.role)
          },
        space: space,
        spaceOptions: app.spaces.map { .option(PMSelectOption(value: $0.id, label: $0.name)) },
        parent: parent, parentItems: Tree.items(app.pages, space: space), pageTitle: title,
        titleError: tried && missing ? Words.Edit.titleMissing : nil),
      actions: NewPageActions(
        onTemplateChange: { next in
          let old = app.template(template)?.title ?? ""
          template = next
          // A title the template wrote follows the template; one the person wrote stays.
          if title.isEmpty || title == old { title = app.template(next)?.title ?? "" }
        },
        onSpaceChange: { value in
          if let value, value != space {
            space = value
            parent = nil
          }
        },
        onParentChange: { parent = $0 },
        onPageTitleChange: { title = $0 },
        onSubmit: submit,
        onCancel: { app.router.newPage = nil })
    )
    .onAppear {
      guard !started else { return }
      started = true
      space = request.spaceId ?? app.prefs.homeSpace
      parent = request.parentId
      if let id = request.templateId, let held = app.template(id) {
        template = id
        title = held.title
      }
    }
  }

  private func submit() {
    tried = true
    let clean = title.trimmingCharacters(in: .whitespaces)
    guard !clean.isEmpty else { return }
    let body = app.template(template).map { Markup.write($0.body, sources: []) } ?? ""
    app.saveDraft(
      "new",
      Draft(title: clean, text: body, sources: [], savedAt: Date(), spaceId: space, parentId: parent))
    app.router.editor = EditRequest(pageId: nil)
  }
}

// MARK: - Sign in

struct SignInRoute: View {
  @Environment(AppModel.self) private var app
  @State private var account = "priya"

  var body: some View {
    SignInView(
      model: SignInModel(
        loadStatus: .ready,
        accounts: app.signInAccounts.map { person in
          PMChoiceCardOption(
            value: person.id, label: person.name, description: describe(person), icon: .user)
        },
        account: account, picture: "pages"),
      actions: SignInActions(
        onAccountChange: { account = $0 },
        onSubmit: { app.signIn(account) }))
  }

  private func describe(_ person: Person) -> String {
    switch person.id {
    case "priya": Words.SignIn.full(person.role)
    case "tomas": Words.SignIn.lead(person.role)
    default: Words.SignIn.fresh(person.role)
    }
  }
}
