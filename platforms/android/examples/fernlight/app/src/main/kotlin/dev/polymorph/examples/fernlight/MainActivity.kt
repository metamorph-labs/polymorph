package dev.polymorph.examples.fernlight

import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels

class MainActivity : ComponentActivity() {
    private val model: FernlightViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        if (savedInstanceState == null) Launch.apply(model.app, intent.extras())
        setContent { FernlightRoot(model.app, onDark = ::styleSystemBars) }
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
