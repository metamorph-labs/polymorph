package dev.polymorph.lint

/**
 * `PolymorphNoRawStyles`: a colour, a font or a length written in application code, and a
 * `modifier` passed to a member. A value read from the theme or a variable is not checked.
 */
class RawStylesTest : PolymorphTest() {
    private val id = "PolymorphNoRawStyles"

    fun testAColourComposeOrAndroidNamesIsRefused() {
        assertEquals(listOf("$id@13"), found(screen("""Text("Late", color = Color.Red)""")))
        assertEquals(listOf("$id@13"), found(screen("""Text("x", color = Color(0xFF2266DD))""")))
        assertEquals(listOf("$id@13"), found(screen("""val brand = Color.hsl(220f, 0.6f, 0.5f)""")))
        assertEquals(listOf("$id@13"), found(screen("""val brand = colorResource(R.color.brand)""")))
        assertEquals(
            listOf("$id@13"),
            found(screen("""val bars = android.graphics.Color.BLACK""")),
        )
    }

    fun testAColourTheThemeHoldsAndTransparentAreLawful() {
        assertEquals(
            emptyList<String>(),
            found(
                screen(
                    """
                    val theme = PM.theme
                    Text("x", color = theme.colors.textSecondary.color)
                    val scrim = Color.Transparent
                    val bars = android.graphics.Color.TRANSPARENT
                    Text("x", color = tone)
                    """,
                ),
            ),
        )
    }

    fun testAFontComposeNamesIsRefused() {
        assertEquals(listOf("$id@13"), found(screen("""Text("£118", fontSize = 28.sp)""")))
        assertEquals(listOf("$id@13"), found(screen("""Text("x", fontWeight = FontWeight.Bold)""")))
        assertEquals(listOf("$id@13"), found(screen("""Text("x", fontFamily = FontFamily.Serif)""")))
        assertEquals(
            listOf("$id@14"),
            found(screen("""val style = TextStyle(letterSpacing = theme.x)""", imports = "import androidx.compose.ui.text.TextStyle\n")),
        )
    }

    fun testALengthWrittenOutIsRefused() {
        assertEquals(listOf("$id@13"), found(screen("""Column(Modifier.padding(16.dp)) { }""")))
        assertEquals(listOf("$id@13", "$id@13"), found(screen("""Box(Modifier.size(48.dp).offset(x = -4.dp))""")))
        assertEquals(listOf("$id@13"), found(screen("""val shape = RoundedCornerShape(12.dp)""")))
        assertEquals(listOf("$id@13"), found(screen("""Column(verticalArrangement = Arrangement.spacedBy(8.dp)) { }""")))
        assertEquals(listOf("$id@13"), found(screen("""val gap = 1.5.dp""")))
    }

    fun testALengthTheThemeHoldsAndZeroAreLawful() {
        assertEquals(
            emptyList<String>(),
            found(
                screen(
                    """
                    val space = PM.theme.defaultDensity.spacing
                    Column(Modifier.padding(horizontal = space.s4).fillMaxWidth().weight(1f)) { }
                    Box(Modifier.padding(0.dp).height(barHeight.toDp()))
                    """,
                ),
            ),
        )
    }

    fun testTheMessageNamesTheFamily() {
        assertEquals(
            listOf(
                "Unexpected length `16.dp`: spacing is the theme's. Use `PMStack` or `PMInline` with `gap` and " +
                    "`p` (rung 1), or a step the theme holds, `PM.theme.defaultDensity.spacing.<step>`.",
                "Unexpected size `320.dp`: members size themselves and the archetypes set the measure. Compose " +
                    "`PMStack`, `PMGrid` or a page archetype (rung 1), or `PMBespoke` (rung 4).",
            ).map(::plain),
            messages(screen("""Box(Modifier.padding(16.dp).width(320.dp))""")),
        )
    }

    fun testAModifierPassedToAMemberIsRefused() {
        assertEquals(
            listOf("$id@13"),
            found(screen("""PMButton(label = "Book", modifier = Modifier.fillMaxWidth(), onClick = {})""")),
        )
    }

    fun testAColourInACommentOrAStringIsNotCode() {
        assertEquals(
            emptyList<String>(),
            found(screen("// A red badge would be Color.Red and 16.dp, which the pairing owns.\nText(\"Color.Red 16.dp\")")),
        )
    }
}
