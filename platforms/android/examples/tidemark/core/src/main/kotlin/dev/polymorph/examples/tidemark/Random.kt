// The numbers the seeded data draws. A seed fixes the whole stream, so the same seed day gives the
// same accounts and events on every load. The arithmetic is the web's, in 32-bit integers, so the
// stream is the web's draw for draw.

package dev.polymorph.examples.tidemark

import kotlin.math.floor

/** A 32-bit hash of a text (FNV-1a, with a final mix), as an unsigned value in an Int's bits. */
fun hash(text: String): Int {
    var value = 0x811c9dc5.toInt()
    for (char in text) {
        value = value xor char.code
        value *= 0x01000193
    }
    value = value xor (value ushr 16)
    value *= 0x85ebca6b.toInt()
    value = value xor (value ushr 13)
    return value
}

/** A stream of numbers that a seed fixes (mulberry32). */
class Random(seed: String) {
    private var state = hash(seed)

    /** A number from 0 up to 1. */
    fun next(): Double {
        state += 0x6d2b79f5
        var value = (state xor (state ushr 15)) * (1 or state)
        value = (value + (value xor (value ushr 7)) * (61 or value)) xor value
        return ((value xor (value ushr 14)).toLong() and 0xffffffffL).toDouble() / 4294967296.0
    }

    /** A whole number from `min` to `max`, both included. */
    fun between(min: Int, max: Int): Int = min + floor(next() * (max - min + 1)).toInt()

    /** True with the given probability. */
    fun chance(probability: Double): Boolean = next() < probability

    /** The index of one weight, drawn in proportion to the weights. */
    fun weighted(weights: DoubleArray): Int {
        var total = 0.0
        for (weight in weights) total += weight
        var at = next() * total
        for (index in weights.indices) {
            at -= weights[index]
            if (at < 0) return index
        }
        return weights.size - 1
    }

    /** A whole number near `mean`, never below zero. */
    fun around(mean: Double): Int {
        // The whole part of the mean, and one more with the chance its fraction gives, spread by a
        // second draw so that two days with the same mean differ.
        val spread = mean * (0.7 + next() * 0.6)
        val whole = floor(spread)
        return whole.toInt() + if (next() < spread - whole) 1 else 0
    }
}
