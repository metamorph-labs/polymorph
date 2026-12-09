// Emitted from a screen spec (`polymorph-screen/1`): `InsightsScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.lindendesk

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMBarChart
import dev.polymorph.ui.PMBarChartMode
import dev.polymorph.ui.PMBarChartOrientation
import dev.polymorph.ui.PMChartBaseline
import dev.polymorph.ui.PMChartSeries
import dev.polymorph.ui.PMChartValue
import dev.polymorph.ui.PMChartXAxis
import dev.polymorph.ui.PMChartYAxis
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDashboard
import dev.polymorph.ui.PMDashboardPanel
import dev.polymorph.ui.PMHeatmap
import dev.polymorph.ui.PMHeatmapValue
import dev.polymorph.ui.PMHeatmapYAxis
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMLineChart
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMeter
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMStatProps
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone

/** What `InsightsScreen` shows. `loadStatus` says which of the four load states it is in. */
data class InsightsModel(
    val loadStatus: PMLoadStatus,
    /** The screen's words, from `Words.InsightsWords`. */
    val words: InsightsWords,
    /** The period and the clinic. */
    val description: String,
    val rangeOptions: List<PMSelectOptionEntry>,
    val range: String?,
    val clinicOptions: List<PMSelectOptionEntry>,
    val clinic: String?,
    /** Time used, visits, no-shows and cancellations, each against the period before. */
    val stats: List<PMStatProps>,
    val hasHeat: Boolean,
    /** One row for each weekday and hour that had anyone on the rota. */
    val heat: List<Map<String, PMChartValue?>>,
    val heatX: PMChartXAxis,
    val heatY: PMHeatmapYAxis,
    val heatValue: PMHeatmapValue,
    /** Kept and missed visits for each practitioner, fullest first. */
    val people: List<Map<String, PMChartValue?>>,
    val peopleX: PMChartXAxis,
    val peopleSeries: List<PMChartSeries>,
    val peopleY: PMChartYAxis,
    /** The share of visits missed in each week. */
    val weeks: List<Map<String, PMChartValue?>>,
    val weeksX: PMChartXAxis,
    val weeksSeries: List<PMChartSeries>,
    val weeksY: PMChartYAxis,
    val weeksBaseline: PMChartBaseline,
    /** The patients who missed most. */
    val missed: List<MissedRow>,
    val hasMissed: Boolean,
    /** Each practitioner's share of rota time booked, fullest first. */
    val staff: List<StaffRow>,
    val hasStaff: Boolean,
) {
    /**
     * The app extends it with values of its own: `InsightsModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `InsightsScreen`, one function per action. */
interface InsightsActions {
    fun onRetry()
    fun onRangeChange(value: String?)
    fun onClinicChange(value: String?)
    fun onOpenPatient(patientId: String)
}

/**
 * How full the diary was over the last four or eight weeks, for one clinic or all: time used,
 * no-shows and cancellations against the period before, the busy hours, each practitioner, and who
 * misses most.
 */
@Composable
fun InsightsScreen(model: InsightsModel, actions: InsightsActions) {
    PMDashboard(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.words.TITLE,
        primary = {
            PMStack(gap = PMSpaceStep.S5) {
                PMDashboardPanel(title = model.words.HEAT_TITLE) {
                    PMStack(gap = PMSpaceStep.S3) {
                        PMText(tone = PMTextTone.Secondary) { Text(model.words.HEAT_HELP) }
                        if (model.hasHeat) {
                            PMHeatmap(
                                data = model.heat,
                                x = model.heatX,
                                y = model.heatY,
                                value = model.heatValue,
                                label = model.words.HEAT_LABEL,
                            )
                        } else {
                            PMText(tone = PMTextTone.Secondary) { Text(model.words.HEAT_EMPTY) }
                        }
                    }
                }
                PMDashboardPanel(title = model.words.WEEKS_TITLE) {
                    PMLineChart(
                        data = model.weeks,
                        series = model.weeksSeries,
                        x = model.weeksX,
                        label = model.words.WEEKS_LABEL,
                        y = model.weeksY,
                        baseline = model.weeksBaseline,
                    )
                }
                PMDashboardPanel(title = model.words.PEOPLE_CHART) {
                    PMBarChart(
                        data = model.people,
                        series = model.peopleSeries,
                        x = model.peopleX,
                        label = model.words.PEOPLE_CHART,
                        y = model.peopleY,
                        orientation = PMBarChartOrientation.Horizontal,
                        mode = PMBarChartMode.Stacked,
                        size = PMControlSize.Lg,
                    )
                }
                PMDashboardPanel(title = model.words.MISSED_TITLE) {
                    if (model.hasMissed) {
                        PMList(label = model.words.MISSED_LIST) {
                            model.missed.forEach { row ->
                                key(row.id) {
                                    PMListItem(
                                        title = row.name,
                                        description = row.detail,
                                        onSelect = { actions.onOpenPatient(row.id) },
                                    )
                                }
                            }
                        }
                    } else {
                        PMText(tone = PMTextTone.Secondary) { Text(model.words.MISSED_NONE) }
                    }
                }
            }
        },
        description = model.description,
        actions = {
            PMInline(gap = PMSpaceStep.S2, wrap = true) {
                PMSelect(
                    options = model.rangeOptions,
                    size = PMControlSize.Sm,
                    value = model.range,
                    onChange = actions::onRangeChange,
                    ariaLabel = model.words.RANGE,
                )
                PMSelect(
                    options = model.clinicOptions,
                    size = PMControlSize.Sm,
                    value = model.clinic,
                    onChange = actions::onClinicChange,
                    ariaLabel = model.words.CLINIC,
                )
            }
        },
        stats = model.stats,
        secondary = {
            PMDashboardPanel(title = model.words.PEOPLE_TITLE) {
                if (model.hasStaff) {
                    PMStack(gap = PMSpaceStep.S4) {
                        PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) {
                            Text(model.words.PEOPLE_HELP)
                        }
                        model.staff.forEach { row ->
                            key(row.id) {
                                PMStack(gap = PMSpaceStep.S2) {
                                    PMText(size = PMTextSize.Sm) { Text(row.name) }
                                    PMMeter(
                                        label = row.name,
                                        value = row.value,
                                        valueText = row.text,
                                    )
                                }
                            }
                        }
                    }
                } else {
                    PMText(tone = PMTextTone.Secondary) { Text(model.words.PEOPLE_NONE) }
                }
            }
        },
    )
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object InsightsInert : InsightsActions {
    override fun onRetry() {}
    override fun onRangeChange(value: String?) {}
    override fun onClinicChange(value: String?) {}
    override fun onOpenPatient(patientId: String) {}
}
