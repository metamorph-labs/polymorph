// Every word Fennel writes, taken from the web app (`apps/landing/src/words/`
// and `src/content/site.ts`), in one place. A phone has no public site, so the
// welcome's words are the site's, cut to one screen.

import Foundation

public struct Words: Sendable {
  public static let shared = Words()

  public let product = "Fennel"
  public let common = CommonWords()
  public let welcome = WelcomeWords()
  public let password = PasswordWords()
  public let provider = ProviderWords()
  public let signUp = SignUpWords()
  public let verify = VerifyWords()
  public let signIn = SignInWords()
  public let reset = ResetWords()
  public let setup = SetupWords()
  public let checkout = CheckoutWords()
  public let shell = ShellWords()
  public let home = HomeWords()
  public let invoices = InvoicesWords()
  public let invoice = InvoiceWords()
  public let editor = EditorWords()
  public let clients = ClientsWords()
  public let client = ClientWords()
  public let account = AccountWords()
  public let plan = PlanWords()
  public let changePassword = ChangePasswordWords()
  public let missing = MissingWords()

  public func status(_ state: InvoiceState) -> String {
    switch state {
    case .draft: "Draft"
    case .sent: "Sent"
    case .overdue: "Overdue"
    case .paid: "Paid"
    }
  }

  public func kind(_ kind: BusinessKind) -> String {
    switch kind {
    case .freelancer: "On my own"
    case .studio: "A studio of two to ten"
    case .agency: "Larger than that"
    }
  }

  public func period(_ period: Period) -> String {
    switch period {
    case .monthly: "Monthly"
    case .yearly: "Yearly"
    }
  }

  public func terms(_ days: Int) -> String { "\(days) days" }
}

public struct CommonWords: Sendable {
  public let cancel = "Cancel"
  public let close = "Close"
  public let undo = "Undo"
  public let retry = "Try again"
  public let failure = "Fennel could not load this. Check your connection and try again."
  public let loading = "Loading"
  public let back = "Back"
  public let copied = "Copied"
  public let refresh = "Pull to check again"
}

// MARK: The welcome

public struct WelcomeWords: Sendable {
  public let title = "Invoices that get paid"
  public let lede =
    "Fennel writes the invoice, puts a pay button on it and sends the reminder you keep putting off. For freelancers and studios of up to ten."
  public let start = "Start free"
  public let signIn = "Sign in"
  public let noCard = "Free for five invoices a month. No card to start."
  public let picture =
    "The Fennel dashboard: four numbers, a bar chart of income over twelve months and a list of five unpaid invoices."
  public let pictureCaption = "The dashboard on a Monday morning. Press the picture to see it larger."
  public let pictures = "Pictures of Fennel"
  public let how = "What it does"
  public let howLede = "Five jobs that sit between finishing the work and having the money."
  public let features = "What Fennel does"
  public let previous = "Previous"
  public let next = "Next"
  public let numbers = "In numbers"
  public let numbersNote =
    "Figures for the last full quarter. They are as made up as the rest of Fennel."
  public let quotes = "From people who use it"
  public let pricing = "One price, and a free plan that stays free"
  public let pricingLede =
    "Pay by the month, or by the year and keep two months. Every paid plan starts with 30 days at no charge and asks for no card."
  public let periodLabel = "Billing period"
  public let monthly = "Monthly"
  public let yearly = "Yearly"
  public let plans = "Plans"
  public let perMonth = "a month"
  public let free = "Free"
  public let forever = "For as long as you like"
  public let popular = "Most chosen"
  public let notIncluded = "Not included"
  public func billedYearly(_ amount: String) -> String { "\(amount) billed once a year" }
  public let billedMonthly = "Billed each month"
  public let planFor: [PlanId: String] = [
    .free: "For the first few invoices, or a side job.",
    .solo: "For one person who invoices for a living.",
    .studio: "For a studio of up to ten.",
  ]
  public let planAction: [PlanId: String] = [
    .free: "Start free", .solo: "Try Solo for 30 days", .studio: "Try Studio for 30 days",
  ]
  public let planPoints: [PlanId: [String]] = [
    .free: ["5 invoices a month", "3 clients", "Card and transfer payments", "Income reports"],
    .solo: [
      "Invoices and clients without limit", "Automatic reminders and late fees",
      "Recurring invoices, quotes with deposits", "Timer, expenses, tax summary",
      "A free seat for your accountant",
    ],
    .studio: [
      "Everything in Solo", "Ten seats for one price", "Roles and approval before sending",
      "A page for each client", "Next-day payouts, support in four hours",
    ],
  ]
  public let compare = "Every feature, by plan"
  public let compareCaption = "What each plan includes"
  public let feature = "Feature"
  public let included = "Included"
  public let faq = "Questions people ask before paying"
  public let close = "Send one invoice and see"
  public let closeBody =
    "It takes about eleven minutes from here to a sent invoice. If it is not for you, there is nothing to cancel."
  public let makeAccount = "Make an account"
  public let madeUp =
    "Fennel and Fennel Works are made up, and so is everyone quoted here. This app is a demonstration of the Polymorph design system. Nothing you type leaves this phone."
  public let rights = "© Fennel Works Lda, Lisboa. Not a real company."
}

// MARK: Making and opening an account

public struct PasswordWords: Sendable {
  public let show = "Show the password"
  public let strength = "Password strength"
  public let levels = ["Type a password", "Too easy to guess", "Fair", "Good", "Strong"]
  public func says(_ level: String) -> String { "Password strength: \(level)" }
  public let length = "At least 10 characters"
  public let mixed = "Upper and lower case letters"
  public let digit = "A number"
  public let symbol = "A symbol, such as ! or #"
  public let met = "Done"
  public let open = "Still to do"
}

public struct ProviderWords: Sendable {
  public let google = "Continue with Google"
  public let title = "A stand-in for Google"
  public let description =
    "This demonstration contacts nobody. Pressing the button below signs you in as a made-up person, as a real provider would after you agreed."
  public func continueAs(_ name: String, _ email: String) -> String {
    "Continue as \(name) (\(email))"
  }
  public let cancel = "Go back"
  public let name = "Robin Vale"
  public let email = "robin.vale@example.com"
  public let or = "or"
}

public struct SignUpWords: Sendable {
  public let title = "Make your account"
  public let description = "Free for five invoices a month. No card."
  public func plan(_ name: String) -> String {
    "You picked \(name): 30 days at no charge, and no card is asked for."
  }
  public let name = "Your name"
  public let nameMissing = "Enter your name, as it should appear on an invoice"
  public let email = "Email address"
  public let emailDescription = "We send a six-digit code to confirm it."
  public let emailMissing = "Enter your email address"
  public let emailInvalid = "Enter an email address in the form name@example.com"
  public let emailTaken = "An account already uses this address. Sign in instead"
  public let password = "Password"
  public let passwordMissing = "Choose a password"
  public let passwordShort = "Use at least 10 characters"
  public let passwordWeak = "This password is too easy to guess. Avoid common words"
  public let terms = "I agree to the terms of service and the privacy policy"
  public let termsMissing = "Agree to the terms to make an account"
  public func summary(_ count: Int) -> String {
    "The account cannot be made yet: \(Format.plural(count, "thing")) to fix"
  }
  public let submit = "Create account"
  public let have = "Already have an account?"
  public let signIn = "Sign in"
}

public struct VerifyWords: Sendable {
  public let title = "Enter the code"
  public func description(_ email: String) -> String {
    "We sent six digits to \(email). The code is good for fifteen minutes."
  }
  public let demoTitle = "Nothing is sent in this demonstration"
  public func demoBody(_ code: String) -> String { "Your code is \(code)." }
  public let copy = "Copy the code"
  public let copied = "Code copied"
  public let code = "Six-digit code"
  public let wrong = "That is not the code. Check the digits, or send a new code"
  public let submit = "Confirm"
  public let resend = "Send a new code"
  public let resent = "A new code is on its way"
  public let change = "Use another address"
  public let none = "There is no code waiting"
  public let noneBody = "Make an account first, and the code it needs appears here."
}

public struct SignInWords: Sendable {
  public let title = "Sign in to Fennel"
  public let description = "Good to see you again."
  public let email = "Email address"
  public let emailMissing = "Enter your email address"
  public let password = "Password"
  public let passwordMissing = "Enter your password"
  public let forgot = "Forgot password?"
  public let wrongTitle = "That email and password do not match"
  public let wrongBody = "Check both and try again, or reset the password."
  public let providerTitle = "This account signs in with Google"
  public let providerBody = "It has no password. Use the button below."
  public let submit = "Sign in"
  public let demoTitle = "Just looking?"
  public let demoBody =
    "Open the account of Marta Osei, a made-up illustrator with eighteen months of invoices."
  public let demoAction = "Sign in as Marta"
  public let none = "New to Fennel?"
  public let signUp = "Make an account"
  public let resetTrigger = "Reset the demo"
  public let resetTitle = "Reset the demo?"
  public let resetDescription =
    "Every account made on this phone is removed, and Marta’s account goes back to how it started. This cannot be undone."
  public let resetConfirm = "Reset the demo"
  public let resetDone = "The demo is back to how it started"
  public func welcome(_ name: String) -> String { "Signed in as \(name)" }
}

public struct ResetWords: Sendable {
  public let title = "Reset your password"
  public let description = "Enter the address of your account and we send a code to it."
  public let email = "Email address"
  public let emailMissing = "Enter your email address"
  public let unknown = "No account on this phone uses that address"
  public let providerOnly = "That account signs in with Google and has no password to reset"
  public let send = "Send the code"
  public let step2Title = "Choose a new password"
  public func step2(_ email: String) -> String {
    "Enter the code we sent to \(email), then a new password."
  }
  public let code = "Six-digit code"
  public let codeWrong = "That is not the code. Check the digits"
  public let newPassword = "New password"
  public let submit = "Change password"
  public let done = "Password changed. You are signed in"
  public let back = "Back to sign in"
}

// MARK: Setup

public struct SetupWords: Sendable {
  public let title = "Set up Fennel"
  public let description =
    "Five short steps. Each one is saved as you go, so you can stop and come back."
  public let steps: [(label: String, description: String)] = [
    ("You", "Who is invoicing"), ("Business", "Where and how"),
    ("First invoice", "A draft to start from"), ("Team", "Optional"), ("Plan", "Starter is free"),
  ]
  public func spoken(_ position: Int, _ count: Int, _ state: String) -> String {
    "Step \(position) of \(count), \(state)"
  }
  public let states = [
    "complete": "done", "current": "current", "upcoming": "not started",
    "error": "needs attention",
  ]
  public let back = "Back"
  public let next = "Save and continue"
  public let finish = "Finish setup"
  public let later = "Finish later"
  public let skip = "Skip this step"
  public func summary(_ count: Int) -> String {
    "This step cannot be saved yet: \(Format.plural(count, "thing")) to fix"
  }
  public let youTitle = "About you"
  public let name = "Your name"
  public let nameDescription = "As it should appear on an invoice."
  public let nameMissing = "Enter your name"
  public let role = "What you do"
  public let roleDescription =
    "A word or two, such as “Illustrator” or “Web developer”. Clients see it under your name."
  public let roleMissing = "Say what you do, in a word or two"
  public let businessTitle = "Your business"
  public let businessName = "Business name"
  public let businessNameDescription = "Your own name is fine if you trade under it."
  public let businessNameMissing = "Enter the name your invoices should carry"
  public let kind = "How you work"
  public let country = "Country"
  public let countryDescription = "Decides which tax fields an invoice shows."
  public let countryPlaceholder = "Start typing a country"
  public let countryEmpty = "No country matches"
  public let countryMissing = "Choose the country you invoice from"
  public let currency = "Currency"
  public let currencyDescription = "Follows the country. Change it if you invoice in another."
  public let terms = "Payment terms"
  public let termsDescription = "How long a client has to pay. You can change it on any invoice."
  public let invoiceTitle = "Your first invoice"
  public let invoiceLede =
    "Three fields make a draft. Nobody sees a draft but you, and you can change everything later."
  public let client = "Who is it for?"
  public let clientDescription = "A person or a company."
  public let clientMissing = "Enter who the invoice is for"
  public let work = "What is it for?"
  public let workDescription = "One line. You can add more lines afterwards."
  public let workMissing = "Say what you are charging for"
  public let amount = "How much?"
  public let amountMissing = "Enter an amount above zero"
  public func made(_ number: String) -> String {
    "Draft \(number) is saved. Continue, or change it here."
  }
  public let skipped = "No draft yet. You can make one from Home at any time."
  public let teamTitle = "Invite your team"
  public let teamLede =
    "Add the addresses of people who should have a seat, or your accountant’s. Skip it if it is just you."
  public let emails = "Email addresses"
  public let emailsDescription =
    "Type an address and press Return or a comma. Nothing is sent in this demonstration."
  public let emailsPlaceholder = "name@example.com"
  public let emailInvalid = "That is not an email address"
  public let emailOwn = "That is your own address"
  public func remove(_ email: String) -> String { "Remove \(email)" }
  public func seats(_ name: String, _ seats: Int) -> String {
    "\(name) has \(Format.plural(seats, "seat")). An accountant’s seat is free and not counted."
  }
  public let planTitle = "Pick a plan"
  public let planLede = "Start on any of them. Paid plans begin with 30 days at no charge."
  public let choice = "Plan"
  public let period = "Billing period"
  public let monthly = "Monthly"
  public let yearly = "Yearly, two months free"
  public let describe: [PlanId: String] = [
    .free: "5 invoices a month, 3 clients. Free for as long as you like.",
    .solo: "No limits, reminders, recurring invoices, tax summary.",
    .studio: "Ten seats, roles, approvals, a page for each client.",
  ]
  public func price(_ amount: String) -> String { "\(amount) a month" }
  public let done = "You are set up"
  public let saved = "Saved. Setup is waiting for you on Home"
}

public struct CheckoutWords: Sendable {
  public func title(_ plan: String) -> String { "Start \(plan)" }
  public let description = "Check the plan, then start it."
  public let noCardTitle = "No card is asked for"
  public let noCardBody =
    "This is a demonstration. A real checkout would take a card here. Nothing is charged, now or later."
  public let plan = "Plan"
  public let period = "Billed"
  public let today = "Due today"
  public let then = "Then"
  public let renews = "First charge"
  public let monthly = "Each month"
  public let yearly = "Once a year"
  public let perMonth = "a month"
  public let perYear = "a year"
  public let agree = "I have read that nothing is charged"
  public let agreeMissing = "Tick the box to start the plan"
  public let working = "Starting your plan"
  public let cancel = "Not now"
  public func started(_ plan: String) -> String { "You are on \(plan)" }
}

// MARK: The signed-in product

public struct ShellWords: Sendable {
  public let home = "Home"
  public let invoices = "Invoices"
  public let clients = "Clients"
  public let account = "Account"
  public func overdue(_ count: Int) -> String { "\(count) overdue" }
  public let signedOut = "You are signed out"
}

public struct HomeWords: Sendable {
  public func greeting(_ part: String, _ name: String) -> String { "Good \(part), \(name)" }
  public let newInvoice = "New invoice"
  public let refreshed = "Up to date. No new payments"
  public let outstanding = "Outstanding"
  public let paid = "Paid this month"
  public func paidDelta(_ value: String) -> String { "\(value) against last month" }
  public let overdue = "Overdue"
  public let nothingLate = "Nothing is late"
  public let days = "Days to be paid"
  public let daysNote = "Average over 90 days"
  public let daysNone = "No payment yet"
  public let income = "Income"
  public let incomeLabel = "Income by month, last twelve months"
  public let incomeNone = "No income to chart yet"
  public let incomeNoneBody = "The chart fills in from the first invoice you send."
  public let paidSeries = "Paid"
  public let waitingSeries = "Still waiting"
  public let waiting = "Waiting on"
  public let waitingNone = "Nobody owes you anything"
  public let waitingNoneBody = "Every invoice you sent has been paid."
  public let allInvoices = "All invoices"
  public func dueIn(_ days: Int) -> String {
    days == 0 ? "Due today" : days == 1 ? "Due tomorrow" : "Due in \(days) days"
  }
  public func late(_ days: Int) -> String { days == 1 ? "1 day late" : "\(days) days late" }
  public let tasks = "First tasks"
  public func progress(_ done: Int, _ count: Int) -> String {
    "\(done) of \(count) first tasks done"
  }
  public let done = "Done"
  public let toDo = "To do"
  public let allDone = "All five are done. This list goes away when you close it."
  public let hide = "Hide this list"
  public let taskLabels: [TaskId: String] = [
    .setup: "Finish setting up", .send: "Send an invoice", .paid: "Record a payment",
    .invite: "Invite a teammate or your accountant", .tour: "Take the tour of this page",
  ]
  public let taskActions: [TaskId: String] = [
    .setup: "Resume setup", .send: "Go to invoices", .paid: "Go to invoices",
    .invite: "Open your account", .tour: "Start the tour",
  ]
  public let month = "This month"
  public let allowanceLabel = "Invoices used this month"
  public func allowance(_ used: Int, _ limit: Int) -> String { "\(used) of \(limit) invoices" }
  public let allowanceNote = "Starter allows five invoices a month."
  public let nearlyUsed = "Nearly used"
  public let allUsed = "All used"
  public let seePlans = "See the plans"
  public func unlimited(_ plan: String) -> String { "\(plan) has no limit on invoices." }
  public func renews(_ day: String) -> String { "Renews on \(day)." }
  public let managePlan = "Manage the plan"
  public let emptyTitle = "No invoices yet"
  public let emptyBody =
    "Write your first one, or load a few sample invoices to see how the page looks when it is busy."
  public let sample = "Load sample invoices"
  public let loaded = "Sample invoices loaded"
  public func resume(_ done: Int, _ count: Int) -> String {
    "Setup is \(done) of \(count) steps done. The rest takes about two minutes."
  }
  public let resumeAction = "Resume setup"
  public let tour: [(id: String, title: String, body: String)] = [
    (
      "welcome", "This is your dashboard",
      "Four numbers that answer the morning question: what is owed, what came in, what is late and how long people take."
    ),
    (
      "income", "Income by month",
      "Paid and still waiting, for the last twelve months."
    ),
    (
      "waiting", "Who you are waiting on",
      "Unpaid invoices, the most urgent first. Open one to send a reminder or mark it as paid."
    ),
    (
      "tasks", "Your first tasks",
      "These tick themselves as you do them. Nothing here needs ticking by hand."
    ),
    ("new", "Start here", "A new invoice is one press away, at the top of Home and of Invoices."),
  ]
  public let tourNext = "Next"
  public let tourPrevious = "Back"
  public let tourDone = "Done"
  public let tourClose = "Skip the tour"
  public func tourPosition(_ position: Int, _ count: Int) -> String { "\(position) of \(count)" }
  public let tourFinished = "That is the tour. Replay it from Account"
  public let tourSkipped = "Tour skipped. Replay it from Account"
}

public struct InvoicesWords: Sendable {
  public let title = "Invoices"
  public func description(_ count: Int, _ outstanding: String) -> String {
    "\(Format.plural(count, "invoice")) · \(outstanding) outstanding"
  }
  public let new = "New invoice"
  public let search = "Search invoices"
  public let searchPlaceholder = "Number, client or line"
  public let status = "Status"
  public let all = "All statuses"
  public let client = "Client"
  public let allClients = "All clients"
  public let clear = "Clear filters"
  public func count(_ shown: Int, _ total: Int) -> String {
    "\(shown) of \(Format.plural(total, "invoice"))"
  }
  public let list = "Invoices"
  public func line(_ client: String, _ due: String, _ total: String) -> String {
    "\(client) · \(due) · \(total)"
  }
  public func due(_ day: String) -> String { "due \(day)" }
  public func paidOn(_ day: String) -> String { "paid \(day)" }
  public func issuedOn(_ day: String) -> String { "issued \(day)" }
  public let noneTitle = "No invoices yet"
  public let noneBody = "An invoice takes about a minute. Start with who it is for."
  public let filteredTitle = "No invoice matches"
  public let filteredBody = "Nothing fits these filters. Clear them to see every invoice."
  public let limit = "You have written five this month. Solo and Studio have no limit"
}

public struct InvoiceWords: Sendable {
  public func title(_ number: String) -> String { "Invoice \(number)" }
  public let send = "Send invoice"
  public let paid = "Mark as paid"
  public let edit = "Edit"
  public let more = "More"
  public let duplicate = "Duplicate"
  public let remind = "Send a reminder"
  public let reopen = "Mark as unpaid"
  public let unsend = "Back to draft"
  public let delete = "Delete draft"
  public func sent(_ client: String) -> String {
    "Sent to \(client). In this demonstration no email leaves your phone"
  }
  public let markedPaid = "Marked as paid"
  public let reopened = "Marked as unpaid"
  public let unsent = "Back to a draft"
  public func reminded(_ client: String) -> String { "Reminder sent to \(client)" }
  public func duplicated(_ number: String) -> String { "Draft \(number) made from this invoice" }
  public func deleted(_ number: String) -> String { "Draft \(number) deleted" }
  public func deleteTitle(_ number: String) -> String { "Delete draft \(number)?" }
  public let deleteBody = "The draft is removed. You can undo this for a few seconds afterwards."
  public let lines = "Lines"
  public let linesCaption = "What this invoice charges for"
  public let description = "Description"
  public let quantity = "Qty"
  public let rate = "Rate"
  public let amount = "Amount"
  public let total = "Total"
  public let note = "Note to the client"
  public let details = "Details"
  public let client = "Client"
  public let contact = "Contact"
  public let issued = "Issued"
  public let due = "Due"
  public let sentOn = "Sent"
  public let paidOn = "Paid"
  public let notYet = "Not yet"
  public let history = "History"
  public let historyLabel = "What happened to this invoice"
  public let events: [InvoiceEvent.Kind: String] = [
    .created: "Draft written", .edited: "Edited", .sent: "Sent to the client",
    .reminded: "Reminder sent", .paid: "Paid", .reopened: "Marked as unpaid",
  ]
  public let overdueTitle = "Past its due day"
  public func overdue(_ days: Int) -> String {
    days == 1 ? "This invoice is 1 day late." : "This invoice is \(days) days late."
  }
}

public struct EditorWords: Sendable {
  public let new = "New invoice"
  public func edit(_ number: String) -> String { "Edit invoice \(number)" }
  public let description = "Saved as a draft until you send it."
  public let client = "Client"
  public let clientDescription = "Pick one, or type a new name to add them."
  public let clientPlaceholder = "Start typing a name"
  public let clientEmpty = "No client by that name. Keep typing to add them"
  public let clientMissing = "Choose or name the client"
  public let issued = "Issued"
  public let issuedMissing = "Choose the day of issue"
  public let due = "Due"
  public let dueMissing = "Choose the due day"
  public let dueEarly = "The due day cannot be before the day of issue"
  public let lines = "Lines"
  public func line(_ position: Int) -> String { "Line \(position)" }
  public let description2 = "Description"
  public let quantity = "Quantity"
  public let rate = "Rate"
  public let add = "Add a line"
  public func remove(_ position: Int) -> String { "Remove line \(position)" }
  public func lineMissing(_ position: Int) -> String { "Line \(position) needs a description" }
  public func lineZero(_ position: Int) -> String {
    "Line \(position) needs a quantity and a rate above zero"
  }
  public let note = "Note to the client"
  public let noteDescription = "Optional. Shown under the total."
  public let total = "Total"
  public func summary(_ count: Int) -> String {
    "The invoice cannot be saved yet: \(Format.plural(count, "thing")) to fix"
  }
  public let save = "Save draft"
  public let saveChanges = "Save changes"
  public let cancel = "Cancel"
  public let saved = "Invoice saved"
  public func created(_ number: String) -> String { "Draft \(number) saved" }
  public let discardTitle = "Discard what you typed?"
  public let discardBody = "The invoice has changes that are not saved."
  public let discard = "Discard"
  public let keep = "Keep editing"
}

public struct ClientsWords: Sendable {
  public let title = "Clients"
  public func description(_ count: Int) -> String { Format.plural(count, "client") }
  public let new = "New client"
  public let list = "Clients"
  public let search = "Search clients"
  public let searchPlaceholder = "Name, contact or city"
  public let clear = "Clear the search"
  public func count(_ shown: Int, _ total: Int) -> String {
    "\(shown) of \(Format.plural(total, "client"))"
  }
  public func line(_ contact: String, _ city: String) -> String {
    [contact, city].filter { !$0.isEmpty }.joined(separator: " · ")
  }
  public func invoiced(_ amount: String, _ count: Int) -> String {
    "\(amount) over \(Format.plural(count, "invoice"))"
  }
  public func trend(_ name: String) -> String { "Invoiced to \(name), last six months" }
  public let noneTitle = "No clients yet"
  public let noneBody = "A client is added the first time you invoice them, or add one here."
  public let filteredTitle = "No client matches"
  public let filteredBody = "Nothing fits that search. Clear it to see every client."
  public let limit = "Starter allows three clients. Change plan to add more"
}

public struct ClientWords: Sendable {
  public let new = "New client"
  public func edit(_ name: String) -> String { "Edit \(name)" }
  public let description = "These details appear on every invoice for this client."
  public let name = "Name"
  public let nameMissing = "Enter the client’s name"
  public let nameTaken = "A client already has this name"
  public let contact = "Contact person"
  public let email = "Email address"
  public let emailDescription = "Where invoices and reminders go."
  public let emailInvalid = "Enter an email address in the form name@example.com"
  public let city = "City"
  public let save = "Save client"
  public let cancel = "Cancel"
  public func invoices(_ count: Int) -> String { "See \(Format.plural(count, "invoice"))" }
  public let delete = "Delete client"
  public let locked = "A client with invoices cannot be deleted, because the invoices name them."
  public func deleteTitle(_ name: String) -> String { "Delete \(name)?" }
  public let deleteBody = "The client is removed. You can undo this for a few seconds afterwards."
  public let saved = "Client saved"
  public func deleted(_ name: String) -> String { "\(name) deleted" }
  public func summary(_ count: Int) -> String {
    "The client cannot be saved yet: \(Format.plural(count, "thing")) to fix"
  }
  public let totals = "So far"
  public let invoiced = "Invoiced"
  public let outstanding = "Outstanding"
}

public struct AccountWords: Sendable {
  public let title = "Account"
  public let description = "Your details, your plan and how Fennel looks."
  public let you = "You"
  public let name = "Name"
  public let nameDescription = "On every invoice you send."
  public let nameMissing = "A name is needed"
  public let email = "Email address"
  public let emailDescription = "Where you sign in and where receipts go."
  public let emailInvalid = "Enter an email address in the form name@example.com"
  public let emailTaken = "Another account uses that address"
  public let role = "What you do"
  public let roleDescription = "Shown under your name."
  public let notSet = "Not set"
  public let business = "Business"
  public let businessName = "Business name"
  public let businessNameDescription = "The name your invoices carry."
  public let country = "Country"
  public let countryDescription = "Decides which tax fields an invoice shows."
  public let currency = "Currency"
  public let currencyDescription = "What new invoices are written in."
  public let terms = "Payment terms"
  public let termsDescription = "How long a client has to pay."
  public let team = "Team"
  public let invites = "Invited"
  public let invitesDescription =
    "People with a seat, and your accountant. Nothing is sent in this demonstration."
  public let invitesPlaceholder = "name@example.com"
  public let reminders = "Automatic reminders"
  public let remindersDescription = "Three emails around each due day."
  public let remindersLocked = "Three emails around each due day. Needs Solo or Studio."
  public let weekly = "Weekly summary"
  public let weeklyDescription = "An email on Monday with what is owed and what came in."
  public let edit = "Edit"
  public let save = "Save"
  public let cancel = "Cancel"
  public let saved = "Saved"
  public let security = "Security"
  public let password = "Password"
  public let passwordDescription = "Change the password you sign in with."
  public let passwordProvider = "You sign in with Google. Add a password to sign in with your email as well."
  public let changePassword = "Change password"
  public let addPassword = "Add a password"
  public let plan = "Plan"
  public func on(_ name: String) -> String { "You are on \(name)" }
  public let manage = "Manage"
  public let look = "Look"
  public let mode = "Colour mode"
  public let modeDescription = "Light, dark, or whatever your device uses."
  public let light = "Light"
  public let dark = "Dark"
  public let device = "Device"
  public let pairing = "Design system"
  public let pairingDescription =
    "Each one is a full redesign of Fennel: type, shape, colour and motion."
  public let density = "Density"
  public let densityDescription = "How much space rows and controls take."
  public let densities: [Density: String] = [
    .system: "Default", .compact: "Compact", .standard: "Standard", .comfortable: "Comfortable",
  ]
  public let tour = "Replay the tour of Home"
  public let tourAction = "Replay"
  public let data = "Your data"
  public let export = "Export invoices"
  public let exportDescription = "Every invoice as CSV, to copy or keep."
  public let exportAction = "Export"
  public let exportTitle = "Your invoices as CSV"
  public let copy = "Copy"
  public let exportEmpty = "There are no invoices to export yet."
  public let sample = "Sample invoices"
  public let sampleDescription = "Adds a few made-up clients and invoices to this account."
  public let sampleAction = "Load samples"
  public let sampleDone = "Sample invoices loaded"
  public let demo = "The demonstration"
  public let reset = "Reset the demo"
  public let resetDescription =
    "Removes every account made on this phone and puts the sample account back."
  public let resetAction = "Reset"
  public let resetTitle = "Reset the demo?"
  public let resetBody =
    "Every account made on this phone is removed, yours included, and you are signed out. This cannot be undone."
  public let resetDone = "The demo is back to how it started"
  public let session = "This phone"
  public func signedIn(_ email: String) -> String { "Signed in as \(email)" }
  public let signOut = "Sign out"
  public let danger = "Delete"
  public let delete = "Delete this account"
  public let deleteDescription = "Removes the account with its clients and invoices."
  public let deleteAction = "Delete account"
  public let deleteTitle = "Delete your account?"
  public let deleteBody =
    "Your clients, invoices and receipts are removed from this phone. This cannot be undone."
  public func confirmWith(_ email: String) -> String { "Type \(email) to confirm" }
  public let mismatch = "That is not the account’s address"
  public let deleted = "Your account is deleted"
}

public struct PlanWords: Sendable {
  public let title = "Plan"
  public func on(_ name: String) -> String { "You are on \(name)" }
  public let free = "Free, for as long as you like."
  public func price(_ amount: String, _ period: String) -> String { "\(amount) \(period)" }
  public let perMonth = "a month, billed monthly"
  public let perYear = "a year, billed yearly"
  public func renews(_ day: String) -> String { "Renews on \(day)." }
  public let change = "Change plan"
  public let period = "Billing period"
  public let monthly = "Monthly"
  public let yearly = "Yearly"
  public let plans = "Plans"
  public let yours = "Your plan"
  public func upgrade(_ name: String) -> String { "Upgrade to \(name)" }
  public func downgrade(_ name: String) -> String { "Move down to \(name)" }
  public func switchPeriod(_ period: String) -> String { "Switch to \(period) billing" }
  public func downTitle(_ name: String) -> String { "Move down to \(name)?" }
  public func downBody(_ features: String) -> String {
    "\(features) Nothing is deleted. In this demonstration the change applies at once."
  }
  public let toFree =
    "Reminders and recurring invoices stop, and you can write five invoices a month."
  public let toSolo = "Extra seats, roles and client pages stop."
  public let down = "Move down"
  public func done(_ name: String) -> String { "You are on \(name)" }
  public let receipts = "Receipts"
  public let receiptsCaption = "What you have paid for Fennel"
  public let date = "Date"
  public let amount = "Amount"
  public let reference = "Reference"
  public func copy(_ id: String) -> String { "Copy reference \(id)" }
  public let copied = "Reference copied"
  public let noneTitle = "No receipts yet"
  public let noneBody =
    "Starter is free, so there is nothing to show. A paid plan’s receipts appear here."
  public let trial = "First 30 days"
}

public struct ChangePasswordWords: Sendable {
  public let title = "Change password"
  public let addTitle = "Add a password"
  public let description = "Choose one you do not use anywhere else."
  public let current = "Current password"
  public let currentMissing = "Enter your current password"
  public let currentWrong = "That is not your current password"
  public let next = "New password"
  public let same = "Choose a password you have not just used"
  public let save = "Change password"
  public let changed = "Password changed"
  public let cancel = "Cancel"
}

public struct MissingWords: Sendable {
  public let title = "There is no invoice here"
  public let body = "It may have been deleted. Your invoices are all in the list."
  public let action = "See all invoices"
}
