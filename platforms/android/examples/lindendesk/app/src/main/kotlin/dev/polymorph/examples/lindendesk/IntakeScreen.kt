// Emitted from a screen spec (`polymorph-screen/1`): `IntakeScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.lindendesk

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMCalendarDate
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCardHeadingLevel
import dev.polymorph.ui.PMCheckboxGroup
import dev.polymorph.ui.PMCheckboxGroupOption
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMDatePicker
import dev.polymorph.ui.PMErrorSummary
import dev.polymorph.ui.PMErrorSummaryError
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMFormPage
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMInputType
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMPhoneInput
import dev.polymorph.ui.PMProgress
import dev.polymorph.ui.PMRadioGroup
import dev.polymorph.ui.PMRadioGroupOrientation
import dev.polymorph.ui.PMRadioOption
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMTagInput
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone

/** What `IntakeScreen` shows. `loadStatus` says which of the four load states it is in. */
data class IntakeModel(
    val loadStatus: PMLoadStatus,
    /** The screen's words, from `Words.Intake`. */
    val words: IntakeWords,
    val title: String,
    val description: String,
    /** Back to the patients, or to the record being edited. */
    val backLabel: String,
    /** A draft started earlier is shown as it was left. */
    val restored: Boolean,
    /** The share of sections complete, out of 100. */
    val progress: Double,
    val progressText: String,
    /** How many things need fixing. */
    val summaryTitle: String,
    /** What keeps the form from being saved, once it was tried. */
    val errors: List<PMErrorSummaryError>,
    val submitLabel: String,
    val discardOpen: Boolean,
    val locale: String,
    val today: PMCalendarDate,
    val first: String,
    val last: String,
    val preferred: String,
    val phone: String,
    val email: String,
    val address: String,
    val postcode: String,
    val firstError: String?,
    val lastError: String?,
    val phoneError: String?,
    val emailError: String?,
    val addressError: String?,
    val postcodeError: String?,
    val dob: PMCalendarDate?,
    val dobError: String?,
    /** How old that makes them, or nothing before a date is chosen. */
    val ageText: String,
    val sexOptions: List<PMRadioOption>,
    val sex: String?,
    val sexError: String?,
    val emergencyName: String,
    val emergencyNameError: String?,
    val relationOptions: List<PMSelectOptionEntry>,
    val emergencyRelation: String?,
    val emergencyRelationError: String?,
    val emergencyPhone: String,
    val emergencyPhoneError: String?,
    val conditionOptions: List<PMCheckboxGroupOption>,
    val conditions: List<String>,
    val yesNoOptions: List<PMRadioOption>,
    val hasAllergies: String?,
    val hasAllergiesError: String?,
    val showAllergies: Boolean,
    val allergies: String,
    val allergiesError: String?,
    val medications: List<String>,
    val smokingOptions: List<PMRadioOption>,
    val smoking: String?,
    val smokingError: String?,
    val clinicOptions: List<PMSelectOptionEntry>,
    val clinicId: String?,
    val clinicIdError: String?,
    /** The two consents a registration needs. */
    val neededOptions: List<PMCheckboxGroupOption>,
    val needed: List<String>,
    val neededError: String?,
    val optionalOptions: List<PMCheckboxGroupOption>,
    val optional: List<String>,
) {
    /**
     * The app extends it with values of its own: `IntakeModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `IntakeScreen`, one function per action. */
interface IntakeActions {
    /** Leaves the form; what is typed stays as a draft. */
    fun onBack()
    fun onSubmit()
    fun onDiscardOpenChange(open: Boolean)
    fun onDiscardAsk()
    fun onDiscard()
    fun onFirstChange(value: String)
    fun onLastChange(value: String)
    fun onPreferredChange(value: String)
    fun onPhoneChange(value: String)
    fun onEmailChange(value: String)
    fun onAddressChange(value: String)
    fun onPostcodeChange(value: String)
    fun onDobChange(value: PMCalendarDate?)
    fun onSexChange(value: String)
    fun onEmergencyNameChange(value: String)
    fun onEmergencyRelationChange(value: String?)
    fun onEmergencyPhoneChange(value: String)
    fun onConditionsChange(value: List<String>)
    fun onHasAllergiesChange(value: String)
    fun onAllergiesChange(value: String)
    fun onMedicationsChange(value: List<String>)
    fun onSmokingChange(value: String)
    fun onClinicChange(value: String?)
    fun onNeededChange(value: List<String>)
    fun onOptionalChange(value: List<String>)
}

/**
 * Registering a patient, or editing one: contact details, date of birth, an emergency contact,
 * medical history and the consents, in five sections with what is still missing listed at the top.
 */
@Composable
fun IntakeScreen(model: IntakeModel, actions: IntakeActions) {
    PMFormPage(
        loadStatus = model.loadStatus,
        title = model.title,
        actions = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End, wrap = true) {
                PMButton(
                    label = model.words.DISCARD,
                    appearance = PMButtonAppearance.OutlineNeutral,
                    onClick = actions::onDiscardAsk,
                )
                PMButton(
                    label = model.submitLabel,
                    appearance = PMButtonAppearance.SolidAccent,
                    type = PMButtonType.Submit,
                )
            }
        },
        description = model.description,
        backLabel = model.backLabel,
        onBack = actions::onBack,
        onSubmit = actions::onSubmit,
    ) {
        if (model.restored) {
            PMAlert(tone = PMAlertTone.Info) { Text(model.words.RESTORED) }
        }
        PMProgress(value = model.progress, label = model.words.PROGRESS_LABEL)
        PMText(tone = PMTextTone.Secondary) { Text(model.progressText) }
        PMErrorSummary(title = model.summaryTitle, errors = model.errors)
        PMCard(
            title = model.words.SECTION_CONTACT,
            headingLevel = PMCardHeadingLevel.HeadingLevel2,
        ) {
            PMStack(gap = PMSpaceStep.S5) {
                PMFormField(
                    label = model.words.FIRST,
                    error = model.firstError,
                    required = true,
                    id = "intake-first",
                ) {
                    PMInput(
                        value = model.first,
                        onChange = actions::onFirstChange,
                        autoComplete = "given-name",
                    )
                }
                PMFormField(
                    label = model.words.LAST,
                    error = model.lastError,
                    required = true,
                    id = "intake-last",
                ) {
                    PMInput(
                        value = model.last,
                        onChange = actions::onLastChange,
                        autoComplete = "family-name",
                    )
                }
                PMFormField(
                    label = model.words.PREFERRED,
                    description = model.words.PREFERRED_HELP,
                ) {
                    PMInput(value = model.preferred, onChange = actions::onPreferredChange)
                }
                PMFormField(
                    label = model.words.PHONE,
                    description = model.words.PHONE_HELP,
                    error = model.phoneError,
                    required = true,
                    id = "intake-phone",
                ) {
                    PMPhoneInput(
                        value = model.phone,
                        onChange = actions::onPhoneChange,
                        defaultCountry = "GB",
                    )
                }
                PMFormField(
                    label = model.words.EMAIL,
                    description = model.words.EMAIL_HELP,
                    error = model.emailError,
                    id = "intake-email",
                ) {
                    PMInput(
                        value = model.email,
                        onChange = actions::onEmailChange,
                        type = PMInputType.Email,
                        autoComplete = "email",
                    )
                }
                PMFormField(
                    label = model.words.ADDRESS,
                    error = model.addressError,
                    required = true,
                    id = "intake-address",
                ) {
                    PMInput(
                        value = model.address,
                        onChange = actions::onAddressChange,
                        autoComplete = "street-address",
                    )
                }
                PMFormField(
                    label = model.words.POSTCODE,
                    error = model.postcodeError,
                    required = true,
                    id = "intake-postcode",
                ) {
                    PMInput(
                        value = model.postcode,
                        onChange = actions::onPostcodeChange,
                        autoComplete = "postal-code",
                    )
                }
            }
        }
        PMCard(title = model.words.SECTION_BIRTH, headingLevel = PMCardHeadingLevel.HeadingLevel2) {
            PMStack(gap = PMSpaceStep.S5) {
                PMFormField(
                    label = model.words.DOB,
                    description = model.words.DOB_HELP,
                    error = model.dobError,
                    required = true,
                    id = "intake-dob",
                ) {
                    PMDatePicker(
                        value = model.dob,
                        onChange = actions::onDobChange,
                        maxValue = model.today,
                        locale = model.locale,
                    )
                }
                PMText(tone = PMTextTone.Secondary) { Text(model.ageText) }
                PMFormField(
                    label = model.words.SEX,
                    error = model.sexError,
                    required = true,
                    id = "intake-sex",
                ) {
                    PMRadioGroup(
                        options = model.sexOptions,
                        value = model.sex,
                        onChange = actions::onSexChange,
                    )
                }
            }
        }
        PMCard(
            title = model.words.SECTION_EMERGENCY,
            headingLevel = PMCardHeadingLevel.HeadingLevel2,
        ) {
            PMStack(gap = PMSpaceStep.S5) {
                PMFormField(
                    label = model.words.EMERGENCY_NAME,
                    error = model.emergencyNameError,
                    required = true,
                    id = "intake-emergencyName",
                ) {
                    PMInput(value = model.emergencyName, onChange = actions::onEmergencyNameChange)
                }
                PMFormField(
                    label = model.words.EMERGENCY_RELATION,
                    error = model.emergencyRelationError,
                    required = true,
                    id = "intake-emergencyRelation",
                ) {
                    PMSelect(
                        options = model.relationOptions,
                        placeholder = model.words.EMERGENCY_RELATION_PLACEHOLDER,
                        value = model.emergencyRelation,
                        onChange = actions::onEmergencyRelationChange,
                    )
                }
                PMFormField(
                    label = model.words.EMERGENCY_PHONE,
                    description = model.words.EMERGENCY_PHONE_HELP,
                    error = model.emergencyPhoneError,
                    required = true,
                    id = "intake-emergencyPhone",
                ) {
                    PMPhoneInput(
                        value = model.emergencyPhone,
                        onChange = actions::onEmergencyPhoneChange,
                        defaultCountry = "GB",
                    )
                }
            }
        }
        PMCard(
            title = model.words.SECTION_MEDICAL,
            headingLevel = PMCardHeadingLevel.HeadingLevel2,
        ) {
            PMStack(gap = PMSpaceStep.S5) {
                PMFormField(
                    label = model.words.CONDITIONS,
                    description = model.words.CONDITIONS_HELP,
                ) {
                    PMCheckboxGroup(
                        options = model.conditionOptions,
                        value = model.conditions,
                        onChange = actions::onConditionsChange,
                    )
                }
                PMFormField(
                    label = model.words.HAS_ALLERGIES,
                    error = model.hasAllergiesError,
                    required = true,
                    id = "intake-hasAllergies",
                ) {
                    PMRadioGroup(
                        options = model.yesNoOptions,
                        value = model.hasAllergies,
                        onChange = actions::onHasAllergiesChange,
                        orientation = PMRadioGroupOrientation.Horizontal,
                    )
                }
                if (model.showAllergies) {
                    PMFormField(
                        label = model.words.ALLERGIES,
                        error = model.allergiesError,
                        required = true,
                        id = "intake-allergies",
                    ) {
                        PMInput(value = model.allergies, onChange = actions::onAllergiesChange)
                    }
                }
                PMFormField(
                    label = model.words.MEDICATIONS,
                    description = model.words.MEDICATIONS_HELP,
                ) {
                    PMTagInput(value = model.medications, onChange = actions::onMedicationsChange)
                }
                PMFormField(
                    label = model.words.SMOKING,
                    error = model.smokingError,
                    required = true,
                    id = "intake-smoking",
                ) {
                    PMRadioGroup(
                        options = model.smokingOptions,
                        value = model.smoking,
                        onChange = actions::onSmokingChange,
                    )
                }
            }
        }
        PMCard(
            title = model.words.SECTION_CONSENTS,
            headingLevel = PMCardHeadingLevel.HeadingLevel2,
        ) {
            PMStack(gap = PMSpaceStep.S5) {
                PMFormField(
                    label = model.words.CLINIC,
                    description = model.words.CLINIC_HELP,
                    error = model.clinicIdError,
                    required = true,
                    id = "intake-clinicId",
                ) {
                    PMSelect(
                        options = model.clinicOptions,
                        placeholder = model.words.CLINIC_PLACEHOLDER,
                        value = model.clinicId,
                        onChange = actions::onClinicChange,
                    )
                }
                PMFormField(
                    label = model.words.NEEDED,
                    error = model.neededError,
                    required = true,
                    id = "intake-needed",
                ) {
                    PMCheckboxGroup(
                        options = model.neededOptions,
                        value = model.needed,
                        onChange = actions::onNeededChange,
                    )
                }
                PMFormField(label = model.words.OPTIONAL) {
                    PMCheckboxGroup(
                        options = model.optionalOptions,
                        value = model.optional,
                        onChange = actions::onOptionalChange,
                    )
                }
            }
        }
        PMConfirmDialog(
            title = model.words.DISCARD_TITLE,
            confirmLabel = model.words.DISCARD_CONFIRM,
            onConfirm = actions::onDiscard,
            description = model.words.DISCARD_BODY,
            tone = PMConfirmDialogTone.Danger,
            cancelLabel = model.words.DISCARD_CANCEL,
            open = model.discardOpen,
            onOpenChange = actions::onDiscardOpenChange,
        )
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object IntakeInert : IntakeActions {
    override fun onBack() {}
    override fun onSubmit() {}
    override fun onDiscardOpenChange(open: Boolean) {}
    override fun onDiscardAsk() {}
    override fun onDiscard() {}
    override fun onFirstChange(value: String) {}
    override fun onLastChange(value: String) {}
    override fun onPreferredChange(value: String) {}
    override fun onPhoneChange(value: String) {}
    override fun onEmailChange(value: String) {}
    override fun onAddressChange(value: String) {}
    override fun onPostcodeChange(value: String) {}
    override fun onDobChange(value: PMCalendarDate?) {}
    override fun onSexChange(value: String) {}
    override fun onEmergencyNameChange(value: String) {}
    override fun onEmergencyRelationChange(value: String?) {}
    override fun onEmergencyPhoneChange(value: String) {}
    override fun onConditionsChange(value: List<String>) {}
    override fun onHasAllergiesChange(value: String) {}
    override fun onAllergiesChange(value: String) {}
    override fun onMedicationsChange(value: List<String>) {}
    override fun onSmokingChange(value: String) {}
    override fun onClinicChange(value: String?) {}
    override fun onNeededChange(value: List<String>) {}
    override fun onOptionalChange(value: List<String>) {}
}
