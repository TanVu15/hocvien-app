import { Timestamp } from 'firebase/firestore'

/**
 * Lưu trữ cục bộ (localStorage) — dùng khi CHƯA cấu hình Firebase.
 * App vẫn hoạt động đầy đủ, dữ liệu nằm trên thiết bị; khi điền .env.local
 * thì các store tự chuyển sang Firestore (dữ liệu cục bộ không tự di trú).
 *
 * Firestore Timestamp không sống sót qua JSON.stringify (mất toDate/toMillis),
 * nên serialize thành `{ __ts: millis }` và revive lại khi đọc.
 */

export const LOCAL_KEYS = {
  clients: 'ptc-clients',
  knowledge: 'ptc-knowledge',
  exercises: 'ptc-exercises',
  assessments: (clientId: string) => `ptc-assessments-${clientId}`,
  programs: (clientId: string) => `ptc-programs-${clientId}`,
  logs: (clientId: string, programId: string) => `ptc-logs-${clientId}/${programId}`,
  /** Món quen của học viên ở trang Dinh dưỡng — `manual` cho khách nhập tay. */
  corePicks: (clientKey: string) => `ptc-core-foods-${clientKey}`,
  /** Món đã đổi trên thực đơn của học viên — `manual` cho khách nhập tay. */
  mealSwaps: (clientKey: string) => `ptc-meal-swaps-${clientKey}`,
  /** Khẩu phần PT chỉnh tay trên thực đơn — `manual` cho khách nhập tay. */
  mealPortions: (clientKey: string) => `ptc-meal-portions-${clientKey}`,
}

const TS_MARK = '__ts'

function toStorable(v: unknown): unknown {
  if (v instanceof Timestamp) return { [TS_MARK]: v.toMillis() }
  if (Array.isArray(v)) return v.map(toStorable)
  if (v && typeof v === 'object')
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toStorable(x)]))
  return v
}

function fromStorable(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(fromStorable)
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>
    if (typeof o[TS_MARK] === 'number') return Timestamp.fromMillis(o[TS_MARK])
    return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, fromStorable(x)]))
  }
  return v
}

export function loadLocal<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return []
    return (JSON.parse(raw) as unknown[]).map(fromStorable) as T[]
  } catch {
    return []
  }
}

export function saveLocal(key: string, items: unknown[]): void {
  localStorage.setItem(key, JSON.stringify(items.map(toStorable)))
}

export function newLocalId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

/** Xoá mọi key theo tiền tố — dọn subcollection khi xoá học viên. */
export function removeLocalByPrefix(prefix: string): void {
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i)
    if (k?.startsWith(prefix)) localStorage.removeItem(k)
  }
}

/** Gom toàn bộ dữ liệu app (key `ptc-*`) thành JSON để tải về sao lưu. */
export function exportLocalData(): string {
  const data: Record<string, unknown> = {}
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (!k?.startsWith('ptc-')) continue
    try {
      data[k] = JSON.parse(localStorage.getItem(k) ?? 'null')
    } catch {
      data[k] = localStorage.getItem(k)
    }
  }
  return JSON.stringify({ app: 'PT COMMAND', exportedAt: new Date().toISOString(), data }, null, 2)
}

/** Khôi phục từ file sao lưu (ghi đè các key `ptc-*` hiện có). */
export function importLocalData(json: string): number {
  const parsed = JSON.parse(json) as { data?: Record<string, unknown> }
  const entries = Object.entries(parsed.data ?? {}).filter(([k]) => k.startsWith('ptc-'))
  for (const [k, v] of entries) localStorage.setItem(k, JSON.stringify(v))
  return entries.length
}
