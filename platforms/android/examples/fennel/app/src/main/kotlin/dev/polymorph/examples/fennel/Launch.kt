// The launch options, read once when the activity starts, so each screen and
// each state can be opened and looked at directly:
//
// - `--es hold loading|empty|failed` holds every data screen in that state;
// - `--es fresh yes` starts from the seed, signed out, with the look back to its default;
// - `--es account marta|robin` signs in as Marta Osei, or as Robin Vale, the stand-in
//   provider's new account, whose setup is not done;
// - `--es screen <name>` opens a screen: welcome, sign-up, verify, sign-in, reset (signed out);
//   setup (as Robin unless an account is named); home, invoices, invoice, new-invoice,
//   edit-invoice, clients, client, new-client, account, plan, checkout, password (as Marta
//   unless an account is named);
// - `--es id <id>` names the invoice or client `screen` opens, such as `inv-first` or `cl-quince`;
// - `--es pairing <system/palette>` and `--es mode light|dark|system` set the look.

package dev.polymorph.examples.fennel

object Launch {
    val KEYS = listOf("hold", "fresh", "account", "screen", "id", "pairing", "mode")

    /** The person a launch that opens the code step signs up as. */
    private const val SIGN_UP_NAME = "Ana Lima"
    private const val SIGN_UP_EMAIL = "ana@lima.example"
    private const val SIGN_UP_PASSWORD = "Ferry-Lantern-58"

    fun apply(app: Fennel, extras: Map<String, String>) {
        extras["hold"]?.let { app.loads.hold(LoadsStore.holdOf(it)) }
        val store = app.store
        if (extras["fresh"] != null) {
            store.resetDemo()
            store.setLook { Look() }
            app.router.resetEntry()
        }
        extras["pairing"]?.let { pairing -> store.setLook { it.copy(pairing = pairing) } }
        extras["mode"]?.let { mode ->
            ModeChoice.entries.firstOrNull { it.name.equals(mode, ignoreCase = true) }?.let { choice -> store.setLook { it.copy(mode = choice) } }
        }
        when (extras["account"]) {
            "marta" -> app.signInAs(Seeds.DEMO_ID)
            "robin" -> {
                store.signInWithProvider(null)
                app.enter()
            }
        }
        val screen = extras["screen"] ?: return
        val signedOut = mapOf(
            "welcome" to Entry.Welcome,
            "sign-up" to Entry.SignUp,
            "verify" to Entry.Verify,
            "sign-in" to Entry.SignIn,
            "reset" to Entry.Reset,
        )
        signedOut[screen]?.let { entry ->
            store.signOut()
            if (entry == Entry.Verify) store.signUp(SIGN_UP_NAME, SIGN_UP_EMAIL, SIGN_UP_PASSWORD, null)
            app.router.resetEntry(entry)
            return
        }
        val named = extras["account"] != null
        if (screen == "setup") {
            if (!named) {
                store.signInWithProvider(null)
                app.enter()
            }
            return
        }
        if (!named) app.signInAs(Seeds.DEMO_ID)
        app.setupLater.value = true
        val account = store.me ?: return
        val id = extras["id"]
        val invoiceId = id ?: account.invoices.lastOrNull { it.status == InvoiceStatus.Sent }?.id ?: account.invoices.lastOrNull()?.id ?: ""
        val clientId = id ?: account.clients.firstOrNull()?.id ?: ""
        val router = app.router
        when (screen) {
            "home" -> router.reset(Tab.Home)
            "invoices" -> router.show(Tab.Invoices)
            "invoice" -> router.show(Tab.Invoices, Destination.InvoiceView(invoiceId))
            "new-invoice" -> router.show(Tab.Invoices, Destination.InvoiceEdit())
            "edit-invoice" -> router.show(Tab.Invoices, Destination.InvoiceView(invoiceId), Destination.InvoiceEdit(invoiceId))
            "clients" -> router.show(Tab.Clients)
            "client" -> router.show(Tab.Clients, Destination.ClientEdit(clientId))
            "new-client" -> router.show(Tab.Clients, Destination.ClientEdit())
            "account" -> router.show(Tab.Account)
            "plan" -> router.show(Tab.Account, Destination.Plans)
            "checkout" -> router.show(Tab.Account, Destination.Plans, Destination.Checkout(PlanId.Studio, Period.Yearly))
            "password" -> router.show(Tab.Account, Destination.Password)
        }
    }
}
