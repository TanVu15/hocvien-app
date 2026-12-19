import type { Plan, Workout, WorkoutSet } from './types'

/** Giáo án dùng được cho các học viên này: của chính họ trước, rồi mẫu chung. */
export function plansFor(plans: Plan[], clientIds: string[]): Plan[] {
  const byName = (a: Plan, b: Plan) => a.name.localeCompare(b.name, 'vi')
  const own = plans.filter((p) => p.clientId && clientIds.includes(p.clientId)).sort(byName)
  const shared = plans.filter((p) => !p.clientId).sort(byName)
  return [...own, ...shared]
}

export const isTemplate = (p: Plan) => !p.clientId

/**
 * Mẫu chung đã có bản riêng (cùng tên) của học viên thì dùng bản riêng: lịch vẫn
 * gắn mẫu, nếu mở lại mẫu thì mất bài đã đổi và khi lưu sẽ đè lên bản riêng.
 */
export function ownVersion(plans: Plan[], plan: Plan | null, clientId: string): Plan | null {
  if (!plan || plan.clientId) return plan
  return plans.find((p) => p.clientId === clientId && p.name === plan.name) ?? plan
}

const key = (name: string) => name.trim().toLowerCase()

export interface LastPerf {
  date: string
  sets: WorkoutSet[]
}

/**
 * Lần tập gần nhất của từng bài (theo tên) của một học viên — để buổi sau
 * thấy lại mức tạ / số lần và tự điền khi tích set.
 */
export function lastPerformance(workouts: Workout[]): Map<string, LastPerf> {
  const out = new Map<string, LastPerf>()
  const sorted = [...workouts].sort((a, b) => b.date.localeCompare(a.date) || b.startedAt - a.startedAt)
  for (const w of sorted)
    for (const e of w.exercises) {
      const k = key(e.name)
      if (!k || out.has(k)) continue
      const sets = e.sets.filter((s) => s.done && (s.kg || s.reps))
      if (sets.length) out.set(k, { date: w.date, sets })
    }
  return out
}

export const lastFor = (m: Map<string, LastPerf>, name: string) => m.get(key(name))
