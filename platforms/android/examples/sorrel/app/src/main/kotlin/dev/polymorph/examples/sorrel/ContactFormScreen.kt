// Emitted from a screen spec (`polymorph-screen/1`): `ContactFormScreen`, for Android. The screen
// is the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere.
// The app renders it from a store that owns the model, its coroutines and its router, and
// implements the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.sorrel

import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMFormPage
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMInputType
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack

/** What `ContactFormScreen` shows. `loadStatus` says which of the four load states it is in. */
data class ContactFormModel(
    val loadStatus: PMLoadStatus,
    val words: ContactFormWords,
    val title: String,
    val description: String,
    val submitLabel: String,
    val name: String,
    val nameError: String?,
    val email: String,
    val emailError: String?,
    val company: String,
    val role: String,
    val phone: String,
    val kind: String,
    val kindOptions: List<PMSegmentedControlOption>,
) {
    /**
     * The app extends it with values of its own: `ContactFormModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `ContactFormScreen`, one function per action. */
interface ContactFormActions {
    fun onBack()
    fun onRetry()
    fun onNameChange(value: String)
    fun onEmailChange(value: String)
    fun onCompanyChange(value: String)
    fun onRoleChange(value: String)
    fun onPhoneChange(value: String)
    fun onKindChange(value: String)
    fun onSubmit()
}

/**
 * Adding a contact or changing one: name, address, company, role, phone and whether they are work
 * or personal.
 */
@Composable
fun ContactFormScreen(model: ContactFormModel, actions: ContactFormActions) {
    PMFormPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.title,
        actions = {
            PMInline(gap = PMSpaceStep.S3, justify = PMInlineJustify.End, wrap = true) {
                PMButton(
                    label = model.words.CANCEL,
                    appearance = PMButtonAppearance.GhostNeutral,
                    onClick = actions::onBack,
                )
                PMButton(label = model.submitLabel, type = PMButtonType.Submit)
            }
        },
        description = model.description,
        backLabel = model.words.CANCEL,
        onBack = actions::onBack,
        onSubmit = actions::onSubmit,
    ) {
        PMCard {
            PMStack(gap = PMSpaceStep.S4) {
                PMFormField(label = model.words.NAME, error = model.nameError, required = true) {
                    PMInput(
                        value = model.name,
                        onChange = actions::onNameChange,
                        placeholder = model.words.NAME_PLACEHOLDER,
                        autoComplete = "name",
                    )
                }
                PMFormField(label = model.words.EMAIL, error = model.emailError, required = true) {
                    PMInput(
                        value = model.email,
                        onChange = actions::onEmailChange,
                        placeholder = model.words.EMAIL_PLACEHOLDER,
                        type = PMInputType.Email,
                        autoComplete = "email",
                    )
                }
                PMFormField(label = model.words.KIND) {
                    PMSegmentedControl(
                        options = model.kindOptions,
                        label = model.words.KIND,
                        value = model.kind,
                        onChange = actions::onKindChange,
                    )
                }
            }
        }
        PMCard {
            PMStack(gap = PMSpaceStep.S4) {
                PMFormField(label = model.words.COMPANY) {
                    PMInput(
                        value = model.company,
                        onChange = actions::onCompanyChange,
                        placeholder = model.words.COMPANY_PLACEHOLDER,
                        autoComplete = "organization",
                    )
                }
                PMFormField(label = model.words.ROLE) {
                    PMInput(
                        value = model.role,
                        onChange = actions::onRoleChange,
                        placeholder = model.words.ROLE_PLACEHOLDER,
                        autoComplete = "organization-title",
                    )
                }
                PMFormField(label = model.words.PHONE) {
                    PMInput(
                        value = model.phone,
                        onChange = actions::onPhoneChange,
                        placeholder = model.words.PHONE_PLACEHOLDER,
                        type = PMInputType.Tel,
                        autoComplete = "tel",
                    )
                }
            }
        }
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object ContactFormInert : ContactFormActions {
    override fun onBack() {}
    override fun onRetry() {}
    override fun onNameChange(value: String) {}
    override fun onEmailChange(value: String) {}
    override fun onCompanyChange(value: String) {}
    override fun onRoleChange(value: String) {}
    override fun onPhoneChange(value: String) {}
    override fun onKindChange(value: String) {}
    override fun onSubmit() {}
}
