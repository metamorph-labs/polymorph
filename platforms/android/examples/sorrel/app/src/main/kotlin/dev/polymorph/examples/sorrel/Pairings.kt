// The pairings Settings offers: every pairing the token package carries.

package dev.polymorph.examples.sorrel

import dev.polymorph.tokens.PMTheme
import dev.polymorph.tokens.PMThemes
import dev.polymorph.ui.PMSelectOption
import dev.polymorph.ui.PMSelectOptionEntry

object Pairings {
    const val DEFAULT = MailStore.DEFAULT_PAIRING

    fun theme(pairing: String): PMTheme {
        val (system, palette) = pairing.split("/").let { it.first() to it.last() }
        return PMThemes.named(system, palette) ?: PMThemes.default
    }

    private fun id(theme: PMTheme): String = "${theme.pairing.system}/${theme.pairing.palette}"

    /** `plain/neutral` reads "Plain, neutral". */
    private fun label(theme: PMTheme): String =
        "${theme.pairing.system.replaceFirstChar(Char::uppercase)}, ${theme.pairing.palette}"

    val options: List<PMSelectOptionEntry> = PMThemes.catalogue.map {
        PMSelectOptionEntry.Option(PMSelectOption(value = id(it), label = label(it)))
    }
}
