package dev.polymorph.ui

import java.io.File
import kotlin.math.abs
import kotlin.math.max
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/**
 * Each chart member's model (`PM<Member>Model`, ported from the engine's
 * `<member>-chart.ts`) gives the web's: at the measured boxes the vectors in
 * `src/test/fixtures/chart-vectors.json` name, the same axes and labels, the
 * same marks in the same paints, the same annotation layer, the same summary
 * and the same twin.
 */
class ChartModelTest {
    private val models: Map<String, Any?> = run {
        @Suppress("UNCHECKED_CAST")
        val vectors = Json.parse(File(Harness.moduleRoot, "ui/src/test/fixtures/chart-vectors.json").readText()) as Map<String, Any?>
        @Suppress("UNCHECKED_CAST")
        vectors["models"] as Map<String, Any?>
    }

    private val messages = PMSpecDefault.chartMessages
    private val text = PMChartText("en-US", messages)

    @Suppress("UNCHECKED_CAST")
    private fun cases(name: String): List<Map<String, Any?>> = models[name] as List<Map<String, Any?>>

    @Test
    fun aBarChartModelIsTheEngines() {
        for (case in cases("bar")) {
            @Suppress("UNCHECKED_CAST")
            val input = case["input"] as Map<String, Any?>
            val label = input["label"] as String
            val box = box(input["box"])
            @Suppress("UNCHECKED_CAST")
            val hidden = (input["hidden"] as List<String>).toSet()
            val props = PMBarChartProps(
                annotations = annotations(input["annotations"]),
                baseline = (input["baseline"] as Map<*, *>?)?.let { PMChartBaseline(value = it["value"].d(), label = it["label"] as String?) },
                data = rows(input["data"]),
                emphasis = input["emphasis"] as String?,
                label = label,
                lines = (input["lines"] as List<*>?)?.let(::series),
                mode = (input["mode"] as String?)?.let { mode -> PMBarChartMode.entries.first { it.value == mode } },
                onSelect = if (input["selectable"] == true) ({ _ -> }) else null,
                orientation = (input["orientation"] as String?)?.let { o -> PMBarChartOrientation.entries.first { it.value == o } },
                series = series(input["series"] as List<*>),
                x = xAxis(input["x"]),
                y = yAxis(input["y"]),
            )
            val model = PMBarChartModel(props, hidden, text, messages, box)
            assertEquals(case["drawn"], model.drawn, "$label drawn")
            assertEquals(pairs(case["painted"]), model.painted.map { listOf(it.key, role(it.paint)) }, "$label painted")
            assertEquals(case["visible"], model.visible.map { it.key }, "$label visible")
            assertEquals(case["categories"], model.categories, "$label categories")
            assertEquals(case["summary"], model.summary, "$label summary")
            twin(case["twin"], model.twin, label)
            @Suppress("UNCHECKED_CAST")
            val axes = case["axes"] as Map<String, Any?>?
            if (axes == null) {
                assertTrue(model.yTicks.isEmpty() && model.xTicks.isEmpty(), "$label draws no axes")
            } else {
                ticks(axes["y"], model.yTicks, "$label y")
                ticks(axes["x"], model.xTicks, "$label x")
            }
            near(doubles(case["positions"]), model.positions.map { it ?: Double.NaN }, "$label positions")
            @Suppress("UNCHECKED_CAST")
            val plot = case["plot"] as Map<String, Any?>
            val drawn = model.plot!!
            near(plot["zero"].d(), drawn.zero, "$label zero")
            assertEquals((plot["grid"] as List<*>).size, drawn.grid.size, "$label gridlines")
            (plot["grid"] as List<*>).forEachIndexed { index, d -> rule(d as String, drawn.grid[index], "$label gridline $index") }
            rule(plot["zeroRule"] as String, drawn.zeroRule, "$label zero rule")
            val bands = plot["bands"] as List<*>
            assertEquals(bands.size, drawn.bands.size, "$label bands")
            bands.forEachIndexed { index, entry ->
                @Suppress("UNCHECKED_CAST")
                val band = entry as Map<String, Any?>
                val got = drawn.bands[index]
                rect(band["hit"], got.hit, "$label band $index hit")
                val marks = band["marks"] as List<*>
                assertEquals(marks.size, got.marks.size, "$label band $index marks")
                marks.forEachIndexed { at, mark ->
                    val (key, series, d, paint) = mark as List<*>
                    val shape = got.marks[at]
                    assertEquals(key, shape.key, "$label band $index mark $at key")
                    assertEquals(series.d().toInt(), shape.series, "$label band $index mark $at series")
                    assertEquals(paint, role(shape.paint), "$label band $index mark $at paint")
                    samePath(d as String, barPath(shape.shape), "$label band $index mark $at")
                }
            }
            val lines = plot["lines"] as List<*>
            assertEquals(lines.size, drawn.lines.size, "$label lines")
            lines.forEachIndexed { index, entry ->
                @Suppress("UNCHECKED_CAST")
                val line = entry as Map<String, Any?>
                val got = drawn.lines[index]
                assertEquals(line["key"], got.key, "$label line $index")
                assertEquals(line["series"].d().toInt(), got.series, "$label line $index series")
                assertEquals(line["paint"], role(got.paint), "$label line $index paint")
                val points = line["points"] as List<*>
                assertEquals(points.size, got.points.size, "$label line $index points")
                points.forEachIndexed { at, point ->
                    val (i, x, y) = point as List<*>
                    assertEquals(i.d().toInt(), got.points[at].index)
                    near(x.d(), got.points[at].x, "$label line $index point $at x")
                    near(y.d(), got.points[at].y, "$label line $index point $at y")
                }
            }
            layers(plot["wash"], plot["ink"], drawn.layers, label)
        }
    }

    @Test
    fun aDonutChartModelIsTheEngines() {
        for (case in cases("donut")) {
            @Suppress("UNCHECKED_CAST")
            val input = case["input"] as Map<String, Any?>
            val label = input["label"] as String
            val segments = (input["segments"] as List<*>).map { entry ->
                val spec = entry as Map<*, *>
                PMDonutSegment(
                    key = spec["key"] as String,
                    label = spec["label"] as String,
                    value = spec["value"].d(),
                    slot = spec["slot"]?.let { slot -> PMChartSlot.entries.first { it.value == slot.d().toInt() } },
                )
            }
            val props = PMDonutChartProps(
                center = (input["center"] as Map<*, *>?)?.let { PMDonutCenter(value = it["value"] as String, label = it["label"] as String?) },
                format = format(input["format"]),
                label = label,
                onSelect = if (input["selectable"] == true) ({ _ -> }) else null,
                segments = segments,
            )
            val model = PMDonutChartModel(props, text, messages, box(input["box"]))
            assertEquals(pairs(case["painted"]), model.painted.map { listOf(it.key, role(it.paint)) }, "$label painted")
            assertEquals(case["summary"], model.summary, "$label summary")
            twin(case["twin"], model.twin, label)
            near(case["total"].d(), model.total, "$label total")
            near(case["radius"].d(), model.radius, "$label radius")
            near(doubles(case["bearings"]), model.ring.map { it.midAngle }, "$label bearings")
            @Suppress("UNCHECKED_CAST")
            val plot = case["plot"] as Map<String, Any?>
            val arcs = plot["arcs"] as List<*>
            val drawn = model.plot!!
            assertEquals(arcs.size, drawn.arcs.size, "$label arcs")
            arcs.forEachIndexed { at, entry ->
                val (index, d, hit, paint) = entry as List<*>
                val arc = drawn.arcs[at]
                assertEquals(index.d().toInt(), arc.index, "$label arc $at index")
                assertEquals(paint, role(arc.paint), "$label arc $at paint")
                D3Path.samePath(d as String, arc.path, "$label arc $at")
                D3Path.samePath(hit as String, arc.hit, "$label arc $at hit")
            }
            val center = plot["center"] as Map<*, *>?
            assertEquals(center?.get("value"), drawn.center?.value, "$label centre")
            assertEquals(center?.get("label"), drawn.center?.label, "$label centre label")
            center?.let {
                near(
                    listOf(it["x"].d(), it["y"].d(), it["labelY"].d(), it["width"].d()),
                    listOf(drawn.center!!.x, drawn.center.y, drawn.center.labelY, drawn.center.width),
                    "$label centre place",
                )
            }
            (case["readouts"] as List<*>).forEachIndexed { index, entry ->
                val readout = entry as Map<*, *>
                val row = model.row(index, props.format, text)
                assertEquals(readout["rows"], listOfNotNull(row).map { listOf(it.key, it.label, it.value, role(it.paint)) }, "$label readout $index")
                assertEquals(readout["announcement"], model.announcement(index, props.format, text), "$label announcement $index")
                val tooltip = readout["tooltip"] as Map<*, *>?
                val anchor = model.anchor(index)
                if (tooltip == null) {
                    assertEquals(null, anchor, "$label anchor $index")
                } else {
                    near(listOf(tooltip["x"].d(), tooltip["y"].d()), listOf(anchor!!.x, anchor.y), "$label anchor $index")
                    assertEquals(tooltip["side"] == "start", anchor.opensStart, "$label anchor $index side")
                }
            }
        }
    }

    @Test
    fun aSparklineIsTheEnginesLine() {
        for (case in cases("sparkline")) {
            val data = (case["data"] as List<*>).map { if (it == "NaN") Double.NaN else it.d() }
            val drawing = PMSparklineGeometry.of(data)
            val d = case["d"] as String?
            if (d == null) {
                assertEquals(null, drawing, "sparkline $data draws nothing")
                continue
            }
            D3Path.samePath(d, drawing!!.path, "sparkline $data")
            val end = case["end"] as Map<*, *>?
            assertEquals(end == null, drawing.end == null, "sparkline $data end")
            end?.let { near(listOf(it["x"].d(), it["y"].d()), listOf(drawing.end!!.first, drawing.end.second), "sparkline $data end") }
        }
    }

    @Test
    fun aLineChartModelIsTheEngines() {
        for (case in cases("line")) {
            @Suppress("UNCHECKED_CAST")
            val input = case["input"] as Map<String, Any?>
            val label = input["label"] as String
            @Suppress("UNCHECKED_CAST")
            val hidden = (input["hidden"] as List<String>).toSet()
            val props = PMLineChartProps(
                annotations = annotations(input["annotations"]),
                baseline = (input["baseline"] as Map<*, *>?)?.let { PMChartBaseline(value = it["value"].d(), label = it["label"] as String?) },
                curve = (input["curve"] as String?)?.let { curve -> PMLineChartCurve.entries.first { it.value == curve } },
                data = rows(input["data"]),
                emphasis = input["emphasis"] as String?,
                label = label,
                markers = input["markers"] as Boolean?,
                onSelect = if (input["selectable"] == true) ({ _ -> }) else null,
                series = series(input["series"] as List<*>),
                variant = (input["variant"] as String?)?.let { variant -> PMLineChartVariant.entries.first { it.value == variant } },
                x = xAxis(input["x"]),
                y = yAxis(input["y"]),
            )
            val model = PMLineChartModel(props, hidden, text, PMSpecDefault.chartRangeMessages, box(input["box"]))
            assertEquals(case["kind"], model.kind.value, "$label kind")
            assertEquals(pairs(case["painted"]), model.painted.map { listOf(it.key, role(it.paint)) }, "$label painted")
            assertEquals(case["categories"], model.categories, "$label categories")
            near(doubles(case["domainValues"]), model.domainValues.map { it ?: Double.NaN }, "$label domain values")
            assertEquals(case["summary"], model.summary, "$label summary")
            twin(case["twin"], model.twin, label)
            @Suppress("UNCHECKED_CAST")
            val axes = case["axes"] as Map<String, Any?>
            ticks(axes["y"], model.yTicks, "$label y")
            ticks(axes["x"], model.xTicks, "$label x")
            near(doubles(case["positions"]), model.positions.map { it ?: Double.NaN }, "$label positions")
            @Suppress("UNCHECKED_CAST")
            val plot = case["plot"] as Map<String, Any?>
            val drawn = model.plot!!
            (plot["grid"] as List<*>).forEachIndexed { index, d -> rule(d as String, drawn.grid[index], "$label gridline $index") }
            val zero = plot["zeroRule"] as String?
            assertEquals(zero == null, drawn.zeroRule == null, "$label zero rule")
            zero?.let { rule(it, drawn.zeroRule!!, "$label zero rule") }
            val strokes = plot["strokes"] as List<*>
            assertEquals(strokes.size, drawn.strokes.size, "$label strokes")
            strokes.forEachIndexed { index, entry ->
                val stroke = entry as Map<*, *>
                val got = drawn.strokes[index]
                assertEquals(stroke["key"], got.key, "$label stroke $index")
                assertEquals(stroke["paint"], role(got.paint), "$label stroke $index paint")
                D3Path.samePath(stroke["line"] as String?, got.line, "$label stroke $index line")
                D3Path.samePath(stroke["wash"] as String?, got.wash, "$label stroke $index wash")
                val markers = stroke["markers"] as List<*>
                assertEquals(markers.size, got.markers.size, "$label stroke $index markers")
                markers.forEachIndexed { at, marker ->
                    val (i, x, y) = marker as List<*>
                    assertEquals(i.d().toInt(), got.markers[at].index)
                    near(listOf(x.d(), y.d()), listOf(got.markers[at].x, got.markers[at].y), "$label marker $at")
                }
            }
            val ends = (plot["endLabels"] as List<*>).map { it as Map<*, *> }
            assertEquals(ends.map { it["text"] }, drawn.endLabels.map { it.text }, "$label end labels")
            ends.forEachIndexed { index, end -> near(listOf(end["x"].d(), end["y"].d()), listOf(drawn.endLabels[index].x, drawn.endLabels[index].y), "$label end label $index") }
            layers(plot["wash"], plot["ink"], drawn.layers, label)
            (case["readouts"] as List<*>).forEachIndexed { index, entry ->
                val readout = entry as Map<*, *>
                assertEquals(readout["announcement"], model.announcement(index, props.y?.format, text, PMSpecDefault.chartRangeMessages.noData), "$label announcement $index")
                val tooltip = readout["tooltip"] as Map<*, *>
                val anchor = model.anchor(index)!!
                near(listOf(tooltip["x"].d(), tooltip["y"].d()), listOf(anchor.x, anchor.y), "$label anchor $index")
                assertEquals(tooltip["side"] == "start", anchor.opensStart, "$label anchor $index side")
                rule(readout["crosshair"] as String, model.crosshair(index)!!, "$label crosshair $index")
            }
            val brush = case["brush"] as List<*>?
            if (brush != null) {
                val range = PMChartRange.values(model.rows, props.x.key, model.kind, model.domainValues, model.rows.size - 1, 1)
                val got = when (range) {
                    is PMChartBrushRange.Time -> listOf(range.value.first, range.value.second)
                    is PMChartBrushRange.Linear -> listOf(range.value.first, range.value.second)
                    null -> null
                }
                assertEquals<Any?>(brush, got, "$label brush values")
            }
        }
    }

    @Test
    fun anAreaChartModelIsTheEngines() {
        for (case in cases("area")) {
            @Suppress("UNCHECKED_CAST")
            val input = case["input"] as Map<String, Any?>
            val label = input["label"] as String
            @Suppress("UNCHECKED_CAST")
            val hidden = (input["hidden"] as List<String>).toSet()
            val props = PMAreaChartProps(
                annotations = annotations(input["annotations"]),
                baseline = (input["baseline"] as Map<*, *>?)?.let { PMChartBaseline(value = it["value"].d(), label = it["label"] as String?) },
                data = rows(input["data"]),
                emphasis = input["emphasis"] as String?,
                label = label,
                onSelect = if (input["selectable"] == true) ({ _ -> }) else null,
                series = series(input["series"] as List<*>),
                variant = (input["variant"] as String?)?.let { variant -> PMAreaChartVariant.entries.first { it.value == variant } },
                x = xAxis(input["x"]),
                y = yAxis(input["y"]),
            )
            val model = PMAreaChartModel(props, hidden, text, PMSpecDefault.chartRangeMessages, box(input["box"]))
            assertEquals(case["kind"], model.kind.value, "$label kind")
            assertEquals(pairs(case["painted"]), model.painted.map { listOf(it.key, role(it.paint)) }, "$label painted")
            assertEquals(case["categories"], model.categories, "$label categories")
            assertEquals(case["summary"], model.summary, "$label summary")
            twin(case["twin"], model.twin, label)
            @Suppress("UNCHECKED_CAST")
            val axes = case["axes"] as Map<String, Any?>
            ticks(axes["y"], model.yTicks, "$label y")
            ticks(axes["x"], model.xTicks, "$label x")
            near(doubles(case["positions"]), model.positions.map { it ?: Double.NaN }, "$label positions")
            @Suppress("UNCHECKED_CAST")
            val plot = case["plot"] as Map<String, Any?>
            val drawn = model.plot!!
            (plot["grid"] as List<*>).forEachIndexed { index, d -> rule(d as String, drawn.grid[index], "$label gridline $index") }
            val bands = plot["bands"] as List<*>
            assertEquals(bands.size, drawn.bands.size, "$label bands")
            bands.forEachIndexed { index, entry ->
                val band = entry as Map<*, *>
                val got = drawn.bands[index]
                assertEquals(band["key"], got.key, "$label band $index")
                assertEquals(band["paint"], role(got.paint), "$label band $index paint")
                D3Path.samePath((band["fill"] as String).ifEmpty { null }, got.fill, "$label band $index fill")
                D3Path.samePath((band["edge"] as String).ifEmpty { null }, got.edge, "$label band $index edge")
            }
            layers(plot["wash"], plot["ink"], drawn.layers, label)
            (case["readouts"] as List<*>).forEachIndexed { index, entry ->
                val readout = entry as Map<*, *>
                assertEquals(
                    (readout["rows"] as List<*>).map { it as List<*> },
                    model.rows(props, text, index, PMSpecDefault.chartRangeMessages.noData).map { listOf(it.key, it.value) },
                    "$label readout $index",
                )
                assertEquals(readout["announcement"], model.announcement(props, text, index, PMSpecDefault.chartRangeMessages.noData), "$label announcement $index")
                rule(readout["crosshair"] as String, model.crosshair(index)!!, "$label crosshair $index")
            }
        }
    }

    /** A readout the vectors hold against the port's row, announcement, header and anchor at one position. */
    private fun readout(
        expected: Any?,
        rows: List<PMChartReadoutRow>,
        announcement: String,
        header: String?,
        anchor: PMChartAnchor?,
        label: String,
    ) {
        val want = expected as Map<*, *>
        assertEquals((want["rows"] as List<*>).map { it as List<*> }, rows.map { listOf(it.key, it.label, it.value, role(it.paint)) }, "$label rows")
        assertEquals(want["announcement"], announcement, "$label announcement")
        val tooltip = want["tooltip"] as Map<*, *>? ?: return
        assertEquals(tooltip["header"], header, "$label header")
        near(listOf(tooltip["x"].d(), tooltip["y"].d()), listOf(anchor!!.x, anchor.y), "$label anchor")
        assertEquals(tooltip["side"] == "start", anchor.opensStart, "$label side")
    }

    /** A path's commands and numbers, d3-path's rounded or the engine's raw, against the port's. */
    private fun loose(expected: String?, actual: PMChartPath?, label: String) {
        if (expected.isNullOrEmpty()) {
            assertTrue(actual == null || actual.isEmpty, "$label: expected no path")
            return
        }
        val raw = StringBuilder()
        for (op in actual!!.ops) when (op) {
            is PMChartPath.Op.Move -> raw.append("M${op.x},${op.y}")
            is PMChartPath.Op.Line -> raw.append("L${op.x},${op.y}")
            is PMChartPath.Op.Cubic -> raw.append("C${op.x1},${op.y1},${op.x2},${op.y2},${op.x},${op.y}")
            is PMChartPath.Op.Arc -> raw.append("A")
            PMChartPath.Op.Close -> raw.append("Z")
        }
        assertEquals(expected.filter { it.isLetter() }, raw.toString().filter { it.isLetter() }, "$label commands: $expected, got $raw")
        val a = numbers(expected)
        val b = numbers(raw.toString())
        assertEquals(a.size, b.size, "$label: $expected, got $raw")
        a.indices.forEach { assertTrue(abs(a[it] - b[it]) <= 2e-3 * max(1.0, abs(a[it])), "$label: $expected, got $raw") }
    }

    @Test
    fun aHistogramModelIsTheEngines() {
        for (case in cases("histogram")) {
            @Suppress("UNCHECKED_CAST")
            val input = case["input"] as Map<String, Any?>
            val label = input["label"] as String
            val x = (input["x"] as Map<*, *>?)?.let { PMHistogramXAxis(label = it["label"] as String?, format = format(it["format"])) }
            val props = PMHistogramProps(
                bins = input["bins"]?.d(),
                data = doubles(input["data"]),
                label = label,
                onSelect = if (input["selectable"] == true) ({ _ -> }) else null,
                x = x,
                y = yAxis(input["y"]),
            )
            val model = PMHistogramModel(props, text, messages, box(input["box"]))
            assertEquals((case["bins"] as List<*>).map { (it as List<*>).map { v -> v.d() } }, model.bins.map { listOf(it.from, it.to, it.count.toDouble()) }, "$label bins")
            assertEquals(case["ranges"], model.ranges, "$label ranges")
            assertEquals(case["summary"], model.summary, "$label summary")
            twin(case["twin"], model.twin, label)
            @Suppress("UNCHECKED_CAST")
            val axes = case["axes"] as Map<String, Any?>
            ticks(axes["y"], model.yTicks, "$label y")
            ticks(axes["x"], model.xTicks, "$label x")
            near(doubles(case["positions"]), model.positions, "$label positions")
            @Suppress("UNCHECKED_CAST")
            val plot = case["plot"] as Map<String, Any?>
            val drawn = model.plot!!
            near(plot["zero"].d(), drawn.zero, "$label zero")
            (plot["grid"] as List<*>).forEachIndexed { index, d -> rule(d as String, drawn.grid[index], "$label gridline $index") }
            rule(plot["zeroRule"] as String, drawn.zeroRule, "$label zero rule")
            (plot["bars"] as List<*>).forEachIndexed { index, entry ->
                val (i, hit, d) = entry as List<*>
                val bar = drawn.bars[index]
                assertEquals(i.d().toInt(), bar.index)
                rect(hit, bar.hit, "$label bar $index hit")
                if (d == null) assertEquals(null, bar.shape, "$label bar $index draws nothing") else samePath(d as String, barPath(bar.shape!!), "$label bar $index")
            }
            (case["readouts"] as List<*>).forEachIndexed { index, entry ->
                readout(entry, listOfNotNull(model.row(index, props.y?.format, text)), model.announcement(index, props.y?.format, text), model.ranges[index], model.anchor(index), "$label readout $index")
            }
        }
    }

    @Test
    fun aScatterChartModelIsTheEngines() {
        for (case in cases("scatter")) {
            @Suppress("UNCHECKED_CAST")
            val input = case["input"] as Map<String, Any?>
            val label = input["label"] as String
            @Suppress("UNCHECKED_CAST")
            val hidden = (input["hidden"] as List<String>).toSet()
            val props = PMScatterChartProps(
                annotations = annotations(input["annotations"]),
                bubble = (input["bubble"] as Map<*, *>?)?.let { PMScatterBubble(key = it["key"] as String, label = it["label"] as String?, format = format(it["format"])) },
                data = rows(input["data"]),
                label = label,
                onSelect = if (input["selectable"] == true) ({ _ -> }) else null,
                series = series(input["series"] as List<*>),
                x = xAxis(input["x"]),
                y = yAxis(input["y"]),
            )
            val model = PMScatterChartModel(props, hidden, text, messages, box(input["box"]))
            assertEquals(pairs(case["painted"]), model.painted.map { listOf(it.key, role(it.paint)) }, "$label painted")
            assertEquals(case["categories"], model.categories, "$label categories")
            assertEquals(case["summary"], model.summary, "$label summary")
            twin(case["twin"], model.twin, label)
            @Suppress("UNCHECKED_CAST")
            val axes = case["axes"] as Map<String, Any?>
            ticks(axes["y"], model.yTicks, "$label y")
            ticks(axes["x"], model.xTicks, "$label x")
            val points = case["points"] as List<*>
            assertEquals(points.size, model.points.size, "$label points")
            points.forEachIndexed { index, point ->
                val got = model.points[index]
                if (point == null) assertEquals(null, got, "$label point $index") else {
                    val p = point as Map<*, *>
                    near(listOf(p["x"].d(), p["y"].d()), listOf(got!!.first, got.second), "$label point $index")
                }
            }
            @Suppress("UNCHECKED_CAST")
            val plot = case["plot"] as Map<String, Any?>
            val drawn = model.plot!!
            (plot["grid"] as List<*>).forEachIndexed { index, d -> rule(d as String, drawn.grid[index], "$label gridline $index") }
            (plot["zero"] as List<*>).forEachIndexed { index, d -> rule(d as String, drawn.zero[index], "$label zero $index") }
            (plot["groups"] as List<*>).forEachIndexed { index, entry ->
                val group = entry as Map<*, *>
                val got = drawn.groups[index]
                assertEquals(group["paint"], role(got.paint), "$label group $index paint")
                val dots = group["dots"] as List<*>
                assertEquals(dots.size, got.dots.size, "$label group $index dots")
                dots.forEachIndexed { at, dot ->
                    val (i, cx, cy, r) = dot as List<*>
                    assertEquals(i.d().toInt(), got.dots[at].index)
                    near(listOf(cx.d(), cy.d(), r.d()), listOf(got.dots[at].x, got.dots[at].y, got.dots[at].r), "$label dot $at")
                }
            }
            layers(plot["wash"], plot["ink"], drawn.layers, label)
            val count = props.data.size
            (case["readouts"] as List<*>).forEachIndexed { flat, entry ->
                val index = flat % count
                val series = flat / count
                readout(
                    entry,
                    model.rows(props, text, index, series, messages.noData),
                    model.announcement(props, text, index, series, messages.noData),
                    model.categories[index],
                    model.anchor(index, series),
                    "$label readout $flat",
                )
            }
        }
    }

    @Test
    fun aFunnelChartModelIsTheEngines() {
        for (case in cases("funnel")) {
            @Suppress("UNCHECKED_CAST")
            val input = case["input"] as Map<String, Any?>
            val label = input["label"] as String
            val props = PMFunnelChartProps(
                format = format(input["format"]),
                label = label,
                onSelect = if (input["selectable"] == true) ({ _ -> }) else null,
                stages = (input["stages"] as List<*>).map { (it as Map<*, *>).let { s -> PMFunnelStage(key = s["key"] as String, label = s["label"] as String, value = s["value"].d()) } },
            )
            val model = PMFunnelChartModel(props, text, messages, box(input["box"]))
            assertEquals(case["paint"], role(model.paint), "$label paint")
            assertEquals(case["summary"], model.summary, "$label summary")
            twin(case["twin"], model.twin, label)
            near(doubles(case["shares"]), model.shares.map { it ?: Double.NaN }, "$label shares")
            near(doubles(case["rates"]), model.rates.map { it ?: Double.NaN }, "$label rates")
            near(doubles(case["positions"]), model.positions, "$label positions")
            near(doubles(case["ends"]), model.ends, "$label ends")
            @Suppress("UNCHECKED_CAST")
            val plot = case["plot"] as Map<String, Any?>
            val drawn = model.plot!!
            near(listOf(plot["start"].d(), plot["labelWidth"].d()), listOf(drawn.start, drawn.labelWidth), "$label label column")
            (plot["bars"] as List<*>).forEachIndexed { index, entry ->
                val (i, d, hit) = entry as List<*>
                val bar = drawn.bars[index]
                assertEquals(i.d().toInt(), bar.index)
                rect(hit, bar.hit, "$label bar $index hit")
                if ((d as String).isEmpty()) assertEquals(null, bar.shape, "$label bar $index draws nothing") else samePath(d, barPath(bar.shape!!), "$label bar $index")
            }
            for ((key, got) in listOf("labels" to drawn.labels, "values" to drawn.values, "steps" to drawn.steps)) {
                val words = (plot[key] as List<*>).map { it as Map<*, *> }
                assertEquals(words.map { it["text"] }, got.map { it.text }, "$label $key")
                words.forEachIndexed { index, w -> near(listOf(w["x"].d(), w["y"].d()), listOf(got[index].x, got[index].y), "$label $key $index") }
            }
            (case["readouts"] as List<*>).forEachIndexed { index, entry ->
                readout(entry, listOfNotNull(model.row(index, props.format, text)), model.announcement(index, props.format, text, messages), model.step(index, messages, text), model.anchor(index), "$label readout $index")
            }
        }
    }

    @Test
    fun aHeatmapModelIsTheEngines() {
        for (case in cases("heatmap")) {
            @Suppress("UNCHECKED_CAST")
            val input = case["input"] as Map<String, Any?>
            val label = input["label"] as String
            val y = input["y"] as Map<*, *>
            val value = input["value"] as Map<*, *>
            val props = PMHeatmapProps(
                data = rows(input["data"]),
                label = label,
                onSelect = if (input["selectable"] == true) ({ _ -> }) else null,
                value = PMHeatmapValue(key = value["key"] as String, format = format(value["format"])),
                x = xAxis(input["x"]),
                y = PMHeatmapYAxis(key = y["key"] as String, label = y["label"] as String?),
            )
            val grid = PMSpecDefault.chartGridMessages
            val model = PMHeatmapModel(props, text, grid, box(input["box"]))
            assertEquals(case["columns"], model.columns, "$label columns")
            assertEquals(case["rows"], model.bands, "$label rows")
            assertEquals(case["summary"], model.summary, "$label summary")
            assertEquals(case["legend"], model.legend, "$label legend")
            val scale = case["scale"] as Map<*, *>
            assertEquals(scale["variant"] == "diverging", model.signed, "$label scale")
            assertEquals(listOf(scale["min"], scale["zero"], scale["max"]), model.bounds.toList(), "$label scale bounds")
            twin(case["twin"], model.twin, label)
            @Suppress("UNCHECKED_CAST")
            val axes = case["axes"] as Map<String, Any?>
            ticks(axes["y"], model.yTicks, "$label y")
            ticks(axes["x"], model.xTicks, "$label x")
            @Suppress("UNCHECKED_CAST")
            val plot = case["plot"] as Map<String, Any?>
            val drawn = model.plot!!
            val painted = drawn.cells.filter { it.paint != null }
            val cells = plot["cells"] as List<*>
            assertEquals(cells.size, painted.size, "$label painted cells")
            cells.forEachIndexed { index, entry ->
                val e = entry as List<*>
                val cell = painted[index]
                assertEquals(listOf(e[0].d().toInt(), e[1].d().toInt()), listOf(cell.column, cell.row), "$label cell $index")
                near(listOf(e[2].d(), e[3].d(), e[4].d(), e[5].d()), listOf(cell.x, cell.y, cell.width, cell.height), "$label cell $index box")
                assertEquals(e[6], role(cell.paint!!), "$label cell $index paint")
            }
            (plot["hits"] as List<*>).forEachIndexed { index, entry ->
                val hit = drawn.hits[index]
                near((entry as List<*>).map { it.d() }, listOf(hit.x, hit.y, hit.width, hit.height), "$label hit $index")
            }
            val columns = model.columns.size
            (case["readouts"] as List<*>).forEachIndexed { flat, entry ->
                val index = flat % columns
                val series = flat / columns
                readout(
                    entry,
                    listOfNotNull(model.row(index, series, props.value.format, text, grid.noData)),
                    model.announcement(index, series, props.value.format, text, grid.noData),
                    model.columnLabels[index],
                    model.anchor(index, series),
                    "$label readout $flat",
                )
            }
        }
    }

    @Test
    fun aRadarChartModelIsTheEngines() {
        for (case in cases("radar")) {
            @Suppress("UNCHECKED_CAST")
            val input = case["input"] as Map<String, Any?>
            val label = input["label"] as String
            @Suppress("UNCHECKED_CAST")
            val hidden = (input["hidden"] as List<String>).toSet()
            val props = PMRadarChartProps(
                axes = (input["axes"] as List<*>).map { (it as Map<*, *>).let { a -> PMRadarAxis(key = a["key"] as String, label = a["label"] as String) } },
                data = rows(input["data"]),
                format = format(input["format"]),
                label = label,
                onSelect = if (input["selectable"] == true) ({ _ -> }) else null,
                series = series(input["series"] as List<*>),
            )
            val model = PMRadarChartModel(props, hidden, text, messages, box(input["box"]))
            assertEquals(pairs(case["painted"]), model.painted.map { listOf(it.key, role(it.paint)) }, "$label painted")
            assertEquals(case["summary"], model.summary, "$label summary")
            twin(case["twin"], model.twin, label)
            val positions = case["positions"] as List<*>
            assertEquals(positions.size, model.positions.size, "$label positions")
            positions.forEachIndexed { index, point ->
                val got = model.positions[index]
                if (point == null) assertEquals(null, got, "$label position $index") else {
                    val p = point as Map<*, *>
                    near(listOf(p["x"].d(), p["y"].d()), listOf(got!!.first, got.second), "$label position $index")
                }
            }
            @Suppress("UNCHECKED_CAST")
            val plot = case["plot"] as Map<String, Any?>
            val drawn = model.plot!!
            near(listOf(plot["radius"].d(), plot["top"].d()), listOf(drawn.radius, drawn.top), "$label radius and top")
            near(doubles(plot["angles"]), drawn.angles, "$label angles")
            val grid = plot["grid"] as List<*>
            assertEquals(grid.size, drawn.rings.size + drawn.spokes.size, "$label grid")
            drawn.rings.forEachIndexed { index, ring -> loose(grid[index] as String, ring, "$label ring $index") }
            drawn.spokes.forEachIndexed { index, spoke -> rule(grid[drawn.rings.size + index] as String, spoke, "$label spoke $index") }
            (plot["profiles"] as List<*>).forEachIndexed { index, entry ->
                val profile = entry as Map<*, *>
                assertEquals(profile["paint"], role(drawn.profiles[index].paint), "$label profile $index paint")
                loose(profile["d"] as String, drawn.profiles[index].path, "$label profile $index")
            }
            val labels = (plot["labels"] as List<*>).map { it as Map<*, *> }
            assertEquals(labels.map { it["text"] }, drawn.labels.map { it.text }, "$label axis names")
            labels.forEachIndexed { index, l ->
                near(listOf(l["x"].d(), l["y"].d()), listOf(drawn.labels[index].x, drawn.labels[index].y), "$label axis name $index")
                assertEquals(l["anchor"], drawn.labels[index].anchor?.let { if (it == PMChartAlign.Start) "start" else "end" } ?: "middle", "$label axis name $index anchor")
            }
            val count = props.axes.size
            (case["readouts"] as List<*>).forEachIndexed { flat, entry ->
                val index = flat % count
                val series = flat / count
                readout(
                    entry,
                    listOfNotNull(model.row(index, series, props.format, text, messages.noData)),
                    model.announcement(index, series, props.format, text, messages.noData),
                    props.axes[index].label,
                    model.anchor(index, series),
                    "$label readout $flat",
                )
            }
        }
    }

    @Test
    fun aTreemapModelIsTheEngines() {
        fun item(value: Any?): PMTreemapItem = (value as Map<*, *>).let { i ->
            PMTreemapItem(key = i["key"] as String, label = i["label"] as String, value = i["value"].d(), children = (i["children"] as List<*>?)?.map(::item))
        }
        for (case in cases("treemap")) {
            @Suppress("UNCHECKED_CAST")
            val input = case["input"] as Map<String, Any?>
            val label = input["label"] as String
            val props = PMTreemapProps(
                format = format(input["format"]),
                items = (input["items"] as List<*>).map(::item),
                label = label,
                onSelect = if (input["selectable"] == true) ({ _ -> }) else null,
            )
            val model = PMTreemapModel(props, text, messages, box(input["box"]))
            assertEquals(case["grouped"], model.grouped, "$label grouped")
            assertEquals(pairs(case["painted"]), model.painted.map { listOf(it.key, role(it.paint)) }, "$label painted")
            assertEquals(case["summary"], model.summary, "$label summary")
            twin(case["twin"], model.twin, label)
            near(case["total"].d(), model.total, "$label total")
            val leaves = (case["leaves"] as List<*>).map { it as List<*> }
            assertEquals(leaves.map { listOf(it[0], it[1], it[3], it[4]) }, model.leaves.map { listOf(it.key, it.label, it.group, role(it.fill)) }, "$label leaves")
            near(leaves.map { it[2].d() }, model.leaves.map { it.value }, "$label leaf values")
            @Suppress("UNCHECKED_CAST")
            val plot = case["plot"] as Map<String, Any?>
            val tiles = (plot["tiles"] as List<*>).map { it as Map<*, *> }
            val drawn = model.plot!!
            assertEquals(tiles.size, drawn.tiles.size, "$label tiles")
            tiles.forEachIndexed { index, tile ->
                val got = drawn.tiles[index]
                rect(tile["rect"], got.rect, "$label tile $index")
                rect(tile["paint"], got.paint, "$label tile $index paint")
                rect(tile["hit"], got.hit, "$label tile $index hit")
                assertEquals(tile["fill"], role(got.fill), "$label tile $index fill")
                val plate = tile["plate"] as Map<*, *>?
                assertEquals(plate == null, got.plate == null, "$label tile $index plate")
                plate?.let {
                    assertEquals(listOf(it["label"], it["value"]), listOf(got.plate!!.label, got.plate.value), "$label tile $index plate words")
                    near(listOf(it["x"].d(), it["y"].d(), it["width"].d()), listOf(got.plate.x, got.plate.y, got.plate.width), "$label tile $index plate place")
                }
            }
            (case["readouts"] as List<*>).forEachIndexed { index, entry ->
                readout(entry, listOfNotNull(model.row(index, props.format, text)), model.announcement(index, props.format, text), model.leaves[index].group, model.anchor(index), "$label readout $index")
            }
        }
    }

    /* Inputs ---------------------------------------------------------------- */

    private fun Any?.d(): Double = (this as Number).toDouble()

    private fun doubles(value: Any?): List<Double> = (value as List<*>).map { it?.d() ?: Double.NaN }

    private fun pairs(value: Any?): List<List<Any?>> = (value as List<*>).map { it as List<*> }

    private fun box(value: Any?): PMChartBox = (value as Map<*, *>).let { PMChartBox(it["width"].d(), it["height"].d()) }

    private fun rows(value: Any?): List<PMChartRow> = (value as List<*>).map { row ->
        (row as Map<*, *>).entries.associate { (key, cell) ->
            key as String to when (cell) {
                null -> null
                is Double -> PMChartValue.Number(cell)
                else -> PMChartValue.Text(cell.toString())
            }
        }
    }

    private fun series(value: List<*>): List<PMChartSeries> = value.map { entry ->
        val spec = entry as Map<*, *>
        PMChartSeries(
            key = spec["key"] as String,
            label = spec["label"] as String,
            slot = spec["slot"]?.let { slot -> PMChartSlot.entries.first { it.value == slot.d().toInt() } },
            tone = (spec["tone"] as String?)?.let { tone -> PMSeriesTone.entries.first { it.value == tone } },
        )
    }

    private fun format(value: Any?): PMValueFormat? = (value as Map<*, *>?)?.let { spec ->
        PMValueFormat(
            style = (spec["style"] as String?)?.let { style -> PMValueFormatStyle.entries.first { it.value == style } },
            currency = spec["currency"] as String?,
            maximumFractionDigits = spec["maximumFractionDigits"]?.d(),
            granularity = (spec["granularity"] as String?)?.let { g -> PMDateGranularity.entries.first { it.value == g } },
        )
    }

    private fun xAxis(value: Any?): PMChartXAxis = (value as Map<*, *>).let { spec ->
        PMChartXAxis(
            key = spec["key"] as String,
            scale = (spec["scale"] as String?)?.let { scale -> PMChartScaleKind.entries.first { it.value == scale } },
            label = spec["label"] as String?,
            format = format(spec["format"]),
            ticks = spec["ticks"]?.d(),
        )
    }

    private fun yAxis(value: Any?): PMChartYAxis? = (value as Map<*, *>?)?.let { spec ->
        PMChartYAxis(
            label = spec["label"] as String?,
            format = format(spec["format"]),
            ticks = spec["ticks"]?.d(),
            domain = (spec["domain"] as String?)?.let { domain -> PMChartYAxisDomain.entries.first { it.value == domain } },
        )
    }

    private fun annotations(value: Any?): List<PMChartAnnotation>? = (value as List<*>?)?.map { entry ->
        val spec = entry as Map<*, *>
        when (spec["kind"]) {
            "line" -> PMChartAnnotation.Line(PMChartLineAnnotation(value = spec["value"].d(), label = spec["label"] as String?))
            "band" -> PMChartAnnotation.Band(PMChartBandAnnotation(from = spec["from"].d(), to = spec["to"].d(), label = spec["label"] as String?))
            else -> PMChartAnnotation.Point(
                PMChartPointAnnotation(
                    x = (spec["x"] as? String)?.let { PMChartValue.Text(it) } ?: PMChartValue.Number(spec["x"].d()),
                    y = spec["y"].d(),
                    label = spec["label"] as String,
                ),
            )
        }
    }

    /* Comparisons ----------------------------------------------------------- */

    private fun near(expected: Double, actual: Double, label: String) {
        if (expected.isNaN() && actual.isNaN()) return
        assertTrue(abs(expected - actual) <= 1e-9 * max(1.0, abs(expected)), "$label: expected $expected, got $actual")
    }

    private fun near(expected: List<Double>, actual: List<Double>, label: String) {
        assertEquals(expected.size, actual.size, "$label: expected $expected, got $actual")
        expected.indices.forEach { near(expected[it], actual[it], "$label[$it]") }
    }

    /** A paint as the role it names, as the vectors write it: `chart-1`, `danger-solid`, `chart-pos-3`. */
    private fun role(paint: PMChartPaint): String = when (paint) {
        is PMChartPaint.Slot -> "chart-${paint.slot.value}"
        is PMChartPaint.Tone -> "${paint.tone.value}-solid"
        PMChartPaint.Other -> "chart-other"
        is PMChartPaint.Arm -> "chart-${if (paint.positive) "pos" else "neg"}-${paint.step}"
        PMChartPaint.Mid -> "chart-mid"
        is PMChartPaint.Sequential -> "chart-seq-${paint.step}"
        PMChartPaint.Axis -> "chart-axis"
    }

    private fun ticks(expected: Any?, actual: List<PMChartAxisTick>, label: String) {
        val want = expected as List<*>
        assertEquals(want.size, actual.size, "$label ticks: $want, got $actual")
        want.forEachIndexed { index, entry ->
            val tick = entry as Map<*, *>
            near(tick["at"].d(), actual[index].at, "$label tick $index at")
            assertEquals(tick["label"], actual[index].label, "$label tick $index label")
            assertEquals(tick["align"], actual[index].align?.let { if (it == PMChartAlign.Start) "start" else "end" }, "$label tick $index align")
        }
    }

    private fun twin(expected: Any?, actual: PMChartTwin, label: String) {
        val want = expected as Map<*, *>
        val columns = (want["columns"] as List<*>).map { it as Map<*, *> }
        assertEquals(columns.map { it["label"] }, actual.columns.map { it.label }, "$label twin columns")
        assertEquals(columns.map { it["numeric"] == true }, actual.columns.map { it.numeric }, "$label twin numeric columns")
        assertEquals(want["rows"], actual.rows, "$label twin rows")
    }

    private fun rect(expected: Any?, actual: PMChartRect, label: String) {
        val want = expected as Map<*, *>
        near(listOf(want["x"].d(), want["y"].d(), want["width"].d(), want["height"].d()), listOf(actual.x, actual.y, actual.width, actual.height), label)
    }

    private fun numbers(d: String): List<Double> = Regex("""-?\d+(?:\.\d+)?(?:e[-+]?\d+)?""").findAll(d).map { it.value.toDouble() }.toList()

    private fun samePath(expected: String, actual: String, label: String) {
        assertEquals(expected.filter { it.isLetter() }, actual.filter { it.isLetter() }, "$label commands: $expected, got $actual")
        near(numbers(expected), numbers(actual), "$label: $expected, got $actual")
    }

    private fun rule(expected: String, actual: PMChartRule, label: String) =
        samePath(expected, "M${PMChartMath.js(actual.x1)} ${PMChartMath.js(actual.y1)}L${PMChartMath.js(actual.x2)} ${PMChartMath.js(actual.y2)}", label)

    /** `barPath`'s string for a bar's shape, as the engine writes it. */
    private fun barPath(shape: PMChartBarShape): String {
        val n = PMChartMath::js
        val w = max(0.0, shape.width)
        val h = max(0.0, shape.height)
        val r = shape.drawnRadius
        val x = shape.x
        val y = shape.y
        val x1 = x + w
        val y1 = y + h
        return when (shape.end) {
            PMBarEnd.Top -> "M${n(x)} ${n(y1)}L${n(x)} ${n(y + r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + r)} ${n(y)}L${n(x1 - r)} ${n(y)}A${n(r)} ${n(r)} 0 0 1 ${n(x1)} ${n(y + r)}L${n(x1)} ${n(y1)}Z"
            PMBarEnd.Bottom -> "M${n(x)} ${n(y)}L${n(x)} ${n(y1 - r)}A${n(r)} ${n(r)} 0 0 0 ${n(x + r)} ${n(y1)}L${n(x1 - r)} ${n(y1)}A${n(r)} ${n(r)} 0 0 0 ${n(x1)} ${n(y1 - r)}L${n(x1)} ${n(y)}Z"
            PMBarEnd.Right -> "M${n(x)} ${n(y)}L${n(x1 - r)} ${n(y)}A${n(r)} ${n(r)} 0 0 1 ${n(x1)} ${n(y + r)}L${n(x1)} ${n(y1 - r)}A${n(r)} ${n(r)} 0 0 1 ${n(x1 - r)} ${n(y1)}L${n(x)} ${n(y1)}Z"
            PMBarEnd.Left -> "M${n(x1)} ${n(y)}L${n(x + r)} ${n(y)}A${n(r)} ${n(r)} 0 0 0 ${n(x)} ${n(y + r)}L${n(x)} ${n(y1 - r)}A${n(r)} ${n(r)} 0 0 0 ${n(x + r)} ${n(y1)}L${n(x1)} ${n(y1)}Z"
        }
    }

    private fun layers(wash: Any?, ink: Any?, actual: PMChartAnnotations.Layers?, label: String) {
        val washes = wash as List<*>
        assertEquals(washes.size, actual?.wash?.size ?: 0, "$label washes")
        washes.forEachIndexed { index, entry ->
            val w = entry as Map<*, *>
            val got = actual!!.wash[index]
            near(listOf(w["x"].d(), w["y"].d(), w["width"].d(), w["height"].d()), listOf(got.x, got.y, got.width, got.height), "$label wash $index")
        }
        if (ink == null) {
            assertEquals(null, actual?.ink, "$label ink")
            return
        }
        val want = ink as Map<*, *>
        val got = actual!!.ink!!
        val spans = want["spans"] as List<*>
        assertEquals(spans.size, got.spans.size, "$label spans")
        spans.forEachIndexed { index, entry ->
            val span = entry as Map<*, *>
            rule(span["from"] as String, got.spans[index].first, "$label span $index from")
            rule(span["to"] as String, got.spans[index].second, "$label span $index to")
        }
        val rules = want["rules"] as List<*>
        assertEquals(rules.size, got.rules.size, "$label rules")
        rules.forEachIndexed { index, entry -> rule((entry as Map<*, *>)["d"] as String, got.rules[index], "$label rule $index") }
        val marks = want["marks"] as List<*>
        assertEquals(marks.size, got.marks.size, "$label marks")
        marks.forEachIndexed { index, entry ->
            val mark = entry as Map<*, *>
            near(listOf(mark["cx"].d(), mark["cy"].d()), listOf(got.marks[index].first, got.marks[index].second), "$label mark $index")
        }
        val labels = (want["labels"] as List<*>).map { it as Map<*, *> }
        assertEquals(labels.map { it["text"] }, got.labels.map { it.text }, "$label labels")
        labels.forEachIndexed { index, entry ->
            near(listOf(entry["x"].d(), entry["y"].d()), listOf(got.labels[index].x, got.labels[index].y), "$label label $index")
            assertEquals(entry["anchor"], got.labels[index].anchor.value, "$label label $index anchor")
        }
        assertEquals(want["unlabelled"], got.unlabelled, "$label unlabelled")
    }
}
