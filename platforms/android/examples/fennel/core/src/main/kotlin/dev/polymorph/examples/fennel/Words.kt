// Every word Fennel shows, in one place. They are the web app's
// (`apps/landing/src/words/`), with "this browser" said as "this phone" and the
// site's pages said as the app's screens.

package dev.polymorph.examples.fennel

import java.text.NumberFormat
import java.util.Locale

object Words {
    const val PRODUCT = "Fennel"

    private val numbers: NumberFormat = NumberFormat.getIntegerInstance(Locale.UK)

    fun count(value: Int): String = numbers.format(value.toLong())

    /** A count with its noun: `1 invoice`, `12 invoices`. */
    fun plural(value: Int, one: String, many: String = "${one}s"): String = "${count(value)} ${if (value == 1) one else many}"

    /** A quantity as an invoice line shows it: whole numbers without a point. */
    fun quantity(value: Double): String = if (value == Math.floor(value)) count(value.toInt()) else value.toString()

    object Dates {
        const val PREVIOUS_MONTH = "Previous month"
        const val NEXT_MONTH = "Next month"
        const val CLEAR = "Clear the date"
    }

    object Shell {
        const val HOME = "Home"
        const val INVOICES = "Invoices"
        const val CLIENTS = "Clients"
        const val ACCOUNT = "Account"
        const val BACK = "Back"
        const val UNDO = "Undo"
        const val SIGNED_OUT = "You are signed out"
        const val PAGES = "Pages"
        const val ANY_STATUS = "Any status"
        fun overdue(count: Int) = "$count overdue"
    }

    object Load {
        const val FAILED = "This did not load. Check the connection and try again."
        const val RETRY = "Try again"
    }

    object Welcome {
        const val TITLE = "Invoices that get paid"
        const val LEDE =
            "Fennel writes the invoice, puts a pay button on it and sends the reminder you keep putting off. For freelancers and studios of up to ten."
        const val START = "Start free"
        const val SIGN_IN = "Sign in"
        const val HAVE = "Already have an account?"
        const val PICTURE_ALT =
            "The Fennel dashboard: four numbers, a bar chart of income over twelve months and a list of five unpaid invoices."
        const val FEATURES = "What Fennel does"
        const val FEATURES_LABEL = "Features"
        const val PREVIOUS = "Previous feature"
        const val NEXT = "Next feature"
        const val NUMBERS = "In numbers"
        const val QUOTES = "From people who use it"
        const val PRICES = "Prices"
        const val PRICES_LEDE = "Start on Starter for nothing. Paid plans begin with 30 days at no charge, and no card. Yearly billing gives two months free."
        const val PERIOD = "Billing period"
        const val MONTHLY = "Monthly"
        const val YEARLY = "Yearly"
        const val PLANS_LABEL = "Plans"
        const val EXCLUDED = "Not included"
        const val QUESTIONS = "Questions"
        const val MADE_UP =
            "Fennel and Fennel Works are made up, and so is everyone quoted here. This app is a demonstration of the Polymorph design system. Nothing you type leaves your phone."
        fun choose(plan: String) = if (plan == "Starter") "Start free" else "Try $plan free"
        fun perMonth(yearly: Boolean) = if (yearly) "a month, billed yearly" else "a month"
        const val FREE_PERIOD = "for as long as you like"
        const val POPULAR = "Most chosen"
        const val SEATS_ONE = "One seat"
        fun seats(count: Int) = "Up to $count seats"
        const val NO_LIMIT = "Invoices with no limit"
        fun limit(count: Int) = "$count invoices a month"
    }

    object Lightbox {
        const val CLOSE = "Close the picture"
        const val PREVIOUS = "Previous picture"
        const val NEXT = "Next picture"
        fun position(position: Int, count: Int) = "Picture $position of $count"
    }

    object Provider {
        const val LABEL = "Continue with Google"
        const val TITLE = "A stand-in for Google"
        const val DESCRIPTION =
            "This demonstration contacts nobody. Pressing the button below signs you in as a made-up person, as a real provider would after you agreed."
        const val NAME = "Robin Vale"
        const val EMAIL = "robin.vale@example.com"
        const val CANCEL = "Go back"
        fun asPerson(name: String, email: String) = "Continue as $name ($email)"
    }

    object Password {
        const val SHOW = "Show the password"
        const val STRENGTH = "Password strength"
        val LEVELS = listOf("Type a password", "Too easy to guess", "Fair", "Good", "Strong")
        fun says(level: String) = "Password strength: $level"
        const val HINT_LENGTH = "At least 10 characters"
        const val HINT_MIXED = "Upper and lower case letters"
        const val HINT_DIGIT = "A number"
        const val HINT_SYMBOL = "A symbol, such as ! or #"
        const val MET = "Done"
        const val OPEN = "Still to do"
    }

    const val OR = "or"

    object SignUp {
        const val TITLE = "Make your account"
        const val DESCRIPTION = "Free for five invoices a month. No card."
        fun plan(name: String) = "You picked $name: 30 days at no charge, and no card is asked for."
        const val NAME = "Your name"
        const val NAME_MISSING = "Enter your name, as it should appear on an invoice"
        const val EMAIL = "Email address"
        const val EMAIL_HELP = "We send a six-digit code to confirm it."
        const val EMAIL_MISSING = "Enter your email address"
        const val EMAIL_INVALID = "Enter an email address in the form name@example.com"
        const val EMAIL_TAKEN = "An account already uses this address. Sign in instead"
        const val PASSWORD = "Password"
        const val PASSWORD_MISSING = "Choose a password"
        const val PASSWORD_SHORT = "Use at least 10 characters"
        const val PASSWORD_WEAK = "This password is too easy to guess. Avoid common words"
        const val TERMS = "I agree to the terms of service and the privacy policy"
        const val TERMS_MISSING = "Agree to the terms to make an account"
        const val TERMS_NOTE =
            "The terms say Fennel is a demonstration: nothing you type leaves this phone, and nothing is charged."
        fun summary(count: Int) = "The account cannot be made yet: ${plural(count, "thing")} to fix"
        const val SUBMIT = "Create account"
        const val HAVE = "Already have an account?"
        const val SIGN_IN = "Sign in"
    }

    object Verify {
        const val TITLE = "Enter the code"
        fun description(email: String) = "We sent six digits to $email. The code is good for fifteen minutes."
        const val DEMO_TITLE = "Nothing is sent in this demonstration"
        fun demo(code: String) = "Your code is $code."
        const val COPY = "Copy the code"
        const val COPIED = "Code copied"
        const val CODE = "Six-digit code"
        const val WRONG = "That is not the code. Check the digits, or send a new code"
        const val SUBMIT = "Confirm"
        const val RESEND = "Send a new code"
        const val RESENT = "A new code is on its way"
        const val CHANGE = "Use another address"
    }

    object SignIn {
        const val TITLE = "Sign in to Fennel"
        const val DESCRIPTION = "Good to see you again."
        const val EMAIL = "Email address"
        const val EMAIL_MISSING = "Enter your email address"
        const val PASSWORD = "Password"
        const val PASSWORD_MISSING = "Enter your password"
        const val FORGOT = "Forgot password?"
        const val WRONG_TITLE = "That email and password do not match"
        const val WRONG_BODY = "Check both and try again, or reset the password."
        const val PROVIDER_TITLE = "This account signs in with Google"
        const val PROVIDER_BODY = "It has no password. Use the button below."
        const val SUBMIT = "Sign in"
        const val DEMO_TITLE = "Just looking?"
        const val DEMO_BODY = "Open the account of Marta Osei, a made-up illustrator with eighteen months of invoices."
        const val DEMO_ACTION = "Sign in as Marta"
        const val NONE = "New to Fennel?"
        const val SIGN_UP = "Make an account"
        const val RESET_TRIGGER = "Reset the demo"
        const val RESET_TITLE = "Reset the demo?"
        const val RESET_BODY =
            "Every account made on this phone is removed, and Marta’s account goes back to how it started. This cannot be undone."
        const val RESET_CONFIRM = "Reset the demo"
        const val RESET_DONE = "The demo is back to how it started"
        fun welcome(name: String) = "Signed in as $name"
    }

    object Reset {
        const val TITLE = "Reset your password"
        const val DESCRIPTION = "Enter the address of your account and we send a code to it."
        const val EMAIL = "Email address"
        const val EMAIL_MISSING = "Enter your email address"
        const val EMAIL_UNKNOWN = "No account on this phone uses that address"
        const val PROVIDER_ONLY = "That account signs in with Google and has no password to reset"
        const val SEND = "Send the code"
        const val STEP2_TITLE = "Choose a new password"
        fun step2(email: String) = "Enter the code we sent to $email, then a new password."
        const val NEW_PASSWORD = "New password"
        const val SUBMIT = "Change password"
        const val DONE = "Password changed. You are signed in"
        const val BACK = "Back to sign in"
    }

    object Setup {
        const val TITLE = "Set up Fennel"
        const val DESCRIPTION = "Five short steps. Each one is saved as you go, so you can stop and come back."
        val STEPS = listOf(
            "You" to "Who is invoicing",
            "Business" to "Where and how",
            "First invoice" to "A draft to start from",
            "Team" to "Optional",
            "Plan" to "Starter is free",
        )
        fun spoken(position: Int, count: Int, state: String) = "Step $position of $count, $state"
        const val COMPLETE = "done"
        const val CURRENT = "current"
        const val UPCOMING = "not started"
        const val ERROR = "needs attention"
        const val BACK = "Back"
        const val NEXT = "Save and continue"
        const val FINISH = "Finish setup"
        const val LATER = "Finish later"
        const val SKIP = "Skip"
        fun summary(count: Int) = "This step cannot be saved yet: ${plural(count, "thing")} to fix"

        const val YOU_TITLE = "About you"
        const val NAME = "Your name"
        const val NAME_HELP = "As it should appear on an invoice."
        const val NAME_MISSING = "Enter your name"
        const val ROLE = "What you do"
        const val ROLE_HELP = "A word or two, such as “Illustrator” or “Web developer”. Clients see it under your name."
        const val ROLE_MISSING = "Say what you do, in a word or two"

        const val BUSINESS_TITLE = "Your business"
        const val BUSINESS = "Business name"
        const val BUSINESS_HELP = "Your own name is fine if you trade under it."
        const val BUSINESS_MISSING = "Enter the name your invoices should carry"
        const val KIND = "How you work"
        val KINDS = listOf(
            BusinessKind.Freelancer to "On my own",
            BusinessKind.Studio to "A studio of two to ten",
            BusinessKind.Agency to "Larger than that",
        )
        const val COUNTRY = "Country"
        const val COUNTRY_HELP = "Decides which tax fields an invoice shows."
        const val COUNTRY_PLACEHOLDER = "Start typing a country"
        const val COUNTRY_EMPTY = "No country matches"
        const val COUNTRY_MISSING = "Choose the country you invoice from"
        const val CURRENCY = "Currency"
        const val CURRENCY_HELP = "Follows the country. Change it if you invoice in another."
        const val TERMS = "Payment terms"
        const val TERMS_HELP = "How long a client has to pay. You can change it on any invoice."
        val TERM_DAYS = listOf(7, 14, 30, 60)
        fun days(count: Int) = "$count days"

        const val INVOICE_TITLE = "Your first invoice"
        const val INVOICE_LEDE = "Three fields make a draft. Nobody sees a draft but you, and you can change everything later."
        const val CLIENT = "Who is it for?"
        const val CLIENT_HELP = "A person or a company."
        const val CLIENT_MISSING = "Enter who the invoice is for"
        const val WORK = "What is it for?"
        const val WORK_HELP = "One line. You can add more lines afterwards."
        const val WORK_MISSING = "Say what you are charging for"
        const val AMOUNT = "How much?"
        const val AMOUNT_MISSING = "Enter an amount above zero"
        fun made(number: String) = "Draft $number is saved. Continue, or change it here."

        const val TEAM_TITLE = "Invite your team"
        const val TEAM_LEDE = "Add the addresses of people who should have a seat, or your accountant’s. Skip it if it is just you."
        const val EMAILS = "Email addresses"
        const val EMAILS_HELP = "Type an address and press Enter or a comma. Nothing is sent in this demonstration."
        const val EMAILS_PLACEHOLDER = "name@example.com"
        fun remove(email: String) = "Remove $email"
        fun addresses(count: Int) = plural(count, "address", "addresses")
        fun removed(email: String, count: Int) = "$email removed. ${plural(count, "address", "addresses")} left"
        fun seats(name: String, seats: Int) = "$name has ${plural(seats, "seat")}. An accountant’s seat is free and not counted."

        const val PLAN_TITLE = "Pick a plan"
        const val PLAN_LEDE = "Start on any of them. Paid plans begin with 30 days at no charge, and yearly billing gives two months free."
        const val PLAN = "Plan"
        const val PERIOD = "Billing period"
        const val MONTHLY = "Monthly"
        const val YEARLY = "Yearly"
        val DESCRIBE = mapOf(
            PlanId.Free to "5 invoices a month, 3 clients. Free for as long as you like.",
            PlanId.Solo to "No limits, reminders, recurring invoices, tax summary.",
            PlanId.Studio to "Ten seats, roles, approvals, a page for each client.",
        )
        fun price(amount: String) = "$amount a month"
    }

    object Checkout {
        fun title(plan: String) = "Start $plan"
        const val DESCRIPTION = "Check the plan, then start it."
        const val NO_CARD_TITLE = "No card is asked for"
        const val NO_CARD_BODY = "This is a demonstration. A real checkout would take a card here. Nothing is charged, now or later."
        const val PLAN = "Plan"
        const val PERIOD = "Billed"
        const val TODAY = "Due today"
        const val THEN = "Then"
        const val RENEWS = "First charge"
        const val MONTHLY = "Each month"
        const val YEARLY = "Once a year"
        const val PER_MONTH = "a month"
        const val PER_YEAR = "a year"
        const val AGREE = "I have read that nothing is charged"
        const val AGREE_MISSING = "Tick the box to start the plan"
        fun start(plan: String) = "Start $plan"
        const val CANCEL = "Not now"
        fun started(plan: String) = "You are on $plan"
    }

    object Toasts {
        const val SETUP_DONE = "You are set up"
        const val SETUP_LATER = "Saved. Setup is waiting for you on Home"
    }

    object Home {
        fun greeting(part: String, name: String) = "Good $part, $name"
        fun description(business: String, day: String) = if (business.isBlank()) day else "$business · $day"
        const val REFRESH = "Check for payments"
        const val REFRESHED = "Up to date. No new payments"
        const val OUTSTANDING = "Outstanding"
        const val PAID = "Paid this month"
        fun paidDelta(value: String) = "$value against last month"
        const val OVERDUE = "Overdue"
        const val NOTHING_LATE = "Nothing is late"
        const val DAYS = "Days to be paid"
        const val DAYS_NOTE = "Average over 90 days"
        const val DAYS_NONE = "No payment yet"
        const val LOADING = "Loading"
        const val INCOME = "Income"
        const val INCOME_LABEL = "Income by month, last twelve months"
        const val INCOME_NONE = "No income to chart yet"
        const val INCOME_NONE_BODY = "The chart fills in from the first invoice you send."
        const val INCOME_PAID = "Paid"
        const val INCOME_WAITING = "Still waiting"
        const val WAITING = "Waiting on"
        const val WAITING_LABEL = "Unpaid invoices, the oldest due day first"
        const val ALL = "All invoices"
        const val WAITING_NONE = "Nobody owes you anything"
        const val WAITING_NONE_BODY = "Every invoice you sent has been paid."
        fun dueIn(days: Int) = when (days) {
            0 -> "Due today"
            1 -> "Due tomorrow"
            else -> "Due in $days days"
        }
        fun late(days: Int) = if (days == 1) "1 day late" else "$days days late"
        const val TASKS = "First tasks"
        fun progress(done: Int, count: Int) = "$done of $count first tasks done"
        const val TASK_DONE = "Done"
        const val TASK_OPEN = "To do"
        const val ALL_DONE = "All five are done. This list goes away when you close it."
        const val HIDE = "Hide this list"
        val TASK_LABELS = mapOf(
            TaskId.Setup to "Finish setting up",
            TaskId.Send to "Send an invoice",
            TaskId.Paid to "Record a payment",
            TaskId.Invite to "Invite a teammate or your accountant",
            TaskId.Tour to "Take the tour of this screen",
        )
        val TASK_ACTIONS = mapOf(
            TaskId.Setup to "Resume setup",
            TaskId.Send to "Go to invoices",
            TaskId.Paid to "Go to invoices",
            TaskId.Invite to "Open your account",
            TaskId.Tour to "Start the tour",
        )
        const val ALLOWANCE = "This month"
        const val ALLOWANCE_LABEL = "Invoices used this month"
        fun allowance(used: Int, limit: Int) = "$used of $limit invoices"
        const val ALLOWANCE_NOTE = "Starter allows five invoices a month."
        const val UPGRADE = "See the plans"
        const val NEARLY = "Nearly used"
        const val USED_UP = "All used"
        fun unlimited(plan: String) = "$plan has no limit on invoices."
        fun renews(day: String) = "Renews on $day."
        const val MANAGE = "Manage the plan"
        const val EMPTY_TITLE = "No invoices yet"
        const val EMPTY_BODY = "Write your first one, or load a few sample invoices to see how the screen looks when it is busy."
        const val NEW = "New invoice"
        const val SAMPLE = "Load sample invoices"
        const val SAMPLE_DONE = "Sample invoices loaded"
        fun resume(done: Int, count: Int) = "Setup is $done of $count steps done. The rest takes about two minutes."
        const val RESUME = "Resume setup"
    }

    object Tour {
        val STEPS = listOf(
            Triple("welcome", "This is your home", "Four numbers that answer the morning question: what is owed, what came in, what is late and how long people take."),
            Triple("income", "Income by month", "Paid and still waiting, for the last twelve months."),
            Triple("waiting", "Who you are waiting on", "Unpaid invoices, the most urgent first. Open one to send a reminder or mark it as paid."),
            Triple("tasks", "Your first tasks", "These tick themselves as you do them. Nothing here needs ticking by hand."),
            Triple("new", "Start here", "A new invoice is one press away, from the button at the top of Home and of Invoices."),
        )
        const val NEXT = "Next"
        const val PREVIOUS = "Back"
        const val DONE = "Done"
        const val CLOSE = "Skip the tour"
        fun position(position: Int, count: Int) = "$position of $count"
        const val FINISHED = "That is the tour. Replay it from Account"
        const val SKIPPED = "Tour skipped. Replay it from Account"
        const val REPLAY = "Replay the tour"
    }

    val STATUS = mapOf(
        InvoiceState.Draft to "Draft",
        InvoiceState.Sent to "Sent",
        InvoiceState.Overdue to "Overdue",
        InvoiceState.Paid to "Paid",
    )

    object InvoiceList {
        const val TITLE = "Invoices"
        fun description(count: Int, outstanding: String) = "${plural(count, "invoice")} · $outstanding outstanding"
        const val NEW = "New invoice"
        const val SEARCH = "Search invoices"
        const val SEARCH_PLACEHOLDER = "Number, client or line"
        const val STATUS = "Status"
        const val ALL = "All"
        const val CLIENT = "Client"
        const val ALL_CLIENTS = "All clients"
        const val CLEAR = "Clear filters"
        const val FILTERS = "Filters"
        fun count(shown: Int, total: Int) = "$shown of ${plural(total, "invoice")}"
        const val TABLE = "Invoices"
        const val COL_NUMBER = "Number"
        const val COL_CLIENT = "Client"
        const val COL_DUE = "Due"
        const val COL_STATUS = "Status"
        const val COL_TOTAL = "Total"
        fun row(number: String, client: String, state: String, total: String) = "Invoice $number, $client, $state, $total"
        const val NONE_TITLE = "No invoices yet"
        const val NONE_BODY = "An invoice takes about a minute. Start with who it is for."
        const val EMPTY_TITLE = "No invoice matches"
        const val EMPTY_BODY = "Nothing fits these filters. Clear them to see every invoice."
        const val REFRESH = "Check for payments"
    }

    object Invoice {
        const val BACK = "Invoices"
        fun title(number: String) = "Invoice $number"
        const val SEND = "Send invoice"
        const val PAID = "Mark as paid"
        const val EDIT = "Edit"
        const val MORE = "More"
        const val DUPLICATE = "Duplicate"
        const val REMIND = "Send a reminder"
        const val REOPEN = "Mark as unpaid"
        const val UNSEND = "Back to draft"
        const val DELETE = "Delete draft"
        fun sent(client: String) = "Sent to $client. In this demonstration no email leaves your phone"
        const val PAID_DONE = "Marked as paid"
        const val REOPENED = "Marked as unpaid"
        const val UNSENT = "Back to a draft"
        fun reminded(client: String) = "Reminder sent to $client"
        fun duplicated(number: String) = "Draft $number made from this invoice"
        fun deleted(number: String) = "Draft $number deleted"
        const val SAVED = "Invoice saved"
        fun created(number: String) = "Draft $number saved"
        const val LIMIT = "You have written five this month. Solo and Studio have no limit"
        fun deleteTitle(number: String) = "Delete draft $number?"
        const val DELETE_BODY = "The draft is removed. You can undo this for a few seconds afterwards."
        const val LINES = "Lines"
        const val LINES_CAPTION = "What this invoice charges for"
        const val DESCRIPTION = "Description"
        const val QUANTITY = "Qty"
        const val RATE = "Rate"
        const val AMOUNT = "Amount"
        const val TOTAL = "Total"
        const val NOTE = "Note to the client"
        const val DETAILS = "Details"
        const val CLIENT = "Client"
        const val CONTACT = "Contact"
        const val ISSUED = "Issued"
        const val DUE = "Due"
        const val SENT_ON = "Sent"
        const val PAID_ON = "Paid"
        const val NOT_YET = "Not yet"
        const val HISTORY = "History"
        const val HISTORY_LABEL = "What happened to this invoice"
        val EVENTS = mapOf(
            EventKind.Created to "Draft written",
            EventKind.Edited to "Edited",
            EventKind.Sent to "Sent to the client",
            EventKind.Reminded to "Reminder sent",
            EventKind.Paid to "Paid",
            EventKind.Reopened to "Marked as unpaid",
        )
        fun overdue(days: Int) = if (days == 1) "This invoice is 1 day late." else "This invoice is $days days late."
        const val OVERDUE_TITLE = "Past its due day"
        const val MISSING_TITLE = "There is no invoice here"
        const val MISSING_BODY = "It may have been deleted. Your invoices are all in the list."
        const val MISSING_ACTION = "See all invoices"
        const val CANCEL = "Cancel"
    }

    object Editor {
        const val NEW = "New invoice"
        fun edit(number: String) = "Edit invoice $number"
        const val DESCRIPTION = "Saved as a draft until you send it."
        const val CLIENT = "Client"
        const val CLIENT_HELP = "Pick one, or type a new name to add them."
        const val CLIENT_PLACEHOLDER = "Start typing a name"
        const val CLIENT_EMPTY = "No client by that name. Keep typing to add them"
        const val CLIENT_MISSING = "Choose or name the client"
        const val ISSUED = "Issued"
        const val DUE = "Due"
        const val DUE_EARLY = "The due day cannot be before the day of issue"
        const val LINES = "Lines"
        fun line(position: Int) = "Line $position"
        const val LINE_DESCRIPTION = "Description"
        const val QUANTITY = "Quantity"
        const val RATE = "Rate"
        const val ADD = "Add a line"
        fun remove(position: Int) = "Remove line $position"
        fun lineMissing(position: Int) = "Line $position needs a description"
        fun lineZero(position: Int) = "Line $position needs a quantity and a rate above zero"
        const val NOTE = "Note to the client"
        const val NOTE_HELP = "Optional. Shown under the total."
        const val TOTAL = "Total"
        fun summary(count: Int) = "The invoice cannot be saved yet: ${plural(count, "thing")} to fix"
        const val SAVE = "Save draft"
        const val SAVE_CHANGES = "Save changes"
        const val CANCEL = "Cancel"
        const val DISCARD_TITLE = "Discard what you typed?"
        const val DISCARD_BODY = "The invoice has changes that are not saved."
        const val DISCARD = "Discard"
        const val KEEP = "Keep editing"
        const val CHOOSE_ISSUED = "Choose the day of issue"
        const val CHOOSE_DUE = "Choose the due day"
    }

    object ClientList {
        const val TITLE = "Clients"
        fun description(count: Int) = plural(count, "client")
        const val NEW = "New client"
        const val TABLE = "Clients"
        const val SEARCH = "Search clients"
        const val SEARCH_PLACEHOLDER = "Name, contact or city"
        const val CLEAR = "Clear the search"
        const val FILTERS = "Filters"
        fun count(shown: Int, total: Int) = "$shown of ${plural(total, "client")}"
        const val COL_NAME = "Client"
        const val COL_TREND = "Six months"
        const val COL_OUTSTANDING = "Outstanding"
        const val COL_INVOICED = "Invoiced"
        fun trend(name: String) = "Invoiced to $name, last six months"
        fun row(name: String, city: String) = if (city.isBlank()) name else "$name, $city"
        const val NONE_TITLE = "No clients yet"
        const val NONE_BODY = "A client is added the first time you invoice them, or add one here."
        const val EMPTY_TITLE = "No client matches"
        const val EMPTY_BODY = "Nothing fits that search. Clear it to see every client."
        const val SAVED = "Client saved"
        fun deleted(name: String) = "$name deleted"
        const val LIMIT = "Starter allows three clients. Change plan to add more"
    }

    object ClientEditor {
        const val NEW = "New client"
        fun edit(name: String) = name
        const val DESCRIPTION = "These details appear on every invoice for this client."
        const val NAME = "Name"
        const val NAME_MISSING = "Enter the client’s name"
        const val NAME_TAKEN = "A client already has this name"
        const val CONTACT = "Contact person"
        const val EMAIL = "Email address"
        const val EMAIL_HELP = "Where invoices and reminders go."
        const val EMAIL_INVALID = "Enter an email address in the form name@example.com"
        const val CITY = "City"
        const val SAVE = "Save client"
        const val CANCEL = "Cancel"
        fun invoices(count: Int) = "See ${plural(count, "invoice")}"
        const val NEW_INVOICE = "New invoice for this client"
        const val DELETE = "Delete client"
        const val LOCKED = "A client with invoices cannot be deleted, because the invoices name them."
        fun deleteTitle(name: String) = "Delete $name?"
        const val DELETE_BODY = "The client is removed. You can undo this for a few seconds afterwards."
        const val MISSING_TITLE = "There is no client here"
        const val MISSING_BODY = "They may have been deleted. Your clients are all in the list."
        const val MISSING_ACTION = "See all clients"
        const val TOTALS = "So far"
        const val INVOICED = "Invoiced"
        const val OUTSTANDING = "Outstanding"
    }

    object Account {
        const val TITLE = "Account"
        const val DESCRIPTION = "Your details, your plan and how Fennel looks."
        const val YOU = "You"
        const val NAME = "Name"
        const val NAME_HELP = "On every invoice you send."
        const val NAME_MISSING = "A name is needed"
        const val EMAIL = "Email address"
        const val EMAIL_HELP = "Where you sign in and where receipts go."
        const val EMAIL_INVALID = "Enter an email address in the form name@example.com"
        const val EMAIL_TAKEN = "Another account uses that address"
        const val ROLE = "What you do"
        const val ROLE_HELP = "Shown under your name."
        const val NOT_SET = "Not set"
        const val BUSINESS = "Business"
        const val BUSINESS_NAME = "Business name"
        const val BUSINESS_NAME_HELP = "The name your invoices carry."
        const val COUNTRY = "Country"
        const val COUNTRY_HELP = "Decides which tax fields an invoice shows."
        const val CURRENCY = "Currency"
        const val CURRENCY_HELP = "What new invoices are written in."
        const val TERMS = "Payment terms"
        const val TERMS_HELP = "How long a client has to pay."
        const val TEAM = "Team"
        const val INVITES = "Invited"
        const val INVITES_ACTION = "Invite people"
        const val NO_INVITES = "Nobody is invited yet."
        const val INVITES_HELP = "People with a seat, and your accountant. Nothing is sent in this demonstration."
        const val REMINDERS = "Reminders"
        const val REMINDERS_ON = "Automatic reminders"
        const val REMINDERS_HELP = "Three emails around each due day."
        const val REMINDERS_LOCKED = "Needs Solo or Studio."
        const val WEEKLY = "Weekly summary"
        const val WEEKLY_HELP = "An email on Monday with what is owed and what came in."
        const val SAVED = "Saved"
        const val EDIT_SAVE = "Save"
        const val EDIT_CANCEL = "Cancel"
        fun editLabel(label: String) = "Edit ${label.lowercase()}"
        const val PLAN = "Plan"
        fun on(name: String) = "You are on $name"
        const val FREE = "Free, for as long as you like."
        fun price(amount: String, period: String) = "$amount $period"
        const val PER_MONTH = "a month, billed monthly"
        const val PER_YEAR = "a year, billed yearly"
        const val CHANGE_PLAN = "Change plan"
        const val SECURITY = "Security"
        const val PASSWORD = "Password"
        const val PASSWORD_HELP = "Used with your email address to sign in."
        const val PROVIDER_HELP = "You sign in with Google. Add a password to sign in with your email address as well."
        const val CHANGE_PASSWORD = "Change password"
        const val ADD_PASSWORD = "Add a password"
        const val SESSION = "This phone"
        fun signedIn(email: String) = "Signed in as $email."
        const val SIGN_OUT = "Sign out"
        const val LOOK = "Look"
        const val MODE = "Colour mode"
        const val MODE_HELP = "Light, dark, or whatever your phone uses."
        const val MODE_LIGHT = "Light"
        const val MODE_DARK = "Dark"
        const val MODE_SYSTEM = "Device"
        const val PAIRING = "Design system"
        const val PAIRING_HELP = "Each one is a full redesign of Fennel: type, shape, colour and motion."
        const val DENSITY = "Density"
        const val DENSITY_HELP = "How much space rows and controls take."
        val DENSITIES = mapOf(
            Density.System to "Default",
            Density.Compact to "Compact",
            Density.Standard to "Standard",
            Density.Comfortable to "Comfortable",
        )
        const val DATA = "Your data"
        const val EXPORT = "Export invoices"
        const val EXPORT_HELP = "Every invoice as CSV, to copy or keep."
        const val EXPORT_ACTION = "Export"
        const val EXPORT_TITLE = "Your invoices as CSV"
        const val EXPORT_COPY = "Copy"
        const val EXPORT_COPIED = "Copied"
        const val EXPORT_CLOSE = "Close"
        const val EXPORT_EMPTY = "There are no invoices to export yet."
        const val SAMPLE = "Sample invoices"
        const val SAMPLE_HELP = "Adds a few made-up clients and invoices to this account."
        const val SAMPLE_ACTION = "Load samples"
        const val TOUR_HELP = "A short walk through Home."
        const val TOUR_ACTION = "Replay"
        const val DEMO = "The demonstration"
        const val RESET = "Reset the demo"
        const val RESET_HELP = "Removes every account made on this phone and puts the sample account back."
        const val RESET_ACTION = "Reset"
        const val RESET_TITLE = "Reset the demo?"
        const val RESET_BODY = "Every account made on this phone is removed, yours included, and you are signed out. This cannot be undone."
        const val RESET_CONFIRM = "Reset the demo"
        const val DELETE = "Delete this account"
        const val DELETE_HELP = "Removes the account with its clients and invoices."
        const val DELETE_ACTION = "Delete account"
        const val DELETE_TITLE = "Delete your account?"
        const val DELETE_BODY = "Your clients, invoices and receipts are removed from this phone. This cannot be undone."
        fun confirmWith(email: String) = "Type $email to confirm"
        const val MISMATCH = "That is not the account’s address"
        const val DELETE_CONFIRM = "Delete account"
        const val DELETED = "Your account is deleted"
        const val NOTE = "These are the Polymorph pairings this demonstration was built with. No screen was changed to fit any of them."
    }

    object PasswordScreen {
        const val TITLE = "Password"
        const val CURRENT = "Current password"
        const val CURRENT_MISSING = "Enter your current password"
        const val CURRENT_WRONG = "That is not your current password"
        const val NEXT = "New password"
        const val SAME = "Choose a password you have not just used"
        const val CHANGE = "Change password"
        const val ADD = "Add a password"
        const val CHANGED = "Password changed"
        const val PROVIDER_TITLE = "You sign in with Google"
        const val PROVIDER_BODY = "This account has no password. Add one to sign in with your email address as well."
        const val CANCEL = "Cancel"
    }

    object Plans {
        const val TITLE = "Plan"
        const val DESCRIPTION = "Change plan at any time. Nothing is charged in this demonstration."
        const val CURRENT = "Your plan"
        fun on(name: String) = "You are on $name"
        const val PERIOD = "Billing period"
        const val MONTHLY = "Monthly"
        const val YEARLY = "Yearly"
        const val YOURS = "Your plan"
        fun upgrade(name: String) = "Upgrade to $name"
        fun downgrade(name: String) = "Move down to $name"
        fun switchPeriod(period: String) = "Switch to $period billing"
        fun downTitle(name: String) = "Move down to $name?"
        fun downBody(features: String) = "$features Nothing is deleted. In this demonstration the change applies at once."
        const val TO_FREE = "Reminders and recurring invoices stop, and you can write five invoices a month."
        const val TO_SOLO = "Extra seats, roles and client pages stop."
        const val DOWN_CONFIRM = "Move down"
        const val RECEIPTS = "Receipts"
        const val RECEIPTS_LABEL = "What you have paid for Fennel"
        const val DATE = "Date"
        const val AMOUNT = "Amount"
        const val REFERENCE = "Reference"
        fun copy(id: String) = "Copy reference $id"
        const val COPIED = "Reference copied"
        const val RECEIPTS_NONE = "No receipts yet"
        const val RECEIPTS_NONE_BODY = "Starter is free, so there is nothing to show. A paid plan’s receipts appear here."
        const val TRIAL = "First 30 days"
        const val COMPARE = "Compare the plans"
        const val INCLUDED = "Included"
        const val NOT_INCLUDED = "Not included"
        fun monthlyLabel(plan: String) = "$plan, monthly"
        fun yearlyLabel(plan: String) = "$plan, yearly"
        const val USAGE = "This month"
        const val MORE_RECEIPTS = "Show older receipts"
    }
}
