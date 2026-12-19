/** Ngày dạng chuỗi YYYY-MM-DD theo giờ máy (không lệch múi giờ). */
export type ISODate = string

export interface Pkg {
  /** Tổng số ngày của gói hiện tại (đã cộng các lần gia hạn) */
  days: number
  start: ISODate
  /** Ngày hết hạn (đã cộng lùi các lần bảo lưu) */
  end: ISODate
  price?: string
}

export interface Pause {
  from: ISODate
  to: ISODate
  reason?: string
}

export interface Client {
  id: string
  name: string
  phone: string
  social: string
  birthYear: string
  goal: string
  startWeight: number | null
  pkg: Pkg | null
  /** Lần bảo lưu gần nhất (đang hoặc sắp diễn ra) */
  pause: Pause | null
  createdAt: number
  /** Giới tính — để tính chỉ tiêu dinh dưỡng (BMR). */
  gender?: 'male' | 'female'
  /** Chiều cao (cm) — để tính chỉ tiêu dinh dưỡng khi chưa đo %mỡ. */
  heightCm?: number | null
  /** Lựa chọn ở trang Dinh dưỡng: món quen, món đã đổi, khẩu phần chỉnh tay. */
  nutritionPrefs?: import('../nutrition/types').NutritionPrefs
}

export type PkgEventType = 'start' | 'renew' | 'pause' | 'edit'

export interface PkgEvent {
  id: string
  type: PkgEventType
  at: ISODate
  days: number
  endBefore: ISODate | null
  endAfter: ISODate
  from?: ISODate
  to?: ISODate
  note?: string
  amount?: string
  createdAt: number
}

export interface WeightEntry {
  id: string
  date: ISODate
  kg: number
  createdAt: number
}

export interface PlanItem {
  name: string
  sets: string
  reps: string
  kg: string
}

export interface Plan {
  id: string
  /** Học viên sở hữu giáo án; trống = giáo án mẫu dùng chung để nhân bản */
  clientId?: string | null
  name: string
  items: PlanItem[]
  updatedAt: number
}

export interface Appointment {
  id: string
  clientId: string
  planId: string | null
  /** Ngày bắt đầu (lịch lặp) hoặc ngày duy nhất */
  date: ISODate
  time: string
  /** Thứ lặp lại hằng tuần: 0 = T2 … 6 = CN. Rỗng = một lần. */
  repeat: number[]
  /** Những ngày đã huỷ của lịch lặp */
  skip?: ISODate[]
  /** PT nhóm 2 người (tập đôi): học viên thứ hai của buổi */
  partnerId?: string | null
}

export interface WorkoutSet {
  kg: string
  reps: string
  done: boolean
}

export interface WorkoutExercise {
  name: string
  plan: PlanItem | null
  sets: WorkoutSet[]
}

export interface Workout {
  id: string
  clientId: string
  date: ISODate
  startedAt: number
  endedAt: number
  planId: string | null
  planName: string
  exercises: WorkoutExercise[]
  note: string
  /** Buổi tập đôi: người tập cùng */
  partnerId?: string | null
  partnerName?: string
}
