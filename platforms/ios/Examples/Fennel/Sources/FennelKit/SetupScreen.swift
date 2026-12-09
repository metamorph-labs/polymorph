// Setup, five steps, as the web's: you, your business, a first draft invoice,
// teammates, a plan. Each step is saved as the person continues, so leaving
// with "Finish later" and coming back opens the step reached. A paid plan
// passes through the checkout. Written by hand: each step draws other fields,
// and the Stepper above follows the step.

import PolymorphUI
import SwiftUI

struct SetupScreen: View {
  @Environment(AppModel.self) private var app
  @State private var step = 0
  @State private var tried = false
  @State private var started = false
  // You
  @State private var name = ""
  @State private var role = ""
  // Business
  @State private var business = ""
  @State private var kind = BusinessKind.freelancer
  @State private var country: String? = "PT"
  @State private var countryText = "Portugal"
  @State private var currency = Currency.EUR
  @State private var terms = 30
  // First invoice
  @State private var client = ""
  @State private var work = ""
  @State private var amount: Double?
  @State private var draftId: String?
  // Team
  @State private var invites: [String] = []
  // Plan
  @State private var plan = PlanId.free
  @State private var period = Period.monthly

  private var words: SetupWords { app.words.setup }

  /// What stops the step from saving, by the field's id.
  private var faults: [(field: String, text: String)] {
    switch step {
    case 0:
      return [
        Check.trimmed(name).isEmpty ? ("name", words.nameMissing) : nil,
        Check.trimmed(role).isEmpty ? ("role", words.roleMissing) : nil,
      ].compactMap { $0 }
    case 1:
      return [
        Check.trimmed(business).isEmpty ? ("business", words.businessNameMissing) : nil,
        country == nil ? ("country", words.countryMissing) : nil,
      ].compactMap { $0 }
    case 2:
      return [
        Check.trimmed(client).isEmpty ? ("client", words.clientMissing) : nil,
        Check.trimmed(work).isEmpty ? ("work", words.workMissing) : nil,
        (amount ?? 0) <= 0 ? ("amount", words.amountMissing) : nil,
      ].compactMap { $0 }
    default:
      return []
    }
  }

  private func fault(_ field: String) -> String? {
    tried ? faults.first { $0.field == field }?.text : nil
  }

  var body: some View {
    let last = step == words.steps.count - 1
    PMFormPage(
      loadStatus: .ready, title: words.title,
      actions: {
        if step > 0 {
          PMButton(label: words.back, appearance: .outlineNeutral, icon: .back, onClick: back)
        }
        if step == 2 || step == 3 {
          PMButton(label: words.skip, appearance: .ghostNeutral, onClick: skip)
        }
        PMButton(
          label: last ? words.finish : words.next, appearance: .solidAccent, type: .submit)
      },
      description: words.description,
      leadingAction: {
        PMButton(label: words.later, appearance: .ghostNeutral, onClick: later)
      },
      onSubmit: next, stepFocus: .heading
    ) {
      PMStack(gap: .s5) {
        PMStepper(
          steps: words.steps.map { PMStep(label: $0.label, description: $0.description) },
          activeIndex: Double(step),
          onStepSelect: { index in
            // Only a step already reached can be opened again.
            if Int(index) < step { step = Int(index) }
          },
          spoken: { facts in
            let state =
              switch facts.state {
              case .completed: words.states["complete"] ?? ""
              case .active: words.states["current"] ?? ""
              case .upcoming: words.states["upcoming"] ?? ""
              case .error: words.states["error"] ?? ""
              }
            return words.spoken(Int(facts.position), Int(facts.count), state)
          })
        if tried, !faults.isEmpty {
          PMErrorSummary(
            title: words.summary(faults.count),
            errors: faults.map { PMErrorSummaryError(label: $0.text, fieldId: $0.field) })
        }
        switch step {
        case 0: you
        case 1: businessStep
        case 2: invoiceStep
        case 3: team
        default: planStep
        }
      }
    }
    .onAppear(perform: start)
  }

  // MARK: The steps

  private var you: some View {
    PMStack(gap: .s4) {
      PMHeading(words.youTitle, level: .level2, size: .md)
      PMFormField(
        label: words.name, description: words.nameDescription, error: fault("name"),
        required: true, id: "name"
      ) {
        PMInput(value: name, onChange: { name = $0 }, id: "name", autoComplete: "name")
      }
      PMFormField(
        label: words.role, description: words.roleDescription, error: fault("role"),
        required: true, id: "role"
      ) {
        PMInput(value: role, onChange: { role = $0 }, id: "role")
      }
    }
  }

  private var businessStep: some View {
    let countries = app.store.catalog.countries
    return PMStack(gap: .s4) {
      PMHeading(words.businessTitle, level: .level2, size: .md)
      PMFormField(
        label: words.businessName, description: words.businessNameDescription,
        error: fault("business"), required: true, id: "business"
      ) {
        PMInput(value: business, onChange: { business = $0 }, autoComplete: "organization")
      }
      PMFormField(label: words.kind) {
        PMRadioGroup(
          options: BusinessKind.allCases.map {
            PMRadioOption(value: $0.rawValue, label: app.words.kind($0))
          },
          value: kind.rawValue,
          onChange: { kind = BusinessKind(rawValue: $0) ?? .freelancer },
          ariaLabel: words.kind)
      }
      PMFormField(
        label: words.country, description: words.countryDescription, error: fault("country"),
        required: true, id: "country"
      ) {
        PMCombobox(
          options: countries.map { PMComboboxOption(value: $0.code, label: $0.name) },
          value: country,
          onChange: { code in
            country = code
            if let code, let found = app.store.catalog.country(code) {
              countryText = found.name
              currency = found.currency
            }
          },
          inputValue: countryText, onInputChange: { countryText = $0 },
          emptyMessage: words.countryEmpty, placeholder: words.countryPlaceholder,
          invalid: fault("country") != nil)
      }
      PMFormField(label: words.currency, description: words.currencyDescription) {
        PMSelect(
          options: Currency.allCases.map {
            .option(PMSelectOption(value: $0.rawValue, label: $0.rawValue))
          },
          value: currency.rawValue,
          onChange: { currency = $0.flatMap(Currency.init(rawValue:)) ?? .EUR },
          ariaLabel: words.currency)
      }
      PMFormField(label: words.terms, description: words.termsDescription) {
        PMSelect(
          options: [7, 14, 30, 60].map {
            .option(PMSelectOption(value: String($0), label: app.words.terms($0)))
          },
          value: String(terms), onChange: { terms = $0.flatMap(Int.init) ?? 30 },
          ariaLabel: words.terms)
      }
    }
  }

  private var invoiceStep: some View {
    let currencyCode = app.store.account?.business.currency ?? .EUR
    return PMStack(gap: .s4) {
      PMHeading(words.invoiceTitle, level: .level2, size: .md)
      PMText(tone: .secondary) { Text(words.invoiceLede) }
      if let draftId, let number = app.store.account?.invoice(draftId)?.number {
        PMAlert(tone: .success) { Text(words.made(number)) }
      }
      PMFormField(
        label: words.client, description: words.clientDescription, error: fault("client"),
        required: true, id: "client"
      ) {
        PMInput(value: client, onChange: { client = $0 })
      }
      PMFormField(
        label: words.work, description: words.workDescription, error: fault("work"),
        required: true, id: "work"
      ) {
        PMInput(value: work, onChange: { work = $0 })
      }
      PMFormField(label: words.amount, error: fault("amount"), required: true, id: "amount") {
        PMNumberInput(
          value: amount, onChange: { amount = $0 }, min: 0, step: 10,
          format: PMNumberFormat(currency: currencyCode.rawValue, style: .currency),
          invalid: fault("amount") != nil)
      }
    }
  }

  private var team: some View {
    let own = app.store.account?.email ?? ""
    let planName = app.store.catalog.plan(plan == .free ? .free : plan).name
    let seats = app.store.catalog.plan(plan).seats
    return PMStack(gap: .s4) {
      PMHeading(words.teamTitle, level: .level2, size: .md)
      PMText(tone: .secondary) { Text(words.teamLede) }
      PMFormField(label: words.emails, description: words.emailsDescription) {
        PMTagInput(
          value: invites, onChange: { invites = $0 }, placeholder: words.emailsPlaceholder,
          validate: { text in
            if !Check.isEmail(text) { return words.emailInvalid }
            if Check.normalEmail(text) == own { return words.emailOwn }
            return nil
          },
          removeLabel: { words.remove($0) }, ariaLabel: words.emails)
      }
      PMText(size: .sm, tone: .secondary) { Text(words.seats(planName, seats)) }
    }
  }

  private var planStep: some View {
    let catalog = app.store.catalog
    return PMStack(gap: .s4) {
      PMHeading(words.planTitle, level: .level2, size: .md)
      PMText(tone: .secondary) { Text(words.planLede) }
      PMSegmentedControl(
        options: [
          PMSegmentedControlOption(value: Period.monthly.rawValue, label: words.monthly),
          PMSegmentedControlOption(value: Period.yearly.rawValue, label: words.yearly),
        ],
        label: words.period, value: period.rawValue,
        onChange: { period = Period(rawValue: $0) ?? .monthly })
      PMChoiceCard(
        options: catalog.plans.map { plan in
          let price = Billing.monthlyPrice(plan, period)
          return PMChoiceCardOption(
            value: plan.id.rawValue,
            label: price == 0
              ? "\(plan.name) · \(app.words.welcome.free)"
              : "\(plan.name) · \(words.price(Format.money(price, .EUR, whole: true)))",
            description: words.describe[plan.id])
        },
        label: words.choice, value: plan.rawValue,
        onChange: { plan = PlanId(rawValue: $0) ?? .free },
        columns: .columns1)
    }
  }

  // MARK: Moving

  /// Fills the fields from what the account holds, at the step it reached.
  private func start() {
    guard !started, let account = app.store.account else { return }
    started = true
    step = min(account.setup.step, 4)
    name = account.name
    role = account.role
    business = account.business.name.isEmpty ? account.name : account.business.name
    kind = account.business.kind
    country = account.business.country
    countryText = app.store.catalog.country(account.business.country)?.name ?? ""
    currency = account.business.currency
    terms = account.business.terms
    invites = account.invites
    plan = account.setup.pendingPlan ?? account.plan
    period = account.period
    draftId = account.invoices.first?.id
    if let draft = account.invoices.first {
      client = account.client(draft.clientId)?.name ?? ""
      work = draft.lines.first?.description ?? ""
      amount = draft.lines.first.map { $0.rate * $0.quantity }
    }
  }

  private func save() {
    let store = app.store
    switch step {
    case 0:
      store.change { account in
        account.name = Check.trimmed(name)
        account.role = Check.trimmed(role)
      }
    case 1:
      store.change { account in
        account.business = Business(
          name: Check.trimmed(business), kind: kind, country: country ?? "PT",
          currency: currency, terms: terms)
      }
    case 2:
      let owner = store.client(named: client)
      let lines = [Line(description: Check.trimmed(work), quantity: 1, rate: amount ?? 0)]
      if let draftId, var held = store.account?.invoice(draftId) {
        held.clientId = owner.id
        held.lines = lines
        store.save(held)
      } else {
        let draft = store.draft(clientId: owner.id, lines: lines, note: "")
        store.save(draft)
        draftId = draft.id
      }
    case 3:
      store.change { $0.invites = invites }
    default:
      break
    }
  }

  private func reach(_ next: Int) {
    step = next
    tried = false
    app.store.change { $0.setup.step = max($0.setup.step, next) }
  }

  private func next() {
    tried = true
    guard faults.isEmpty else { return }
    save()
    if step == words.steps.count - 1 {
      app.finishSetup(plan: plan, period: period)
    } else {
      reach(step + 1)
    }
  }

  private func skip() {
    tried = false
    if step == 3 { invites = [] }
    reach(step + 1)
  }

  private func back() {
    tried = false
    step = max(0, step - 1)
  }

  private func later() {
    if faults.isEmpty { save() }
    app.store.change { $0.setup.pendingPlan = plan == .free ? nil : plan }
    app.finishLater()
  }
}

// MARK: The checkout

/// Starting a paid plan. It asks for no card and says so; the box must be ticked.
struct CheckoutScreen: View {
  @Environment(AppModel.self) private var app
  let plan: PlanId
  let period: Period
  let fromSetup: Bool
  @State private var agreed = false
  @State private var tried = false
  @State private var working = false

  var body: some View {
    let words = app.words.checkout
    let store = app.store
    let chosen = store.catalog.plan(plan)
    let trial = store.account.map(Billing.hasTrial) ?? true
    let charge = Format.money(Billing.charge(chosen, period), .EUR)
    PMFormPage(
      loadStatus: .ready, title: words.title(chosen.name),
      actions: {
        PMButton(
          label: words.cancel, appearance: .outlineNeutral,
          onClick: { app.router.sheet = nil })
        PMButton(
          label: words.title(chosen.name), appearance: .solidAccent, loading: working,
          type: .submit)
      },
      description: words.description,
      onSubmit: start
    ) {
      PMStack(gap: .s5) {
        PMAlert(tone: .info, title: words.noCardTitle) { Text(words.noCardBody) }
        PMDescriptionList(items: [
          item(words.plan, chosen.name),
          item(words.period, period == .yearly ? words.yearly : words.monthly),
          item(words.today, Format.money(trial ? 0 : Billing.charge(chosen, period), .EUR)),
          item(words.then, "\(charge) \(period == .yearly ? words.perYear : words.perMonth)"),
          item(
            words.renews,
            Format.longDay(Day.add(store.today, trial ? 30 : (period == .yearly ? 365 : 30)))),
        ])
        PMFormField(
          label: words.agree, error: tried && !agreed ? words.agreeMissing : nil, id: "agree"
        ) {
          PMCheckbox(
            label: words.agree, checked: agreed ? .checked : .unchecked,
            onCheckedChange: { agreed = $0 == .checked }, invalid: tried && !agreed)
        }
      }
    }
  }

  private func item(_ term: String, _ detail: String) -> PMDescriptionListItem {
    PMDescriptionListItem(term: term, detail: AnyView(PMText { Text(detail) }))
  }

  private func start() {
    tried = true
    guard agreed, !working else { return }
    working = true
    Task {
      try? await Task.sleep(for: .seconds(app.store.loadSeconds))
      app.store.changePlan(plan, period)
      working = false
      app.router.sheet = nil
      if fromSetup {
        app.completeSetup()
      } else {
        app.announce(app.words.checkout.started(app.store.catalog.plan(plan).name), tone: .success)
      }
    }
  }
}
