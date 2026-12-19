import { addDays, DOW_SHORT, today, weekday } from './dates'
import type { Appointment, ISODate } from './types'

export function occursOn(a: Appointment, date: ISODate): boolean {
  if (a.skip?.includes(date)) return false
  if (a.repeat.length) return date >= a.date && a.repeat.includes(weekday(date))
  return a.date === date
}

export function onDay(appts: Appointment[], date: ISODate): Appointment[] {
  return appts.filter((a) => occursOn(a, date)).sort((x, y) => x.time.localeCompare(y.time))
}

/** Lịch có học viên này không (kể cả là người tập đôi) */
export const hasClient = (a: Appointment, clientId: string) => a.clientId === clientId || a.partnerId === clientId

/** Người tập cùng của học viên này trong buổi tập đôi (không phải đôi thì null) */
export function partnerIn(a: Appointment, clientId: string): string | null {
  if (!a.partnerId) return null
  return a.clientId === clientId ? a.partnerId : a.partnerId === clientId ? a.clientId : null
}

/** Buổi gần nhất từ hôm nay (kể cả hôm nay) của một học viên */
export function nextFor(appts: Appointment[], clientId: string, horizon = 14): { date: ISODate; appt: Appointment } | null {
  const mine = appts.filter((a) => hasClient(a, clientId))
  if (!mine.length) return null
  const t = today()
  for (let i = 0; i <= horizon; i++) {
    const d = addDays(t, i)
    const hit = onDay(mine, d)[0]
    if (hit) return { date: d, appt: hit }
  }
  return null
}

export function nextLabel(n: { date: ISODate; appt: Appointment }): string {
  const t = today()
  if (n.date === t) return `${n.appt.time} hôm nay`
  if (n.date === addDays(t, 1)) return `Mai ${n.appt.time}`
  return `${DOW_SHORT[weekday(n.date)]} ${n.appt.time}`
}

export function repeatLabel(a: Appointment): string {
  if (!a.repeat.length) return ''
  return 'lặp ' + [...a.repeat].sort().map((i) => DOW_SHORT[i]).join(' ')
}
