// The numbers the simulation draws. Each is a function of a text key, so the
// same service at the same moment reads the same on every screen and after a
// relaunch, and nothing has to be stored. The arithmetic is 32-bit, as the web
// app's is, so a key draws the same number on both.

package dev.polymorph.examples.nightjar

import kotlin.math.floor

object Random {
    private const val TWO_32 = 4_294_967_296.0

    /** A 32-bit hash of a text (FNV-1a), with a final mix, as an unsigned number. */
    fun hash(text: String): Long {
        var value = 0x811c9dc5.toInt()
        for (char in text) {
            value = value xor char.code
            value *= 0x01000193
        }
        // The final mix spreads keys that differ only in their last characters.
        value = value xor (value ushr 16)
        value *= 0x85ebca6b.toInt()
        value = value xor (value ushr 13)
        return value.toLong() and 0xffffffffL
    }

    /** A number from 0 up to 1 for a key. */
    fun unit(key: String): Double = hash(key) / TWO_32

    /** A whole number from `min` to `max`, both included, for a key. */
    fun between(key: String, min: Int, max: Int): Int = min + floor(unit(key) * (max - min + 1)).toInt()

    /** One of `items` for a key. */
    fun <T> pick(key: String, items: List<T>): T = items[floor(unit(key) * items.size).toInt()]

    /** A stream of numbers from 0 up to 1 that a seed fixes (mulberry32). */
    fun stream(seed: String): () -> Double {
        var state = hash(seed).toInt()
        return {
            state += 0x6d2b79f5
            var value = (state xor (state ushr 15)) * (1 or state)
            value = (value + (value xor (value ushr 7)) * (61 or value)) xor value
            ((value xor (value ushr 14)).toLong() and 0xffffffffL) / TWO_32
        }
    }

    /**
     * Noise that moves smoothly: the value at `t` lies between the values the two nearest
     * periods drew, so a line through it has no steps. From -1 to 1.
     */
    fun drift(key: String, t: Long, periodMs: Long): Double {
        val at = t.toDouble() / periodMs
        val whole = floor(at).toLong()
        val part = at - whole
        val eased = part * part * (3 - 2 * part)
        val from = unit("$key:$whole") * 2 - 1
        val to = unit("$key:${whole + 1}") * 2 - 1
        return from + (to - from) * eased
    }

    private const val ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789"

    /** A token of `length` characters for a key, in an alphabet with no look-alikes. */
    fun token(key: String, length: Int): String {
        val next = stream(key)
        return buildString { repeat(length) { append(ALPHABET[floor(next() * ALPHABET.length).toInt()]) } }
    }

    /** A token's secret and the start of it that is safe to show. */
    fun secretFor(key: String): Pair<String, String> {
        val body = token(key, 36)
        return "nj_${body.take(6)}" to "nj_$body"
    }
}
