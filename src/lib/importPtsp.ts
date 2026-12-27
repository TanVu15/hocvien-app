import { collection, doc, getDoc, getDocs, query, setDoc, where, writeBatch } from 'firebase/firestore'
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

/** Hai tài khoản PT của app PTSp cũ, trùng với isPT() trong firestore.rules. Người khác không có gì để chép. */
const PTSP_UIDS = ['BCLosipp0EWQr37l72y4hjVuhp22', 'dKXXOmsTKFSwUaZ0VYAmeSnnWcw2']
export const isPtspAccount = (uid: string) => PTSP_UIDS.includes(uid)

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

/* ---------- Giáo án + lịch sử buổi tập ---------- */

interface OldProgram {
  name?: string
  status?: string
  weeks?: { weekNumber?: number; sessions?: { name?: string; exercises?: { exerciseId: string; sets?: number; reps?: string }[] }[] }[]
}

interface OldLog {
  sessionDate?: Ts
  ptNotes?: string
  exercisesPerformed?: { exerciseId: string; sets?: { reps?: number; weight?: number; rpe?: number }[] }[]
}

export interface TrainingImportResult {
  plans: number
  workouts: number
  skippedPlans: number
  skippedWorkouts: number
}

/**
 * Chép giáo án và nhật ký buổi tập của PTSp sang app mới:
 *  - Mỗi buổi trong tuần đầu của giáo án ĐANG DÙNG → một Giáo án RIÊNG của học viên
 *    ("Tên giáo án · Buổi …"), kg gợi ý = mức tạ nặng nhất lần tập gần nhất.
 *  - Mỗi log buổi tập (mọi giáo án, kể cả đã lưu trữ) → một buổi trong Lịch sử,
 *    đủ từng set (kg × reps), ghi chú PT giữ nguyên.
 * Mã tài liệu cố định theo mã bên PTSp nên chạy lại không bị trùng. Chỉ ĐỌC PTSp.
 * Chỉ chép cho học viên đã có bên app mới (chép học viên trước).
 */
export async function importTrainingFromPtsp(uid: string): Promise<TrainingImportResult> {
  const res: TrainingImportResult = { plans: 0, workouts: 0, skippedPlans: 0, skippedWorkouts: 0 }

  // Tên bài: bài có sẵn + bài PT tự tạo bên PTSp
  const names: Record<string, string> = { ...(await import('./ptspExerciseNames')).PTSP_EXERCISE_NAMES }
  try {
    const custom = await getDocs(collection(db, 'exercises'))
    custom.forEach((d) => {
      const n = (d.data() as { name?: string }).name
      if (n) names[d.id] = n
    })
  } catch {
    /* không đọc được thư viện riêng thì dùng tên có sẵn */
  }
  const nameOf = (id: string) => names[id] ?? 'Bài tập cũ'

  const snap = await getDocs(query(collection(db, 'clients'), where('ownerId', '==', uid)))
  for (const cd of snap.docs) {
    const target = doc(db, ROOT, uid, 'clients', cd.id)
    if (!(await getDoc(target)).exists()) continue

    const programs = await getDocs(collection(db, 'clients', cd.id, 'programs'))
    for (const pd of programs.docs) {
      const prog = pd.data() as OldProgram
      const progName = prog.name?.trim() || 'Giáo án cũ'
      const logs = (await getDocs(collection(db, 'clients', cd.id, 'programs', pd.id, 'logs'))).docs
        .map((l) => ({ id: l.id, ...(l.data() as OldLog) }))
        .map((l) => ({ ...l, at: toDate(l.sessionDate) ?? new Date() }))
        .sort((a, b) => b.at.getTime() - a.at.getTime())

      // Mức tạ nặng nhất lần gần nhất của từng bài — làm kg gợi ý cho giáo án
      const lastKg = new Map<string, number>()
      for (const l of logs)
        for (const e of l.exercisesPerformed ?? []) {
          if (lastKg.has(e.exerciseId)) continue
          const top = Math.max(0, ...(e.sets ?? []).map((s) => s.weight ?? 0))
          if (top > 0) lastKg.set(e.exerciseId, top)
        }

      if (prog.status !== 'archived') {
        const week = (prog.weeks ?? []).find((w) => (w.sessions ?? []).some((s) => (s.exercises ?? []).length))
        const sessions = (week?.sessions ?? []).filter((s) => (s.exercises ?? []).length)
        for (let i = 0; i < sessions.length; i++) {
          const s = sessions[i]
          const ref = doc(db, ROOT, uid, 'plans', `ptsp-${pd.id}-${i}`)
          if ((await getDoc(ref)).exists()) {
            res.skippedPlans++
            continue
          }
          const label = sessions.length > 1 ? ` · ${s.name?.trim() || `Buổi ${i + 1}`}` : ''
          await setDoc(ref, {
            clientId: cd.id,
            name: `${progName}${label}`,
            items: (s.exercises ?? []).map((e) => ({
              name: nameOf(e.exerciseId),
              sets: String(e.sets ?? 3),
              reps: e.reps ?? '10',
              kg: lastKg.has(e.exerciseId) ? String(lastKg.get(e.exerciseId)) : '',
            })),
            updatedAt: Date.now(),
            importedFrom: 'ptsp',
          })
          res.plans++
        }
      }

      for (const l of logs) {
        const ref = doc(db, ROOT, uid, 'workouts', `ptsp-${l.id}`)
        if ((await getDoc(ref)).exists()) {
          res.skippedWorkouts++
          continue
        }
        const t = l.at.getTime()
        await setDoc(ref, {
          clientId: cd.id,
          date: iso(l.at),
          startedAt: t,
          endedAt: t,
          planId: null,
          planName: progName,
          exercises: (l.exercisesPerformed ?? []).map((e) => ({
            name: nameOf(e.exerciseId),
            plan: null,
            sets: (e.sets ?? []).map((s) => ({
              kg: s.weight ? String(s.weight) : '',
              reps: s.reps ? String(s.reps) : '',
              done: true,
            })),
          })),
          note: [l.ptNotes?.trim(), 'Chuyển từ PTSp'].filter(Boolean).join(' · '),
          importedFrom: 'ptsp',
        })
        res.workouts++
      }
    }
  }
  return res
}
