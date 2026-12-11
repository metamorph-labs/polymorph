package dev.polymorph.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.unit.dp
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.platform.UriHandler
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.longClick
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.v2.runDesktopComposeUiTest
import dev.polymorph.tokens.PMThemes
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * Board's moves on Android (`board.md`): a drag on a card's handle within a
 * column and to another, the card's menu and its TalkBack actions, what a
 * card or a column that cannot move offers, a controlled board, `onChange`
 * once per move, what is said, and a card's open. A phone-sized window draws
 * the board's sections; a wide one its columns side by side.
 */
@OptIn(ExperimentalTestApi::class)
class BoardBehaviourTest {
    private val sprint = listOf(
        PMBoardColumn(
            id = "backlog",
            title = "Backlog",
            items = listOf(PMBoardItem(id = "search", title = "Search the archive"), PMBoardItem(id = "export", title = "Export to a spreadsheet")),
        ),
        PMBoardColumn(
            id = "todo",
            title = "To do",
            items = listOf(
                PMBoardItem(id = "login", title = "Fix the sign-in loop"),
                PMBoardItem(id = "copy", title = "Review the onboarding copy"),
                PMBoardItem(id = "invoice", title = "Send invoices"),
            ),
        ),
        PMBoardColumn(id = "doing", title = "In progress", items = listOf(PMBoardItem(id = "billing", title = "Move the billing export"))),
        PMBoardColumn(
            id = "done",
            title = "Done",
            items = listOf(PMBoardItem(id = "dark", title = "Dark mode for the reports"), PMBoardItem(id = "audit", title = "Audit the admin roles")),
        ),
    )

    /** The same board with an empty column in the place of In progress. */
    private val withEmpty = sprint.map { if (it.id == "doing") it.copy(id = "review", title = "In review", items = emptyList()) else it }

    /** Every move the board reported, in order. */
    private class Seen {
        val moves = mutableListOf<PMBoardMove>()
        val arrangements = mutableListOf<Map<String, List<String>>>()
        val log = mutableListOf<String>()
        val change: (Map<String, List<String>>, PMBoardMove) -> Unit = { arrangement, move ->
            arrangements += arrangement
            moves += move
        }
    }

    /** The node whose identity is `name`, with each of `attributes`. */
    private fun member(name: String, vararg attributes: Pair<String, String>) = SemanticsMatcher("member $name") { node ->
        val member = node.config.getOrNull(PMMemberKey) ?: return@SemanticsMatcher false
        member.name == name && attributes.all { (key, value) -> member.attributes[key] == value }
    }

    /** The board's root, the one Board node that is no part. */
    private val board = SemanticsMatcher("the board") { node ->
        node.config.getOrNull(PMMemberKey)?.let { it.name == "Board" && "part" !in it.attributes } == true
    }

    /** Where each card is, as the root's `order` attribute writes it. */
    private val ComposeUiTest.order: String
        get() = onNode(board).fetchSemanticsNode().config[PMMemberKey].attributes.getValue("order")

    /** The card's merged node: its words, its press, its actions and its long press. */
    private fun ComposeUiTest.face(title: String) = onNode(hasText(title))

    /** The card's TalkBack actions, by their words. */
    private fun ComposeUiTest.actions(title: String): List<String> =
        face(title).fetchSemanticsNode().config.getOrNull(SemanticsActions.CustomActions).orEmpty().map { it.label }

    /** Runs the card's TalkBack action named `label`. */
    private fun ComposeUiTest.act(title: String, label: String) {
        face(title).fetchSemanticsNode().config[SemanticsActions.CustomActions].first { it.label == label }.action()
        waitForIdle()
    }

    /** What the board last said in its live region. */
    private val ComposeUiTest.said: String?
        get() = onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsProperties.LiveRegion), useUnmergedTree = true)
            .fetchSemanticsNodes()
            .firstNotNullOfOrNull { it.config.getOrNull(SemanticsProperties.ContentDescription)?.joinToString() }

    @Composable
    private fun Scene(content: @Composable () -> Unit) = Harness.Scene(Harness.passes.first()) { content() }

    /* The handle ----------------------------------------------------------- */

    /** Where the handle of the one-line card `id` is, in the board's own coordinates, in pixels. */
    private fun ComposeUiTest.handle(id: String): Offset {
        val card = onNode(member("Board", "part" to "item", "id" to id)).fetchSemanticsNode().boundsInRoot
        val root = onNode(board).fetchSemanticsNode().boundsInRoot
        val scale = PMThemes.default.defaultDensity
        val inset = with(density) { (scale.spacing.s2 + scale.controlHeight.sm.dp / 2).toPx() }
        return Offset(card.left - root.left + inset, card.center.y - root.top)
    }

    /** The bounds of the card `id`, in the board's own coordinates. */
    private fun ComposeUiTest.bounds(id: String): Rect {
        val card = onNode(member("Board", "part" to "item", "id" to id)).fetchSemanticsNode().boundsInRoot
        val root = onNode(board).fetchSemanticsNode().boundsInRoot
        return card.translate(-root.left, -root.top)
    }

    /** The middle of the column `id`'s panel, in the board's own coordinates. */
    private fun ComposeUiTest.column(id: String): Rect {
        val column = onNode(member("Board", "part" to "column", "id" to id)).fetchSemanticsNode().boundsInRoot
        val root = onNode(board).fetchSemanticsNode().boundsInRoot
        return column.translate(-root.left, -root.top)
    }

    /**
     * Presses the handle of the card `id`, moves past the touch slop, then
     * moves to `to` in steps, a frame between each, and lets go.
     */
    private fun ComposeUiTest.drag(id: String, to: Offset, steps: Int = 8) {
        hold(id, to, steps)
        onNode(board).performTouchInput { up() }
        waitForIdle()
    }

    /** As `drag`, without letting go. */
    private fun ComposeUiTest.hold(id: String, to: Offset, steps: Int = 8) {
        val from = handle(id)
        val root = onNode(board)
        root.performTouchInput { down(from) }
        root.performTouchInput { moveBy(Offset(0f, viewConfiguration.touchSlop + 2f)) }
        waitForIdle()
        for (step in 1..steps) {
            val at = from + (to - from) * (step.toFloat() / steps)
            root.performTouchInput { moveTo(at) }
            waitForIdle()
        }
    }

    /* Moves without a drag ------------------------------------------------- */

    /**
     * A card's TalkBack actions are Move up, Move down and Move to each other
     * column, each only where the card can go. Each move is reported once
     * with where every card is and where the card went, and is said in the
     * live region. A move to another column keeps the card's place there, or
     * goes to the end of a column with fewer cards.
     */
    @Test
    fun aCardsActionsMoveItAndEachMoveIsReportedOnceAndSaid() = runDesktopComposeUiTest(360, 800) {
        val seen = Seen()
        setContent { Scene { PMBoard(label = "Sprint 14", columns = sprint, onChange = seen.change) } }
        waitForIdle()
        assertEquals("layout=sections", "layout=" + onNode(board).fetchSemanticsNode().config[PMMemberKey].attributes["layout"])
        assertEquals(
            listOf("Move up", "Move down", "Move to Backlog", "Move to In progress", "Move to Done"),
            actions("Review the onboarding copy"),
        )
        assertEquals(listOf("Move down", "Move to Backlog", "Move to In progress", "Move to Done"), actions("Fix the sign-in loop"))
        assertEquals(listOf("Move up", "Move to Backlog", "Move to In progress", "Move to Done"), actions("Send invoices"))

        act("Review the onboarding copy", "Move down")
        assertEquals(listOf(PMBoardMove("copy", PMBoardPlace("todo", 1.0), PMBoardPlace("todo", 2.0))), seen.moves)
        assertEquals(listOf("login", "invoice", "copy"), seen.arrangements.single().getValue("todo"))
        assertEquals("backlog:search,export;todo:login,invoice,copy;doing:billing;done:dark,audit", order)
        assertEquals("Review the onboarding copy moved to To do, position 3 of 3.", said)

        // From the third place to a column of one card: the end of it.
        act("Review the onboarding copy", "Move to In progress")
        assertEquals(PMBoardMove("copy", PMBoardPlace("todo", 2.0), PMBoardPlace("doing", 1.0)), seen.moves.last())
        assertEquals(2, seen.moves.size)
        assertEquals("backlog:search,export;todo:login,invoice;doing:billing,copy;done:dark,audit", order)
        assertEquals("Review the onboarding copy moved to In progress, position 2 of 2.", said)

        // From the second place to a column of two: the second place.
        act("Review the onboarding copy", "Move to Done")
        assertEquals(PMBoardMove("copy", PMBoardPlace("doing", 1.0), PMBoardPlace("done", 1.0)), seen.moves.last())
        assertEquals("backlog:search,export;todo:login,invoice;doing:billing;done:dark,copy,audit", order)
    }

    /** A move to an empty column puts the card first in it, and the column's empty line goes. */
    @Test
    fun aMoveIntoAnEmptyColumnPutsTheCardFirst() = runDesktopComposeUiTest(360, 800) {
        val seen = Seen()
        setContent { Scene { PMBoard(label = "Launch checklist", columns = withEmpty, onChange = seen.change) } }
        waitForIdle()
        onNode(hasText(PMStrings().boardEmpty)).assertExists()
        act("Send invoices", "Move to In review")
        assertEquals(listOf(PMBoardMove("invoice", PMBoardPlace("todo", 2.0), PMBoardPlace("review", 0.0))), seen.moves)
        assertEquals("backlog:search,export;todo:login,copy;review:invoice;done:dark,audit", order)
        onNode(hasText(PMStrings().boardEmpty)).assertDoesNotExist()
        assertEquals("Send invoices moved to In review, position 1 of 1.", said)
    }

    /** `messages` words the moves, the long press, the count and what is said. */
    @Test
    fun messagesWordTheMovesAndWhatIsSaid() = runDesktopComposeUiTest(360, 800) {
        val messages = PMBoardMessages(
            handle = { title -> "$title verschieben" },
            instructions = "",
            moveUp = "Nach oben",
            moveDown = "Nach unten",
            movePrevious = "",
            moveNext = "",
            moveTo = { column -> "Nach $column" },
            empty = "Keine Karten",
            count = { count -> "${count.toInt()} Karten" },
            lifted = { _, _, _, _ -> "" },
            moved = { title, column, position, count -> "$title: $column, ${position.toInt()}/${count.toInt()}" },
            dropped = { _, _, _, _ -> "" },
            cancelled = { _, _, _, _ -> "" },
        )
        setContent { Scene { PMBoard(label = "Sprint 14", columns = sprint, messages = messages) } }
        waitForIdle()
        assertEquals(
            listOf("Nach oben", "Nach unten", "Nach Backlog", "Nach In progress", "Nach Done"),
            actions("Review the onboarding copy"),
        )
        assertEquals("Review the onboarding copy verschieben", face("Review the onboarding copy").fetchSemanticsNode().config[SemanticsActions.OnLongClick].label)
        onNode(hasText("3 Karten"), useUnmergedTree = true).assertExists()
        act("Review the onboarding copy", "Nach unten")
        assertEquals("Review the onboarding copy: To do, 3/3", said)
    }

    /**
     * A tap on a card's handle opens its moves as a menu, and a long press on
     * the card does too; an entry moves the card and closes the menu.
     */
    @Test
    fun aTapOnTheHandleOrALongPressOpensTheMovesAsAMenu() = runDesktopComposeUiTest(360, 800) {
        val seen = Seen()
        setContent { Scene { PMBoard(label = "Sprint 14", columns = sprint, onChange = seen.change) } }
        waitForIdle()
        val at = handle("copy")
        onNode(board).performTouchInput { down(at); up() }
        waitForIdle()
        onNode(member("Board", "part" to "menu", "id" to "copy")).assertExists()
        onNode(member("Board", "part" to "item", "id" to "copy", "menu" to "true")).assertExists()
        onNode(hasContentDescription("Move to In progress") and hasClickAction()).performClick()
        waitForIdle()
        onNode(member("Board", "part" to "menu")).assertDoesNotExist()
        assertEquals(listOf(PMBoardMove("copy", PMBoardPlace("todo", 1.0), PMBoardPlace("doing", 1.0))), seen.moves)

        face("Fix the sign-in loop").performTouchInput { longClick(center) }
        waitForIdle()
        onNode(member("Board", "part" to "menu", "id" to "login")).assertExists()
        assertEquals(listOf("Move down", "Move to Backlog", "Move to In progress", "Move to Done"), actions("Fix the sign-in loop"))
        assertEquals(PMStrings().boardHandle("Fix the sign-in loop"), face("Fix the sign-in loop").fetchSemanticsNode().config[SemanticsActions.OnLongClick].label)
    }

    /* Cards and columns that cannot move ----------------------------------- */

    /**
     * A disabled card offers no move and no long press, its handle opens no
     * menu and a drag on it moves nothing. A column no card enters is no
     * card's destination, and its own cards cannot move.
     */
    @Test
    fun aDisabledCardAndAClosedColumnOfferNoMove() = runDesktopComposeUiTest(360, 800) {
        val seen = Seen()
        val closed = sprint.map { column ->
            when (column.id) {
                "done" -> column.copy(disabled = true)
                "todo" -> column.copy(items = column.items.mapIndexed { index, item -> if (index == 0) item.copy(disabled = true) else item })
                else -> column
            }
        }
        setContent { Scene { PMBoard(label = "Sprint 14", columns = closed, onChange = seen.change) } }
        waitForIdle()
        assertEquals(emptyList(), actions("Fix the sign-in loop"))
        assertNull(face("Fix the sign-in loop").fetchSemanticsNode().config.getOrNull(SemanticsActions.OnLongClick))
        onNode(member("Board", "part" to "item", "id" to "login", "disabled" to "true")).assertExists()
        assertEquals(emptyList(), actions("Dark mode for the reports"))
        onNode(member("Board", "part" to "column", "id" to "done", "disabled" to "true")).assertExists()
        assertEquals(listOf("Move up", "Move down", "Move to Backlog", "Move to In progress"), actions("Review the onboarding copy"))

        onNode(board).performTouchInput { down(handle("login")); up() }
        waitForIdle()
        onNode(member("Board", "part" to "menu")).assertDoesNotExist()
        drag("login", bounds("invoice").bottomCenter + Offset(0f, 4f))
        assertEquals(emptyList(), seen.moves)
        assertEquals("backlog:search,export;todo:login,copy,invoice;doing:billing;done:dark,audit", order)
    }

    /** A disabled board: no card offers a move, and the root says so. */
    @Test
    fun aDisabledBoardMovesNothing() = runDesktopComposeUiTest(360, 800) {
        val seen = Seen()
        setContent { Scene { PMBoard(label = "Sprint 14", columns = sprint, disabled = true, onChange = seen.change) } }
        waitForIdle()
        assertEquals("true", onNode(board).fetchSemanticsNode().config[PMMemberKey].attributes["disabled"])
        for (title in listOf("Search the archive", "Review the onboarding copy", "Move the billing export")) {
            assertEquals(emptyList(), actions(title), title)
        }
        drag("copy", bounds("invoice").bottomCenter)
        assertEquals(emptyList(), seen.moves)
    }

    /* A controlled board --------------------------------------------------- */

    /**
     * With `value`, the board draws where `value` places each card, passing
     * over an id no card has and a column no column has, and placing the
     * cards `value` leaves out in their own columns after. A move is reported
     * and the board keeps drawing `value` until the application changes it.
     */
    @Test
    fun aControlledBoardDrawsItsValueAndFollowsIt() = runDesktopComposeUiTest(360, 800) {
        val seen = Seen()
        var value by mutableStateOf(mapOf("todo" to listOf("copy", "ghost", "login"), "doing" to listOf("invoice", "billing"), "nowhere" to listOf("dark")))
        setContent { Scene { PMBoard(label = "Sprint 14", columns = sprint, value = value, onChange = seen.change) } }
        waitForIdle()
        assertEquals("backlog:search,export;todo:copy,login;doing:invoice,billing;done:dark,audit", order)
        act("Review the onboarding copy", "Move down")
        assertEquals(listOf(PMBoardMove("copy", PMBoardPlace("todo", 0.0), PMBoardPlace("todo", 1.0))), seen.moves)
        assertEquals(listOf("login", "copy"), seen.arrangements.single().getValue("todo"))
        assertEquals("backlog:search,export;todo:copy,login;doing:invoice,billing;done:dark,audit", order, "the board moved a card it does not hold")
        value = seen.arrangements.single()
        waitForIdle()
        assertEquals("backlog:search,export;todo:login,copy;doing:invoice,billing;done:dark,audit", order)
    }

    /**
     * A controlled board whose application refuses a move keeps drawing
     * `value` and moves from it: the same move, made three times, is reported
     * three times from where `value` puts the card, and the card offers the
     * moves of that place after each.
     */
    @Test
    fun aControlledBoardWhoseMoveIsRefusedMovesFromItsValue() = runDesktopComposeUiTest(360, 800) {
        val seen = Seen()
        val value = mapOf("todo" to listOf("login", "copy", "invoice"))
        setContent { Scene { PMBoard(label = "Sprint 14", columns = sprint, value = value, onChange = seen.change) } }
        waitForIdle()
        val offered = listOf("Move down", "Move to Backlog", "Move to In progress", "Move to Done")
        repeat(3) { time ->
            assertEquals(offered, actions("Fix the sign-in loop"), "before move ${time + 1}")
            act("Fix the sign-in loop", "Move down")
            assertEquals("backlog:search,export;todo:login,copy,invoice;doing:billing;done:dark,audit", order, "after move ${time + 1}")
        }
        val refused = PMBoardMove("login", PMBoardPlace("todo", 0.0), PMBoardPlace("todo", 1.0))
        assertEquals(listOf(refused, refused, refused), seen.moves)
        assertEquals(offered, actions("Fix the sign-in loop"))
    }

    /* Drags ---------------------------------------------------------------- */

    /**
     * A card dropped where a controlled board's application refuses it springs
     * from the finger back to its place: a tenth of a second after the drop it
     * is on its way, and later it is home.
     */
    @Test
    fun aRefusedDropSpringsTheCardFromTheFingerToItsPlace() = runDesktopComposeUiTest(360, 800) {
        val seen = Seen()
        val value = mapOf("todo" to listOf("login", "copy", "invoice"))
        setContent { Scene { PMBoard(label = "Sprint 14", columns = sprint, value = value, onChange = seen.change) } }
        waitForIdle()
        val home = bounds("login").top
        hold("login", Offset(handle("login").x, bounds("billing").bottom), steps = 12)
        val dropped = bounds("login").top
        assertTrue(dropped > home + 100f, "the held card is drawn at the finger")
        mainClock.autoAdvance = false
        onNode(board).performTouchInput { up() }
        mainClock.advanceTimeBy(100)
        val early = bounds("login").top
        mainClock.advanceTimeBy(3000)
        val settled = bounds("login").top
        mainClock.autoAdvance = true
        assertEquals(1, seen.moves.size)
        assertTrue(early < dropped - 1f, "0.1 s after the drop the card is still at the finger, at $early; it was dropped at $dropped")
        assertTrue(early > home + 1f, "0.1 s after the drop the card is already home: it jumped")
        assertEquals(home, settled, 0.5f)
    }

    /** A drag on a handle moves the card within its column, reported once when it is let go. */
    @Test
    fun aDragMovesACardWithinItsColumn() = runDesktopComposeUiTest(360, 800) {
        val seen = Seen()
        setContent { Scene { PMBoard(label = "Sprint 14", columns = sprint, onChange = seen.change) } }
        waitForIdle()
        val past = bounds("invoice").center.y + bounds("invoice").height / 4
        drag("login", Offset(handle("login").x, past))
        assertEquals(listOf(PMBoardMove("login", PMBoardPlace("todo", 0.0), PMBoardPlace("todo", 2.0))), seen.moves)
        assertEquals("backlog:search,export;todo:copy,invoice,login;doing:billing;done:dark,audit", order)
        assertEquals("Fix the sign-in loop moved to To do, position 3 of 3.", said)
        onNode(member("Board", "part" to "item", "lifted" to "true")).assertDoesNotExist()
    }

    /** On a phone, a drag carries a card past its section's end into the next section. */
    @Test
    fun aDragCarriesACardIntoTheNextSection() = runDesktopComposeUiTest(360, 800) {
        val seen = Seen()
        setContent { Scene { PMBoard(label = "Sprint 14", columns = sprint, onChange = seen.change) } }
        waitForIdle()
        val target = bounds("billing").bottom
        drag("invoice", Offset(handle("invoice").x, target), steps = 12)
        assertEquals(1, seen.moves.size)
        assertEquals("doing", seen.moves.single().to.column)
        assertEquals("invoice", seen.moves.single().id)
    }

    /**
     * Side by side, a drag carries a card to another column, to an empty
     * column, and over a column no card enters back to where it started,
     * which reports nothing.
     */
    @Test
    fun aDragCarriesACardToAnotherColumnSideBySide() {
        runDesktopComposeUiTest(1280, 800) {
            val seen = Seen()
            setContent { Scene { PMBoard(label = "Sprint 14", columns = withEmpty, onChange = seen.change) } }
            waitForIdle()
            assertEquals("columns", onNode(board).fetchSemanticsNode().config[PMMemberKey].attributes["layout"])
            val review = column("review")
            drag("copy", Offset(review.center.x, review.top + review.height / 3))
            assertEquals(listOf(PMBoardMove("copy", PMBoardPlace("todo", 1.0), PMBoardPlace("review", 0.0))), seen.moves)
            assertEquals("backlog:search,export;todo:login,invoice;review:copy;done:dark,audit", order)

            val backlog = column("backlog")
            drag("invoice", Offset(backlog.center.x, bounds("export").bottom))
            assertEquals(PMBoardMove("invoice", PMBoardPlace("todo", 1.0), PMBoardPlace("backlog", 2.0)), seen.moves.last())
        }
        runDesktopComposeUiTest(1280, 800) {
            val seen = Seen()
            val closed = sprint.map { if (it.id == "done") it.copy(disabled = true) else it }
            setContent { Scene { PMBoard(label = "Sprint 14", columns = closed, onChange = seen.change) } }
            waitForIdle()
            val done = column("done")
            drag("copy", Offset(done.center.x, done.center.y))
            assertEquals(emptyList(), seen.moves)
            assertEquals("backlog:search,export;todo:login,copy,invoice;doing:billing;done:dark,audit", order)
        }
    }

    /* Opening a card ------------------------------------------------------- */

    /**
     * A tap on a card with an `href` calls its `onSelect`, then routes the
     * `href` through `onNavigate`, or else the URI handler; a card with only
     * `onSelect` calls it; a card with neither takes no tap. A trailing
     * control keeps its own tap, and the handle's tap opens the moves, not the
     * card.
     */
    @Test
    fun aCardOpensOnTapAndItsTrailingControlKeepsItsOwn() {
        for (routed in listOf(true, false)) {
            runDesktopComposeUiTest(360, 800) {
                val seen = Seen()
                val handler = object : UriHandler {
                    override fun openUri(uri: String) {
                        seen.log += "uri $uri"
                    }
                }
                val columns = listOf(
                    PMBoardColumn(
                        id = "todo",
                        title = "To do",
                        items = listOf(
                            PMBoardItem(
                                id = "login",
                                title = "Fix the sign-in loop",
                                href = "#login",
                                onSelect = { seen.log += "select login" },
                                trailing = { PMButton(label = "Assign", size = PMControlSize.Sm, onClick = { seen.log += "assign" }) },
                            ),
                            PMBoardItem(id = "audit", title = "Audit the admin roles", onSelect = { seen.log += "select audit" }),
                            PMBoardItem(id = "copy", title = "Review the onboarding copy"),
                        ),
                    ),
                )
                setContent {
                    Scene {
                        CompositionLocalProvider(LocalUriHandler provides handler) {
                            PMBoard(
                                label = "Issues",
                                columns = columns,
                                onNavigate = if (routed) ({ href -> seen.log += "navigate $href" }) else null,
                            )
                        }
                    }
                }
                waitForIdle()
                onNode(member("Board", "part" to "item", "id" to "login", "interactive" to "true")).assertExists()
                face("Fix the sign-in loop").performClick()
                waitForIdle()
                assertEquals(listOf("select login", if (routed) "navigate #login" else "uri #login"), seen.log)
                onNode(member("Button") and hasContentDescription("Assign")).performClick()
                waitForIdle()
                assertEquals("assign", seen.log.last())
                assertEquals(3, seen.log.size, "the trailing control's tap also opened the card")
                face("Audit the admin roles").performClick()
                waitForIdle()
                assertEquals("select audit", seen.log.last())
                assertNull(face("Review the onboarding copy").fetchSemanticsNode().config.getOrNull(SemanticsActions.OnClick))
                assertNull(onNode(member("Board", "part" to "item", "id" to "copy")).fetchSemanticsNode().config[PMMemberKey].attributes["interactive"])
                onNode(board).performTouchInput { down(handle("audit")); up() }
                waitForIdle()
                assertEquals(4, seen.log.size, "the handle's tap opened the card")
                onNode(member("Board", "part" to "menu", "id" to "audit")).assertExists()
                assertTrue(seen.moves.isEmpty())
            }
        }
    }
}
