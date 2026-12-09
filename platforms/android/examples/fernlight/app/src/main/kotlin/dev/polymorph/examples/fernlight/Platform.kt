// What the members ask the app to provide on Android: the image loader, the image
// encoder ImageEditor writes its export with, the file picker FileUpload opens,
// and the media player AudioPlayer drives. Each is the platform's own class
// (`BitmapFactory`, `Bitmap.compress`, the system's document picker,
// `MediaPlayer`), wrapped in the member module's interface.

package dev.polymorph.examples.fernlight

import android.content.ContentResolver
import androidx.compose.runtime.getValue
import android.content.res.AssetManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.MediaPlayer
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.provider.OpenableColumns
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.graphics.asImageBitmap
import dev.polymorph.ui.PMAudioEngine
import dev.polymorph.ui.PMAudioEvents
import dev.polymorph.ui.PMAudioMedia
import dev.polymorph.ui.PMFile
import dev.polymorph.ui.PMFilePicker
import dev.polymorph.ui.PMImageEncoder
import dev.polymorph.ui.PMImageLoader
import java.io.ByteArrayOutputStream
import java.io.File
import kotlin.concurrent.thread
import kotlin.math.max

/**
 * The address of a picture as Image and Lightbox take it. A seeded drawing is `art:<key>`, a file
 * added on the phone `file:<id>`; `@full` asks for it at its full size, for the Lightbox and the
 * editor, where a card's thumbnail is decoded smaller. A missing file is the empty address,
 * which Image draws as its failed state.
 */
object Pictures {
    fun src(version: Version?, full: Boolean = false): String {
        val base = when (val source = version?.source) {
            is Source.Art -> "art:${source.key}"
            is Source.Stored -> "file:${source.id}"
            Source.Missing, null -> return ""
        }
        return if (full) "$base@full" else base
    }

    fun src(picture: Picture?, full: Boolean = false): String = src(picture?.current, full)

    /** The picture on the sign-in screen. */
    const val SIGN_IN = "art:kelp-cove@full"

    private const val THUMB = 480
    private const val FULL = 1600

    /** A flat square of one colour, drawn by Image: the vocabulary draws no colour the app names. */
    fun swatch(hex: String): String = "swatch:$hex"

    private const val SWATCH = 24

    /**
     * The app's image loader. It is the app's own rather than `PMImageLoader.decoding`, which
     * starts a decode inside composition: a decode that finished before that composition was
     * applied was never drawn, so the first screen's pictures stayed blank (findings.md). This
     * one decodes in an effect, after the composition is applied, and keeps each picture for
     * the app's life. A picture it cannot read is `null`, which a member draws as failed.
     */
    fun loader(assets: AssetManager, files: DiskFiles?): PMImageLoader {
        val kept = java.util.concurrent.ConcurrentHashMap<String, ImageBitmap>()
        val refused = java.util.concurrent.ConcurrentHashMap.newKeySet<String>()
        fun read(src: String): ImageBitmap? {
            if (src.startsWith("swatch:")) {
                val argb = runCatching { android.graphics.Color.parseColor(src.removePrefix("swatch:")) }.getOrNull() ?: return null
                return Bitmap.createBitmap(SWATCH, SWATCH, Bitmap.Config.ARGB_8888).apply { eraseColor(argb) }.asImageBitmap()
            }
            val full = src.endsWith("@full")
            val key = src.removeSuffix("@full")
            val edge = if (full) FULL else THUMB
            return when {
                key.startsWith("art:") -> runCatching { assets.open("art/${key.removePrefix("art:")}.webp").use { it.readBytes() } }.getOrNull()
                key.startsWith("file:") -> files?.read(key.removePrefix("file:"))
                else -> null
            }?.let { decode(it, edge) }?.asImageBitmap()
        }
        return PMImageLoader { src ->
            val picture by androidx.compose.runtime.produceState<ImageBitmap?>(kept[src], src) {
                if (value == null && src !in refused) {
                    value = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) { runCatching { read(src) }.getOrNull() }
                        ?.also { kept[src] = it }
                        ?: run {
                            refused += src
                            null
                        }
                }
            }
            val now = picture
            when {
                now != null -> androidx.compose.runtime.remember(now) { androidx.compose.ui.graphics.painter.BitmapPainter(now) }
                src in refused -> null
                else -> Unloaded
            }
        }
    }

    /** A picture still being read: a painter with no size, which a member draws as loading. */
    private object Unloaded : androidx.compose.ui.graphics.painter.Painter() {
        override val intrinsicSize = androidx.compose.ui.geometry.Size.Unspecified

        override fun androidx.compose.ui.graphics.drawscope.DrawScope.onDraw() {}
    }

    /** Decodes a picture no larger than `edge` on its longer side. */
    fun decode(bytes: ByteArray, edge: Int): Bitmap? {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null
        var sample = 1
        while (max(bounds.outWidth, bounds.outHeight) / (sample * 2) >= edge) sample *= 2
        return BitmapFactory.decodeByteArray(bytes, 0, bytes.size, BitmapFactory.Options().apply { inSampleSize = sample })
    }

    /** The palette of a decoded picture, measured from a small copy of it. */
    fun palette(bitmap: Bitmap): List<String> {
        val small = Bitmap.createScaledBitmap(bitmap, 64, max(1, 64 * bitmap.height / max(1, bitmap.width)), true)
        val pixels = IntArray(small.width * small.height)
        small.getPixels(pixels, 0, small.width, 0, 0, small.width, small.height)
        return Palette.of(pixels)
    }

    val encoder = PMImageEncoder { image: ImageBitmap, type: String ->
        val format = when (type) {
            "image/jpeg" -> Bitmap.CompressFormat.JPEG
            "image/webp" -> Bitmap.CompressFormat.WEBP_LOSSY
            else -> Bitmap.CompressFormat.PNG
        }
        ByteArrayOutputStream().use { out ->
            if (image.asAndroidBitmap().compress(format, 90, out)) out.toByteArray() else null
        }
    }
}

/** The system's document picker behind FileUpload. `launch` opens it; the activity hands back what was chosen. */
class Picker(private val resolver: ContentResolver, private val launch: (Array<String>) -> Unit) : PMFilePicker {
    private var waiting: ((List<PMFile>) -> Unit)? = null

    override fun pick(accept: String?, multiple: Boolean, deliver: (List<PMFile>) -> Unit) {
        waiting = deliver
        val types = accept?.split(",")?.map { it.trim() }?.filter { '/' in it }?.takeIf { it.isNotEmpty() } ?: listOf("*/*")
        launch(types.toTypedArray())
    }

    fun chosen(uris: List<Uri>) {
        val deliver = waiting ?: return
        waiting = null
        deliver(uris.map(::describe))
    }

    private fun describe(uri: Uri): PMFile {
        var name = uri.lastPathSegment ?: "file"
        var size = 0.0
        resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) {
                cursor.getString(0)?.let { name = it }
                if (!cursor.isNull(1)) size = cursor.getLong(1).toDouble()
            }
        }
        return PMFile(uri = uri.toString(), name = name, size = size, type = resolver.getType(uri) ?: "")
    }

    fun read(file: PMFile): ByteArray? = runCatching { resolver.openInputStream(Uri.parse(file.uri))?.use { it.readBytes() } }.getOrNull()
}

/**
 * The media player behind every AudioPlayer: `MediaPlayer` over a WAV file the app writes. A
 * player's `src` is `sound:<episode>/<take>`; the file is made on a background thread from the
 * take's synthesised seed or its stored recording, cut to its trim. One episode's audio fails
 * the first time a launch opens it, as the web's does, and loads on the player's retry.
 */
class Sounds(private val app: Fernlight, private val dir: File) : PMAudioEngine {
    private val main = Handler(Looper.getMainLooper())

    /** The media open for each address, so the episode page can move its player to a chapter or a line. */
    private val open = mutableMapOf<String, Media>()

    fun seek(src: String, seconds: Double) {
        open[src]?.seek(seconds)
    }

    fun play(src: String) {
        open[src]?.play()
    }

    override fun open(url: String, events: PMAudioEvents): PMAudioMedia = Media(url, events).also {
        open[url] = it
        it.load(first = true)
    }

    private fun takeOf(url: String): Pair<Episode, Take>? {
        val (episodeId, takeId) = url.removePrefix("sound:").substringBefore('#').split('/').let { (it.getOrNull(0) ?: "") to (it.getOrNull(1) ?: "") }
        val episode = app.studio.state.value.episode(episodeId) ?: return null
        return episode.takes.firstOrNull { it.id == takeId }?.let { episode to it }
    }

    /** The WAV file of a take, cut to its trim. */
    private fun fileOf(take: Take): File? {
        val trim = take.trim
        val key = when (val sound = take.sound) {
            is Sound.Synth -> "synth-${sound.seed}-${sound.seconds}"
            is Sound.Stored -> "stored-${sound.id}"
        } + (trim?.let { "-${it.start}-${it.end}" } ?: "")
        val file = File(dir, "$key.wav")
        if (file.exists()) return file
        val (samples, rate) = when (val sound = take.sound) {
            is Sound.Synth -> Synth.render(sound.seed, sound.seconds) to Synth.RATE
            is Sound.Stored -> app.files?.read(sound.id)?.let(Synth::unwav) ?: return null
        }
        val kept = if (trim == null) samples else Synth.slice(samples, rate, trim.start, trim.end)
        dir.mkdirs()
        val next = File(dir, "$key.next")
        next.writeBytes(Synth.wav(kept, rate))
        next.renameTo(file)
        return file
    }

    private inner class Media(private val url: String, private val events: PMAudioEvents) : PMAudioMedia {
        private var player: MediaPlayer? = null
        private var released = false
        private val tick = object : Runnable {
            override fun run() {
                val now = player ?: return
                if (now.isPlaying) {
                    events.time(now.currentPosition / 1000.0)
                    main.postDelayed(this, TICK_MILLIS)
                }
            }
        }

        fun load(first: Boolean) {
            val found = takeOf(url)
            val failsOnce = found != null && found.first.id == app.seed.flakyEpisode && found.first.audioTakeId == found.second.id
            if (first && failsOnce && url !in app.failedOnce) {
                app.failedOnce += url
                main.postDelayed({ if (!released) events.failed() }, FAIL_MILLIS)
                return
            }
            thread(name = "fernlight-sound") {
                val file = found?.second?.let { runCatching { fileOf(it) }.getOrNull() }
                main.post {
                    if (released) return@post
                    if (file == null) {
                        events.failed()
                        return@post
                    }
                    val next = MediaPlayer()
                    player = next
                    try {
                        next.setDataSource(file.absolutePath)
                        next.setOnPreparedListener { events.length(it.duration / 1000.0) }
                        next.setOnCompletionListener {
                            main.removeCallbacks(tick)
                            events.time(it.duration / 1000.0)
                            events.ended()
                        }
                        next.setOnErrorListener { _, _, _ ->
                            events.failed()
                            true
                        }
                        next.prepareAsync()
                    } catch (error: Exception) {
                        events.failed()
                    }
                }
            }
        }

        override fun play() {
            val now = player ?: return
            now.start()
            events.playing()
            main.removeCallbacks(tick)
            main.post(tick)
        }

        override fun pause() {
            val now = player ?: return
            if (now.isPlaying) now.pause()
            main.removeCallbacks(tick)
            events.paused()
        }

        override fun seek(seconds: Double) {
            val now = player ?: return
            now.seekTo((seconds * 1000).toInt())
            events.time(seconds)
        }

        override fun reload() {
            release()
            released = false
            open[url] = this
            load(first = false)
        }

        override fun release() {
            released = true
            main.removeCallbacks(tick)
            player?.release()
            player = null
            if (open[url] === this) open.remove(url)
        }
    }

    companion object {
        private const val TICK_MILLIS = 250L
        private const val FAIL_MILLIS = 600L

        /** A take's address. Its trim is part of it, so a player opens the file again when the trim changes. */
        fun src(episode: Episode, take: Take): String =
            "sound:${episode.id}/${take.id}" + (take.trim?.let { "#${it.start}-${it.end}" } ?: "")
    }
}

/**
 * The microphone: 16-bit mono PCM at the synthesiser's rate, read on a background thread and kept
 * as samples until `stop`, which returns them as a WAV file. `level` is the loudness of the last
 * read, from 0 to 1, for RecordButton's meter. A take stops by itself at `LIMIT_SECONDS`.
 */
class Recorder {
    @Volatile private var running = false
    private var record: android.media.AudioRecord? = null
    private var reader: Thread? = null
    private val samples = java.io.ByteArrayOutputStream()

    @Volatile var level: Double = 0.0
        private set

    @Volatile var seconds: Double = 0.0
        private set

    /** Starts recording. False when the microphone cannot be opened. */
    @android.annotation.SuppressLint("MissingPermission")
    fun start(): Boolean {
        val rate = Synth.RATE
        val size = android.media.AudioRecord.getMinBufferSize(rate, android.media.AudioFormat.CHANNEL_IN_MONO, android.media.AudioFormat.ENCODING_PCM_16BIT)
        if (size <= 0) return false
        val made = runCatching {
            android.media.AudioRecord(android.media.MediaRecorder.AudioSource.MIC, rate, android.media.AudioFormat.CHANNEL_IN_MONO, android.media.AudioFormat.ENCODING_PCM_16BIT, size * 2)
        }.getOrNull() ?: return false
        if (made.state != android.media.AudioRecord.STATE_INITIALIZED) {
            made.release()
            return false
        }
        samples.reset()
        level = 0.0
        seconds = 0.0
        record = made
        running = true
        made.startRecording()
        reader = thread(name = "fernlight-record") {
            val buffer = ShortArray(size)
            while (running) {
                val read = made.read(buffer, 0, buffer.size)
                if (read <= 0) continue
                var peak = 0
                for (i in 0 until read) {
                    val value = buffer[i].toInt()
                    peak = max(peak, kotlin.math.abs(value))
                    samples.write(value and 0xff)
                    samples.write((value shr 8) and 0xff)
                }
                level = peak / 32768.0
                seconds = samples.size() / 2.0 / rate
            }
        }
        return true
    }

    /** Stops and returns the recording as a WAV file, or null when nothing was heard. */
    fun stop(): ByteArray? {
        running = false
        reader?.join(1000)
        reader = null
        record?.let {
            runCatching { it.stop() }
            it.release()
        }
        record = null
        level = 0.0
        val bytes = samples.toByteArray()
        if (bytes.size < 2) return null
        val floats = FloatArray(bytes.size / 2) { i ->
            val low = bytes[i * 2].toInt() and 0xff
            val high = bytes[i * 2 + 1].toInt()
            ((high shl 8) or low).toShort() / 32768f
        }
        return Synth.wav(floats, Synth.RATE)
    }

    val recording: Boolean get() = running

    companion object {
        const val LIMIT_SECONDS = 60.0
    }
}
