// The launch options, read once when the activity starts, so each screen and
// each state can be opened and looked at directly:
//
// - `--es hold loading|empty|failed` holds every data screen in that state;
// - `--es fresh yes` starts from the seed, signed out, with the look back to its default;
// - `--es account mara|jun|tessa|dev|wren` signs in as that account;
// - `--es screen <name>` opens a screen, signed in (as Mara unless an account is named):
//   sign-in, home, library, add, photo, edit, albums, album, episodes, new-episode, episode,
//   settings;
// - `--es id <id>` names the picture, album or episode `screen` opens;
// - `--es tab chapters|notes|transcript|takes|release` opens a part of an episode;
// - `--es query <words>` types words into the library's search;
// - `--es pairing <system/palette>` and `--es mode light|dark|system` set the look.

package dev.polymorph.examples.fernlight

object Launch {
    val KEYS = listOf("hold", "fresh", "account", "screen", "id", "tab", "query", "pairing", "mode")

    fun apply(app: Fernlight, extras: Map<String, String>) {
        extras["hold"]?.let { app.loads.hold(LoadsStore.holdOf(it)) }
        val studio = app.studio
        if (extras["fresh"] != null) {
            app.reset()
            studio.setLook { Look() }
            app.signOut()
        }
        extras["pairing"]?.let { pairing -> studio.setLook { it.copy(pairing = pairing) } }
        extras["mode"]?.let { mode ->
            ModeChoice.entries.firstOrNull { it.name.equals(mode, ignoreCase = true) }?.let { choice -> studio.setLook { it.copy(mode = choice) } }
        }
        val account = extras["account"]?.takeIf { id -> app.seed.people.any { it.id == id } }
        if (account != null) app.signIn(account)
        extras["query"]?.let { text -> app.setQuery { it.copy(text = text) } }
        val screen = extras["screen"] ?: return
        if (screen == "sign-in") {
            app.signOut()
            return
        }
        if (studio.state.value.me == null) app.signIn("mara")
        val id = extras["id"]
        when (screen) {
            "home" -> app.router.reset(Tab.Home)
            "library" -> app.router.show(Tab.Library)
            "add" -> app.router.show(Tab.Library, Destination.Add(id))
            "photo" -> app.router.show(Tab.Library, Destination.Photo(id ?: "night-tarn"))
            "edit" -> app.router.show(Tab.Library, Destination.Photo(id ?: "night-tarn"), Destination.Edit(id ?: "night-tarn"))
            "albums" -> app.router.show(Tab.Albums)
            "album" -> app.router.show(Tab.Albums, Destination.AlbumView(id ?: "tideline"))
            "episodes" -> app.router.show(Tab.Episodes)
            "new-episode" -> app.router.show(Tab.Episodes, Destination.NewEpisode)
            "episode" -> app.router.show(Tab.Episodes, Destination.EpisodeView(id ?: "kelp-forest", extras["tab"]))
            "settings" -> app.router.show(Tab.Settings)
        }
    }
}
