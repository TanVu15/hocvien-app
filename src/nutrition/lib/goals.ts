import { normalizeVi } from '@/lib/normalize'
import type { Goal } from '@/types'

/**
 * NHẬN DIỆN MỤC TIÊU TỪ CHỮ PT GÕ.
 *
 * Ô «Mục tiêu» là TagInput nhập tự do — danh sách gợi ý chỉ là gợi ý. Trước đây
 * mọi nơi đều so khớp chính xác chuỗi trong `Goal`, nên "giảm cân", "giam can"
 * hay "sức khoẻ chung" (viết 'oẻ' thay vì 'ỏe') đều KHÔNG khớp và rơi hết về
 * mặc định «sức khỏe chung» — tức là kê calo DUY TRÌ cho một người đang muốn
 * giảm, mà không có dòng cảnh báo nào trên UI.
 *
 * Bảng dưới quy các cách gõ thường gặp về đúng mục tiêu, so sau khi bỏ dấu.
 * Chỉ nhận cách gọi PT thật sự hay dùng; không đoán những từ mơ hồ ("khoẻ
 * hơn", "đẹp hơn") — đoán sai ở đây là kê sai calo.
 */
const GOAL_ALIASES: Record<Goal, string[]> = {
  'giảm cân': [
    'giam can',
    'giam can nang',
    'giam kg',
    'giam beo',
    'xuong can',
    'sut can',
    'ep can',
    'weight loss',
  ],
  'giảm mỡ': [
    'giam mo',
    'giam mo bung',
    'giam mo thua',
    'giam ty le mo',
    'giam phan tram mo',
    'siet can',
    'siet mo',
    'cat mo',
    'dot mo',
    'san chac',
    'fat loss',
    'cut',
  ],
  'tăng cơ': [
    'tang co',
    'tang co bap',
    'tang can',
    'len co',
    'len can',
    'tang size',
    'to hon',
    'bulk',
    'muscle gain',
  ],
  'tăng sức mạnh': [
    'tang suc manh',
    'suc manh',
    'nang ta nang',
    'day ta nang',
    'powerlifting',
    'strength',
  ],
  'phục hồi': [
    'phuc hoi',
    'hoi phuc',
    'phuc hoi chan thuong',
    'tri lieu',
    'vat ly tri lieu',
    'rehab',
  ],
  'sức khỏe chung': [
    'suc khoe chung',
    'suc khoe',
    'giu dang',
    'giu can',
    'duy tri',
    'van dong deu',
    'general health',
  ],
}

/**
 * Thứ tự ưu tiên khi học viên khai nhiều mục tiêu.
 *
 * «phục hồi» đứng đầu: đang lành thương thì không siết, bất kể còn mục tiêu gì
 * khác. «giảm mỡ» đứng trước «giảm cân» để hồ sơ cũ (đang gắn thẻ 'giảm mỡ')
 * giữ nguyên phác đồ như trước khi có mục tiêu mới; ai muốn phác đồ giảm cân
 * thì bỏ thẻ 'giảm mỡ' đi.
 */
export const GOAL_PRIORITY: Goal[] = [
  'phục hồi',
  'giảm mỡ',
  'giảm cân',
  'tăng cơ',
  'tăng sức mạnh',
  'sức khỏe chung',
]

/** Một chữ PT gõ → mục tiêu chuẩn, hoặc undefined nếu không nhận ra. */
export function normalizeGoal(raw: string): Goal | undefined {
  const text = normalizeVi(raw)
  if (!text) return undefined
  // Khớp đúng nguyên chuỗi trước — "giảm cân" chỉ là "giảm cân".
  for (const goal of GOAL_PRIORITY) {
    if (GOAL_ALIASES[goal].includes(text)) return goal
  }
  // Rồi mới tới khớp một phần, cho những thẻ viết dài: "giảm cân sau sinh",
  // "muốn tăng cơ ngực". Duyệt theo thứ tự ưu tiên để thẻ kiểu "giảm cân giảm
  // mỡ" rơi vào đúng mục tiêu đứng trước.
  for (const goal of GOAL_PRIORITY) {
    if (GOAL_ALIASES[goal].some((alias) => text.includes(alias))) return goal
  }
  return undefined
}

/** Danh sách mục tiêu PT gõ → các mục tiêu chuẩn nhận ra được (giữ thứ tự, bỏ trùng). */
export function normalizeGoals(goals: string[]): Goal[] {
  const out: Goal[] = []
  for (const raw of goals) {
    const g = normalizeGoal(raw)
    if (g && !out.includes(g)) out.push(g)
  }
  return out
}

/**
 * Mục tiêu CHÍNH để kê phác đồ: mục tiêu ưu tiên cao nhất trong số nhận ra
 * được. Không nhận ra cái nào → undefined; nơi gọi tự quyết định mặc định và
 * nói cho PT biết mình đang dùng mặc định gì.
 */
export function primaryGoal(goals: string[]): Goal | undefined {
  const found = normalizeGoals(goals)
  return GOAL_PRIORITY.find((g) => found.includes(g))
}
