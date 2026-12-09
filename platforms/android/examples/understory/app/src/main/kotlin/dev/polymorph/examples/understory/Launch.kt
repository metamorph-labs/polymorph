// The launch options, read once when the activity starts, so each screen and
// each state can be opened and looked at directly:
//
// - `--es hold loading|empty|failed` holds every data screen in that state;
// - `--es fresh yes` starts from the seed, signed out, with the look back to its default;
// - `--es account imani|rafael|noor` signs in as that account;
// - `--es screen <name>` opens a screen, signed in (as Imani unless an account is named):
//   sign-in, projects, project, sources, project-artifacts, new-project, edit-project, chat,
//   new-chat, artifact, source, add-sources, artifacts, history, settings;
// - `--es id <id>` names the project, conversation, artifact or source `screen` opens;
// - `--es pairing <system/palette>` and `--es mode light|dark|system` set the look.

package dev.polymorph.examples.understory

object Launch {
    val KEYS = listOf("hold", "fresh", "account", "screen", "id", "pairing", "mode")

    fun apply(app: Understory, extras: Map<String, String>) {
        extras["hold"]?.let { app.loads.hold(LoadsStore.holdOf(it)) }
        val store = app.store
        if (extras["fresh"] != null) {
            store.reset()
            store.setLook { Look() }
            app.signOut()
        }
        extras["pairing"]?.let { pairing -> store.setLook { it.copy(pairing = pairing) } }
        extras["mode"]?.let { mode ->
            ModeChoice.entries.firstOrNull { it.name.equals(mode, ignoreCase = true) }?.let { choice -> store.setLook { it.copy(mode = choice) } }
        }
        val account = extras["account"]?.takeIf { id -> app.seed.people.any { it.id == id } }
        if (account != null) app.signIn(account)
        val screen = extras["screen"] ?: return
        if (screen == "sign-in") {
            app.signOut()
            return
        }
        if (store.state.value.me == null) app.signIn(app.seed.people.first().id)
        val id = extras["id"]
        val workspace = store.state.value.workspace
        val project = id?.takeIf { workspace.project(it) != null } ?: "night-buses"
        val router = app.router
        when (screen) {
            "projects" -> router.reset()
            "project" -> router.show(Tab.Projects, Destination.ProjectView(project))
            "sources" -> router.show(Tab.Projects, Destination.ProjectView(project, ProjectTab.Sources))
            "project-artifacts" -> router.show(Tab.Projects, Destination.ProjectView(project, ProjectTab.Artifacts))
            "new-project" -> router.show(Tab.Projects, Destination.ProjectForm())
            "edit-project" -> router.show(Tab.Projects, Destination.ProjectView(project), Destination.ProjectForm(project))
            "chat" -> {
                val conversation = workspace.conversation(id ?: "council-brief") ?: workspace.conversation("council-brief")
                if (conversation != null) {
                    router.show(Tab.Projects, Destination.ProjectView(conversation.projectId), Destination.Chat(conversation.id, conversation.projectId))
                } else {
                    router.show(Tab.Projects, Destination.Chat(id ?: "gone", project))
                }
            }
            "new-chat" -> {
                router.show(Tab.Projects, Destination.ProjectView(project))
                app.newConversation(project)
            }
            "artifact" -> router.show(Tab.Artifacts, Destination.ArtifactView(id ?: "art-council-brief-r0"))
            "source" -> {
                val source = workspace.source(id ?: "rider-survey")
                router.show(Tab.Projects, Destination.ProjectView(source?.projectId ?: project, ProjectTab.Sources), Destination.SourceView(id ?: "rider-survey"))
            }
            "add-sources" -> router.show(Tab.Projects, Destination.ProjectView(project, ProjectTab.Sources), Destination.AddSources(project))
            "artifacts" -> router.show(Tab.Artifacts)
            "history" -> router.show(Tab.History)
            "settings" -> router.show(Tab.Settings)
        }
    }
}
