package dev.polymorph.examples.plumbline

import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels

/**
 * The one activity. A launch reads its options once, before the state is read:
 *
 * - `--es hold loading|empty|failed` holds every data screen in that state.
 * - `--es account mara|tobias|priya` signs that person in.
 * - `--es open <tab or page>` opens it: `overview`, `pipeline`, `forecast`, `accounts`, `team`,
 *   `settings`, `search`, `deal:<id>`, `account:<id>` or `new`.
 * - `--es pairing <system/palette>` and `--es mode light|dark|system` choose how it looks.
 * - `--ez reset true` starts again from the seed.
 */
class MainActivity : ComponentActivity() {
    private val model: PlumblineModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        if (savedInstanceState == null) {
            intent.getStringExtra("hold")?.let { model.store.loads.hold(LoadsStore.holdOf(it)) }
            val options = Start(
                reset = intent.getBooleanExtra("reset", false),
                accountId = intent.getStringExtra("account"),
                pairing = intent.getStringExtra("pairing"),
                mode = intent.getStringExtra("mode")?.let { keyOf<ModeChoice>(it) },
            )
            model.start(options, intent.getStringExtra("open"))
        } else {
            model.start(Start(), null)
        }
        setContent { PlumblineRoot(model, onDark = ::styleSystemBars) }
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
