package dev.polymorph.examples.sorrel

import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.provider.OpenableColumns
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import dev.polymorph.ui.PMFile
import dev.polymorph.ui.PMFilePicker

class MainActivity : ComponentActivity() {
    private val model: SorrelViewModel by viewModels()

    /** Where the files the system's picker returns go: the field that asked for them. */
    private var delivering: ((List<PMFile>) -> Unit)? = null
    private val documents = registerForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
        delivering?.invoke(uris.map(::fileOf))
        delivering = null
    }

    /** The system's document picker, for the composer's attachments. A file is read for its name and size only. */
    private val picker = object : PMFilePicker {
        override fun pick(accept: String?, multiple: Boolean, deliver: (List<PMFile>) -> Unit) {
            delivering = deliver
            documents.launch(arrayOf("*/*"))
        }
    }

    private fun fileOf(uri: Uri): PMFile {
        var name = uri.lastPathSegment.orEmpty()
        var size = 0.0
        contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) {
                name = cursor.getString(0) ?: name
                size = cursor.getLong(1).toDouble()
            }
        }
        return PMFile(uri = uri.toString(), name = name, size = size, type = contentResolver.getType(uri).orEmpty())
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        if (savedInstanceState == null) model.launch(intent.extras?.let { extras -> extras.keySet().associateWith { extras.getString(it) } }.orEmpty())
        setContent {
            val app by model.app.collectAsState()
            app?.let { SorrelRoot(it, picker, onDark = ::styleSystemBars) }
        }
    }

    override fun onStop() {
        super.onStop()
        model.app.value?.store?.flush()
    }

    /** The system bars' icons take the mode the app draws in, which the person may pin. */
    private fun styleSystemBars(dark: Boolean) {
        val style = if (dark) {
            SystemBarStyle.dark(Color.TRANSPARENT)
        } else {
            SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT)
        }
        enableEdgeToEdge(statusBarStyle = style, navigationBarStyle = style)
    }
}

/**
 * The launch options, as intent extras (`adb shell am start … --es <name> <value>`):
 *
 * - `hold`: `loading`, `empty` or `failed` holds every data screen in that state;
 * - `persona`: `maya` or `theo` signs in to that mailbox as seeded, unless it is already open;
 * - `screen`: a folder's key (`inbox`, `starred`, …), `label:<id>`, `thread:<id>`, `compose`,
 *   `search`, `contacts`, `contact:<id>`, `contact-form`, `settings`, `labels`, `replies` or
 *   `filters`;
 * - `pairing`: a catalogue pairing as `system/palette`;
 * - `mode`: `system`, `light` or `dark`.
 */
object Launch {
    fun apply(app: Sorrel, extras: Map<String, String?>) {
        extras["hold"]?.let { app.loads.hold(LoadsStore.holdOf(it)) }
        extras["pairing"]?.let(app.store::setPairing)
        extras["mode"]?.let { app.store.setMode(ModeChoice.of(it)) }
        extras["persona"]?.let { persona ->
            val held = app.store.state.value
            if (!held.signedIn || held.personaId != persona) app.store.signIn(persona)
        }
        extras["screen"]?.let { open(app, it) }
    }

    private fun open(app: Sorrel, screen: String) {
        val (name, argument) = screen.split(":", limit = 2).let { it[0] to it.getOrNull(1) }
        val router = app.router
        Folder.of(name)?.let { return router.show(Root.Mail(View.Of(it))) }
        when (name) {
            "label" -> argument?.let { router.show(Root.Mail(View.Labelled(it))) }
            "thread" -> {
                val id = argument ?: Mailbox.conversationsIn(app.store.state.value.conversations, View.Inbox, app.store.now).firstOrNull()?.id
                id?.let(app::openThread)
            }
            "compose" -> app.openDraft(app.store.newDraft())
            "search" -> router.open(Destination.Search)
            "contacts" -> router.show(Root.Contacts)
            "contact" -> {
                router.show(Root.Contacts)
                val id = argument ?: app.store.state.value.contacts.firstOrNull()?.id
                id?.let { router.open(Destination.Person(it)) }
            }
            "contact-form" -> {
                router.show(Root.Contacts)
                router.open(Destination.PersonForm(argument))
            }
            "settings" -> router.show(Root.Settings)
            "labels", "replies", "filters" -> {
                router.show(Root.Settings)
                router.open(
                    when (name) {
                        "labels" -> Destination.Labels
                        "replies" -> Destination.Replies
                        else -> Destination.Filters
                    },
                )
            }
        }
    }
}
