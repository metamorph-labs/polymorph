// Fern's library. `scriptFor` reads what a person asked, picks the turn that fits
// by its words, and writes that turn as timed events from the project's playbook
// and sources. It calls nothing: every answer is made of text that is already in
// the workspace. The turns and their words are the web app's
// (`apps/research/src/logic/engine/library.ts`), written for a phone.

package dev.polymorph.examples.understory

import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

enum class Intent(val value: String) {
    Answers("answers"),
    Change("change"),
    Attachment("attachment"),
    Mentioned("mentioned"),
    Send("send"),
    Fetch("fetch"),
    Screen("screen"),
    Chart("chart"),
    Table("table"),
    Code("code"),
    Brief("brief"),
    Summary("summary"),
    Help("help"),
    Search("search"),
}

/** Everything a turn is written from. */
data class Ask(
    val prompt: String,
    val project: Project,
    /** The project's sources. */
    val sources: List<Source>,
    val playbook: Playbook?,
    val preferences: Preferences,
    /** What the person attached to the prompt. */
    val attachments: List<Attachment> = emptyList(),
    /** The artifact a change is asked of: the one open beside the conversation. */
    val open: Artifact? = null,
    /** The prompt came from the artifact's own field, so it is a change whatever its words. */
    val change: Boolean = false,
    /** The sources the prompt names. */
    val mentioned: List<String> = emptyList(),
    /** How many answers this prompt has had before. A later one is worded differently. */
    val attempt: Int = 0,
)

object Library {
    private fun rx(pattern: String) = Regex(pattern, RegexOption.IGNORE_CASE)

    private val CHANGE_VERB = rx("""^(please\s+)?(make|add|remove|drop|change|switch|rewrite|shorten|tighten|trim|sort|order|rank|rename|turn|convert|draw|cut)\b""")
    private val ANSWERS = rx("""^Form answers\b""")
    private val SEND = rx("""\b(send|email|e-mail|post|share)\b.*\b(summary|update|digest|team|council|committee|leads|them|it)\b""")
    private val FETCH = rx("""(https?://|\bwww\.)|\b(fetch|browse|online|internet|the web|latest news|look up|google)\b""")
    private val SCREEN = rx("""\b(form|survey|screen|prototype|mock-?up|questionnaire|screener|checklist)\b""")
    private val CHART = rx("""\b(chart|plot|graph|visuali[sz]e|funnel chart)\b""")
    private val TABLE = rx("""\b(table|compare|comparison|side by side|versus|vs\.?)\b""")
    private val CODE = rx("""\b(code|script|python|sql|query|function|program)\b""")
    private val BRIEF = rx("""\b(draft|write|brief|memo|report|plan|one-pager|document)\b""")
    private val SUMMARY = rx("""\b(summari[sz]e|summary|overview|key (points|findings)|takeaways?|main (points|findings)|tl;?dr|what do the sources say|what did we (learn|find)|drop off|which liner)\b""")
    private val HELP = rx("""^(hi|hello|hey|thanks|thank you|help)\b|\b(what can you do|who are you|are you (real|an ai|a model|a bot)|how do you work)\b""")

    /** The turn a prompt asks for. The first rule that fits wins, so the order is the precedence. */
    fun intentOf(ask: Ask): Intent {
        val prompt = ask.prompt.trim()
        return when {
            ANSWERS.containsMatchIn(prompt) -> Intent.Answers
            ask.open != null && (ask.change || CHANGE_VERB.containsMatchIn(prompt)) -> Intent.Change
            ask.attachments.any { it.sourceId != null } -> Intent.Attachment
            ask.attachments.isNotEmpty() && prompt.isEmpty() -> Intent.Attachment
            SEND.containsMatchIn(prompt) -> Intent.Send
            FETCH.containsMatchIn(prompt) -> Intent.Fetch
            SCREEN.containsMatchIn(prompt) -> Intent.Screen
            CHART.containsMatchIn(prompt) -> Intent.Chart
            TABLE.containsMatchIn(prompt) -> Intent.Table
            CODE.containsMatchIn(prompt) -> Intent.Code
            BRIEF.containsMatchIn(prompt) -> Intent.Brief
            ask.mentioned.isNotEmpty() -> Intent.Mentioned
            SUMMARY.containsMatchIn(prompt) -> Intent.Summary
            HELP.containsMatchIn(prompt) -> Intent.Help
            else -> Intent.Search
        }
    }

    /* Writing a script ------------------------------------------------------- */

    private object Pace {
        const val THOUGHT = 18L
        const val WORD = 26L
        const val PIECE = 16L
        const val BEAT = 260L
        const val TOOL = 820L
    }

    private class Writer {
        val steps = mutableListOf<Timed>()

        fun at(wait: Long, event: TurnEvent) {
            steps += Timed(wait, event)
        }

        fun reason(text: String, seconds: Int) {
            TextKit.tokens(text).forEachIndexed { index, token -> at(if (index == 0) 320 else Pace.THOUGHT, TurnEvent.Reasoning(token)) }
            at(180, TurnEvent.Reasoned(seconds))
        }

        fun say(text: String) {
            TextKit.tokens(text).forEachIndexed { index, token -> at(if (index == 0) Pace.BEAT else Pace.WORD, TurnEvent.Text(token)) }
        }

        fun tool(
            id: String,
            name: String,
            summary: String,
            icon: String,
            input: JsonElement?,
            duration: String,
            output: String? = null,
            status: ToolStatus = ToolStatus.Done,
            message: String? = null,
        ) {
            at(Pace.BEAT, TurnEvent.Tool(id, name, summary, icon, input))
            at(Pace.TOOL, TurnEvent.Tooled(id, status, output, duration, message))
        }

        fun artifact(open: TurnEvent.OpenArtifact, text: String, pieces: List<String>? = null) {
            at(Pace.BEAT, open)
            val parts = pieces ?: TextKit.tokens(text)
            for (piece in parts) at(if (pieces == null) Pace.PIECE else Pace.BEAT / 2, TurnEvent.ArtifactText(piece))
            at(120, TurnEvent.ArtifactDone)
        }
    }

    private fun done(write: Writer, intent: Intent, after: Map<Decision, List<Timed>>? = null): Script {
        if (after == null) write.at(140, TurnEvent.Done)
        return Script(intent, write.steps.toList(), after)
    }

    /* The reply's voice ------------------------------------------------------- */

    private val OPENERS = mapOf(
        Tone.Plain to listOf("", "", ""),
        Tone.Warm to listOf("Happy to. ", "Good question. ", "Here is another way to put it. "),
        Tone.Formal to listOf("", "Further to your question: ", "Restated: "),
    )

    private val CLOSERS = mapOf(
        Tone.Plain to "",
        Tone.Warm to "\n\nTell me if you want me to go deeper on any of it.",
        Tone.Formal to "\n\nPlease say if further detail is required.",
    )

    private fun opener(ask: Ask): String = OPENERS.getValue(ask.preferences.tone)[minOf(ask.attempt, 2)]

    private fun closer(ask: Ask): String = CLOSERS.getValue(ask.preferences.tone)

    private val LIST_START = Regex("""(?m)^[-\d]""")

    /** A reply in the person's chosen tone and length. `more` is what a thorough reply adds. */
    private fun voiced(ask: Ask, text: String, more: String? = null): String {
        var body = text
        when (ask.preferences.length) {
            Length.Brief -> {
                val first = text.split("\n\n").first()
                body = TextKit.sentences(first).take(2).joinToString(" ")
                // A list has no sentences to cut. Its first lines are kept.
                if (LIST_START.containsMatchIn(first) && first.contains('\n')) body = first.split("\n").take(4).joinToString("\n")
            }
            Length.Thorough -> if (more != null) body = "$text\n\n$more"
            Length.Standard -> Unit
        }
        return opener(ask) + body + closer(ask)
    }

    private fun reasoning(ask: Ask, intent: Intent, thought: String): String {
        val instructions = ask.preferences.instructions.trim()
        val note = if (instructions.isEmpty()) "" else " The workspace's instructions say: \"${TextKit.clip(instructions, 140)}\" I will keep to them."
        val again = if (ask.attempt > 0) " This is another answer to the same prompt, so I will word it differently." else ""
        return "$thought$note$again This is the scripted \"${intent.value}\" turn: no model is called."
    }

    private fun more(playbook: Playbook?): String? =
        playbook?.let { "**What I would check next**\n\n" + it.brief.questions.joinToString("\n") { line -> "- $line" } }

    /* Sources as a reply reads them ------------------------------------------- */

    private fun Ask.sourceOf(id: String) = sources.firstOrNull { it.id == id }

    private fun readTool(write: Writer, ask: Ask, id: String, cite: Cite) {
        val source = ask.sourceOf(cite.sourceId) ?: return
        write.tool(
            id = id,
            name = "read_source",
            summary = source.title,
            icon = "document",
            input = buildJsonObject {
                put("source", source.id)
                put("paragraph", cite.paragraph + 1)
            },
            output = source.paragraphs.getOrElse(cite.paragraph) { "" },
            duration = "0.4s",
        )
    }

    private fun searchTool(write: Writer, ask: Ask, id: String, query: String, hits: List<Cite>) {
        write.tool(
            id = id,
            name = "search_sources",
            summary = TextKit.clip(query, 60),
            icon = "search",
            input = buildJsonObject {
                put("query", query)
                put("project", ask.project.name)
                put("sources", ask.sources.size)
            },
            output = if (hits.isEmpty()) {
                "No passage matched."
            } else {
                hits.mapIndexed { index, hit -> "${index + 1}. ${ask.sourceOf(hit.sourceId)?.title ?: hit.sourceId}, paragraph ${hit.paragraph + 1}" }.joinToString("\n")
            },
            duration = "0.6s",
        )
    }

    /* The turns ---------------------------------------------------------------- */

    private fun noSources(ask: Ask, intent: Intent): Script {
        val write = Writer()
        write.reason(reasoning(ask, intent, "\"${ask.project.name}\" has no sources, so there is nothing to read."), 1)
        write.say(
            "This project has no sources yet, so I have nothing to read. Add a file to the project's sources, or attach one to your next message, and ask again. I only work from what is in the library: I follow a script and no model is called.",
        )
        return done(write, intent)
    }

    private fun summary(ask: Ask, playbook: Playbook): Script {
        val write = Writer()
        val count = when (ask.preferences.length) {
            Length.Brief -> 3
            Length.Thorough -> 5
            Length.Standard -> 4
        }
        val points = playbook.summary.points
        // A later answer leads with a different point.
        val shift = ask.attempt % 2
        val rotated = points.drop(shift) + points.take(shift)
        val chosen = rotated.take(count)
        val cites = chosen.map { it.cite }
        write.reason(
            reasoning(
                ask,
                Intent.Summary,
                "The question is about what the sources say as a whole. I should search them, read the passages that carry numbers, and lead with the point most sources agree on.",
            ),
            4,
        )
        write.at(Pace.BEAT, TurnEvent.Plan(listOf("search" to "Search the project's sources", "read" to "Read the strongest passages", "write" to "Write the answer with its citations")))
        write.at(120, TurnEvent.Step("search", StepStatus.Running))
        searchTool(write, ask, "t1", ask.prompt, cites)
        write.at(80, TurnEvent.Step("search", StepStatus.Done, "${cites.size} passages in ${cites.map { it.sourceId }.toSet().size} sources"))
        write.at(120, TurnEvent.Step("read", StepStatus.Running))
        cites.take(2).forEachIndexed { index, cite -> readTool(write, ask, "t${index + 2}", cite) }
        write.at(80, TurnEvent.Step("read", StepStatus.Done))
        write.at(120, TurnEvent.Step("write", StepStatus.Running))
        write.at(60, TurnEvent.Sources(cites))
        val list = chosen.mapIndexed { index, point -> "- **${point.label}** ${point.text} [${index + 1}]" }.joinToString("\n")
        val body = "${playbook.summary.lead}\n\n$list" + if (ask.preferences.length == Length.Brief) "" else "\n\n${playbook.summary.close}"
        val thorough = if (ask.preferences.length == Length.Thorough) "\n\n${more(playbook) ?: ""}" else ""
        write.say(opener(ask) + body + thorough + closer(ask))
        write.at(80, TurnEvent.Step("write", StepStatus.Done))
        return done(write, Intent.Summary)
    }

    private data class Made(
        val title: String,
        val kind: ArtifactKind,
        val meta: ArtifactMeta? = null,
        val text: String,
        val pieces: List<String>? = null,
        val cites: List<Cite>,
        val reply: String,
        val thought: String,
        val outline: List<String>,
    )

    private fun make(ask: Ask, intent: Intent, made: Made): Script {
        val write = Writer()
        write.reason(reasoning(ask, intent, made.thought), 5)
        write.at(Pace.BEAT, TurnEvent.Plan(made.outline.mapIndexed { index, title -> "s$index" to title }))
        write.at(120, TurnEvent.Step("s0", StepStatus.Running))
        made.cites.take(2).forEachIndexed { index, cite -> readTool(write, ask, "t${index + 1}", cite) }
        val read = made.cites.map { it.sourceId }.toSet().size
        write.at(
            if (made.cites.isEmpty()) 500 else 80,
            TurnEvent.Step("s0", StepStatus.Done, if (read == 0) null else "$read ${if (read == 1) "source" else "sources"} read"),
        )
        write.at(120, TurnEvent.Step("s1", StepStatus.Running))
        write.artifact(TurnEvent.OpenArtifact(title = made.title, kind = made.kind, meta = made.meta, note = "First version"), made.text, made.pieces)
        write.at(80, TurnEvent.Step("s1", StepStatus.Done))
        if (made.outline.size > 2) write.at(120, TurnEvent.Step("s2", StepStatus.Running))
        write.at(60, TurnEvent.Sources(made.cites))
        write.say(voiced(ask, made.reply, more(ask.playbook)))
        if (made.outline.size > 2) write.at(80, TurnEvent.Step("s2", StepStatus.Done))
        return done(write, intent)
    }

    private fun firstSentence(source: Source?, index: Int): String =
        TextKit.sentences(source?.paragraphs?.getOrNull(index) ?: "").firstOrNull() ?: ""

    /** A document, a table, a chart, a script and a form for a project that has no playbook. */
    fun improvised(project: Project, sources: List<Source>): Playbook {
        val cites = sources.take(4).map { Cite(it.id, 0) }
        val marks = cites.indices.joinToString("") { "[${it + 1}]" }
        val words = { source: Source -> TextKit.wordCount(source.paragraphs.joinToString(" ")).toString() }
        val spec = """
            |{
            |  "spec": "polymorph-screen/1",
            |  "name": "SourceIntake",
            |  "purpose": "Records a source someone wants added to the project.",
            |  "inputs": [
            |    {
            |      "name": "onSubmit",
            |      "type": "() => void"
            |    }
            |  ],
            |  "root": {
            |    "component": "Card",
            |    "props": {
            |      "title": "Suggest a source"
            |    },
            |    "children": [
            |      {
            |        "component": "Stack",
            |        "props": {
            |          "gap": 4
            |        },
            |        "children": [
            |          {
            |            "component": "FormField",
            |            "props": {
            |              "label": "Title"
            |            },
            |            "children": [
            |              {
            |                "component": "Input",
            |                "props": {
            |                  "name": "title"
            |                }
            |              }
            |            ]
            |          },
            |          {
            |            "component": "FormField",
            |            "props": {
            |              "label": "Why it matters"
            |            },
            |            "children": [
            |              {
            |                "component": "Textarea",
            |                "props": {
            |                  "name": "why",
            |                  "rows": 3
            |                }
            |              }
            |            ]
            |          },
            |          {
            |            "component": "Button",
            |            "props": {
            |              "label": "Suggest it",
            |              "icon": "confirm",
            |              "onClick": {
            |                "${'$'}": "onSubmit"
            |              }
            |            }
            |          }
            |        ]
            |      }
            |    ]
            |  }
            |}
            |
        """.trimMargin()
        val count = if (sources.size == 1) "one source" else "${sources.size} sources"
        return Playbook(
            projectId = project.id,
            prompts = emptyList(),
            summary = SummaryPlay(
                lead = "Here is what the $count in \"${project.name}\" open with.",
                points = sources.take(5).map { Point("${it.title}.", firstSentence(it, 0), Cite(it.id, 0)) },
                close = "I have no prepared reading of this project, so this is the first line of each source and not a judgement.",
            ),
            brief = BriefPlay(
                title = "Notes on ${project.name}",
                cites = cites,
                reply = "I wrote a set of notes from the project's sources and opened it in the conversation $marks. It has a section for each source with its opening lines. I have no prepared reading of this project, so the notes are an outline to edit and not an argument.",
                questions = listOf("Which of these sources would you trust most, and why?", "What is missing from the library?", "Who is the reader of these notes?"),
                markdown = "# Notes on ${project.name}\n\n${project.summary}\n\n" + sources.take(6).joinToString("\n\n") { source ->
                    "## ${source.title}\n\n" + listOf(firstSentence(source, 0), firstSentence(source, 1)).filter { it.isNotEmpty() }.joinToString(" ")
                } + "\n",
            ),
            table = TablePlay(
                title = "Sources in ${project.name}",
                columns = listOf("Source", "Kind", "Author", "Paragraphs", "Words"),
                rows = sources.map { listOf(it.title, it.kind.value, it.author, it.paragraphs.size.toString(), words(it)) },
                cites = cites,
                reply = "The table lists every source in the project with its size $marks. Ask me to sort it by words to see where most of the reading is.",
            ),
            chart = ChartPlay(
                title = "Words per source in ${project.name}",
                form = "bar",
                unit = "words",
                columns = listOf("Source", "Words"),
                rows = sources.map { listOf(TextKit.clip(it.title, 24), words(it)) },
                table = "library",
                query = "SELECT title, word_count\nFROM library\nWHERE project = '${project.id}'\nORDER BY added_at;",
                cites = cites,
                reply = "The chart shows how long each source is $marks. It is the only number I can count in a project I have no prepared reading of.",
            ),
            code = CodePlay(
                title = "word_counts.py",
                language = "python",
                reply = "Here is a short script that counts the words in each text file in a folder. It reads local files and prints a table.",
                text = "import pathlib\nimport sys\n\n\ndef count_words(path):\n    return len(path.read_text(encoding=\"utf-8\").split())\n\n\ndef main(folder):\n    for path in sorted(pathlib.Path(folder).glob(\"*.txt\")):\n        print(f\"{count_words(path):>8}  {path.name}\")\n\n\nif __name__ == \"__main__\":\n    main(sys.argv[1] if len(sys.argv) > 1 else \".\")\n",
                test = "\n\ndef test_count_words(tmp_path):\n    file = tmp_path / \"a.txt\"\n    file.write_text(\"one two three\")\n    assert count_words(file) == 3\n",
            ),
            screen = ScreenPlay(
                title = "Source intake form",
                reply = "I drew a short form for logging a new source. It is live: fill it in and press the button, and the values come back here.",
                spec = spec,
            ),
            send = SendPlay(
                to = "team@understory.example",
                subject = "${project.name}: where we are",
                body = "The project has ${sources.size} sources so far. ${firstSentence(sources.firstOrNull(), 0)}",
            ),
        )
    }

    private fun chart(ask: Ask, playbook: Playbook): Script {
        val write = Writer()
        val held = playbook.chart
        write.reason(
            reasoning(
                ask,
                Intent.Chart,
                "A chart needs numbers by category, and the notes on the data describe a file I can query. Running a query is an action, so I should show it and ask first.",
            ),
            4,
        )
        write.say("To draw this I need to run one query against `${held.table}`. It only reads. Here it is before I run it.")
        write.at(Pace.BEAT, TurnEvent.Tool("t1", "run_query", held.table, "terminal", JsonPrimitive(held.query), approval = true))
        write.at(
            200,
            TurnEvent.Approval(
                id = "a1",
                title = "Run this query on ${held.table}?",
                description = "Fern will run one read-only query against the file in this project's library. Nothing is written, and nothing leaves this phone.",
                detail = held.query,
                tone = "neutral",
                approveLabel = "Run the query",
                denyLabel = "Don't run it",
            ),
        )
        val sheet = TextKit.writeSheet(held.columns, held.rows)
        val yes = Writer()
        yes.at(120, TurnEvent.Tooled("t1", ToolStatus.Running))
        yes.at(1400, TurnEvent.Tooled("t1", ToolStatus.Done, output = sheet, duration = "1.4s"))
        yes.artifact(
            TurnEvent.OpenArtifact(title = held.title, kind = ArtifactKind.Chart, meta = ArtifactMeta(form = held.form, unit = held.unit), note = "First version"),
            "",
            TextKit.lines(sheet),
        )
        yes.at(60, TurnEvent.Sources(held.cites))
        yes.say(voiced(ask, held.reply, more(ask.playbook)))
        yes.at(140, TurnEvent.Done)

        val no = Writer()
        no.at(120, TurnEvent.Tooled("t1", ToolStatus.Denied, message = "You chose not to run this query."))
        no.at(60, TurnEvent.Sources(held.cites.take(1)))
        no.say(
            "I did not run the query, so there is no chart. The notes on the data already give the headline numbers [1], and I can answer from those. If you change your mind, ask for the chart again and I will show you the query once more.",
        )
        no.at(140, TurnEvent.Done)
        return done(write, Intent.Chart, mapOf(Decision.Approved to yes.steps.toList(), Decision.Denied to no.steps.toList()))
    }

    private fun send(ask: Ask, playbook: Playbook): Script {
        val write = Writer()
        val (to, subject, body) = playbook.send
        write.reason(
            reasoning(
                ask,
                Intent.Send,
                "Sending anything on the person's behalf needs their yes. I should write the message, show exactly who gets it and what it says, and wait.",
            ),
            3,
        )
        write.say("Here is the summary I would send. It goes nowhere until you allow it.\n\n> **$subject**\n>\n> $body")
        write.at(
            Pace.BEAT,
            TurnEvent.Tool(
                "t1",
                "send_summary",
                to,
                "mail",
                buildJsonObject {
                    put("to", to)
                    put("subject", subject)
                },
                approval = true,
            ),
        )
        write.at(
            200,
            TurnEvent.Approval(
                id = "a1",
                title = "Send this summary?",
                description = "One message goes to the address below, from your account. This demo has no mail server: allowing it records the summary as sent and sends nothing.",
                detail = "To: $to\nSubject: $subject\n\n$body",
                tone = "warning",
                approveLabel = "Send it",
                denyLabel = "Don't send",
            ),
        )
        val yes = Writer()
        yes.at(120, TurnEvent.Tooled("t1", ToolStatus.Running))
        yes.at(1100, TurnEvent.Tooled("t1", ToolStatus.Done, output = "Recorded as sent to $to.\nNothing left this phone.", duration = "1.1s"))
        yes.say("Done. The summary is recorded as sent to $to. The record stays on this turn, with what was sent and when.")
        yes.at(140, TurnEvent.Done)

        val no = Writer()
        no.at(120, TurnEvent.Tooled("t1", ToolStatus.Denied, message = "You chose not to send it."))
        no.say("Not sent. The draft stays above if you want to copy it, and you can ask me to change the wording and try again.")
        no.at(140, TurnEvent.Done)
        return done(write, Intent.Send, mapOf(Decision.Approved to yes.steps.toList(), Decision.Denied to no.steps.toList()))
    }

    /** What Fern can change in each kind of artifact, in words. */
    val KNOWN = mapOf(
        ArtifactKind.Document to "shorten it, add a summary, add open questions or add next steps",
        ArtifactKind.Code to "add a test or add a header",
        ArtifactKind.Table to "sort it by a column or add a total row",
        ArtifactKind.Chart to "switch between bars and lines, sort it or add a total",
        ArtifactKind.Screen to "add a notes field, a consent checkbox, a rating or a field for who filled it in",
    )

    private fun change(ask: Ask, artifact: Artifact): Script {
        val write = Writer()
        val from = artifact.latest
        val revision = from?.let { Revise.revise(artifact, it, ask.prompt, ask.playbook) }
        write.reason(
            reasoning(
                ask,
                Intent.Change,
                "The request is a change to \"${artifact.title}\", which is open beside the conversation. I should write a new version and leave the old ones as they are.",
            ),
            2,
        )
        if (from == null || revision == null) {
            write.say("I do not know a change that would alter \"${artifact.title}\" from here. I follow a script, and for this kind of artifact I can ${KNOWN.getValue(artifact.kind)}.")
            return done(write, Intent.Change)
        }
        val text = revision.text
        write.artifact(
            TurnEvent.OpenArtifact(artifact.id, artifact.title, artifact.kind, revision.meta, revision.note),
            text,
            when (artifact.kind) {
                ArtifactKind.Table, ArtifactKind.Chart -> TextKit.lines(text)
                ArtifactKind.Screen -> TextKit.chunks(text, 48)
                else -> null
            },
        )
        write.say(
            voiced(ask, "Version ${from.number + 1} of \"${artifact.title}\" is ready. ${revision.note}. The earlier versions are still there, and Compare shows what changed."),
        )
        return done(write, Intent.Change)
    }

    private fun attachment(ask: Ask): Script {
        val write = Writer()
        val read = ask.attachments.filter { it.sourceId != null }
        val unread = ask.attachments.filter { it.sourceId == null }
        write.reason(
            reasoning(
                ask,
                Intent.Attachment,
                "The person attached ${if (ask.attachments.size == 1) "a file" else "${ask.attachments.size} files"}. I should read what can be read and say plainly what cannot.",
            ),
            2,
        )
        val cites = mutableListOf<Cite>()
        read.forEachIndexed { index, file ->
            val source = ask.sourceOf(file.sourceId ?: "") ?: return@forEachIndexed
            cites += Cite(source.id, 0)
            write.tool(
                id = "t${index + 1}",
                name = "read_attachment",
                summary = file.name,
                icon = "attach",
                input = buildJsonObject {
                    put("file", file.name)
                    put("bytes", file.size)
                },
                output = TextKit.clip(source.paragraphs.firstOrNull() ?: "", 320),
                duration = "0.3s",
            )
        }
        val told = mutableListOf<String>()
        read.forEachIndexed { index, file ->
            val source = ask.sourceOf(file.sourceId ?: "") ?: return@forEachIndexed
            val all = source.paragraphs.joinToString(" ")
            val count = source.paragraphs.size
            told += "I read **${file.name}**: ${TextKit.wordCount(all)} words in $count ${if (count == 1) "paragraph" else "paragraphs"}. It opens: \"${TextKit.clip(firstSentence(source, 0), 160)}\" [${index + 1}]"
        }
        if (read.isNotEmpty()) {
            told += "${if (read.size == 1) "It is" else "They are"} in this project's library now, so I can cite ${if (read.size == 1) "it" else "them"} in later answers."
        }
        for (file in unread) told += "I could not read **${file.name}**. This demo reads text files on this phone and nothing else."
        // A question beside the files is answered from the files first.
        val asked = ask.prompt.trim()
        if (asked.isNotEmpty() && read.isNotEmpty()) {
            val mine = ask.sources.filter { source -> read.any { it.sourceId == source.id } }
            // A file's first paragraph is quoted above already, so it is not quoted again as an answer.
            val hits = Search.passages(mine, asked, 3).filter { it.paragraph != 0 }.take(2)
            hits.forEach { hit ->
                cites += hit.cite
                told += "On your question: \"${TextKit.clip(ask.sourceOf(hit.sourceId)?.paragraphs?.getOrNull(hit.paragraph) ?: "", 220)}\" [${cites.size}]"
            }
            if (hits.isEmpty()) told += "I searched the ${if (read.size == 1) "file" else "files"} for your question and found no passage that matches its words."
        }
        write.at(60, TurnEvent.Sources(cites.toList()))
        write.say(told.joinToString("\n\n"))
        return done(write, Intent.Attachment)
    }

    private fun search(ask: Ask, intent: Intent, within: List<Source>): Script {
        val write = Writer()
        val length = ask.preferences.length
        val wanted = when (length) {
            Length.Brief -> 2
            Length.Thorough -> 4
            Length.Standard -> 3
        }
        val found = Search.passages(within, ask.prompt, wanted + ask.attempt)
        val hits = if (found.size > wanted) found.drop(ask.attempt).take(wanted) else found
        write.reason(
            reasoning(ask, intent, "I have no prepared answer for this, so I should search the project's sources for passages that share its words and quote what I find."),
            3,
        )
        searchTool(write, ask, "t1", ask.prompt, hits.map { it.cite })
        if (hits.isEmpty()) {
            val count = if (within.size == 1) "the one source" else "the ${within.size} sources"
            write.say(
                "I could not find that in $count of \"${ask.project.name}\". I follow a script and search only what is in the library, so I cannot answer from general knowledge.\n\nHere is what I can do in this project:\n\n- summarise what the sources say\n- draft a brief or a memo\n- compare options in a table\n- chart the data, after asking to run a query\n- write a script\n- draw a form as a live screen\n\nTry one of those, or add a source that covers your question.",
            )
            return done(write, intent)
        }
        readTool(write, ask, "t2", hits.first().cite)
        write.at(60, TurnEvent.Sources(hits.map { it.cite }))
        val quoted = hits.mapIndexed { index, hit ->
            val source = ask.sourceOf(hit.sourceId)
            val paragraph = source?.paragraphs?.getOrNull(hit.paragraph) ?: ""
            val said = if (length == Length.Thorough) paragraph else TextKit.sentences(paragraph).take(2).joinToString(" ")
            "- **${source?.title ?: "A source"}:** $said [${index + 1}]"
        }.joinToString("\n")
        val tail = if (length == Length.Brief) "" else "\n\nThese are the passages that share the most words with your question. I searched and quoted: I did not weigh them against each other."
        write.say("${opener(ask)}Here is what the project's sources say about that.\n\n$quoted$tail${closer(ask)}")
        return done(write, intent)
    }

    private fun fetchTurn(ask: Ask): Script {
        val write = Writer()
        val url = Regex("""https?://\S+""").find(ask.prompt)?.value ?: "the open web"
        write.reason(reasoning(ask, Intent.Fetch, "This asks for something outside the library. I can try the fetch tool, but this workspace has no network."), 2)
        write.tool(
            id = "t1",
            name = "fetch_url",
            summary = TextKit.clip(url, 60),
            icon = "network",
            input = buildJsonObject { put("url", url) },
            status = ToolStatus.Error,
            duration = "0.2s",
            message = "No network. This workspace reads only what is in its library.",
        )
        val hits = Search.passages(ask.sources, ask.prompt, 2)
        if (hits.isNotEmpty()) {
            write.at(60, TurnEvent.Sources(hits.map { it.cite }))
            val lines = hits.mapIndexed { index, hit ->
                "- " + TextKit.sentences(ask.sourceOf(hit.sourceId)?.paragraphs?.getOrNull(hit.paragraph) ?: "").take(2).joinToString(" ") + " [${index + 1}]"
            }.joinToString("\n")
            write.say(
                "I could not fetch that. Nothing in Understory leaves this phone, so there is no web to read.\n\nThe library does have something close:\n\n$lines\n\nIf you have the page as a text file, attach it and I will read it here.",
            )
        } else {
            write.say("I could not fetch that. Nothing in Understory leaves this phone, so there is no web to read. If you have the page as a text file, attach it and I will read it here.")
        }
        return done(write, Intent.Fetch)
    }

    private fun help(ask: Ask): Script {
        val write = Writer()
        write.reason(reasoning(ask, Intent.Help, "The person is asking what I am. I should be plain about it."), 1)
        write.say(
            "I am Fern, and I am scripted. No model is called and nothing leaves this phone. I match your words to a set of prepared turns and build each answer from the ${ask.sources.size} sources in \"${ask.project.name}\".\n\nI can:\n\n- **Summarise** what the sources say, with citations you can open\n- **Draft** a brief or a memo in the conversation\n- **Compare** options in a table\n- **Chart** the data, after asking to run a query\n- **Write** a script\n- **Draw** a form as a live screen\n- **Send** a summary, after asking\n\nAnything else gets a search of the library, with the passages quoted.",
        )
        return done(write, Intent.Help)
    }

    private fun answers(ask: Ask): Script {
        val write = Writer()
        val parsed = runCatching { Codec.json.parseToJsonElement(ask.prompt.substring(ask.prompt.indexOf('{'))) as JsonObject }.getOrNull()
        val values = parsed?.get("values") as? JsonObject ?: JsonObject(emptyMap())
        val changed = (parsed?.get("changed") as? kotlinx.serialization.json.JsonArray)?.mapNotNull { (it as? JsonPrimitive)?.content } ?: emptyList()
        val names = values.keys.toList()
        write.reason(reasoning(ask, Intent.Answers, "The screen sent its values as data. I should read them back so the person can see what a host is told."), 1)
        write.tool(
            id = "t1",
            name = "record_answers",
            summary = "${names.size} fields",
            icon = "ledger",
            input = values,
            output = "Kept on this turn only.",
            duration = "0.1s",
        )
        write.say(
            if (names.isEmpty()) {
                "The screen sent no named values."
            } else {
                val which = if (changed.isEmpty()) "None of them was changed from what the screen started with" else "You changed ${changed.joinToString(", ") { "`$it`" }}"
                "The screen sent ${names.size} values. $which, and the rest are the defaults I wrote.\n\n" +
                    names.joinToString("\n") { "- `$it`: ${values[it]}" } +
                    "\n\nA real assistant would act on these. I only read them back, and they are kept on this turn."
            },
        )
        return done(write, Intent.Answers)
    }

    /** The turn that answers a prompt, as timed events. */
    fun scriptFor(ask: Ask): Script {
        when (val intent = intentOf(ask)) {
            Intent.Answers -> return answers(ask)
            Intent.Help -> return help(ask)
            Intent.Change -> return change(ask, ask.open!!)
            Intent.Attachment -> return attachment(ask)
            Intent.Fetch -> return fetchTurn(ask)
            else -> {
                if (ask.sources.isEmpty()) return noSources(ask, intent)
                val playbook = ask.playbook ?: improvised(ask.project, ask.sources)
                return when (intent) {
                    Intent.Summary -> summary(ask, playbook)
                    Intent.Mentioned -> {
                        val named = ask.sources.filter { it.id in ask.mentioned }
                        search(ask, intent, named.ifEmpty { ask.sources })
                    }
                    Intent.Brief -> make(
                        ask,
                        intent,
                        Made(
                            title = playbook.brief.title,
                            kind = ArtifactKind.Document,
                            text = playbook.brief.markdown,
                            cites = playbook.brief.cites,
                            reply = playbook.brief.reply,
                            thought = "A document for someone else to read should lead with what it asks for. I should read the sources that carry the numbers, outline, and write it beside the conversation so it can be edited.",
                            outline = listOf("Read the sources that carry the numbers", "Write the document", "Check each figure against its passage"),
                        ),
                    )
                    Intent.Table -> {
                        val sheet = TextKit.writeSheet(playbook.table.columns, playbook.table.rows)
                        make(
                            ask,
                            intent,
                            Made(
                                title = playbook.table.title,
                                kind = ArtifactKind.Table,
                                text = sheet,
                                pieces = TextKit.lines(sheet),
                                cites = playbook.table.cites,
                                reply = playbook.table.reply,
                                thought = "A comparison reads best as rows against the same columns. I should take each figure from the passage that states it and leave a cell empty where no source says.",
                                outline = listOf("Find the figures in the sources", "Build the table"),
                            ),
                        )
                    }
                    Intent.Code -> make(
                        ask,
                        intent,
                        Made(
                            title = playbook.code.title,
                            kind = ArtifactKind.Code,
                            meta = ArtifactMeta(language = playbook.code.language),
                            text = playbook.code.text,
                            cites = emptyList(),
                            reply = playbook.code.reply,
                            thought = "The script should read a local file, do one thing and print a table. I cannot run it here, so I should say that.",
                            outline = listOf("Decide what the file looks like", "Write the script"),
                        ),
                    )
                    Intent.Screen -> make(
                        ask,
                        intent,
                        Made(
                            title = playbook.screen.title,
                            kind = ArtifactKind.Screen,
                            text = playbook.screen.spec,
                            pieces = TextKit.chunks(playbook.screen.spec, 48),
                            cites = emptyList(),
                            reply = playbook.screen.reply,
                            thought = "A form is better drawn than described. I should write it as a screen spec, which the app draws with its own members while it arrives, and bind one action so the answers come back as data.",
                            outline = listOf("Choose the questions", "Write the screen spec"),
                        ),
                    )
                    Intent.Chart -> chart(ask, playbook)
                    Intent.Send -> send(ask, playbook)
                    else -> search(ask, intent, ask.sources)
                }
            }
        }
    }
}
