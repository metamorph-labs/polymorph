// The app's state holder: the core's store, kept in a ViewModel so a rotation keeps the session,
// with its state file in the app's own files. Also the pairings Settings offers and the type names
// the emitted screens bind their words through.

package dev.polymorph.examples.tidemark

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import dev.polymorph.tokens.PMTheme
import dev.polymorph.tokens.PMThemes
import dev.polymorph.ui.PMSelectOption
import dev.polymorph.ui.PMSelectOptionEntry
import java.io.File
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** The state file, `tidemark-state.json` in the app's files. */
class FileStorage(private val file: File) : Storage {
    override fun read(): String? = file.takeIf { it.exists() }?.readText()

    override fun write(text: String) {
        val next = File(file.parentFile, "${file.name}.next")
        next.writeText(text)
        next.renameTo(file)
    }
}

class TidemarkModel(application: Application) : AndroidViewModel(application) {
    val store = TidemarkStore(FileStorage(File(application.filesDir, "tidemark-state.json")), viewModelScope)
    private var started = false

    /** Where a launch asked to open, applied once the stream is built. */
    private val mutableOpening = MutableStateFlow<String?>(null)
    val opening: StateFlow<String?> = mutableOpening.asStateFlow()

    fun start(options: Start, open: String?) {
        if (started) return
        started = true
        mutableOpening.value = open
        viewModelScope.launch { store.start(options) }
    }

    fun opened() {
        mutableOpening.value = null
    }

    /** Writes the state at once, as the app leaves the screen. */
    fun flush() {
        viewModelScope.launch { withContext(Dispatchers.IO) { store.flush() } }
    }
}

object Pairings {
    fun theme(pairing: String): PMTheme {
        val (system, palette) = pairing.split("/").let { it.first() to it.last() }
        return PMThemes.named(system, palette) ?: PMThemes.flint_cobalt
    }

    private fun id(theme: PMTheme): String = "${theme.pairing.system}/${theme.pairing.palette}"

    /** `flint/cobalt` reads "Flint, cobalt". */
    private fun label(theme: PMTheme): String =
        "${theme.pairing.system.replaceFirstChar(Char::uppercase)}, ${theme.pairing.palette}"

    val options: List<PMSelectOptionEntry> = PMThemes.catalogue.map {
        PMSelectOptionEntry.Option(PMSelectOption(value = id(it), label = label(it)))
    }
}

/* The emitted screens bind their words through these names. */
typealias SignInWords = Words.SignIn
typealias LibraryWords = Words.Library
typealias AccountsWords = Words.Accounts
typealias SegmentsWords = Words.Segments
typealias AnnotationsWords = Words.Annotations
typealias SettingsWords = Words.Settings
typealias PhoneWords = AppWords
typealias CommandWords = Words.Shell.Command
