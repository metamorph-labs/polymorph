// The pairings Settings offers: the seven systems the web app offers, each with
// its own palette, desktop with azure first and the default.

package dev.polymorph.examples.brindle

import dev.polymorph.tokens.PMTheme
import dev.polymorph.tokens.PMThemes
import dev.polymorph.ui.PMSelectOption
import dev.polymorph.ui.PMSelectOptionEntry

object Pairings {
    fun theme(pairing: String): PMTheme {
        val (system, palette) = pairing.split("/").let { it.first() to it.last() }
        return PMThemes.named(system, palette) ?: PMThemes.desktop_azure
    }

    private fun id(theme: PMTheme): String = "${theme.pairing.system}/${theme.pairing.palette}"

    /** `desktop/azure` reads "Desktop, azure". */
    private fun label(theme: PMTheme): String =
        "${theme.pairing.system.replaceFirstChar(Char::uppercase)}, ${theme.pairing.palette}"

    private val offered = listOf("desktop", "plain", "pebble", "pastel", "press", "dew", "terminal")

    val options: List<PMSelectOptionEntry> = offered.mapNotNull { system ->
        PMThemes.catalogue.firstOrNull { it.pairing.system == system }
    }.map {
        PMSelectOptionEntry.Option(PMSelectOption(value = id(it), label = label(it)))
    }
}
