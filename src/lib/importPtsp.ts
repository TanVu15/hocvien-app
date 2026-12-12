import { collection, doc, getDoc, getDocs, query, where, writeBatch } from 'firebase/firestore'
import { db, ROOT } from './firebase'
import { diffDays, today } from './dates'
import type { Client } from './types'

/**
 * Chép học viên của app PTSp cũ (collection `clients`, field ownerId = UID) sang
 * app mới (hocvien/{uid}/clients). Chạy ngay trên tài khoản đang đăng nhập —
 * hai app dùng chung project nên cùng UID, rules cũ cho PT đọc học viên của mình.
 *
 * Chỉ ĐỌC dữ liệu PTSp. Học viên đã có bên app mới (cùng mã) thì bỏ qua để
 * không đè lên những gì đã sửa, nên bấm lại nhiều lần cũng không trùng.
 *
 * Lấy: tên, SĐT, mục tiêu + chấn thương/cảnh báo, năm sinh, giới tính, chiều
 * cao, thời hạn học (thành gói theo ngày), cân nặng trong các lần đánh giá,
 * lựa chọn dinh dưỡng (món quen, món đổi, khẩu phần).
 * Không lấy: giáo án, log buổi tập, lịch hẹn cũ.
 */

type Ts = { toDate?: () => Date; seconds?: number } | string | number | null | undefined

interface OldClient {
  name?: string
  phone?: string
  age?: number
  gender?: string
  heightCm?: number
  goals?: string[]
  injuries?: string
  pinnedWarnings?: string[]
  startDate?: string
  endDate?: string
  nutritionPrefs?: Client['nutritionPrefs']
  createdAt?: Ts
}

const pad = (n: number) => String(n).padStart(2, '0')
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
function toDate(v: Ts): Date | null {
  if (!v) return null
  if (typeof v === 'object' && typeof v.toDate === 'function') return v.toDate()
  if (typeof v === 'object' && typeof v.seconds === 'number') return new Date(v.seconds * 1000)
  if (typeof v === 'string' || typeof v === 'number') {
    const d = new Date(v)
    return isNaN(d.getTime()) ? null : d
  }
  return null
}

export interface ImportResult {
  found: number
  copied: string[]
  skipped: string[]
}

export async function importFromPtsp(uid: string): Promise<ImportResult> {
  const snap = await getDocs(query(collection(db, 'clients'), where('ownerId', '==', uid)))
  const res: ImportResult = { found: snap.size, copied: [], skipped: [] }

  for (const d of snap.docs) {
    const c = d.data() as OldClient
    const name = c.name?.trim() || 'Chưa có tên'
    const target = doc(db, ROOT, uid, 'clients', d.id)
    if ((await getDoc(target)).exists()) {
      res.skipped.push(name)
      continue
    }

    const created = toDate(c.createdAt) ?? new Date()
    const start = c.startDate || iso(created)
    const end = c.endDate || null

    const assessments = await getDocs(collection(db, 'clients', d.id, 'assessments'))
    const byDay = new Map<string, number>()
    assessments.docs
      .map((a) => a.data() as { weight?: number; date?: Ts })
      .filter((a) => typeof a.weight === 'number' && a.weight > 0)
      .map((a) => ({ date: iso(toDate(a.date) ?? created), kg: Math.round(a.weight! * 10) / 10 }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .forEach((w) => byDay.set(w.date, w.kg)) // trùng ngày: lấy lần đo sau
    const weights = [...byDay].map(([date, kg]) => ({ date, kg }))

    const goal = [
      (c.goals ?? []).join(', '),
      c.injuries ? `Chấn thương/lưu ý: ${c.injuries}` : '',
      (c.pinnedWarnings ?? []).length ? `Cảnh báo: ${c.pinnedWarnings!.join('; ')}` : '',
    ]
      .filter(Boolean)
      .join(' · ')

    const pkg = end ? { days: Math.max(1, diffDays(start, end)), start, end, price: '' } : null
    const client: Omit<Client, 'id'> & { importedFrom: string } = {
      name,
      phone: c.phone ?? '',
      social: '',
      birthYear: c.age ? String(new Date().getFullYear() - c.age) : '',
      goal,
      startWeight: weights[0]?.kg ?? null,
      pkg,
      pause: null,
      createdAt: created.getTime(),
      gender: c.gender === 'male' || c.gender === 'female' ? c.gender : undefined,
      heightCm: c.heightCm ?? null,
      nutritionPrefs: c.nutritionPrefs,
      importedFrom: 'ptsp',
    }

    const batch = writeBatch(db)
    batch.set(target, client)
    if (pkg) {
      batch.set(doc(target, 'events', 'ptsp-start'), {
        type: 'start',
        at: start,
        days: pkg.days,
        endBefore: null,
        endAfter: end,
        note: 'Chuyển từ PTSp',
        createdAt: created.getTime(),
      })
    }
    for (const w of weights) batch.set(doc(target, 'weights', w.date), { ...w, createdAt: Date.now() })
    await batch.commit()
    res.copied.push(name + (end && end < today() ? ' (đã hết hạn)' : ''))
  }
  return res
}
