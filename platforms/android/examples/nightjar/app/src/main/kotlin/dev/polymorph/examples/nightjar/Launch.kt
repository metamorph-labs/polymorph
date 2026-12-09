// The launch options, read once when the activity starts, so each screen and
// each state can be opened and looked at directly:
//
// - `--es hold loading|empty|failed` holds every data screen in that state;
// - `--es fresh yes` starts from the seed, signed out, with the settings back to their defaults;
// - `--es account imani|tomasz|leilani` signs in as that account;
// - `--es screen <name>` opens a screen, signed in (as Imani unless an account is named):
//   overview, services, service, deploys, deploy, new-deploy, incidents, incident, new-incident,
//   more, logs, alerts, rule, new-rule, access, new-token, audit, settings, sign-in;
// - `--es id <key>` names the service, deploy, incident or rule `screen` opens (rates, d-1243, INC-141, r-1);
// - `--es env production|staging|development` shows that environment;
// - `--es pairing <system/palette>` and `--es mode light|dark|system` set the look.

package dev.polymorph.examples.nightjar

object Launch {
    val KEYS = listOf("hold", "fresh", "account", "screen", "id", "env", "pairing", "mode")

    fun apply(app: Nightjar, extras: Map<String, String>) {
        extras["hold"]?.let { app.loads.hold(LoadsStore.holdOf(it)) }
        val console = app.console
        if (extras["fresh"] != null) {
            console.reset()
            console.setSettings { Settings() }
            console.setEnv(Env.Production)
            console.setLive(true)
            if (console.state.value.accountId != null) console.signOut()
        }
        extras["pairing"]?.let { pairing -> console.setSettings { it.copy(pairing = pairing) } }
        extras["mode"]?.let { mode -> console.setSettings { it.copy(mode = ModeChoice.of(mode.lowercase())) } }
        extras["env"]?.let { env -> console.setEnv(Env.of(env.lowercase())) }
        val account = extras["account"]?.takeIf { id -> app.catalog.accounts.any { it.id == id } }
        val screen = extras["screen"]
        if (account != null) app.signIn(account)
        if (screen == null) {
            app.tick()
            return
        }
        if (screen == "sign-in") {
            if (console.state.value.accountId != null) app.signOut()
            return
        }
        if (console.state.value.accountId == null) app.signIn(app.catalog.accounts.first().id)
        val id = extras["id"]
        val router = app.router
        when (screen) {
            "overview" -> router.reset(Tab.Overview)
            "services" -> router.reset(Tab.Services)
            "service" -> router.show(Tab.Services, Destination.ServiceDetail(id ?: "rates"))
            "deploys" -> router.reset(Tab.Deploys)
            "deploy" -> router.show(Tab.Deploys, Destination.DeployDetail(id ?: faulty(app)))
            "new-deploy" -> router.show(Tab.Deploys, Destination.NewDeploy)
            "incidents" -> router.reset(Tab.Incidents)
            "incident" -> router.show(Tab.Incidents, Destination.IncidentDetail(id ?: "INC-141"))
            "new-incident" -> router.show(Tab.Incidents, Destination.NewIncident)
            "more" -> router.reset(Tab.More)
            "logs" -> router.show(Tab.More, Destination.Logs)
            "alerts" -> router.show(Tab.More, Destination.Alerts)
            "rule" -> router.show(Tab.More, Destination.Alerts, Destination.RuleForm(ruleId = id ?: "r-1"))
            "new-rule" -> router.show(Tab.More, Destination.Alerts, Destination.RuleForm())
            "access" -> router.show(Tab.More, Destination.Access)
            "new-token" -> router.show(Tab.More, Destination.Access, Destination.NewToken)
            "audit" -> router.show(Tab.More, Destination.Audit)
            "settings" -> router.show(Tab.More, Destination.Settings)
        }
        app.tick()
    }

    /** The deploy that carries the seeded fault, which the first minute opens. */
    private fun faulty(app: Nightjar): String =
        app.console.state.value.deploys.lastOrNull { it.regression != null }?.id ?: app.console.state.value.deploys.last().id
}
