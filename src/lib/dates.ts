import type { Client, ISODate } from './types'

const pad = (n: number) => String(n).padStart(2, '0')

export function toISO(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function fromISO(s: ISODate): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const today = (): ISODate => toISO(new Date())

export function addDays(s: ISODate, n: number): ISODate {
  const d = fromISO(s)
  d.setDate(d.getDate() + n)
  return toISO(d)
}

/** Số ngày từ a đến b (b − a) */
export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((fromISO(b).getTime() - fromISO(a).getTime()) / 86_400_000)
}

/** 0 = Thứ 2 … 6 = Chủ nhật */
export function weekday(s: ISODate): number {
  return (fromISO(s).getDay() + 6) % 7
}

export const DOW_SHORT = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
export const DOW_LONG = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật']

export function startOfWeek(s: ISODate): ISODate {
  return addDays(s, -weekday(s))
}

/** 13/01/2027 */
export function fmt(s: ISODate | null | undefined): string {
  if (!s) return '—'
  const [y, m, d] = s.split('-')
  return `${d}/${m}/${y}`
}

/** 13/01 */
export function fmtShort(s: ISODate): string {
  const [, m, d] = s.split('-')
  return `${d}/${m}`
}

/** "Thứ 5, 10/12" */
export function fmtDay(s: ISODate): string {
  return `${DOW_LONG[weekday(s)]}, ${fmtShort(s)}`
}

/** Nhận "13/01/2027", "13/1/27" hoặc "2027-01-13" → ISO, sai thì null */
export function parseVN(input: string): ISODate | null {
  const t = input.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t
  const m = t.match(/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?$/)
  if (!m) return null
  const d = Number(m[1])
  const mo = Number(m[2])
  let y = m[3] ? Number(m[3]) : new Date().getFullYear()
  if (y < 100) y += 2000
  const date = new Date(y, mo - 1, d)
  if (date.getMonth() !== mo - 1 || date.getDate() !== d) return null
  return toISO(date)
}

export function clock(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec))
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`
}

export type PkgKind = 'none' | 'active' | 'soon' | 'paused' | 'expired' | 'upcoming'

export interface PkgStatus {
  kind: PkgKind
  /** Số ngày còn lại tới ngày hết hạn */
  left: number
  /** 0..1 đã dùng */
  progress: number
}

export const SOON_DAYS = 7

export function pkgStatus(c: Client, t: ISODate = today()): PkgStatus {
  const p = c.pkg
  if (!p) return { kind: 'none', left: 0, progress: 0 }
  const total = Math.max(1, diffDays(p.start, p.end))
  const used = Math.min(total, Math.max(0, diffDays(p.start, t)))
  const left = diffDays(t, p.end)
  const progress = used / total
  if (c.pause && c.pause.from <= t && t <= c.pause.to) return { kind: 'paused', left, progress }
  if (t < p.start) return { kind: 'upcoming', left, progress: 0 }
  if (left < 0) return { kind: 'expired', left, progress: 1 }
  if (left <= SOON_DAYS) return { kind: 'soon', left, progress }
  return { kind: 'active', left, progress }
}

/** Ngày hết hạn mới khi gia hạn thêm n ngày: nối tiếp hạn cũ, hoặc tính từ hôm nay nếu đã hết hạn */
export function renewEnd(c: Client, n: number, t: ISODate = today()): ISODate {
  if (!c.pkg) return addDays(t, n)
  const base = c.pkg.end < t ? t : c.pkg.end
  return addDays(base, n)
}
