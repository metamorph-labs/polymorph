package dev.polymorph.lint

/** The checks other than `PolymorphNoRawStyles`, each with lawful and unlawful code. */
class RulesTest : PolymorphTest() {
    private val material = "import androidx.compose.material3.*\n"

    // PolymorphNoRawInteractive

    fun testAMaterialControlAMemberDrawsIsRefused() {
        assertEquals(
            listOf("PolymorphNoRawInteractive@14"),
            found(screen("""Button(onClick = { book() }) { Text("Book") }""", imports = material)),
        )
        assertEquals(
            listOf("PolymorphNoRawInteractive@14"),
            found(
                screen(
                    """OutlinedTextField(value = name, onValueChange = { name = it })""",
                    imports = "import androidx.compose.material3.OutlinedTextField\n",
                ),
            ),
        )
        assertEquals(
            listOf("PolymorphNoRawInteractive@14"),
            found(screen("""Switch(checked = on, onCheckedChange = { on = it })""", imports = material)),
        )
        assertEquals(
            listOf(
                "Unexpected `Checkbox`. Use `PMCheckbox` (rung 1): it carries the control's states, its touch " +
                    "area and what TalkBack reads.",
            ).map(::plain),
            messages(screen("""Checkbox(checked = on, onCheckedChange = null)""", imports = material)),
        )
    }

    fun testTheNavigationBarIsTheApps() {
        assertEquals(
            emptyList<String>(),
            found(
                screen(
                    """
                    NavigationBar {
                        NavigationBarItem(selected = true, onClick = {}, icon = { PMIcon(name = PMIconRole.Search) }, label = { Text(words.explore) })
                    }
                    Scaffold(topBar = { TopAppBar(title = { Text(title) }) }) { }
                    """,
                    imports = material,
                ),
            ),
        )
    }

    fun testAnAppsOwnButtonIsNotMaterials() {
        assertEquals(emptyList<String>(), found(screen("""Button(label = "x")""")))
        assertEquals(
            emptyList<String>(),
            found(
                kotlin(
                    "src/main/kotlin/test/Parts.kt",
                    "package test\nimport androidx.compose.material3.*\n@Composable fun Switch(on: Boolean) {}\n" +
                        "@Composable fun Row() { Switch(on = true) }\n",
                ),
            ),
        )
    }

    fun testAGestureIsRefused() {
        assertEquals(
            listOf("PolymorphNoRawInteractive@13"),
            found(screen("""PMCard(title = stay.name) { PMImage(src = stay.picture) }; Box(Modifier.clickable { open() })""")),
        )
        assertEquals(
            listOf("PolymorphNoRawInteractive@13"),
            found(screen("""Box(Modifier.pointerInput(Unit) { detectTapGestures { } })""")),
        )
    }

    fun testAPreviewIsNotTheApp() {
        assertEquals(
            emptyList<String>(),
            found(
                kotlin(
                    "src/main/kotlin/test/Previews.kt",
                    "package test\nimport androidx.compose.material3.*\n" +
                        "@Preview @Composable fun Late() { Button(onClick = {}) { Text(\"x\", color = Color.Red, fontSize = 20.sp) } }\n",
                ),
            ),
        )
    }

    // PolymorphNoExternalIcons

    fun testAGlyphFromComposesIconLibraryIsRefusedWithItsRole() {
        assertEquals(
            listOf(
                "Unexpected glyph `Icons.Outlined.Delete`. A glyph is `PMIcon` with a role: `Delete` is " +
                    "`PMIconRole.Delete` (rung 1).",
            ).map(::plain),
            messages(screen("""val glyph = Icons.Outlined.Delete""")),
        )
        assertEquals(
            listOf("PolymorphNoExternalIcons@14", "PolymorphNoExternalIcons@14"),
            found(screen("""Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = null)""", imports = material)),
        )
        assertEquals(
            listOf("PolymorphNoExternalIcons@10"),
            found(screen("""val glyph = FeatherIcons.Trash""", imports = "import compose.icons.FeatherIcons\n")),
        )
    }

    fun testAGlyphNamedByItsRoleIsLawful() {
        assertEquals(emptyList<String>(), found(screen("""PMIcon(name = PMIconRole.Delete)""")))
    }

    /** A brand's set at the app's root replaces roles' drawings: the members still draw by role. */
    fun testABrandSetOfTheAppsOwnDrawingsIsLawful() {
        assertEquals(
            emptyList<String>(),
            found(
                screen(
                    """
                    ProvidePMBrandIcons(
                        mapOf(
                            PMIconRole.Delete to painterResource(R.drawable.brand_trash),
                            PMIconRole.Rating to painterResource(R.drawable.brand_star),
                        ),
                        filled = mapOf(PMIconRole.Rating to painterResource(R.drawable.brand_star_fill)),
                    ) { App() }
                    """,
                    imports = "import androidx.compose.ui.res.painterResource\n",
                ),
            ),
        )
    }

    // PolymorphNoExternalMotion and PolymorphNoExternalDataviz

    fun testComposesAnimationAndAChartLibraryAreRefused() {
        assertEquals(
            listOf("PolymorphNoExternalMotion@10"),
            found(screen("""AnimatedVisibility(open) { }""", imports = "import androidx.compose.animation.AnimatedVisibility\n")),
        )
        assertEquals(
            listOf("PolymorphNoExternalMotion@10"),
            found(screen("""val alpha by animateFloatAsState(1f)""", imports = "import androidx.compose.animation.core.*\n")),
        )
        assertEquals(
            listOf("PolymorphNoExternalDataviz@10"),
            found(
                screen(
                    """CartesianChartHost(chart, model)""",
                    imports = "import com.patrykandpatrick.vico.compose.cartesian.CartesianChartHost\n",
                ),
            ),
        )
    }

    fun testAFileThatDeclaresAZoneMayImportALibrary() {
        assertEquals(
            emptyList<String>(),
            found(
                screen(
                    """PMBespoke(reason = "A chart no chart member draws.") { CartesianChartHost(chart, model) }""",
                    imports = "import com.patrykandpatrick.vico.compose.cartesian.CartesianChartHost\n",
                ),
            ),
        )
    }

    // The zone

    fun testAZoneLiftsTheRulesForWhatItHolds() {
        assertEquals(
            listOf("PolymorphNoRawStyles@20"),
            found(
                screen(
                    """
                    PMBespoke(
                        reason = "The tab bar: AppShell is a drawer on a phone and has no bottom bar.",
                    ) {
                        NavigationBar(containerColor = Color.White) { Box(Modifier.padding(8.dp).clickable { }) }
                        Button(onClick = {}) { Icon(Icons.Outlined.Search, null) }
                    }
                    Text("Outside", modifier = Modifier.padding(12.dp))
                    """,
                    imports = material,
                ),
            ),
        )
    }

    fun testAZoneIsDeclaredWithItsReason() {
        assertEquals(
            listOf("Declared exception, rung 4: Bespoke. A drawn map: the app uses no network."),
            findings(
                run(
                    screen("""PMBespoke(reason = "A drawn map: " + "the app uses no network.") { }"""),
                    issues = listOf(Rules.declaredException.issue),
                ),
            ).map { it.message },
        )
        assertEquals(
            listOf("Declared exception, rung 2: DensityScope. compact"),
            findings(
                run(
                    screen("""PMDensityScope(value = PMDensityScopeValue.Compact) { }"""),
                    issues = listOf(Rules.declaredException.issue),
                ),
            ).map { it.message },
        )
    }

    // PolymorphOneOpener

    fun testTwoOpenersOnOnePageAreRefused() {
        assertEquals(
            listOf("PolymorphOneOpener@14"),
            found(screen("PMHero(title = \"Plan the trip\")\nPMPageHeader(title = \"Trips\")")),
        )
        assertEquals(
            listOf("PolymorphOneOpener@14"),
            found(screen("PMPageHeader(title = \"Trips\")\nPMBespoke(reason = \"A campaign.\") { PMHero(title = \"Trips\") }")),
        )
        assertEquals(emptyList<String>(), found(screen("PMPageHeader(title = \"Trips\")")))
    }

    // PolymorphTrailingIcon

    fun testATrailingIconThatDoesNotPointOnwardIsAWarning() {
        val result = findings(run(screen("""PMButton(label = "Delete", trailingIcon = PMIconRole.Delete)""")))
        assertEquals(listOf("PolymorphTrailingIcon"), result.map { it.id })
        assertEquals(listOf("Warning"), result.map { it.severity })
        assertEquals(
            plain(
                "Unexpected trailing icon \"delete\" on `PMButton`: an icon leads its label. Use `icon` (rung 1). " +
                    "Only collapse, down, expand, forward, next and open-external follow it.",
            ),
            result.single().message,
        )
        assertEquals(emptyList<String>(), found(screen("""PMButton(label = "Open", trailingIcon = PMIconRole.OpenExternal)""")))
    }

    // PolymorphNoUndeclaredExceptions

    fun testNothingTurnsARuleOff() {
        // Lint refuses the annotation itself, as `LintError`, because the issue declares no name
        // that suppresses it; the check's own report names the lawful route.
        assertEquals(
            listOf("LintError@13", "PolymorphNoRawStyles@14", "PolymorphNoUndeclaredExceptions@13"),
            found(screen("@Suppress(\"PolymorphNoRawStyles\")\nval late = Color.Red")).sorted(),
        )
        assertEquals(
            listOf("PolymorphNoRawStyles@14", "PolymorphNoUndeclaredExceptions@13"),
            found(screen("//noinspection PolymorphNoRawStyles\nval late = Color.Red")).filter { !it.startsWith("LintError") }.sorted(),
        )
        assertEquals(
            emptyList<String>(),
            found(screen("// Polymorph's members draw these; nothing here is disabled.\nval x = 1")),
        )
    }

    fun testEveryMessageCarriesItsAnswerInUnder200Characters() {
        val all = messages(
            screen(
                """
                Text("x", color = Color.Red, fontWeight = FontWeight.Bold, fontSize = 20.sp)
                Box(Modifier.padding(16.dp).size(48.dp).border(1.dp, Color(0xFF000000)).clip(RoundedCornerShape(8.dp)).shadow(4.dp).clickable { })
                Button(onClick = {}) { Icon(Icons.Outlined.Delete, null) }
                PMButton(label = "x", trailingIcon = PMIconRole.Delete, modifier = Modifier)
                PMPageHeader(title = "x"); PMHero(title = "x")
                @Suppress("PolymorphNoRawStyles") val y = 1
                """,
                imports = material + "import androidx.compose.animation.*\nimport com.github.mikephil.charting.charts.BarChart\nimport compose.icons.FeatherIcons\n",
            ),
        )
        assertTrue(all.size > 15)
        for (message in all) {
            assertTrue(message, message.length < 200)
            assertTrue(message, message.contains("(rung "))
        }
    }
}
