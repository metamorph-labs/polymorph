// The pairings Settings offers: the web app's twelve systems, each with the
// palette Android carries for it, terminal first because it is the default.

package dev.polymorph.examples.nightjar

import dev.polymorph.tokens.PMTheme
import dev.polymorph.tokens.PMThemes
import dev.polymorph.ui.PMSelectOption
import dev.polymorph.ui.PMSelectOptionEntry

object Pairings {
    fun theme(pairing: String): PMTheme {
        val (system, palette) = pairing.split("/").let { it.first() to it.last() }
        return PMThemes.named(system, palette) ?: PMThemes.terminal_petrol
    }

    private fun id(theme: PMTheme): String = "${theme.pairing.system}/${theme.pairing.palette}"

    /** `terminal/petrol` reads "Terminal, petrol". */
    private fun label(theme: PMTheme): String =
        "${theme.pairing.system.replaceFirstChar(Char::uppercase)}, ${theme.pairing.palette}"

    val options: List<PMSelectOptionEntry> = PMThemes.catalogue
        .sortedBy { if (it.pairing.system == "terminal") 0 else 1 }
        .map { PMSelectOptionEntry.Option(PMSelectOption(value = id(it), label = label(it))) }
}
