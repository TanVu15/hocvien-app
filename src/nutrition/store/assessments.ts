import { create } from 'zustand'
import { Timestamp, collection, onSnapshot } from 'firebase/firestore'
import { ROOT, currentUid, db } from '@/lib/firebase'
import type { Assessment, WithId } from '@/types'
import type { WeightEntry } from '../../lib/types'

/**
 * "Đánh giá" cho trang Dinh dưỡng = nhật ký cân nặng của app mới
 * (hocvien/{uid}/clients/{id}/weights), mới nhất trước. App mới chưa đo %mỡ
 * nên chỉ có cân nặng; chỉ tiêu tính theo chiều cao + tuổi (Mifflin-St Jeor).
 */
interface AssessmentsState {
  byClient: Record<string, WithId<Assessment>[]>
  subscribe: (clientId: string, fallbackKg?: number | null) => () => void
}

function fromWeight(w: WeightEntry): WithId<Assessment> {
  const at = Timestamp.fromDate(new Date(`${w.date}T00:00:00`))
  return {
    id: w.id,
    date: at,
    weight: w.kg,
    measurements: {},
    movementScreenNotes: '',
    fitnessTests: {},
    nextAssessmentDue: at,
  }
}

export const useAssessments = create<AssessmentsState>((set) => ({
  byClient: {},

  subscribe: (clientId, fallbackKg) =>
    onSnapshot(collection(db, ROOT, currentUid(), 'clients', clientId, 'weights'), (snap) => {
      let list = snap.docs
        .map((d) => fromWeight({ ...(d.data() as WeightEntry), id: d.id }))
        .sort((a, b) => b.date.toMillis() - a.date.toMillis())
      // Chưa ghi cân lần nào thì dùng cân nặng ban đầu trong hồ sơ.
      if (!list.length && fallbackKg)
        list = [fromWeight({ id: 'start', date: new Date().toISOString().slice(0, 10), kg: fallbackKg, createdAt: 0 })]
      set((s) => ({ byClient: { ...s.byClient, [clientId]: list } }))
    }),
}))
