package dev.polymorph.examples.understory

import android.content.Intent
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
import dev.polymorph.ui.PMFile
import dev.polymorph.ui.PMFilePicker

class MainActivity : ComponentActivity() {
    private val model: UnderstoryViewModel by viewModels()

    /** Where the files the system's picker returns go: the field that asked for them. */
    private var delivering: ((List<PMFile>) -> Unit)? = null
    private val documents = registerForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
        delivering?.invoke(uris.map(::fileOf))
        delivering = null
    }

    /**
     * The system's document picker, for the composer's attachments and the library. It offers text
     * files; the member's gate and the reading refuse anything else that arrives.
     */
    private val picker = object : PMFilePicker {
        override fun pick(accept: String?, multiple: Boolean, deliver: (List<PMFile>) -> Unit) {
            delivering = deliver
            documents.launch(arrayOf("text/*", "application/json"))
        }
    }

    private fun fileOf(uri: Uri): PMFile {
        var name = uri.lastPathSegment.orEmpty()
        var size = 0.0
        contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) {
                name = cursor.getString(0) ?: name
                size = if (cursor.isNull(1)) 0.0 else cursor.getLong(1).toDouble()
            }
        }
        return PMFile(uri = uri.toString(), name = name, size = size, type = contentResolver.getType(uri).orEmpty())
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        if (savedInstanceState == null) Launch.apply(model.app, intent.extras())
        setContent { UnderstoryRoot(model.app, picker, onDark = ::styleSystemBars) }
    }

    override fun onStop() {
        super.onStop()
        model.app.store.flush()
    }

    private fun Intent.extras(): Map<String, String> =
        Launch.KEYS.mapNotNull { key -> getStringExtra(key)?.let { key to it } }.toMap()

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
