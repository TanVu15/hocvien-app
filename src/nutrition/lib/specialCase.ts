import { specialCaseById, specialCases } from '@/data/specialCases'
import { normalizeVi } from '@/lib/normalize'
import type {
  AdviceSex,
  Assessment,
  CaseDetectRule,
  Client,
  SpecialCaseProfile,
  WithId,
} from '@/types'

/**
 * Nhận diện trường hợp đặc thù từ hồ sơ + đánh giá gần nhất.
 *
 * Đây là GỢI Ý, không phải chẩn đoán: app chỉ ghép số đo với ngưỡng đã công bố
 * rồi nói vì sao nó khớp. PT xác nhận hoặc chọn ca khác bằng tay — nhiều ca chỉ
 * nhận ra được khi hỏi chuyện (sau sinh, PCOS, bệnh nền) chứ không nằm trong số.
 */

export interface CaseMatch {
  profile: SpecialCaseProfile
  /** Vì sao khớp — hiện thẳng lên UI để PT kiểm chứng. */
  reasons: string[]
  /** Khớp bằng từ khoá trong hồ sơ (chắc chắn hơn) hay chỉ bằng số đo. */
  fromKeyword: boolean
}

export interface CaseDetectInput {
  sex?: string
  age?: number
  heightCm?: number
  weight?: number
  bodyFatPercent?: number
  waist?: number
  /** Mục tiêu + chấn thương + cảnh báo ghim, gộp lại để dò từ khoá. */
  text?: string
}

/** Giới dùng cho khuyến nghị; 'other'/thiếu → undefined (không áp khung nào). */
export function adviceSexOf(gender: string | undefined): AdviceSex | undefined {
  return gender === 'male' || gender === 'female' ? gender : undefined
}

export function bmiOf(weight?: number, heightCm?: number): number | undefined {
  if (!weight || !heightCm || heightCm < 100) return undefined
  const m = heightCm / 100
  return weight / (m * m)
}

/** Gom hồ sơ + đánh giá gần nhất thành đầu vào nhận diện. */
export function detectInputFrom(
  client: Client,
  assessment?: WithId<Assessment>,
): CaseDetectInput {
  return {
    sex: client.gender,
    age: client.age,
    heightCm: client.heightCm,
    weight: assessment?.weight,
    bodyFatPercent: assessment?.bodyFatPercent,
    waist: assessment?.measurements.waist,
    text: [
      ...client.goals,
      client.injuries,
      ...client.pinnedWarnings,
      assessment?.movementScreenNotes ?? '',
    ].join(' · '),
  }
}

/** Một rule khớp khi MỌI điều kiện đã khai đều đúng và đủ dữ liệu để xét. */
function matchRule(
  rule: CaseDetectRule,
  input: CaseDetectInput,
  bmi: number | undefined,
): string[] | null {
  const reasons: string[] = []

  if (rule.sex && input.sex !== rule.sex) return null

  if (rule.ageMin !== undefined || rule.ageMax !== undefined) {
    if (input.age === undefined) return null
    if (rule.ageMin !== undefined && input.age < rule.ageMin) return null
    if (rule.ageMax !== undefined && input.age > rule.ageMax) return null
    reasons.push(`${input.age} tuổi`)
  }

  if (rule.bmiMin !== undefined || rule.bmiMax !== undefined) {
    if (bmi === undefined) return null
    if (rule.bmiMin !== undefined && bmi < rule.bmiMin) return null
    if (rule.bmiMax !== undefined && bmi > rule.bmiMax) return null
    reasons.push(`BMI ${bmi.toFixed(1)}`)
  }

  if (rule.bodyFatMin !== undefined || rule.bodyFatMax !== undefined) {
    if (input.bodyFatPercent === undefined) return null
    if (rule.bodyFatMin !== undefined && input.bodyFatPercent < rule.bodyFatMin) return null
    if (rule.bodyFatMax !== undefined && input.bodyFatPercent > rule.bodyFatMax) return null
    reasons.push(`${input.bodyFatPercent}% mỡ`)
  }

  if (rule.waistMin !== undefined) {
    if (input.waist === undefined || input.waist < rule.waistMin) return null
    reasons.push(`vòng eo ${input.waist} cm`)
  }

  if (rule.keywords?.length) {
    const hay = normalizeVi(input.text ?? '')
    const hit = rule.keywords.find((k) => hay.includes(normalizeVi(k)))
    if (!hit) return null
    reasons.push(`hồ sơ có nhắc «${hit}»`)
  }

  // Rule rỗng (không điều kiện nào) không được coi là khớp — tránh gợi ý bừa.
  return reasons.length ? reasons : null
}

/**
 * Các ca khớp, ca nhận ra từ từ khoá trong hồ sơ xếp trước ca chỉ khớp số đo:
 * "học viên tự nói mình mới sinh" đáng tin hơn "BMI rơi vào dải này".
 */
export function detectSpecialCases(input: CaseDetectInput): CaseMatch[] {
  const bmi = bmiOf(input.weight, input.heightCm)
  const matches: CaseMatch[] = []

  for (const profile of specialCases) {
    if (profile.appliesTo !== 'any' && profile.appliesTo !== input.sex) continue
    for (const rule of profile.detect ?? []) {
      const reasons = matchRule(rule, input, bmi)
      if (!reasons) continue
      matches.push({ profile, reasons, fromKeyword: Boolean(rule.keywords?.length) })
      break // mỗi ca chỉ báo một lần, lấy rule khớp đầu tiên
    }
  }

  return matches.sort((a, b) => Number(b.fromKeyword) - Number(a.fromKeyword))
}

/** Ca theo id — dùng khi PT đã chọn tay và app cần đọc lại phác đồ. */
export function specialCaseOf(id: string | undefined): SpecialCaseProfile | undefined {
  return id ? specialCaseById.get(id) : undefined
}

/** Ca hợp lệ với giới này — dùng để đổ danh sách chọn tay. */
export function casesForSex(sex: AdviceSex | undefined): SpecialCaseProfile[] {
  return specialCases.filter((c) => c.appliesTo === 'any' || c.appliesTo === sex)
}
