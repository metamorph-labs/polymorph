// The bundled seed: `brindle/data.json.txt`, written from the web app's seed by
// `seed.mjs`, its instants resolved against the moment the app opens.

package dev.polymorph.examples.brindle

import java.time.Instant
import java.time.ZoneId

object Seeds {
    fun bundledText(): String =
        checkNotNull(Seeds::class.java.getResourceAsStream("/brindle/data.json.txt")) { "brindle/data.json.txt is not bundled" }
            .bufferedReader()
            .use { it.readText() }

    fun bundled(now: Instant, zone: ZoneId = ZoneId.systemDefault()): Seed = Codec.seed(bundledText(), now, zone)
}
