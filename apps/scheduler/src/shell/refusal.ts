import { fullName } from '../format'
import { endOf, type Problem } from '../logic/schedule'
import { weekdayOf } from '../logic/time'
import type { App } from '../state/store'
import { WORDS } from '../words'

/**
 * Why a time is refused, as a sentence that names the clinic, the person and the hours involved,
 * so the reader knows what to change.
 */
export function refusalText(
  problem: Problem,
  app: Pick<App, 'format' | 'clinic' | 'person' | 'patient' | 'service'>,
  ask: { clinicId: string; staffId: string; day: string; patientId?: string | null },
): string {
  const words = WORDS.refusal
  const { format } = app
  const clinic = app.clinic(ask.clinicId)?.name ?? WORDS.common.clinic
  const who = app.person(ask.staffId)?.name ?? WORDS.common.unknownPerson
  switch (problem.kind) {
    case 'past':
      return words.past
    case 'closed':
      return words.closed(clinic, format.weekday(weekdayOf(ask.day), 'long'))
    case 'before-open':
      return words.beforeOpen(clinic, format.time(problem.open))
    case 'after-close':
      return words.afterClose(clinic, format.time(problem.close))
    case 'leave':
      return words.leave(who)
    case 'elsewhere':
      return words.elsewhere(who, app.clinic(problem.clinicId)?.name ?? WORDS.common.clinic)
    case 'off-rota':
      return words.offRota(who)
    case 'outside-shift':
      return words.outsideShift(who, format.span(problem.start, problem.end - problem.start))
    case 'clash': {
      const other = app.patient(problem.with.patientId)
      return words.clash(
        who,
        format.span(problem.with.start, problem.with.minutes),
        other === undefined ? WORDS.common.unknownPatient : fullName(other),
      )
    }
    case 'patient-clash': {
      const patient = app.patient(ask.patientId ?? null)
      const what = app.service(problem.with.serviceId)?.name ?? WORDS.common.unknownService
      return words.patientClash(
        patient === undefined ? WORDS.common.unknownPatient : fullName(patient),
        format.span(problem.with.start, endOf(problem.with) - problem.with.start),
        what,
      )
    }
    case 'no-room':
      return words.noRoom
  }
}
