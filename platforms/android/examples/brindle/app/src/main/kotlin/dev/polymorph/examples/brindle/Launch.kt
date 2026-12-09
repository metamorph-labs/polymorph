// The launch options, read once when the activity starts, so each screen and
// each state can be opened and looked at directly:
//
// - `--es hold loading|empty|failed` holds every data screen in that state;
// - `--es fresh yes` starts from the seed, signed out, with the look back to its default;
// - `--es account priya|tomas|ines` signs in as that account;
// - `--es screen <name>` opens a screen, signed in (as Priya unless an account is named):
//   sign-in, home, spaces, space, page, edit, new, history, search, changes, more, people,
//   person, templates, archive, help, settings;
// - `--es id <id>` names the space, page or person `screen` opens (engineering, eng-incident, tomas);
// - `--es query <words>` types words into search;
// - `--es pairing <system/palette>` and `--es mode light|dark|system` set the look.

package dev.polymorph.examples.brindle

object Launch {
    val KEYS = listOf("hold", "fresh", "account", "screen", "id", "query", "pairing", "mode")

    fun apply(app: Brindle, extras: Map<String, String>) {
        extras["hold"]?.let { app.loads.hold(LoadsStore.holdOf(it)) }
        val wiki = app.wiki
        if (extras["fresh"] != null) {
            wiki.reset()
            wiki.setLook { Look() }
            app.signOut()
        }
        extras["pairing"]?.let { pairing -> wiki.setLook { it.copy(pairing = pairing) } }
        extras["mode"]?.let { mode ->
            ModeChoice.entries.firstOrNull { it.name.equals(mode, ignoreCase = true) }?.let { choice -> wiki.setLook { it.copy(mode = choice) } }
        }
        val account = extras["account"]?.takeIf { it in app.seed.accountIds }
        val screen = extras["screen"]
        if (account != null) app.signIn(account)
        extras["query"]?.let { app.search.value = Query(text = it) }
        if (screen == null) return
        if (screen == "sign-in") {
            app.signOut()
            return
        }
        if (wiki.state.value.me == null) app.signIn(app.seed.accountIds.first())
        val id = extras["id"]
        val page = id ?: "eng-incident"
        when (screen) {
            "home" -> app.router.reset(Tab.Home)
            "spaces" -> app.router.show(Tab.Spaces)
            "space" -> app.router.show(Tab.Spaces, Destination.SpaceDetail(id ?: "engineering"))
            "page" -> app.router.show(Tab.Home, Destination.PageView(page))
            "edit" -> app.router.show(Tab.Home, Destination.PageView(page), Destination.Edit(page))
            "new" -> app.router.show(Tab.Home, Destination.NewPage(spaceId = id))
            "history" -> app.router.show(Tab.Home, Destination.PageView(page), Destination.History(page))
            "search" -> app.router.show(Tab.Search)
            "changes" -> app.router.show(Tab.Changes)
            "more" -> app.router.show(Tab.More)
            "people" -> app.router.show(Tab.More, Destination.People)
            "person" -> app.router.show(Tab.More, Destination.People, Destination.Profile(id ?: "tomas"))
            "templates" -> app.router.show(Tab.More, Destination.Templates)
            "archive" -> app.router.show(Tab.More, Destination.Archive)
            "help" -> app.router.show(Tab.More, Destination.Help)
            "settings" -> app.router.show(Tab.More, Destination.Settings)
        }
    }
}
