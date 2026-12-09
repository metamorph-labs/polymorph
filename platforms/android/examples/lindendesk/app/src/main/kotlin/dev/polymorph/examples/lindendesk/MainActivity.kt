package dev.polymorph.examples.lindendesk

import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels

/**
 * The one activity. A launch reads its options once, before the world is built:
 *
 * - `--es hold loading|empty|failed` holds every data screen in that state.
 * - `--es account priya|tomas|helen` signs that account in.
 * - `--es open <tab or page>` opens it: `today`, `calendar`, `patients`, `waiting`, `rota`,
 *   `clinics`, `insights`, `settings`, `more`, `book`, `intake` or `patient:<id>`.
 * - `--es pairing <system/palette>` and `--es mode light|dark|system` choose how it looks.
 * - `--ez toured true` skips the tour, and `--ez reset true` starts again from the seed.
 */
class MainActivity : ComponentActivity() {
    private val model: LindenDeskModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        if (savedInstanceState == null) {
            intent.getStringExtra("hold")?.let { model.desk.loads.hold(LoadsStore.holdOf(it)) }
            val options = Start(
                reset = intent.getBooleanExtra("reset", false),
                accountId = intent.getStringExtra("account"),
                toured = intent.getBooleanExtra("toured", false),
                pairing = intent.getStringExtra("pairing"),
                mode = intent.getStringExtra("mode")?.let { name -> ModeChoice.entries.firstOrNull { it.value == name } },
            )
            model.start(options, intent.getStringExtra("open"))
        } else {
            model.start(Start(), null)
        }
        setContent { LindenDeskRoot(model, onDark = ::styleSystemBars) }
    }

    /** A change made just before the app leaves the screen is written at once. */
    override fun onStop() {
        model.flush()
        super.onStop()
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
