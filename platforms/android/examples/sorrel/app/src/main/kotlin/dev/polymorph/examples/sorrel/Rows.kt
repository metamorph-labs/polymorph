// The rows the emitted screens draw a list of, each already in the words a
// person reads. A route builds them from the store's state.

package dev.polymorph.examples.sorrel

import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMMenuEntry

/** A conversation search found: who wrote, the subject with the words around the match, and when. */
data class HitRow(val id: String, val people: String, val text: String, val at: String, val face: String)

/** A search the person ran before. */
data class RecentRow(val query: String, val description: String)

data class ContactRow(val id: String, val name: String, val description: String, val kind: String, val favourite: Boolean)

/** A conversation shared with a contact. */
data class ThreadRow(val id: String, val subject: String, val text: String, val at: String)

/** One of the person's two addresses, with the name of its copy button. */
data class AddressRow(val email: String, val label: String, val copyLabel: String)

data class LabelRow(
    val id: String,
    val name: String,
    val count: String,
    val tone: PMBadgeTone,
    val toneName: String,
    val menuLabel: String,
    val menu: List<PMMenuEntry>,
)

/** An address's signature, its first line as the row's description. */
data class SignatureRow(val account: String, val label: String, val preview: String, val editLabel: String)

data class FilterRow(
    val id: String,
    val name: String,
    val rule: String,
    val enabled: Boolean,
    val enabledLabel: String,
    val menuLabel: String,
    val menu: List<PMMenuEntry>,
)
