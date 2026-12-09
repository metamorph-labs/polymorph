// The app's state holder: the core's `Desk`, kept in a ViewModel so a rotation keeps the session,
// with its state file in the app's own files. Also the pairings Settings offers, the desk picture
// and the type names the emitted screens bind their words through.

package dev.polymorph.examples.lindendesk

import android.app.Application
import android.content.res.AssetManager
import android.graphics.BitmapFactory
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.asImageBitmap
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import dev.polymorph.tokens.PMTheme
import dev.polymorph.tokens.PMThemes
import dev.polymorph.ui.PMImageLoader
import dev.polymorph.ui.PMSelectOption
import dev.polymorph.ui.PMSelectOptionEntry
import java.io.File
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** The state file, `lindendesk-state.json` in the app's files. */
class FileStorage(private val file: File) : Storage {
    override fun read(): String? = file.takeIf { it.exists() }?.readText()

    override fun write(text: String) {
        val next = File(file.parentFile, "${file.name}.next")
        next.writeText(text)
        next.renameTo(file)
    }
}

class LindenDeskModel(application: Application) : AndroidViewModel(application) {
    val desk = Desk(FileStorage(File(application.filesDir, "lindendesk-state.json")), viewModelScope)
    private var started = false

    /** The visit sheet and the dialogs it opens, over whichever screen is drawn. */
    val sheets = Sheets()

    /** The month the rota shows, which the draft banner can set. */
    var rotaMonth by mutableStateOf<String?>(null)

    /** The waiting-list entry the waiting list shows, which Today can choose. */
    var waitingId by mutableStateOf<String?>(null)

    /** Where a launch asked to open, applied once the world is built. */
    private val mutableOpening = MutableStateFlow<String?>(null)
    val opening: StateFlow<String?> = mutableOpening.asStateFlow()

    fun start(options: Start, open: String?) {
        if (started) return
        started = true
        mutableOpening.value = open
        viewModelScope.launch { desk.start(options) }
    }

    fun opened() {
        mutableOpening.value = null
    }

    /** Writes the state at once, as the app leaves the screen. */
    fun flush() {
        viewModelScope.launch { withContext(Dispatchers.IO) { desk.flush() } }
    }
}

object Pairings {
    fun theme(pairing: String): PMTheme {
        val (system, palette) = pairing.split("/").let { it.first() to it.last() }
        return PMThemes.named(system, palette) ?: PMThemes.named("dew", "verdigris") ?: PMThemes.default
    }

    private fun id(theme: PMTheme): String = "${theme.pairing.system}/${theme.pairing.palette}"

    /** `dew/verdigris` reads "Dew, verdigris". */
    private fun label(theme: PMTheme): String =
        "${theme.pairing.system.replaceFirstChar(Char::uppercase)}, ${theme.pairing.palette}"

    val options: List<PMSelectOptionEntry> = PMThemes.catalogue.map {
        PMSelectOptionEntry.Option(PMSelectOption(value = id(it), label = label(it)))
    }
}

/** The desk picture sign-in shows, bundled as `assets/pictures/desk.webp`. Nothing is fetched. */
object Pictures {
    const val DESK = "picture:desk"

    fun loader(assets: AssetManager): PMImageLoader = PMImageLoader.decoding { url ->
        if (!url.startsWith("picture:")) return@decoding null
        assets.open("pictures/${url.removePrefix("picture:")}.webp").use(BitmapFactory::decodeStream)?.asImageBitmap()
    }
}

/* The emitted screens bind their words through these names. */
typealias SignInWords = Words.SignIn
typealias LockWords = Words.Lock
typealias SettingsWords = Words.Settings
typealias MoreWords = Words.More
typealias PatientsWords = Words.Patients
typealias IntakeWords = Words.Intake
typealias BookWords = Words.Book
typealias InsightsWords = Words.InsightsWords
