import { create } from 'zustand'
import { Timestamp, collection, doc, onSnapshot, updateDoc } from 'firebase/firestore'
import { ROOT, currentUid, db } from '@/lib/firebase'
import type { Client, Gender, NutritionPrefs, WithId } from '@/types'
import type { Appointment, Client as HvClient } from '../../lib/types'

/**
 * Học viên cho trang Dinh dưỡng — đọc thẳng từ hocvien/{uid}/clients của app
 * mới rồi đổi sang dạng hồ sơ mà code dinh dưỡng (chép từ PTSp) đang dùng.
 * Số buổi/tuần lấy từ lịch lặp hằng tuần; chưa có lịch thì coi là 3 buổi.
 */
interface ClientsState {
  clients: WithId<Client>[]
  loading: boolean
  error: string | null
  subscribe: () => () => void
  setNutritionPrefs: (id: string, patch: NutritionPrefs) => Promise<void>
  getById: (id: string) => WithId<Client> | undefined
}

function toClient(c: HvClient, appts: Appointment[]): WithId<Client> {
  const year = Number(c.birthYear)
  const now = new Date().getFullYear()
  const weekly = appts
    .filter((a) => a.clientId === c.id)
    .reduce((n, a) => n + (a.repeat?.length ?? 0), 0)
  return {
    id: c.id,
    name: c.name,
    phone: c.phone,
    age: year > 1900 && year <= now ? now - year : 0,
    gender: (c.gender ?? 'other') as Gender,
    heightCm: c.heightCm ?? undefined,
    goals: c.goal
      ? c.goal
          .split(/[,;·/+\n]| và /)
          .map((s) => s.trim())
          .filter(Boolean)
      : [],
    injuries: '',
    pinnedWarnings: [],
    constraints: { sessionsPerWeek: weekly || 3, sessionDuration: 60, equipment: '' },
    nutritionPrefs: c.nutritionPrefs,
    startWeight: c.startWeight,
    createdAt: Timestamp.fromMillis(c.createdAt || 0),
  }
}

export const useClients = create<ClientsState>((set, get) => ({
  clients: [],
  loading: true,
  error: null,

  subscribe: () => {
    const uid = currentUid()
    let raw: HvClient[] = []
    let appts: Appointment[] = []
    const emit = () =>
      set({
        clients: raw
          .map((c) => toClient(c, appts))
          .sort((a, b) => a.name.localeCompare(b.name, 'vi')),
        loading: false,
        error: null,
      })
    const onErr = (err: Error) => set({ error: err.message, loading: false })
    const u1 = onSnapshot(
      collection(db, ROOT, uid, 'clients'),
      (snap) => {
        raw = snap.docs.map((d) => ({ ...(d.data() as HvClient), id: d.id }))
        emit()
      },
      onErr,
    )
    const u2 = onSnapshot(
      collection(db, ROOT, uid, 'appointments'),
      (snap) => {
        appts = snap.docs.map((d) => ({ ...(d.data() as Appointment), id: d.id }))
        emit()
      },
      onErr,
    )
    return () => {
      u1()
      u2()
    }
  },

  setNutritionPrefs: async (id, patch) => {
    // Ghi theo đường dẫn field để không đè mục mà máy khác vừa sửa.
    const fields = Object.fromEntries(
      Object.entries(patch).map(([k, v]) => [`nutritionPrefs.${k}`, v]),
    )
    if (Object.keys(fields).length) await updateDoc(doc(db, ROOT, currentUid(), 'clients', id), fields)
  },

  getById: (id) => get().clients.find((c) => c.id === id),
}))
