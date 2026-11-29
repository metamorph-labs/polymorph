package dev.polymorph.examples.relay

import dev.polymorph.ui.Harness
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMContent
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMStateEntry
import dev.polymorph.ui.PMTimelineEvent
import org.jetbrains.skia.Bitmap
import org.jetbrains.skia.EncodedImageFormat
import org.jetbrains.skia.Image
import java.io.File
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull

/**
 * The emitted ticket, rendered through the member module's harness at a
 * phone's width under the default pairing in light mode, from models that take
 * each branch its spec draws: each status's Badge, an assignee or none, and a
 * thread of replies, one of them an internal note, or none, above the reply
 * form the app passes. Each render must draw something, no two may draw the
 * same pixels, and each is written to
 * `platforms/android/.snapshots/Examples/Relay/ticket.<state>.png` for a person
 * to look at.
 */
class TicketRenderingTest {
    /** What the app draws under the thread, which the screen takes as it is. */
    private val composer: PMContent = { PMButton(label = "Write a reply", onClick = {}) }

    private fun model(status: TicketModel.Status, assignee: String?, replies: List<Reply>) =
        TicketModel(
            loadStatus = PMLoadStatus.Ready,
            subject = "Refund for a duplicate charge",
            status = status,
            isAssigned = assignee != null,
            assignee = assignee ?: "",
            replies = replies,
            history = listOf(
                PMTimelineEvent(title = "Opened by dana@northwind.example", time = "2 h ago"),
                PMTimelineEvent(title = "Assigned to Rowan Ellis", time = "1 h ago"),
            ),
        )

    @Test
    fun theInertActionsBuildTheScreen() {
        val ticket = model(TicketModel.Status.Open, null, emptyList())
        val entry = PMStateEntry("inert") {
            TicketScreen(model = ticket, actions = TicketInert, composer = composer)
        }
        val image = render(entry)
        assertEquals(Harness.px(Harness.WIDTH), image.width)
    }

    @Test
    fun theTicketDrawsEachBranch() {
        val directory = File(Harness.snapshots, "Examples/Relay")
        directory.mkdirs()
        directory.listFiles { file -> file.name.startsWith("ticket.") }?.forEach { it.delete() }

        val states = listOf(
            "open" to model(TicketModel.Status.Open, "Rowan Ellis", Reply.samples),
            "waiting" to model(TicketModel.Status.Waiting, null, Reply.samples.take(1)),
            "solved" to model(TicketModel.Status.Solved, "Rowan Ellis", emptyList()),
        )
        val drawn = mutableMapOf<String, ByteArray>()
        for ((name, ticket) in states) {
            val image = render(
                PMStateEntry(name) {
                    TicketScreen(model = ticket, actions = TicketInert, composer = composer)
                },
            )
            val bytes = pixels(image)
            assertFalse(bytes.contentEquals(pixels(render(null))), "$name drew nothing")
            for ((other, earlier) in drawn) {
                assertFalse(bytes.contentEquals(earlier), "$name draws what $other draws")
            }
            drawn[name] = bytes
            val png = assertNotNull(image.encodeToData(EncodedImageFormat.PNG), name)
            File(directory, "ticket.$name.png").writeBytes(png.bytes)
        }
        assertEquals(listOf("open", "waiting", "solved"), drawn.keys.toList())
    }

    private fun render(entry: PMStateEntry?): Image {
        val scene = Harness.scene(entry, pass, Harness.TALLEST)
        try {
            return Harness.settle(scene)
        } finally {
            scene.close()
        }
    }

    /** The image's pixels, so two renders compare byte for byte. */
    private fun pixels(image: Image): ByteArray {
        val bitmap = Bitmap.makeFromImage(image)
        return assertNotNull(bitmap.readPixels(), "could not read the render's pixels")
    }

    private companion object {
        /** The default pairing in light mode: the harness's first pass. */
        val pass: Harness.Pass = Harness.passes.first()
    }
}
