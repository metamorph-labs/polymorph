// The bundled seed: `fernlight/data.json.txt`, written from the web app's seed by
// `seed.mjs`, its instants resolved against the moment the app opens.

package dev.polymorph.examples.fernlight

import java.time.Instant
import java.time.ZoneId

object Seeds {
    fun bundledText(): String =
        checkNotNull(Seeds::class.java.getResourceAsStream("/fernlight/data.json.txt")) { "fernlight/data.json.txt is not bundled" }
            .bufferedReader()
            .use { it.readText() }

    fun bundled(now: Instant, zone: ZoneId = ZoneId.systemDefault()): Seed = Codec.seed(bundledText(), now, zone)
}
