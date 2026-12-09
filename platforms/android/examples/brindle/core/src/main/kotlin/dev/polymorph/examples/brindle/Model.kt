// The wiki's data: the people of Marlow Transit, the spaces, the pages with
// their versions and sources, the comment threads, the templates, and what
// belongs to each account. A page's body and a comment's body are rich-text
// documents (`polymorph-rich-text/1`), held as JSON.

package dev.polymorph.examples.brindle

import java.time.Instant
import java.time.LocalDate
import kotlinx.serialization.json.JsonObject

data class Person(
    val id: String,
    val name: String,
    val role: String,
    val team: String,
    val place: String,
    val bio: String,
    val joined: LocalDate,
) {
    val firstName: String get() = name.substringBefore(' ')
}

data class Space(val id: String, val name: String, val summary: String, val icon: String)

/** Something a page cites: another page, or a document the wiki does not hold. */
data class Source(
    val id: String,
    val title: String,
    /** Where the source is kept, in a few words: "Handbook", "Finance drive". */
    val origin: String,
    /** The passage the page rests on. */
    val snippet: String,
    /** The address of the source when it is a page of the wiki: `/pages/<id>`. */
    val href: String? = null,
)

/** A page as it was published once. */
data class Version(
    val number: Int,
    val by: String,
    val at: Instant,
    val note: String,
    val title: String,
    val body: JsonObject,
)

data class Page(
    val id: String,
    val spaceId: String,
    /** The page it sits under, or null at the top of its space. */
    val parentId: String?,
    /** Its place among the pages with the same parent, lowest first. */
    val order: Int,
    val title: String,
    val body: JsonObject,
    val sources: List<Source>,
    /** Every published version, oldest first. The last one is what the page shows. */
    val versions: List<Version>,
    val createdBy: String,
    val createdAt: Instant,
    val updatedBy: String,
    val updatedAt: Instant,
    /** When someone last said the page is still right. */
    val reviewedAt: Instant,
    /** When it was moved to the archive, or null while it is live. */
    val archivedAt: Instant?,
    /** Seeded on one page: its first load in a launch fails. */
    val flaky: Boolean = false,
) {
    val live: Boolean get() = archivedAt == null
    val latest: Int get() = versions.lastOrNull()?.number ?: 0
}

data class Comment(val id: String, val by: String, val at: Instant, val body: JsonObject, val edited: Boolean = false)

/** A conversation about some words of a page. Its id is the annotation's id in the page's body. */
data class Thread(
    val id: String,
    val pageId: String,
    /** The words it was started on, kept so the thread still reads when the words are gone. */
    val quote: String,
    val resolvedBy: String?,
    val resolvedAt: Instant?,
    val comments: List<Comment>,
) {
    val open: Boolean get() = resolvedAt == null
}

data class Template(
    val id: String,
    val name: String,
    val summary: String,
    val icon: String,
    /** The headings it starts a page with. */
    val outline: List<String>,
    val title: String,
    val body: JsonObject,
)

/**
 * A page being written and not published. The body is the text a person edits, in the markup
 * `Markup` reads (`#` headings, `-` lists, `@Name` mentions, …).
 */
data class Draft(
    val title: String,
    val text: String,
    val sources: List<Source>,
    val savedAt: Instant,
    /** Where a page that does not exist yet goes. */
    val spaceId: String? = null,
    val parentId: String? = null,
)

/** The key of the draft of a page that does not exist yet. */
const val NEW_DRAFT = "new"

enum class TextSize { Regular, Smaller }

enum class StartPage { Home, Changes, Space }

enum class Density { Compact, Standard, Comfortable }

enum class ModeChoice { System, Light, Dark }

/** What one account chose. The look (pairing and mode) belongs to the phone, not the account. */
data class Prefs(
    /** Null follows the pairing's own density. */
    val density: Density? = null,
    val textSize: TextSize = TextSize.Regular,
    val showContents: Boolean = true,
    val showResolved: Boolean = false,
    val startPage: StartPage = StartPage.Home,
    val homeSpace: String = "handbook",
    val followOnEdit: Boolean = true,
    val followOnComment: Boolean = true,
    val reviewMonths: Int = 12,
) {
    companion object {
        val REVIEW_MONTHS = listOf(3, 6, 12, 24)
    }
}

/** How the app looks on this phone: the pairing and the mode. Reset leaves it as it is. */
data class Look(val pairing: String = "desktop/azure", val mode: ModeChoice = ModeChoice.System)

/** What belongs to one account. */
data class Account(
    val personId: String,
    val starred: List<String> = emptyList(),
    val following: List<String> = emptyList(),
    /** By page id, or `NEW_DRAFT` for a page not made yet. */
    val drafts: Map<String, Draft> = emptyMap(),
    val recentSearches: List<String> = emptyList(),
    val prefs: Prefs = Prefs(),
)

/** The wiki as bundled, with every instant resolved against the moment the app opened. */
data class Seed(
    val now: Instant,
    val today: LocalDate,
    val people: List<Person>,
    val spaces: List<Space>,
    val pages: List<Page>,
    val threads: List<Thread>,
    val templates: List<Template>,
    val accounts: List<Account>,
    /** The accounts sign-in offers, in its order. */
    val accountIds: List<String>,
)

/** Everything a person changes, kept across launches. */
data class WikiState(
    val me: String? = null,
    val people: List<Person>,
    val spaces: List<Space>,
    val pages: List<Page>,
    val threads: List<Thread>,
    val templates: List<Template>,
    val accounts: List<Account>,
    val look: Look = Look(),
) {
    fun page(id: String?): Page? = id?.let { pages.firstOrNull { page -> page.id == it } }

    fun space(id: String?): Space? = id?.let { spaces.firstOrNull { space -> space.id == it } }

    fun person(id: String?): Person? = id?.let { people.firstOrNull { person -> person.id == it } }

    fun threadsOf(pageId: String): List<Thread> = threads.filter { it.pageId == pageId }

    /** The account signed in, or an empty one signed out. */
    val account: Account get() = accounts.firstOrNull { it.personId == me } ?: Account(me ?: "")

    val prefs: Prefs get() = account.prefs

    val livePages: List<Page> get() = pages.filter { it.live }

    companion object {
        fun of(seed: Seed): WikiState = WikiState(
            people = seed.people,
            spaces = seed.spaces,
            pages = seed.pages,
            threads = seed.threads,
            templates = seed.templates,
            accounts = seed.accounts,
        )
    }
}
