// What a deploy is doing at a moment. A deploy stores when it started, how long
// it has been paused and where a seeded one fails. Its step, its progress and
// its outcome are read from those and the clock, so a deploy that runs while the
// app is closed has still ended when it opens.

package dev.polymorph.examples.nightjar

import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

enum class StepKind { Build, Migrate, Canary, Bake, Rollout, Shift, Verify }

data class Step(
    val kind: StepKind,
    /** How much traffic the new version takes when the step ends, 0 to 100. */
    val traffic: Int,
    val seconds: Int,
)

enum class DeployStatus { Running, Paused, Succeeded, Failed, RolledBack }

data class DeployReading(
    val status: DeployStatus,
    val steps: List<Step>,
    /** The step that is running, or the one a stopped deploy stopped in. The count when it ended. */
    val stepIndex: Int,
    /** How far the whole deploy is, 0 to 100. */
    val percent: Int,
    /** How long it has run, without its pauses, in milliseconds. */
    val elapsedMs: Long,
    /** When it ended, or null while it has not. */
    val endedAt: Long?,
    /** When the new version first took traffic, or null if it never did. */
    val liveAt: Long?,
) {
    val active: Boolean get() = status == DeployStatus.Running || status == DeployStatus.Paused

    /** The milliseconds left while it runs. */
    val leftMs: Long get() = max(0L, steps.sumOf { it.seconds } * 1000L - elapsedMs)
}

/** A stretch of time in which a service in an environment is worse than its normal. */
data class Effect(
    val serviceId: String,
    val env: Env,
    val from: Long,
    val to: Long,
    val errors: Double,
    val latency: Double,
)

object Deploys {
    fun stepsOf(strategy: Strategy, bakeSeconds: Int): List<Step> = when (strategy) {
        Strategy.Rollback -> listOf(
            Step(StepKind.Shift, 50, 5),
            Step(StepKind.Rollout, 100, 8),
            Step(StepKind.Verify, 100, 6),
        )
        Strategy.Canary -> listOf(
            Step(StepKind.Build, 0, 6),
            Step(StepKind.Canary, 5, 6),
            Step(StepKind.Bake, 5, bakeSeconds),
            Step(StepKind.Rollout, 50, 7),
            Step(StepKind.Rollout, 100, 8),
            Step(StepKind.Verify, 100, 6),
        )
        Strategy.Rolling -> listOf(
            Step(StepKind.Build, 0, 6),
            Step(StepKind.Migrate, 0, 4),
            Step(StepKind.Rollout, 25, 7),
            Step(StepKind.Rollout, 50, 7),
            Step(StepKind.Rollout, 100, 8),
            Step(StepKind.Verify, 100, 6),
        )
    }

    /** The milliseconds before the step at `index` starts. */
    private fun msBefore(steps: List<Step>, index: Int): Long = steps.take(index).sumOf { it.seconds } * 1000L

    fun read(deploy: Deploy, now: Long): DeployReading {
        val steps = stepsOf(deploy.strategy, deploy.bakeSeconds)
        val total = msBefore(steps, steps.size)
        val firstTraffic = steps.indexOfFirst { it.traffic > 0 }
        val liveAfter = msBefore(steps, firstTraffic)
        // A failed or cancelled deploy stops the clock where it stopped.
        val failAfter = deploy.failsAt?.let { msBefore(steps, it + 1) } ?: Long.MAX_VALUE
        val stop = deploy.cancelledAt ?: deploy.pausedAt ?: now
        val elapsed = max(0L, stop - deploy.startedAt - deploy.pausedMs)
        val ran = min(min(elapsed, total), failAfter)

        var stepIndex = steps.size
        var passed = 0L
        for ((index, step) in steps.withIndex()) {
            val length = step.seconds * 1000L
            if (ran < passed + length) {
                stepIndex = index
                break
            }
            passed += length
        }

        val liveAt = if (ran >= liveAfter && failAfter > liveAfter) deploy.startedAt + deploy.pausedMs + liveAfter else null
        val percent = if (total == 0L) 100 else (ran * 100.0 / total).roundToInt()
        val base = DeployReading(DeployStatus.Running, steps, stepIndex, percent, ran, null, liveAt)

        return when {
            deploy.cancelledAt != null -> base.copy(status = DeployStatus.RolledBack, endedAt = deploy.cancelledAt)
            elapsed >= failAfter -> base.copy(
                status = DeployStatus.Failed,
                stepIndex = deploy.failsAt ?: stepIndex,
                endedAt = deploy.startedAt + deploy.pausedMs + failAfter,
            )
            elapsed >= total -> base.copy(
                status = if (deploy.rolledBackBy == null) DeployStatus.Succeeded else DeployStatus.RolledBack,
                stepIndex = steps.size,
                percent = 100,
                endedAt = deploy.startedAt + deploy.pausedMs + total,
            )
            else -> base.copy(status = if (deploy.pausedAt == null) DeployStatus.Running else DeployStatus.Paused)
        }
    }

    /**
     * The deploy whose version a service runs in an environment at a moment: the last one that
     * finished all its steps by then. A failed deploy changes nothing. A deploy that was rolled
     * back after it finished ran until its rollback finished, so it counts until then.
     */
    fun current(deploys: List<Deploy>, serviceId: String, env: Env, at: Long): Deploy? {
        var current: Deploy? = null
        var currentEnd = Long.MIN_VALUE
        for (deploy in deploys) {
            if (deploy.serviceId != serviceId || deploy.env != env) continue
            if (deploy.cancelledAt != null || deploy.failsAt != null) continue
            val ended = read(deploy, at).endedAt ?: continue
            if (ended > at) continue
            if (ended > currentEnd) {
                current = deploy
                currentEnd = ended
            }
        }
        return current
    }

    /**
     * The stretches the deploys cause. A release with a regression is felt from the moment it
     * takes traffic until the next deploy of that service takes traffic away from it.
     */
    fun effects(deploys: List<Deploy>, now: Long): List<Effect> = deploys.mapNotNull { deploy ->
        val regression = deploy.regression ?: return@mapNotNull null
        val liveAt = read(deploy, now).liveAt ?: return@mapNotNull null
        var to = deploy.cancelledAt ?: Long.MAX_VALUE
        for (other in deploys) {
            if (other === deploy || other.serviceId != deploy.serviceId || other.env != deploy.env) continue
            if (other.startedAt <= deploy.startedAt || other.failsAt != null) continue
            val reading = read(other, now)
            // A rollback takes the traffic back over its steps: the fault ends when it ends.
            val ends = if (other.strategy == Strategy.Rollback) reading.endedAt else reading.liveAt
            if (ends != null && ends < to) to = ends
        }
        Effect(deploy.serviceId, deploy.env, liveAt, to, regression.errors, regression.latency)
    }

    /** The next version after `version`, by its last number. */
    fun nextPatch(version: String): String {
        val parts = version.split(".").map { it.toIntOrNull() ?: 0 }
        return "${parts.getOrElse(0) { 0 }}.${parts.getOrElse(1) { 0 }}.${parts.getOrElse(2) { 0 } + 1}"
    }
}
