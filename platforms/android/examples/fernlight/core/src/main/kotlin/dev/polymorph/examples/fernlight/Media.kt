// The studio's sound and the palette of a picture, made on the phone with the
// web app's arithmetic (`apps/fernlight/src/logic/sound.ts`, `palette.ts`), so a
// seeded episode sounds the same and an added picture's palette is measured the
// same way.

package dev.polymorph.examples.fernlight

import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.roundToLong
import kotlin.math.sin

object Synth {
    /** Samples a second. Low, because every recording is made and kept on the phone. */
    const val RATE = 16_000

    /** The web's mulberry32 generator, on unsigned 32-bit arithmetic. */
    private class Generator(seed: Long) {
        private var a: Int = seed.toInt()

        fun next(): Double {
            a += 0x6d2b79f5
            var t = a
            t = (t xor (t ushr 15)) * (t or 1)
            t = t xor (t + (t xor (t ushr 7)) * (t or 61))
            return ((t xor (t ushr 14)).toLong() and 0xffffffffL).toDouble() / 4294967296.0
        }
    }

    /** The steps of a major pentatonic scale, in semitones. */
    private val SCALE = intArrayOf(0, 2, 4, 7, 9, 12, 14, 16)

    /**
     * A recording made from a seed: a bed of slow surf and a line of soft chimes over it. The same
     * seed and length give the same samples.
     */
    fun render(seed: Long, seconds: Double, rate: Int = RATE): FloatArray {
        val count = max(0, (seconds * rate).roundToInt())
        val samples = FloatArray(count)
        val random = Generator(seed)

        val swell = 5 + random.next() * 4
        var held = 0.0
        for (i in 0 until count) {
            held += 0.06 * (random.next() * 2 - 1 - held)
            val wave = sin((PI * i) / (swell * rate))
            samples[i] = (held * (0.25 + 0.75 * wave * wave) * 0.9).toFloat()
        }

        val root = 196 * 2.0.pow(floor(random.next() * 7) / 12)
        var at = 0.4
        while (at < seconds - 0.3) {
            val step = SCALE[floor(random.next() * SCALE.size).toInt()]
            val pitch = root * 2.0.pow(step / 12.0)
            val loud = 0.12 + random.next() * 0.1
            val start = (at * rate).roundToInt()
            val length = min(count - start, (1.6 * rate).roundToInt())
            for (i in 0 until length) {
                val t = i.toDouble() / rate
                val fade = exp(-3.2 * t) * min(1.0, t * 200)
                val tone = sin(2 * PI * pitch * t) + 0.3 * sin(4 * PI * pitch * t)
                samples[start + i] = (samples[start + i] + tone * fade * loud).toFloat()
            }
            at += 0.35 + random.next() * 0.6
        }

        val edge = min(rate / 2, count / 2)
        for (i in 0 until edge) {
            val gain = i.toFloat() / edge
            samples[i] *= gain
            samples[count - 1 - i] *= gain
        }
        return samples
    }

    /** The part of a recording between two times, in seconds, held inside it. */
    fun slice(samples: FloatArray, rate: Int, start: Double, end: Double): FloatArray {
        val from = min(samples.size, max(0, (start * rate).roundToInt()))
        val to = min(samples.size, max(from, (end * rate).roundToInt()))
        return samples.copyOfRange(from, to)
    }

    private const val HEADER = 44

    /** A recording as the bytes of a mono, 16-bit WAV file. */
    fun wav(samples: FloatArray, rate: Int = RATE): ByteArray {
        val buffer = ByteBuffer.allocate(HEADER + samples.size * 2).order(ByteOrder.LITTLE_ENDIAN)
        buffer.put("RIFF".toByteArray())
        buffer.putInt(36 + samples.size * 2)
        buffer.put("WAVE".toByteArray())
        buffer.put("fmt ".toByteArray())
        buffer.putInt(16)
        buffer.putShort(1)
        buffer.putShort(1)
        buffer.putInt(rate)
        buffer.putInt(rate * 2)
        buffer.putShort(2)
        buffer.putShort(16)
        buffer.put("data".toByteArray())
        buffer.putInt(samples.size * 2)
        for (value in samples) buffer.putShort((value.coerceIn(-1f, 1f) * 32767).roundToInt().toShort())
        return buffer.array()
    }

    /** A recording's samples and rate, from a mono, 16-bit WAV file this app wrote, or null. */
    fun unwav(bytes: ByteArray): Pair<FloatArray, Int>? {
        if (bytes.size < HEADER) return null
        val buffer = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN)
        fun tag(at: Int) = String(bytes, at, 4)
        if (tag(0) != "RIFF" || tag(8) != "WAVE" || tag(36) != "data") return null
        if (buffer.getShort(22).toInt() != 1 || buffer.getShort(34).toInt() != 16) return null
        val rate = buffer.getInt(24)
        val count = min(buffer.getInt(40), bytes.size - HEADER) shr 1
        val samples = FloatArray(count) { buffer.getShort(HEADER + it * 2) / 32767f }
        return samples to rate
    }

    /** The loudest sample, from 0 to 1. */
    fun peak(samples: FloatArray): Double = min(1.0, samples.maxOfOrNull { abs(it) }?.toDouble() ?: 0.0)

    /** The seed the web's seed gives a take that has none of its own: its id's hash. */
    fun hash(text: String): Long = text.fold(7L) { sum, letter -> (sum * 31 + letter.code) and 0xffffffffL }

    /** Seconds as the whole seconds a recording length is kept in. */
    fun seconds(count: Int, rate: Int): Double = (count.toDouble() / rate * 10).roundToLong() / 10.0
}

object Palette {
    private data class Cell(var r: Double, var g: Double, var b: Double, var count: Int)

    /** How far apart two colours must be to both be in a palette. */
    private const val APART = 48.0

    fun lightness(r: Double, g: Double, b: Double): Double = 0.2126 * r + 0.7152 * g + 0.0722 * b

    fun hex(r: Double, g: Double, b: Double): String =
        "#" + listOf(r, g, b).joinToString("") { it.roundToInt().coerceIn(0, 255).toString(16).padStart(2, '0').uppercase() }

    /**
     * The palette of ARGB pixels: up to `size` colours as hex, lightest first. Pixels that are
     * mostly clear are left out.
     */
    fun of(pixels: IntArray, size: Int = 5): List<String> {
        val cells = LinkedHashMap<Int, Cell>()
        for (pixel in pixels) {
            if ((pixel ushr 24) and 0xff < 128) continue
            val r = (pixel shr 16) and 0xff
            val g = (pixel shr 8) and 0xff
            val b = pixel and 0xff
            val key = ((r shr 4) shl 8) or ((g shr 4) shl 4) or (b shr 4)
            val cell = cells[key]
            if (cell == null) {
                cells[key] = Cell(r.toDouble(), g.toDouble(), b.toDouble(), 1)
            } else {
                cell.r += r
                cell.g += g
                cell.b += b
                cell.count += 1
            }
        }
        val ranked = cells.values.map { Cell(it.r / it.count, it.g / it.count, it.b / it.count, it.count) }.sortedByDescending { it.count }
        val chosen = mutableListOf<Cell>()
        for (cell in ranked) {
            if (chosen.size == size) break
            if (chosen.none { hypot(hypot(it.r - cell.r, it.g - cell.g), it.b - cell.b) < APART }) chosen += cell
        }
        return chosen.sortedByDescending { lightness(it.r, it.g, it.b) }.map { hex(it.r, it.g, it.b) }
    }
}
