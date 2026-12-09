package dev.polymorph.examples.fernlight

import java.time.Duration
import java.time.Instant
import java.time.ZoneOffset
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

class CoreTest {
    private val now = Instant.parse("2026-12-09T12:00:00Z")
    private val seed = Seeds.bundled(now, ZoneOffset.UTC)

    private class Memory : Storage {
        var text: String? = null
        override fun read(): String? = text
        override fun write(text: String) {
            this.text = text
        }
    }

    private fun studio(storage: Storage? = null) = Studio(seed, storage, MemoryFiles(), { now }, ZoneOffset.UTC).also { it.signIn("mara") }

    @Test
    fun theSeedIsTheWebSeed() {
        assertEquals(49, seed.pictures.size)
        assertEquals(12, seed.albums.size)
        assertEquals(12, seed.episodes.size)
        assertEquals(5, seed.people.size)
        assertEquals("harbour-crane", seed.lostPicture)
        assertEquals(Source.Missing, seed.pictures.first { it.id == seed.lostPicture }.current.source)
        val kelp = seed.episodes.first { it.id == "kelp-forest" }
        assertEquals(EpisodeState.Published, kelp.state)
        assertEquals(48.0, Episodes.secondsOf(kelp))
        assertEquals(4, kelp.chapters.size)
        // A published episode went out in the past and a scheduled one goes out in the future.
        assertTrue(kelp.publishedAt!!.isBefore(now))
        assertNotNull(Episodes.nextRelease(seed.episodes, now))
        assertTrue(seed.activity.all { !it.at.isAfter(now) })
    }

    @Test
    fun theStateSurvivesARelaunch() {
        val storage = Memory()
        val first = studio(storage)
        first.star(listOf("night-tarn"), false)
        first.setPrefs { it.copy(pageSize = 12, ratio = Ratio.Wide) }
        first.setLook { it.copy(pairing = "press/carmine", mode = ModeChoice.Dark) }
        first.schedule("untitled", now.plus(Duration.ofDays(3)))
        val again = Studio(seed, storage, MemoryFiles(), { now.plusSeconds(3600) }, ZoneOffset.UTC)
        val state = again.state.value
        assertEquals("mara", state.me)
        assertFalse(state.picture("night-tarn")!!.starred)
        assertEquals(12, state.prefs.pageSize)
        assertEquals(Ratio.Wide, state.prefs.ratio)
        assertEquals(Look("press/carmine", ModeChoice.Dark), state.look)
        assertEquals(now.plus(Duration.ofDays(3)), state.episode("untitled")?.publishAt)
        assertEquals(first.state.value.episodes.first().notes, state.episodes.first().notes)
    }

    @Test
    fun theLibraryFindsSortsAndPages() {
        val pictures = seed.pictures
        val coast = Library.find(pictures, Query(text = "sea"))
        assertTrue(coast.isNotEmpty())
        assertTrue(coast.all { Library.matchesText(it, "sea") })
        val deleted = Library.find(pictures, Query(view = View.Deleted))
        assertEquals(setOf("oilcloth-check", "dune-sea"), deleted.map { it.id }.toSet())
        val names = Library.find(pictures, Query(sort = Sort.Name)).map { it.name }
        assertEquals(names.sortedWith(String.CASE_INSENSITIVE_ORDER), names)
        val page = Library.pageOf((1..30).toList(), 9, 24)
        assertEquals(2, page.page)
        assertEquals(listOf(25, 26, 27, 28, 29, 30), page.items)
        assertEquals("tide", Library.cleanTag("  #Tide "))
        assertEquals("Mug (2)", Library.freeName("Mug", listOf("Mug")))
        assertEquals("harbour wall 2", Library.nameFromFile("harbour_wall-2.jpg"))
    }

    @Test
    fun aDeleteMovesToRecentlyDeletedAndUndoPutsItBack() {
        val studio = studio()
        studio.trash(listOf("night-tarn", "kelp-cove"))
        assertTrue(studio.state.value.picture("night-tarn")!!.deleted)
        assertEquals(Verb.Deleted, studio.state.value.activity.first().verb)
        assertTrue(studio.undo())
        assertFalse(studio.state.value.picture("night-tarn")!!.deleted)
        assertFalse(studio.undo())
        studio.purge(listOf("kelp-cove"))
        assertNull(studio.state.value.picture("kelp-cove"))
        assertNull(studio.state.value.episode("kelp-forest")!!.coverId)
    }

    @Test
    fun anEditIsANewVersionOrACopy() {
        val studio = studio()
        studio.files.write("f1", byteArrayOf(1, 2, 3))
        val same = studio.saveEdit("night-tarn", "f1", 1600, 900, 3, "image/png", emptyList(), "Cropped to 16:9", asCopy = false)
        assertEquals("night-tarn", same)
        val picture = studio.state.value.picture("night-tarn")!!
        assertEquals(2, picture.versions.size)
        assertEquals(Source.Stored("f1"), picture.current.source)
        studio.restoreVersion("night-tarn", picture.versions.first().id)
        assertEquals(3, studio.state.value.picture("night-tarn")!!.versions.size)
        assertEquals(Words.Photo.restoredNote(1), studio.state.value.picture("night-tarn")!!.current.note)
        val copy = studio.saveEdit("night-tarn", "f1", 1600, 900, 3, "image/png", emptyList(), "Cropped", asCopy = true)
        assertEquals(Words.Photo.copyName(picture.name), studio.state.value.picture(copy)?.name)
        studio.clearAdded()
        assertNull(studio.state.value.picture(copy))
        assertEquals(2, studio.state.value.picture("night-tarn")!!.versions.size)
        assertNull(studio.files.read("f1"))
    }

    @Test
    fun albumsAreMadeChangedAndDeleted() {
        val studio = studio()
        val id = studio.createAlbum("Winter swims", "Cold water", "#3FA3A8", null)
        assertEquals("Winter swims", studio.state.value.album(id)?.name)
        studio.move(listOf("night-tarn"), id)
        assertEquals(id, studio.state.value.picture("night-tarn")?.albumId)
        assertEquals("night-tarn", studio.state.value.coverOf(studio.state.value.album(id)!!)?.id)
        studio.deleteAlbum(id)
        assertNull(studio.state.value.album(id))
        assertNull(studio.state.value.picture("night-tarn")?.albumId)
        studio.undo()
        assertEquals(id, studio.state.value.picture("night-tarn")?.albumId)
    }

    @Test
    fun anEpisodeIsMadeReleasedAndEdited() {
        val studio = studio()
        val id = studio.createEpisode("Gulls at the bins", 13, "", "jun", listOf("Ada"))
        val episode = studio.state.value.episode(id)!!
        assertEquals(EpisodeState.Draft, episode.state)
        assertEquals(Episodes.Blocker.Audio, Episodes.blockerOf(episode))
        studio.files.write("w", Synth.wav(Synth.render(1, 3.0)))
        val take = studio.addTake(id, "w", 3.0, 96_044)
        studio.useTake(id, take)
        assertNull(Episodes.blockerOf(studio.state.value.episode(id)!!))
        studio.trimTake(id, take, Episodes.clampTrim(0.4, 2.2, 3.0))
        assertEquals(2.0, Episodes.secondsOf(studio.state.value.episode(id)!!))
        studio.publish(id)
        assertEquals(EpisodeState.Published, studio.state.value.episode(id)!!.state)
        studio.draft(id)
        assertNull(studio.state.value.episode(id)!!.publishedAt)
        studio.saveChapter(id, Chapter("c", "Opening", 0.0, 2.0))
        assertNull(Episodes.chapterFault(studio.state.value.episode(id)!!.chapters.first(), emptyList(), 2.0))
        assertEquals(Episodes.ChapterFault.PastEnd, Episodes.chapterFault(Chapter("d", "Long", 1.0, 5.0), emptyList(), 2.0))
        assertEquals(Episodes.ChapterFault.Overlap, Episodes.chapterFault(Chapter("d", "Over", 1.0, 1.0), listOf(Chapter("c", "Opening", 0.0, 2.0)), 0.0))
        studio.deleteTake(id, take)
        assertNull(studio.state.value.episode(id)!!.audioTakeId)
        studio.undo()
        assertEquals(take, studio.state.value.episode(id)!!.audioTakeId)
    }

    @Test
    fun soundIsTheSameEveryTimeAndAWavReadsBack() {
        val a = Synth.render(42, 2.0)
        val b = Synth.render(42, 2.0)
        assertTrue(a.contentEquals(b))
        assertEquals(32_000, a.size)
        val (samples, rate) = Synth.unwav(Synth.wav(a))!!
        assertEquals(Synth.RATE, rate)
        assertEquals(a.size, samples.size)
        assertEquals(16_000, Synth.slice(a, rate, 0.5, 1.5).size)
        assertTrue(Synth.peak(a) in 0.01..1.0)
        assertEquals(Episodes.clampTrim(0.0, 1.0, 48.0), Episodes.clampTrim(-3.0, 0.2, 48.0))
    }

    @Test
    fun notesReadAsMarkupAndBack() {
        val kelp = seed.episodes.first { it.id == "kelp-forest" }
        val markup = Notes.toMarkup(kelp.notes)
        assertTrue(markup.startsWith("**Recorded from a rowing boat"))
        assertTrue("## Heard in this postcard" in markup)
        assertTrue("- The cove below the coast path" in markup)
        assertTrue("[open the picture](/photos/kelp-cove)" in markup)
        assertEquals(markup, Notes.toMarkup(Notes.fromMarkup(markup)))
        assertTrue(Notes.isEmpty(seed.episodes.first { it.id == "untitled" }.notes))
    }

    @Test
    fun aPaletteIsTheFullestDistinctColoursLightestFirst() {
        val pixels = IntArray(100) { if (it < 70) 0xFF2F3559.toInt() else if (it < 95) 0xFFFBE3C8.toInt() else 0x00FFFFFF }
        assertEquals(listOf("#FBE3C8", "#2F3559"), Palette.of(pixels))
    }

    @Test
    fun theRouterKeepsAStackPerTab() {
        val router = Router()
        router.select(Tab.Library)
        router.open(Destination.Photo("night-tarn"))
        router.select(Tab.Episodes)
        router.follow("/episodes/kelp-forest")
        assertEquals(Destination.EpisodeView("kelp-forest"), router.place.value.top)
        router.select(Tab.Library)
        assertEquals(Destination.Photo("night-tarn"), router.place.value.top)
        assertTrue(router.back())
        assertTrue(router.back())
        assertEquals(Tab.Home, router.place.value.tab)
        assertFalse(router.back())
    }
}
