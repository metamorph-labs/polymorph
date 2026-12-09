// The bundled seed: `cairn/data.json.txt`, written from the web app's seed by
// `seed.mjs`, its dates offsets resolved against the day the app opens.

package dev.polymorph.examples.cairn

import java.time.LocalDate

object Seeds {
    fun bundledText(): String =
        checkNotNull(Seeds::class.java.getResourceAsStream("/cairn/data.json.txt")) { "cairn/data.json.txt is not bundled" }
            .bufferedReader()
            .use { it.readText() }

    fun bundled(today: LocalDate): Seed = Codec.seed(bundledText(), today)
}
