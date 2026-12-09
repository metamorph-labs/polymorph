// Reading a text file the person picked. The picker hands back a content address;
// the file is read here, on a background thread, and never leaves the phone.

package dev.polymorph.examples.understory

import android.content.Context
import androidx.core.net.toUri
import dev.polymorph.ui.PMFile
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** What reading a picked file found: its paragraphs, or why it cannot become a source. */
sealed interface Read {
    data class Text(val paragraphs: List<String>) : Read

    data class Refused(val message: String) : Read
}

object Files {
    suspend fun read(context: Context, file: PMFile, words: FileWords = FileWords.CHAT): Read = withContext(Dispatchers.IO) {
        if (!Uploads.isText(file.name, file.type)) return@withContext Read.Refused(words.wrongType)
        if (file.size > Uploads.MAX_BYTES) return@withContext Read.Refused(words.tooBig)
        val bytes = runCatching {
            context.contentResolver.openInputStream(file.uri.toUri())?.use { it.readBytes() }
        }.getOrNull() ?: return@withContext Read.Refused(words.unreadable)
        // A picker may not know a file's size, so the size is checked again once it is read.
        if (bytes.size > Uploads.MAX_BYTES) return@withContext Read.Refused(words.tooBig)
        val text = String(bytes)
        if (text.contains('\u0000')) return@withContext Read.Refused(words.unreadable)
        val paragraphs = Uploads.paragraphsOf(text)
        if (paragraphs.isEmpty()) Read.Refused(words.empty) else Read.Text(paragraphs)
    }
}

/** The words a refusal says, which differ a little between the composer and the library. */
data class FileWords(val wrongType: String, val tooBig: String, val unreadable: String, val empty: String) {
    companion object {
        val CHAT = FileWords(Words.Chat.WRONG_TYPE, Words.Chat.TOO_BIG, Words.Chat.UNREADABLE, Words.Chat.EMPTY_FILE)
        val LIBRARY = FileWords(Words.Add.WRONG_TYPE, Words.Add.TOO_BIG, Words.Add.UNREADABLE, Words.Add.UNREADABLE)
    }
}
