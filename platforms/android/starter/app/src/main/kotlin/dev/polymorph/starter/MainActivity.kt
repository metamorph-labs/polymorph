package dev.polymorph.starter

import android.content.pm.ApplicationInfo
import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels

class MainActivity : ComponentActivity() {
    private val store: Store by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        // A debug build opens where its launch says, so a script or a test reaches any page in
        // any pairing and load state: `adb shell am start -n dev.polymorph.starter/.MainActivity
        // --es screen settings --es pairing terminal/petrol --es state loading`.
        val debuggable = applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0
        if (debuggable && savedInstanceState == null) store.launch(intent::getStringExtra)
        setContent { App(store, onDark = ::styleSystemBars) }
    }

    /** The system bars' icons follow the mode the app is drawn in, which the person may choose. */
    private fun styleSystemBars(dark: Boolean) {
        val style = if (dark) SystemBarStyle.dark(Color.TRANSPARENT) else SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT)
        enableEdgeToEdge(statusBarStyle = style, navigationBarStyle = style)
    }
}
