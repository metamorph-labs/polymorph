// The pairings Settings offers: every pairing the tokens ship, each system with
// its own palette, press with carmine first, the default (the web's). The web offers a
// system and a palette as two choices; a phone offers the pairings whole.

package dev.polymorph.examples.fennel

import dev.polymorph.tokens.PMTheme
import dev.polymorph.tokens.PMThemes
import dev.polymorph.ui.PMSelectOption
import dev.polymorph.ui.PMSelectOptionEntry

object Pairings {
    fun theme(pairing: String): PMTheme {
        val (system, palette) = pairing.split("/").let { it.first() to it.last() }
        return PMThemes.named(system, palette) ?: PMThemes.press_carmine
    }

    private fun id(theme: PMTheme): String = "${theme.pairing.system}/${theme.pairing.palette}"

    /** `desktop/azure` reads "Desktop, azure". */
    private fun label(theme: PMTheme): String =
        "${theme.pairing.system.replaceFirstChar(Char::uppercase)}, ${theme.pairing.palette}"

    val options: List<PMSelectOptionEntry> = PMThemes.catalogue.sortedBy { if (it == PMThemes.press_carmine) 0 else 1 }.map {
        PMSelectOptionEntry.Option(PMSelectOption(value = id(it), label = label(it)))
    }
}
