// Emitted from a screen spec (`polymorph-screen/1`): `TemplatesScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.brindle

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMIcon
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMListPageBody
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone

/** What `TemplatesScreen` shows. `loadStatus` says which of the four load states it is in. */
data class TemplatesModel(
    val loadStatus: PMLoadStatus,
    /** The screen's words. */
    val words: TemplatesWords,
    val backLabel: String,
    val emptyState: PMEmptyStateProps,
    val templates: List<TemplateRow>,
) {
    /**
     * The app extends it with values of its own: `TemplatesModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `TemplatesScreen`, one function per action. */
interface TemplatesActions {
    fun onBack()
    fun onRetry()
    fun onUse(templateId: String)
    fun onBlank()
}

/**
 * The templates a new page can start from, each with what it is for and the headings it starts
 * with.
 */
@Composable
fun TemplatesScreen(model: TemplatesModel, actions: TemplatesActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.words.title,
        emptyState = model.emptyState,
        description = model.words.description,
        actions = {
            PMButton(
                label = model.words.blank,
                appearance = PMButtonAppearance.OutlineNeutral,
                icon = PMIconRole.Add,
                onClick = actions::onBlank,
            )
        },
        backLabel = model.backLabel,
        onBack = actions::onBack,
        body = PMListPageBody.Bare,
    ) {
        PMStack(gap = PMSpaceStep.S4) {
            model.templates.forEach { template ->
                key(template.id) {
                    PMCard {
                        PMStack(gap = PMSpaceStep.S3) {
                            PMInline(gap = PMSpaceStep.S3, align = PMInlineAlign.Center) {
                                PMIcon(name = template.icon)
                                PMHeading(level = PMHeadingLevel.Level2, children = template.name)
                            }
                            PMText(tone = PMTextTone.Secondary) { Text(template.summary) }
                            PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) {
                                Text(template.outline)
                            }
                            PMInline {
                                PMButton(
                                    label = model.words.use,
                                    appearance = PMButtonAppearance.SoftAccent,
                                    onClick = { actions.onUse(template.id) },
                                    ariaLabel = template.useLabel,
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object TemplatesInert : TemplatesActions {
    override fun onBack() {}
    override fun onRetry() {}
    override fun onUse(templateId: String) {}
    override fun onBlank() {}
}
