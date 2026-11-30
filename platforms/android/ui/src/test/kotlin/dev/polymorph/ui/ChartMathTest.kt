package dev.polymorph.ui

import java.io.File
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.sin
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import kotlin.test.fail

/**
 * The port of the chart engine (`PolymorphUIChartMath.kt`) gives the web's
 * numbers: every vector in `src/test/fixtures/chart-vectors.json`, which
 * `node packages/native/bin/chart-vectors.js` writes from the engine and
 * `packages/native/src/chart-vectors.test.ts` holds to it. A scale's domain
 * and ticks, a band's places, a stack's layers, a sample's bins, a heatmap's
 * steps, a line's and an area's path, a ring's arcs, an axis's anchored
 * labels, and the words a locale prints for a number and `en-US` for a date.
 */
class ChartMathTest {
    private val vectors: Map<String, Any?> = run {
        val file = File(Harness.moduleRoot, "ui/src/test/fixtures/chart-vectors.json")
        @Suppress("UNCHECKED_CAST")
        Json.parse(file.readText()) as Map<String, Any?>
    }

    private val text = PMChartText("en-US", PMSpecDefault.chartMessages)

    @Suppress("UNCHECKED_CAST")
    private fun cases(name: String): List<Map<String, Any?>> = vectors[name] as List<Map<String, Any?>>

    private fun Any?.d(): Double = when (this) {
        is Double -> this
        "NaN" -> Double.NaN
        "Infinity" -> Double.POSITIVE_INFINITY
        "-Infinity" -> Double.NEGATIVE_INFINITY
        else -> error("not a number: $this")
    }

    @Suppress("UNCHECKED_CAST")
    private fun Any?.list(): List<Any?> = this as List<Any?>
    private fun Any?.doubles(): List<Double> = list().map { it.d() }
    private fun Any?.pair(): Pair<Double, Double> = doubles().let { it[0] to it[1] }

    private fun near(expected: Double, actual: Double, label: String, tolerance: Double = 1e-9) {
        if (expected.isNaN() && actual.isNaN()) return
        val scale = max(1.0, abs(expected))
        assertTrue(abs(expected - actual) <= tolerance * scale, "$label: expected $expected, got $actual")
    }

    private fun near(expected: List<Double>, actual: List<Double>, label: String, tolerance: Double = 1e-9) {
        assertEquals(expected.size, actual.size, "$label: expected $expected, got $actual")
        expected.indices.forEach { near(expected[it], actual[it], "$label[$it]", tolerance) }
    }

    @Test
    fun aLinearScaleNicesAndTicksAsD3Does() {
        for (case in cases("ticks")) {
            val label = "ticks ${case["start"]}–${case["stop"]} by ${case["count"]}"
            val scale = PMChartScales.continuous(false, case["start"].d() to case["stop"].d(), 0.0 to 1.0, case["count"].d())
            near(case["ticks"].doubles(), scale.ticks, label)
            near(case["nice"].doubles(), listOf(scale.domain.first, scale.domain.second), "$label nice")
        }
        for (case in cases("linear")) {
            val label = "linear ${case["domain"]} over ${case["range"]}"
            val scale = PMChartScales.continuous(false, case["domain"].pair(), case["range"].pair(), case["count"].d())
            near(case["nice"].doubles(), listOf(scale.domain.first, scale.domain.second), "$label nice")
            near(case["ticks"].doubles(), scale.ticks, "$label ticks")
            near(case["step"].d(), scale.step, "$label step")
            for (sample in case["at"].list()) {
                val (value, px) = sample.pair()
                near(px, scale.at(value), "$label at $value")
            }
            for (sample in case["invert"].list()) {
                val (px, value) = sample.pair()
                near(value, scale.invert(px), "$label invert $px")
            }
        }
    }

    @Test
    fun aTimeScaleNicesAndTicksOnTheCalendarAsD3Does() {
        for (case in cases("time")) {
            val label = "time ${case["domain"]}"
            val scale = PMChartScales.continuous(true, case["domain"].pair(), 0.0 to case["width"].d(), case["count"].d())
            near(case["nice"].doubles(), listOf(scale.domain.first, scale.domain.second), "$label nice")
            near(case["ticks"].doubles(), scale.ticks, "$label ticks")
            near(case["step"].d(), scale.step, "$label step")
            for (sample in case["at"].list()) {
                val (time, px) = sample.pair()
                near(px, scale.at(time), "$label at $time")
            }
        }
    }

    @Test
    fun aValueDomainAnchorsWidensAndFits() {
        for (case in cases("valueDomain")) {
            val domain = PMChartScales.valueDomain(case["values"].doubles(), zero = case["mode"] == "zero")
            near(case["domain"].doubles(), listOf(domain.first, domain.second), "valueDomain ${case["values"]} ${case["mode"]}")
        }
    }

    @Test
    fun aBandScalePlacesItsBandsAndFindsTheOneUnderAPosition() {
        for (case in cases("band")) {
            @Suppress("UNCHECKED_CAST")
            val domain = case["domain"] as List<String>
            val scale = PMBandScale(domain, case["width"].d())
            val label = "band $domain in ${case["width"]}"
            near(case["bandwidth"].d(), scale.bandwidth, "$label bandwidth")
            near(case["starts"].doubles(), domain.map { scale.start(it)!! }, "$label starts")
            for (sample in case["at"].list()) {
                val pair = sample.list()
                assertEquals(pair[1], scale.at(pair[0].d()), "$label at ${pair[0]}")
            }
        }
        for (case in cases("thin")) {
            val count = case["count"].d().toInt()
            val kept = PMChartScales.thin(List(count) { it.toDouble() }, case["max"].d().toInt())
            near(case["kept"].doubles(), kept, "thin $count to ${case["max"]}")
        }
    }

    @Test
    fun aStackLayersAsD3sOffsetsDo() {
        for (case in cases("stack")) {
            @Suppress("UNCHECKED_CAST")
            val keys = case["keys"] as List<String>
            val rows = case["rows"].list().map(::row)
            val mode = when (case["mode"]) {
                "percent" -> PMChartSeriesMath.StackMode.Percent
                "diverging" -> PMChartSeriesMath.StackMode.Diverging
                else -> PMChartSeriesMath.StackMode.Stacked
            }
            val layers = PMChartSeriesMath.stack(rows, keys, mode)
            val expected = case["layers"].list()
            assertEquals(expected.size, layers.size, "stack ${case["mode"]} layers")
            expected.forEachIndexed { s, layer ->
                layer.list().forEachIndexed { r, segment ->
                    val (from, to, present) = segment.list()
                    val got = layers[s][r]
                    val label = "stack ${case["mode"]} ${keys[s]} row $r"
                    near(from.d(), got.from, "$label from")
                    near(to.d(), got.to, "$label to")
                    assertEquals(present, got.present, "$label present")
                }
            }
        }
    }

    @Test
    fun aSampleBinsAsD3sBinDoes() {
        for (case in cases("bins")) {
            val bins = PMChartScales.binSample(case["sample"].doubles(), case["bins"]?.d())
            val expected = case["result"].list()
            val label = "bins ${case["sample"]} target ${case["bins"]}"
            assertEquals(expected.size, bins.size, "$label count: $bins")
            expected.forEachIndexed { index, entry ->
                val (from, to, count) = entry.doubles()
                near(from, bins[index].from, "$label[$index] from")
                near(to, bins[index].to, "$label[$index] to")
                assertEquals(count.toInt(), bins[index].count, "$label[$index] count")
            }
        }
        for (case in cases("binOf")) {
            assertEquals(
                case["bin"].d().toInt(),
                PMChartScales.binOf(case["value"].d(), case["extent"].pair(), case["count"].d().toInt()),
                "binOf $case",
            )
        }
        for (case in cases("signedBinOf")) {
            assertEquals(case["arm"].d().toInt(), PMChartScales.signedBinOf(case["value"].d(), case["amplitude"].d()), "signedBinOf $case")
        }
        for (case in cases("sqrt")) {
            val radius = PMChartScales.sqrtRadius(case["extent"].pair(), case["range"].pair())
            for (sample in case["values"].list()) {
                val (value, r) = sample.pair()
                near(r, radius(value), "sqrt ${case["extent"]} at $value")
            }
        }
    }

    @Test
    fun aLineAndAnAreaTraceD3sCurves() {
        for (case in cases("paths")) {
            val points = case["points"].list().map { point -> point?.pair() }
            val curve = when (case["curve"]) {
                "linear" -> PMChartCurve.Linear
                "step" -> PMChartCurve.Step
                else -> PMChartCurve.Monotone
            }
            val path = if (case["kind"] == "area") {
                PMChartPaths.area(points, case["baseline"].d(), curve)
            } else {
                PMChartPaths.line(points, curve)
            }
            D3Path.samePath(case["d"] as String?, path, "${case["kind"]} ${case["curve"]} ${case["points"]}")
        }
    }

    @Test
    fun aRingsArcsAreD3sArcs() {
        for (case in cases("arcs")) {
            val shares = case["shares"].doubles()
            val arcs = PMChartPaths.ring(
                shares.mapIndexed { index, share -> PMChartPaths.ArcSegment(index.toString(), share) },
                outerRadius = case["outer"].d(),
                thickness = case["thickness"].d(),
                gap = case["gap"].d(),
                cornerRadius = case["corner"].d(),
                minHit = case["minHit"].d(),
            )
            case["arcs"].list().forEachIndexed { index, arc ->
                @Suppress("UNCHECKED_CAST")
                val expected = arc as Map<String, Any?>
                val label = "ring $shares arc $index"
                near(expected["mid"].d(), arcs[index].midAngle, "$label mid")
                D3Path.samePath((expected["d"] as String).ifEmpty { null }, arcs[index].path, "$label d")
                D3Path.samePath((expected["hit"] as String).ifEmpty { null }, arcs[index].hit, "$label hit")
            }
        }
    }

    @Test
    fun anAxisAnchorsTheLabelsThatWouldLeaveThePlot() {
        for (case in cases("anchors")) {
            val ticks = case["ticks"].list().map { tick ->
                @Suppress("UNCHECKED_CAST")
                val entry = tick as Map<String, Any?>
                PMChartAxisTick(entry["key"] as String, entry["at"].d(), entry["label"] as String)
            }
            val anchored = PMChartCartesian.anchorAtEnds(
                ticks, case["length"].d(), PMChartGeometry.ESTIMATED_TEXT, case["gap"]?.d(), case["keep"] == true,
            )
            val expected = case["result"].list().map { tick ->
                @Suppress("UNCHECKED_CAST")
                val entry = tick as Map<String, Any?>
                Triple(entry["key"], entry["label"], entry["align"])
            }
            val got = anchored.map { tick ->
                Triple(tick.key, tick.label, tick.align?.let { if (it == PMChartAlign.Start) "start" else "end" })
            }
            assertEquals(expected, got, "anchors ${case["ticks"]}")
        }
    }

    @Test
    fun numbersAndDatesPrintAsIntlPrintsThem() {
        for (case in cases("numbers")) {
            @Suppress("UNCHECKED_CAST")
            val format = (case["format"] as Map<String, Any?>?)?.let { spec ->
                PMValueFormat(
                    style = (spec["style"] as String?)?.let { style -> PMValueFormatStyle.entries.first { it.value == style } },
                    currency = spec["currency"] as String?,
                    currencyDisplay = (spec["currencyDisplay"] as String?)?.let { display ->
                        PMValueFormatCurrencyDisplay.entries.first { it.value == display }
                    },
                    maximumFractionDigits = spec["maximumFractionDigits"]?.d(),
                )
            }
            val locale = case["locale"] as String
            val written = PMChartText(locale, PMSpecDefault.chartMessages).number(case["value"].d(), format)
            assertEquals(case["text"], written, "number ${case["value"]} as ${case["format"]} in $locale")
        }
        for (case in cases("dates")) {
            val granularity = PMDateGranularity.entries.first { it.value == case["granularity"] }
            assertEquals(
                case["text"],
                text.value(PMChartValue.Text(case["iso"] as String), PMValueFormat(style = PMValueFormatStyle.Date, granularity = granularity)),
                "date ${case["iso"]} at ${case["granularity"]}",
            )
        }
    }

    /** A row from its JSON: text, a number or a gap. */
    private fun row(value: Any?): PMChartRow {
        @Suppress("UNCHECKED_CAST")
        val fields = value as Map<String, Any?>
        return fields.mapValues { (_, cell) ->
            when (cell) {
                null -> null
                is Double -> PMChartValue.Number(cell)
                else -> PMChartValue.Text(cell.toString())
            }
        }
    }
}

/** Paths as d3-path writes them, to three decimals: what d3-shape's generators write for the same commands. */
internal object D3Path {
    /** A path's commands as d3-path writes them, to three decimals, compared with the engine's. */
    fun samePath(expected: String?, path: PMChartPath?, label: String) {
        if (expected == null) {
            assertTrue(path == null || path.isEmpty, "$label: expected no path, got ${path?.ops}")
            return
        }
        val want = commands(expected)
        val got = commands(d3Path(path ?: fail("$label: expected $expected, got no path")))
        assertEquals(want.map { it.first }, got.map { it.first }, "$label: commands of $expected")
        want.indices.forEach { index ->
            val (a, b) = want[index].second to got[index].second
            assertEquals(a.size, b.size, "$label command $index of $expected, got ${d3Path(path)}")
            a.indices.forEach { at ->
                assertTrue(abs(a[at] - b[at]) <= PATH_TOLERANCE * max(1.0, abs(a[at])), "$label command $index of $expected, got ${d3Path(path)}")
            }
        }
    }

    private fun commands(d: String): List<Pair<Char, List<Double>>> =
        Regex("""([MLCAZ])([^MLCAZ]*)""").findAll(d).map { match ->
            match.groupValues[1][0] to match.groupValues[2].split(',').filter { it.isNotBlank() }.map { it.trim().toDouble() }
        }.toList()

    /** d3-path's `Path` with three digits: what d3-shape's generators write for the same commands. */
    private fun d3Path(path: PMChartPath): String {
        val out = StringBuilder()
        var x0: Double? = null
        var y0: Double? = null
        var x1: Double? = null
        var y1: Double? = null
        fun n(v: Double) = PMChartMath.js(PMChartMath.jsRound(v * DIGITS) / DIGITS)
        for (op in path.ops) when (op) {
            is PMChartPath.Op.Move -> {
                x0 = op.x; x1 = op.x; y0 = op.y; y1 = op.y
                out.append("M${n(op.x)},${n(op.y)}")
            }
            is PMChartPath.Op.Line -> {
                x1 = op.x; y1 = op.y
                out.append("L${n(op.x)},${n(op.y)}")
            }
            is PMChartPath.Op.Cubic -> {
                x1 = op.x; y1 = op.y
                out.append("C${n(op.x1)},${n(op.y1)},${n(op.x2)},${n(op.y2)},${n(op.x)},${n(op.y)}")
            }
            is PMChartPath.Op.Arc -> {
                val dx = op.r * cos(op.a0)
                val dy = op.r * sin(op.a0)
                val sx = op.cx + dx
                val sy = op.cy + dy
                val cw = if (op.ccw) 0 else 1
                var da = if (op.ccw) op.a0 - op.a1 else op.a1 - op.a0
                val lastX = x1
                val lastY = y1
                if (lastX == null || lastY == null) {
                    out.append("M${n(sx)},${n(sy)}")
                } else if (abs(lastX - sx) > ARC_EPSILON || abs(lastY - sy) > ARC_EPSILON) {
                    out.append("L${n(sx)},${n(sy)}")
                }
                if (op.r == 0.0) continue
                if (da < 0) da = da % TAU + TAU
                if (da > TAU - ARC_EPSILON) {
                    out.append("A${n(op.r)},${n(op.r)},0,1,$cw,${n(op.cx - dx)},${n(op.cy - dy)}")
                    out.append("A${n(op.r)},${n(op.r)},0,1,$cw,${n(sx)},${n(sy)}")
                    x1 = sx; y1 = sy
                } else if (da > ARC_EPSILON) {
                    val ex = op.cx + op.r * cos(op.a1)
                    val ey = op.cy + op.r * sin(op.a1)
                    out.append("A${n(op.r)},${n(op.r)},0,${if (da >= Math.PI) 1 else 0},$cw,${n(ex)},${n(ey)}")
                    x1 = ex; y1 = ey
                }
            }
            PMChartPath.Op.Close -> if (x1 != null) {
                x1 = x0; y1 = y0
                out.append("Z")
            }
        }
        return out.toString()
    }

    private const val DIGITS = 1000.0
    private const val PATH_TOLERANCE = 2e-3
    private const val ARC_EPSILON = 1e-6
    private const val TAU = Math.PI * 2
}

/** A JSON reader for the vectors: objects as maps in their order, arrays as lists, numbers as doubles. */
internal object Json {
    fun parse(text: String): Any? {
        val reader = Reader(text)
        val value = reader.value()
        reader.space()
        require(reader.at == text.length) { "trailing text at ${reader.at}" }
        return value
    }

    private class Reader(val text: String) {
        var at = 0

        fun space() {
            while (at < text.length && text[at].isWhitespace()) at++
        }

        fun value(): Any? {
            space()
            return when (val c = text[at]) {
                '{' -> obj()
                '[' -> arr()
                '"' -> str()
                't' -> literal("true", true)
                'f' -> literal("false", false)
                'n' -> literal("null", null)
                else -> if (c == '-' || c.isDigit()) num() else error("unexpected '$c' at $at")
            }
        }

        private fun literal(word: String, value: Any?): Any? {
            require(text.startsWith(word, at)) { "expected $word at $at" }
            at += word.length
            return value
        }

        private fun num(): Double {
            val start = at
            while (at < text.length && (text[at].isDigit() || text[at] in "+-.eE")) at++
            return text.substring(start, at).toDouble()
        }

        private fun str(): String {
            val out = StringBuilder()
            at++
            while (text[at] != '"') {
                if (text[at] == '\\') {
                    at++
                    when (val e = text[at]) {
                        'n' -> out.append('\n')
                        't' -> out.append('\t')
                        'u' -> {
                            out.append(text.substring(at + 1, at + 5).toInt(16).toChar())
                            at += 4
                        }
                        else -> out.append(e)
                    }
                } else {
                    out.append(text[at])
                }
                at++
            }
            at++
            return out.toString()
        }

        private fun arr(): List<Any?> {
            val out = mutableListOf<Any?>()
            at++
            space()
            if (text[at] == ']') {
                at++
                return out
            }
            while (true) {
                out += value()
                space()
                if (text[at++] == ']') return out
            }
        }

        private fun obj(): Map<String, Any?> {
            val out = linkedMapOf<String, Any?>()
            at++
            space()
            if (text[at] == '}') {
                at++
                return out
            }
            while (true) {
                space()
                val key = str()
                space()
                at++
                out[key] = value()
                space()
                if (text[at++] == '}') return out
            }
        }
    }
}
