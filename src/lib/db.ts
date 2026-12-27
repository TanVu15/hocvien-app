import { useEffect, useState } from 'react'
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { db, ROOT } from './firebase'
import { addDays, diffDays, renewEnd, today } from './dates'
import type { Appointment, Client, ISODate, Plan, PlanItem, PkgEvent, WeightEntry, Workout } from './types'

/* ---------- Đường dẫn ---------- */

const p = {
  clients: (uid: string) => [ROOT, uid, 'clients'],
  client: (uid: string, id: string) => [ROOT, uid, 'clients', id],
  events: (uid: string, cid: string) => [ROOT, uid, 'clients', cid, 'events'],
  weights: (uid: string, cid: string) => [ROOT, uid, 'clients', cid, 'weights'],
  workouts: (uid: string) => [ROOT, uid, 'workouts'],
  plans: (uid: string) => [ROOT, uid, 'plans'],
  appts: (uid: string) => [ROOT, uid, 'appointments'],
}
export const paths = p

const col = (seg: string[]) => collection(db, seg[0], ...seg.slice(1))
const ref = (seg: string[]) => doc(db, seg[0], ...seg.slice(1))

/* ---------- Đọc dữ liệu trực tiếp (tự cập nhật) ---------- */

export interface Live<T> {
  data: T
  loading: boolean
  error: string | null
}

export function useCol<T extends { id: string }>(seg: string[] | null, whereEq?: [string, string]): Live<T[]> {
  const key = JSON.stringify([seg, whereEq])
  const [state, setState] = useState<Live<T[]>>({ data: [], loading: true, error: null })
  useEffect(() => {
    if (!seg) return
    const q = whereEq ? query(col(seg), where(whereEq[0], '==', whereEq[1])) : col(seg)
    return onSnapshot(
      q,
      (snap) => setState({ data: snap.docs.map((d) => ({ ...(d.data() as Omit<T, 'id'>), id: d.id }) as T), loading: false, error: null }),
      (err) => setState({ data: [], loading: false, error: err.message }),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return state
}

export function useDocLive<T extends { id: string }>(seg: string[] | null): Live<T | null> {
  const key = JSON.stringify(seg)
  const [state, setState] = useState<Live<T | null>>({ data: null, loading: true, error: null })
  useEffect(() => {
    if (!seg) return
    return onSnapshot(
      ref(seg),
      (snap) => setState({ data: snap.exists() ? ({ ...(snap.data() as Omit<T, 'id'>), id: snap.id } as T) : null, loading: false, error: null }),
      (err) => setState({ data: null, loading: false, error: err.message }),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return state
}

export const useClients = (uid: string) => useCol<Client>(p.clients(uid))
export const useClient = (uid: string, id: string) => useDocLive<Client>(p.client(uid, id))
export const useEvents = (uid: string, cid: string) => useCol<PkgEvent>(p.events(uid, cid))
export const useWeights = (uid: string, cid: string) => useCol<WeightEntry>(p.weights(uid, cid))
export const usePlans = (uid: string) => useCol<Plan>(p.plans(uid))
export const useAppointments = (uid: string) => useCol<Appointment>(p.appts(uid))
export const useWorkouts = (uid: string, clientId?: string) =>
  useCol<Workout>(p.workouts(uid), clientId ? ['clientId', clientId] : undefined)

/* ---------- Học viên ---------- */

export type ClientInput = Omit<Client, 'id' | 'createdAt' | 'pkg' | 'pause'>

export async function createClient(
  uid: string,
  data: ClientInput,
  pkg: { days: number; start: ISODate; price: string } | null,
): Promise<string> {
  const end = pkg ? addDays(pkg.start, pkg.days) : null
  const created = await addDoc(col(p.clients(uid)), {
    ...data,
    pkg: pkg && end ? { days: pkg.days, start: pkg.start, end, price: pkg.price } : null,
    pause: null,
    createdAt: Date.now(),
  })
  if (pkg && end) {
    await addDoc(col(p.events(uid, created.id)), {
      type: 'start',
      at: pkg.start,
      days: pkg.days,
      endBefore: null,
      endAfter: end,
      amount: pkg.price,
      createdAt: Date.now(),
    } satisfies Omit<PkgEvent, 'id'>)
  }
  if (data.startWeight) {
    await setDoc(ref([...p.weights(uid, created.id), today()]), { date: today(), kg: data.startWeight, createdAt: Date.now() })
  }
  return created.id
}

export const updateClient = (uid: string, id: string, patch: Partial<Client>) => updateDoc(ref(p.client(uid, id)), patch)

export async function deleteClient(uid: string, id: string) {
  const batch = writeBatch(db)
  const appts = await getDocs(query(col(p.appts(uid)), where('clientId', '==', id)))
  appts.forEach((d) => batch.delete(d.ref))
  // Buổi tập đôi mà học viên này là người tập cùng: giữ lịch cho người còn lại
  const duo = await getDocs(query(col(p.appts(uid)), where('partnerId', '==', id)))
  duo.forEach((d) => batch.update(d.ref, { partnerId: null }))
  // Xoá thư mục con trước: Firestore không tự xoá theo, để sót thì không còn đường nào tìm lại
  await deleteAll([p.events(uid, id), p.weights(uid, id)])
  batch.delete(ref(p.client(uid, id)))
  await batch.commit()
}

/** Xoá hết tài liệu trong các collection. Mỗi batch Firestore tối đa 500 thao tác. */
async function deleteAll(cols: string[][]) {
  const refs = (await Promise.all(cols.map((c) => getDocs(col(c))))).flatMap((s) => s.docs.map((d) => d.ref))
  for (let i = 0; i < refs.length; i += 450) {
    const batch = writeBatch(db)
    refs.slice(i, i + 450).forEach((r) => batch.delete(r))
    await batch.commit()
  }
}

/** Xoá toàn bộ dữ liệu của một tài khoản. Học viên xoá sau cùng để đứt giữa chừng thì chạy lại vẫn tìm ra thư mục con. */
export async function wipeUserData(uid: string) {
  const clients = await getDocs(col(p.clients(uid)))
  await deleteAll(clients.docs.flatMap((d) => [p.events(uid, d.id), p.weights(uid, d.id)]))
  await deleteAll([p.appts(uid), p.plans(uid), p.workouts(uid)])
  await deleteAll([p.clients(uid)])
}

/* ---------- Gói tập: gia hạn, bảo lưu ---------- */

export async function renewPackage(uid: string, c: Client, days: number, amount: string) {
  const t = today()
  const newEnd = renewEnd(c, days, t)
  const expired = !c.pkg || c.pkg.end < t
  const pkg = expired ? { days, start: t, end: newEnd, price: amount } : { ...c.pkg!, days: c.pkg!.days + days, end: newEnd }
  await updateDoc(ref(p.client(uid, c.id)), { pkg })
  await addDoc(col(p.events(uid, c.id)), {
    type: expired ? 'start' : 'renew',
    at: t,
    days,
    endBefore: c.pkg?.end ?? null,
    endAfter: newEnd,
    amount,
    createdAt: Date.now(),
  } satisfies Omit<PkgEvent, 'id'>)
}

export async function pausePackage(uid: string, c: Client, from: ISODate, days: number, reason: string) {
  if (!c.pkg) return
  const to = addDays(from, days - 1)
  const newEnd = addDays(c.pkg.end, days)
  await updateDoc(ref(p.client(uid, c.id)), { pkg: { ...c.pkg, end: newEnd }, pause: { from, to, reason } })
  await addDoc(col(p.events(uid, c.id)), {
    type: 'pause',
    at: today(),
    days,
    endBefore: c.pkg.end,
    endAfter: newEnd,
    from,
    to,
    note: reason,
    createdAt: Date.now(),
  } satisfies Omit<PkgEvent, 'id'>)
}

/** Sửa tay ngày bắt đầu / kết thúc của gói (nhập sai, tặng thêm ngày, đổi lịch…) */
export async function editPackageDates(uid: string, c: Client, start: ISODate, end: ISODate, note: string) {
  const days = diffDays(start, end)
  const pkg = c.pkg ? { ...c.pkg, start, end, days } : { days, start, end, price: '' }
  await updateDoc(ref(p.client(uid, c.id)), { pkg })
  await addDoc(col(p.events(uid, c.id)), {
    type: 'edit',
    at: today(),
    days,
    endBefore: c.pkg?.end ?? null,
    endAfter: end,
    from: start,
    to: end,
    ...(note ? { note } : {}),
    createdAt: Date.now(),
  } satisfies Omit<PkgEvent, 'id'>)
}

/** Học viên quay lại tập sớm: trả lại số ngày bảo lưu chưa dùng */
export async function endPauseEarly(uid: string, c: Client) {
  if (!c.pkg || !c.pause) return
  const t = today()
  if (t > c.pause.to) return
  const firstUnused = t < c.pause.from ? c.pause.from : t
  const unused = diffDays(firstUnused, c.pause.to) + 1
  const newEnd = addDays(c.pkg.end, -unused)
  const pause = t <= c.pause.from ? null : { ...c.pause, to: addDays(t, -1) }
  await updateDoc(ref(p.client(uid, c.id)), { pkg: { ...c.pkg, end: newEnd }, pause })
  await addDoc(col(p.events(uid, c.id)), {
    type: 'pause',
    at: t,
    days: -unused,
    endBefore: c.pkg.end,
    endAfter: newEnd,
    note: 'Quay lại tập sớm, trả lại ngày bảo lưu chưa dùng',
    createdAt: Date.now(),
  } satisfies Omit<PkgEvent, 'id'>)
}

/* ---------- Cân nặng ---------- */

/** Mỗi ngày một số đo — cân lại trong ngày thì ghi đè */
export const saveWeight = (uid: string, cid: string, date: ISODate, kg: number) =>
  setDoc(ref([...p.weights(uid, cid), date]), { date, kg, createdAt: Date.now() })

export const deleteWeight = (uid: string, cid: string, id: string) => deleteDoc(ref([...p.weights(uid, cid), id]))

/* ---------- Giáo án ---------- */

export async function savePlan(uid: string, plan: Omit<Plan, 'id' | 'updatedAt'> & { id?: string }): Promise<string> {
  const { id, ...rest } = plan
  if (id) {
    await setDoc(ref([...p.plans(uid), id]), { ...rest, updatedAt: Date.now() })
    return id
  }
  const created = await addDoc(col(p.plans(uid)), { ...rest, updatedAt: Date.now() })
  return created.id
}

export const deletePlan = (uid: string, id: string) => deleteDoc(ref([...p.plans(uid), id]))

/* ---------- Lịch tập ---------- */

export const addAppointment = (uid: string, a: Omit<Appointment, 'id'>) => addDoc(col(p.appts(uid)), a)

export const updateAppointment = (uid: string, id: string, patch: Partial<Appointment>) =>
  updateDoc(ref([...p.appts(uid), id]), patch)

export const deleteAppointment = (uid: string, id: string) => deleteDoc(ref([...p.appts(uid), id]))

/* ---------- Buổi tập ---------- */

export async function saveWorkout(uid: string, w: Omit<Workout, 'id'>, saveBackToPlan: Plan | null) {
  await addDoc(col(p.workouts(uid)), w)
  if (!saveBackToPlan) return
  // Ghi ngược các bài đã đổi / thêm / bỏ vào giáo án cho buổi sau
  const items: PlanItem[] = w.exercises
    .filter((e) => e.name.trim())
    .map((e) => {
      const done = e.sets.filter((s) => s.done && s.kg)
      const top = done.reduce<string>((best, s) => (Number(s.kg.replace(',', '.')) > Number(best.replace(',', '.') || 0) ? s.kg : best), '')
      return {
        name: e.name.trim(),
        sets: String(e.sets.length),
        reps: e.plan?.reps || done[0]?.reps || '',
        kg: top || e.plan?.kg || '',
      }
    })
  // Giáo án mẫu chung thì không sửa mẫu: tạo bản riêng cho học viên này.
  if (!saveBackToPlan.clientId) {
    const mine = await getDocs(query(col(p.plans(uid)), where('clientId', '==', w.clientId)))
    const same = mine.docs.find((d) => (d.data() as Plan).name === saveBackToPlan.name)
    await savePlan(uid, { id: same?.id, clientId: w.clientId, name: saveBackToPlan.name, items })
    return
  }
  await savePlan(uid, { id: saveBackToPlan.id, clientId: saveBackToPlan.clientId, name: saveBackToPlan.name, items })
}

export const deleteWorkout = (uid: string, id: string) => deleteDoc(ref([...p.workouts(uid), id]))
