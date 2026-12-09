// The launch options, read once when the activity starts, so each screen and
// each state can be opened and looked at directly:
//
// - `--es hold loading|empty|failed` holds every data screen in that state;
// - `--es fresh yes` starts from the seed, signed out, with the stored state gone;
// - `--es account ines|tomasz|mireille` signs in as that account;
// - `--es screen <name>` opens a screen, signed in (as Ines unless an account is named):
//   my-work, issues, issue, new, inbox, projects, project, board, more, cycles, team, settings;
// - `--es id <key>` names the issue or the project `screen` opens (MOB-123, mobile);
// - `--es pairing <system/palette>` and `--es mode light|dark|system` set the look.

package dev.polymorph.examples.cairn

object Launch {
    val KEYS = listOf("hold", "fresh", "account", "screen", "id", "pairing", "mode")

    fun apply(app: Cairn, extras: Map<String, String>) {
        extras["hold"]?.let { app.loads.hold(LoadsStore.holdOf(it)) }
        val tracker = app.tracker
        if (extras["fresh"] != null) {
            tracker.reset()
            tracker.setPrefs { Prefs() }
            tracker.signOut()
        }
        extras["pairing"]?.let { pairing -> tracker.setPrefs { it.copy(pairing = pairing) } }
        extras["mode"]?.let { mode ->
            ModeChoice.entries.firstOrNull { it.name.equals(mode, ignoreCase = true) }?.let { choice -> tracker.setPrefs { it.copy(mode = choice) } }
        }
        val account = extras["account"]?.takeIf { it in app.seed.accountIds }
        val screen = extras["screen"]
        if (account != null) app.signIn(account)
        if (screen == null) return
        if (screen == "sign-in") {
            app.signOut()
            return
        }
        if (tracker.state.value.accountId == null) app.signIn(app.seed.accountIds.first())
        val id = extras["id"]
        val firstProject = app.seed.projects.first().id
        when (screen) {
            "my-work" -> app.router.reset(Tab.MyWork)
            "issues" -> app.router.reset(Tab.Issues)
            "issue" -> app.router.show(Tab.Issues, Destination.IssueDetail(id ?: "MOB-123"))
            "new" -> app.router.show(Tab.Issues, Destination.NewIssue)
            "inbox" -> app.router.reset(Tab.Inbox)
            "projects" -> app.router.reset(Tab.Projects)
            "project" -> app.router.show(Tab.Projects, Destination.ProjectDetail(id ?: firstProject))
            "board" -> app.router.show(Tab.Projects, Destination.ProjectDetail(id ?: firstProject), Destination.Board(id ?: firstProject))
            "more" -> app.router.reset(Tab.More)
            "cycles" -> app.router.show(Tab.More, Destination.Cycles)
            "team" -> app.router.show(Tab.More, Destination.Team)
            "settings" -> app.router.show(Tab.More, Destination.Settings)
        }
    }
}
