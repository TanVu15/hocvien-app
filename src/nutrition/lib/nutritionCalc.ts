import { mealPlans, nutritionProtocols, vietFoods } from '@/data/nutrition'
import { sexGuideFor } from '@/data/sexGuides'
import { primaryGoal } from '@/lib/goals'
import { specialCaseOf } from '@/lib/specialCase'
import type {
  BudgetTier,
  FoodItem,
  Goal,
  Macros,
  MealPlan,
  NutritionProtocol,
  SexGuide,
  SpecialCaseProfile,
  WithId,
} from '@/types'

/**
 * Chỉ tiêu dinh dưỡng cá nhân hoá.
 *
 * TDEE: ưu tiên Katch-McArdle (BMR từ khối nạc) khi có %mỡ — chính xác hơn cho
 * người tập; không có %mỡ thì dùng Mifflin-St Jeor (cần chiều cao, tuổi, giới).
 * Hệ số vận động lấy theo số buổi tập/tuần, cộng phần NEAT nghề nghiệp.
 *
 * Macro: đạm & béo tính theo g/kg (theo phác đồ mục tiêu), carb là phần calo còn
 * lại. Mọi số chỉ là ĐIỂM KHỞI ĐẦU — chốt lại bằng phản hồi cân nặng 2–4 tuần.
 *
 * Thứ tự chồng lớp: phác đồ theo MỤC TIÊU → ghi đè theo CA ĐẶC THÙ (skinny fat,
 * sau sinh…) → sàn an toàn theo GIỚI (sàn béo của nữ). Lớp sau chỉ sửa những gì
 * nó khai; mọi lần ghi đè đều được ghi lại trong `overrides` để PT thấy vì sao
 * số khác với phác đồ gốc.
 *
 * Nguồn khung số: xem đầu src/data/nutrition.ts, src/data/sexGuides.ts và
 * src/data/specialCases.ts.
 */

export interface MacroRange {
  min: number
  max: number
}

export interface NutritionTargets {
  /** kcal/ngày mục tiêu (đã chỉnh theo mục tiêu). */
  calories?: number
  /** TDEE ước tính (duy trì) — để PT thấy mình đang cắt/cộng bao nhiêu. */
  tdee?: number
  /** Công thức đã dùng: 'katch' (có %mỡ) | 'mifflin' (có chiều cao) | undefined. */
  method?: 'katch' | 'mifflin'
  proteinG: MacroRange
  fatG: MacroRange
  /** Chỉ tính được khi có calories. */
  carbG?: MacroRange
  fiberG: MacroRange
  waterMl: number
  /** Đạm mỗi bữa (g) theo 0.4 g/kg — Schoenfeld & Aragon 2018. */
  proteinPerMealG: number
  /** Cơ sở của con số trên, để hiện đúng chú thích khi ca nâng sàn mỗi bữa. */
  proteinPerMealNote: string
  /** Số bữa gợi ý để đạt tổng đạm. */
  mealsPerDay: number
  /** kg thay đổi mỗi tuần kỳ vọng (âm = giảm). */
  weeklyChangeKg: MacroRange
  /** Nhãn cách chỉnh calo, vd "thâm hụt 15–20% TDEE". */
  calorieNote: string
  protocol: NutritionProtocol
  /** Lý do thiếu calo — hiện lên UI để PT biết cần bổ sung số đo gì. */
  missingForCalories?: string
  /** Bộ khuyến nghị theo giới đang áp (undefined khi giới là 'other'/chưa rõ). */
  sexGuide?: SexGuide
  /** Ca đặc thù đang áp — nguồn của phần lớn các ghi đè. */
  specialCase?: SpecialCaseProfile
  /** Diễn giải từng lần ghi đè so với phác đồ mục tiêu. */
  overrides: string[]
  /**
   * Khung g/kg THỰC SỰ đã dùng sau khi chồng ca đặc thù & sàn theo giới —
   * UI phải hiện số này, không phải số gốc của phác đồ.
   */
  effective: {
    proteinPerKg: [number, number]
    fatPerKg: [number, number]
    weeklyWeightChangePct: [number, number]
  }
  /** Năng lượng khả dụng ước tính — chỉ tính được khi biết %mỡ. */
  energyAvailability?: EnergyAvailability
  /** Đạm quy ra khối nạc — chỉ có khi biết %mỡ và phác đồ đang ăn thâm hụt. */
  proteinVsLean?: ProteinVsLean
}

/**
 * Năng lượng khả dụng (EA) = (calo ăn vào − calo tiêu cho tập) / kg khối nạc.
 * Dưới ~30 kcal/kg khối nạc/ngày là vùng nguy cơ REDs (IOC 2023).
 */
export interface EnergyAvailability {
  kcalPerKgLean: number
  floor: number
  low: boolean
}

/**
 * Đối chiếu mức đạm đã kê với khung bằng chứng, quy về KHỐI NẠC.
 *
 * Vì sao cần: phác đồ kê đạm theo g/kg cân nặng thật, nên mỗi kg mỡ cũng được
 * tính đạm. Với người %mỡ cao, cùng dải "1.8–2.4 g/kg" quy ra tới 3.7–4.0 g/kg
 * khối nạc — vượt trần khung 2.3–3.1 g/kg khối nạc: vừa tốn tiền, vừa chiếm hết
 * quỹ calo khiến tinh bột bị nén tới đáy. Chỉ đối chiếu được khi PT có %mỡ, và
 * chỉ có nghĩa khi đang ăn thâm hụt.
 */
export interface ProteinVsLean {
  perKgLeanMin: number
  perKgLeanMax: number
  /** Mức giữa dải — chính là mức app dùng để khớp thực đơn, nên cảnh báo theo nó. */
  perKgLeanMid: number
  floor: number
  ceiling: number
  over: boolean
  under: boolean
}

/** Khung đạm khi siết cân, tính trên khối nạc — Helms 2014 / ISSN 2017. */
const PROTEIN_LEAN_FLOOR = 2.3
const PROTEIN_LEAN_CEILING = 3.1

/** Ước tính calo tiêu cho một buổi tập tạ — dùng để tính EA, không phải để kê. */
const KCAL_PER_SESSION = 350

const HEALTH_FALLBACK: Goal = 'sức khỏe chung'

/**
 * Phác đồ theo mục tiêu học viên; nhiều mục tiêu → lấy cái ưu tiên cao nhất.
 *
 * Mục tiêu là chữ PT gõ tự do nên phải đi qua `primaryGoal` (nhận cả "giảm
 * cân", "giam mo", "sức khoẻ chung"): so khớp nguyên văn như trước sẽ đẩy mọi
 * cách gõ lạ về «sức khỏe chung» — calo duy trì cho người đang muốn giảm.
 */
export function protocolForGoals(goals: string[]): NutritionProtocol {
  const goal = primaryGoal(goals) ?? HEALTH_FALLBACK
  return nutritionProtocols.find((p) => p.goal === goal) ?? nutritionProtocols[0]
}

/** Hệ số vận động theo số buổi tập/tuần (đã gộp NEAT trung bình). */
function activityFactor(sessionsPerWeek: number): number {
  if (sessionsPerWeek >= 6) return 1.65
  if (sessionsPerWeek >= 4) return 1.55
  if (sessionsPerWeek >= 2) return 1.45
  return 1.35
}

export interface NutritionInput {
  weight: number
  bodyFatPercent?: number
  heightCm?: number
  age?: number
  gender?: 'male' | 'female' | 'other'
  goals: string[]
  sessionsPerWeek: number
  /** Ca đặc thù PT đã chọn — ghi đè khung số của phác đồ mục tiêu. */
  specialCaseId?: string
}

export function nutritionTargets(input: NutritionInput): NutritionTargets {
  const { weight, bodyFatPercent, heightCm, age, gender, goals, sessionsPerWeek } = input
  const protocol = protocolForGoals(goals)
  const sexGuide = sexGuideFor(gender)
  const specialCase = specialCaseOf(input.specialCaseId)
  const overrides: string[] = []

  const caseN = specialCase?.nutrition
  let [pMin, pMax] = caseN?.proteinPerKg ?? protocol.proteinPerKg
  let [fMin, fMax] = caseN?.fatPerKg ?? protocol.fatPerKg
  const [cfMin, cfMax] = caseN?.calorieFactor ?? protocol.calorieFactor
  // Kỳ vọng cân nặng phải đi cùng mức calo: ca ăn duy trì mà vẫn hứa giảm
  // 1%/tuần là thẻ chỉ tiêu tự mâu thuẫn.
  const [wMin, wMax] = caseN?.weeklyWeightChangePct ?? protocol.weeklyWeightChangePct

  if (specialCase && caseN) {
    const label = specialCase.shortName
    if (caseN.calorieFactor)
      overrides.push(`Calo theo ca «${label}»: ${calorieNoteFor(cfMin, cfMax)}`)
    if (caseN.proteinPerKg) overrides.push(`Đạm theo ca «${label}»: ${pMin}–${pMax} g/kg`)
    if (caseN.fatPerKg) overrides.push(`Béo theo ca «${label}»: ${fMin}–${fMax} g/kg`)
  }

  // Sàn an toàn theo giới áp SAU CÙNG: ca đặc thù không được phép hạ béo của nữ
  // xuống dưới ngưỡng bảo vệ nội tiết.
  const fatFloor = sexGuide?.nutrition.fatFloorPerKg
  if (fatFloor !== undefined && fMin < fatFloor) {
    overrides.push(
      `Sàn béo nâng lên ${fatFloor} g/kg theo khung ${sexGuide!.label.toLowerCase()} (bảo vệ nội tiết khi siết)`,
    )
    fMin = fatFloor
    fMax = Math.max(fMax, fatFloor)
  }
  // Giữ dải hợp lệ nếu ca đặc thù khai ngược (min > max).
  if (pMin > pMax) [pMin, pMax] = [pMax, pMin]

  // Đạm mỗi bữa: 0.4 g/kg, nhưng ca có đề kháng đồng hoá cần sàn tuyệt đối cao
  // hơn — nếu không, thẻ chỉ tiêu ghi "~24 g/bữa" trong khi luật của ca ngay
  // bên dưới đòi 30–40 g.
  const perMealFloor = caseN?.proteinPerMealFloorG
  const proteinPerMealG = Math.max(Math.round(weight * 0.4), perMealFloor ?? 0)
  if (perMealFloor && proteinPerMealG === perMealFloor)
    overrides.push(
      `Đạm mỗi bữa nâng lên ≥ ${perMealFloor} g theo ca «${specialCase!.shortName}» (đề kháng đồng hoá)`,
    )

  const mealsPerDay = sessionsPerWeek >= 5 ? 5 : 4

  const targets: NutritionTargets = {
    sexGuide,
    specialCase,
    overrides,
    effective: {
      proteinPerKg: [pMin, pMax],
      fatPerKg: [fMin, fMax],
      weeklyWeightChangePct: [wMin, wMax],
    },
    proteinG: { min: Math.round(weight * pMin), max: Math.round(weight * pMax) },
    fatG: { min: Math.round(weight * fMin), max: Math.round(weight * fMax) },
    fiberG: { min: 25, max: 35 },
    waterMl: Math.round((weight * 35) / 100) * 100,
    proteinPerMealG,
    proteinPerMealNote:
      perMealFloor && proteinPerMealG === perMealFloor ? `sàn ${perMealFloor} g` : '0.4 g/kg',
    mealsPerDay,
    weeklyChangeKg: {
      min: Math.round(((weight * wMin) / 100) * 100) / 100,
      max: Math.round(((weight * wMax) / 100) * 100) / 100,
    },
    calorieNote: calorieNoteFor(cfMin, cfMax),
    protocol,
  }

  // --- BMR ------------------------------------------------------------------
  let bmr: number | undefined
  if (bodyFatPercent !== undefined && bodyFatPercent > 0 && bodyFatPercent < 60) {
    // Katch-McArdle — dựa trên khối nạc, không cần chiều cao/tuổi.
    const leanMass = weight * (1 - bodyFatPercent / 100)
    bmr = 370 + 21.6 * leanMass
    targets.method = 'katch'
  } else if (heightCm && heightCm > 100 && age && age > 0) {
    // Mifflin-St Jeor. 'other' dùng trung bình 2 hằng số giới (−78.5).
    const sexConst = gender === 'male' ? 5 : gender === 'female' ? -161 : -78
    bmr = 10 * weight + 6.25 * heightCm - 5 * age + sexConst
    targets.method = 'mifflin'
  } else {
    targets.missingForCalories = heightCm
      ? 'Thiếu %mỡ hoặc tuổi — thêm vào để ước tính calo.'
      : 'Thêm %mỡ (đánh giá) hoặc chiều cao (hồ sơ) để ước tính calo.'
    return targets
  }

  const tdee = bmr * activityFactor(sessionsPerWeek)
  targets.tdee = Math.round(tdee / 50) * 50
  // Lấy giữa dải hệ số làm điểm khởi đầu, tránh đưa PT một khoảng quá rộng.
  targets.calories = Math.round((tdee * ((cfMin + cfMax) / 2)) / 50) * 50

  // Carb = calo còn lại sau khi trừ đạm & béo. Ghép đầu đối nghịch để dải carb
  // phản ánh đúng biên: carb thấp nhất khi đạm & béo đều ở mức cao.
  const carbMin = (targets.calories - targets.proteinG.max * 4 - targets.fatG.max * 9) / 4
  const carbMax = (targets.calories - targets.proteinG.min * 4 - targets.fatG.min * 9) / 4
  targets.carbG = { min: Math.max(0, Math.round(carbMin)), max: Math.max(0, Math.round(carbMax)) }

  // --- Đạm quy ra khối nạc (chỉ khi biết %mỡ, và chỉ khi đang siết) ---------
  if (bodyFatPercent !== undefined && bodyFatPercent > 0 && cfMax <= 1) {
    const leanMass = weight * (1 - bodyFatPercent / 100)
    const perKgLeanMin = targets.proteinG.min / leanMass
    const perKgLeanMax = targets.proteinG.max / leanMass
    // So theo MỨC GIỮA DẢI: đó là mức `macroTargetOf` dùng để khớp thực đơn,
    // nên cũng là mức học viên thực sự ăn. So theo đầu dưới thì gần như không
    // bao giờ báo; so theo đầu trên thì báo cả những ca chọn mức thấp là ổn.
    const mid = (perKgLeanMin + perKgLeanMax) / 2
    targets.proteinVsLean = {
      perKgLeanMin: Math.round(perKgLeanMin * 10) / 10,
      perKgLeanMax: Math.round(perKgLeanMax * 10) / 10,
      perKgLeanMid: Math.round(mid * 10) / 10,
      floor: PROTEIN_LEAN_FLOOR,
      ceiling: PROTEIN_LEAN_CEILING,
      over: mid > PROTEIN_LEAN_CEILING,
      under: mid < PROTEIN_LEAN_FLOOR,
    }
  }

  // --- Năng lượng khả dụng (chỉ khi biết %mỡ để có khối nạc thật) -----------
  const eaFloor = sexGuide?.nutrition.energyAvailabilityFloor
  if (eaFloor !== undefined && bodyFatPercent !== undefined && bodyFatPercent > 0) {
    const leanMass = weight * (1 - bodyFatPercent / 100)
    // Calo tập rải đều 7 ngày — ước tính thô, đủ để bật cảnh báo chứ không phải
    // để kê khẩu phần. Định nghĩa EA: (ăn vào − tập) / kg khối nạc.
    const exerciseKcalPerDay = (sessionsPerWeek * KCAL_PER_SESSION) / 7
    const kcalPerKgLean = (targets.calories - exerciseKcalPerDay) / leanMass
    targets.energyAvailability = {
      kcalPerKgLean: Math.round(kcalPerKgLean),
      floor: eaFloor,
      low: kcalPerKgLean < eaFloor,
    }
  }

  return targets
}

function calorieNoteFor(min: number, max: number): string {
  const pct = (v: number) => Math.round(Math.abs(1 - v) * 100)
  if (max <= 1) return `thâm hụt ${pct(max)}–${pct(min)}% TDEE`
  if (min >= 1) return `thặng dư ${pct(min)}–${pct(max)}% TDEE`
  return 'quanh mức duy trì (±5%)'
}

// ---------------------------------------------------------------------------
// Bảng thực phẩm: tra cứu & xếp theo hiệu quả chi phí
// ---------------------------------------------------------------------------

export const foodById = new Map(vietFoods.map((f) => [f.id, f]))

/** VNĐ cho mỗi 10 g đạm — thước đo "đạm rẻ" duy nhất đáng dùng. */
export function costPer10gProtein(food: FoodItem): number | undefined {
  if (food.per100g.protein <= 0) return undefined
  // pricePerKg / 1000 = đ/g thực phẩm; 100 g cho `protein` g đạm.
  const perGramProtein = (food.pricePerKg / 1000) * (100 / food.per100g.protein)
  return Math.round(perGramProtein * 10)
}

/**
 * Có phải NGUỒN ĐẠM thật hay không.
 *
 * Không đủ khi chỉ xét g đạm/100 g: yến mạch (13 g) hay lạc (27.5 g) trông
 * "nhiều đạm" nhưng calo chủ yếu từ tinh bột/chất béo — xếp chúng vào bảng so
 * giá đạm sẽ ra kết luận sai (kiểu "đạm rẻ nhất là yến mạch"). Điều kiện thứ
 * hai: đạm phải chiếm ≥ 25% năng lượng của thực phẩm đó.
 */
export function isProteinSource(food: FoodItem): boolean {
  const { protein, kcal } = food.per100g
  if (protein < 10 || kcal <= 0) return false
  return (protein * 4) / kcal >= 0.25
}

/** Chi phí (VNĐ) của một khẩu phần gam cụ thể. */
export function costOf(food: FoodItem, grams: number): number {
  return (food.pricePerKg / 1000) * grams
}

/** Macro của một khẩu phần gam cụ thể. */
export function macrosOf(food: FoodItem, grams: number): Macros {
  const k = grams / 100
  const m = food.per100g
  return {
    kcal: m.kcal * k,
    protein: m.protein * k,
    carb: m.carb * k,
    fat: m.fat * k,
    fiber: (m.fiber ?? 0) * k,
  }
}

const emptyMacros = (): Macros => ({ kcal: 0, protein: 0, carb: 0, fat: 0, fiber: 0 })

function addMacros(a: Macros, b: Macros): Macros {
  return {
    kcal: a.kcal + b.kcal,
    protein: a.protein + b.protein,
    carb: a.carb + b.carb,
    fat: a.fat + b.fat,
    fiber: (a.fiber ?? 0) + (b.fiber ?? 0),
  }
}

// ---------------------------------------------------------------------------
// Thực đơn mẫu: khớp khẩu phần với CHỈ TIÊU của học viên
// ---------------------------------------------------------------------------

/**
 * Vai trò của thực phẩm trong thực đơn — quyết định nó được co giãn theo chỉ
 * tiêu đạm, tinh bột hay chất béo.
 *
 * Phân theo `group` (nhóm đã mã hoá đúng ý định khi dựng thực đơn), kèm một
 * ngoại lệ: món trong nhóm đạm nhưng calo chủ yếu là chất béo (lạc 70%, bơ đậu
 * phộng 76%) thực chất được dùng để nhồi calo, nên xếp vào chất béo. Ngưỡng 65%
 * để trứng (63%) và cá béo (56–58%) vẫn được coi là nguồn đạm.
 */
export type FoodRole = 'đạm' | 'tinh bột' | 'chất béo' | 'tự do'

const FAT_DOMINANT = 0.65

export function foodRole(food: FoodItem): FoodRole {
  const { kcal, fat } = food.per100g
  switch (food.group) {
    case 'rau củ':
    case 'trái cây':
      return 'tự do'
    case 'chất béo':
      return 'chất béo'
    case 'tinh bột':
      return 'tinh bột'
    default:
      return kcal > 0 && (fat * 9) / kcal >= FAT_DOMINANT ? 'chất béo' : 'đạm'
  }
}

/** Chỉ tiêu macro cụ thể (một điểm, không phải khoảng) để khớp thực đơn vào. */
export interface MacroTarget {
  kcal: number
  protein: number
  carb: number
  fat: number
}

/** Lấy điểm giữa của các khoảng chỉ tiêu; carb là phần calo còn lại. */
export function macroTargetOf(t: NutritionTargets): MacroTarget | undefined {
  if (!t.calories) return undefined
  const protein = Math.round((t.proteinG.min + t.proteinG.max) / 2)
  const fat = Math.round((t.fatG.min + t.fatG.max) / 2)
  return {
    kcal: t.calories,
    protein,
    fat,
    carb: Math.max(0, Math.round((t.calories - protein * 4 - fat * 9) / 4)),
  }
}

export interface ScaledMeal {
  name: string
  note?: string
  macros: Macros
  cost: number
  items: { food: WithId<FoodItem>; grams: number }[]
}

export interface ScaledPlan {
  plan: WithId<MealPlan>
  meals: ScaledMeal[]
  total: Macros
  /** VNĐ/ngày. */
  cost: number
  /** Chỉ tiêu đã khớp vào; undefined = giữ nguyên khẩu phần mẫu gốc. */
  target?: MacroTarget
  /** Hệ số đã áp cho từng vai trò — để PT thấy thực đơn bị kéo/nén bao nhiêu. */
  scales: Record<FoodRole, number>
}

const MIN_SCALE = 0.35
const MAX_SCALE = 3
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

type Basis = { food: WithId<FoodItem>; grams: number; role: FoodRole }

/**
 * Giải hệ số co giãn cho từng vai trò để tổng macro chạm chỉ tiêu.
 *
 * Không giải trực tiếp được vì món nào cũng chứa cả 3 macro (ức gà có chút béo,
 * gạo có chút đạm…). Thay vào đó lặp: mỗi lượt cố định các vai trò khác rồi
 * giải vai trò đang xét = (chỉ tiêu − phần macro từ vai trò khác) / phần của nó.
 * Hội tụ sau vài lượt vì phần "lẫn" nhỏ so với phần chính.
 */
function solveScales(basis: Basis[], target: MacroTarget): Record<FoodRole, number> {
  const scales: Record<FoodRole, number> = {
    đạm: 1,
    'tinh bột': 1,
    'chất béo': 1,
    // Rau củ & trái cây giữ nguyên: nhân lên thành khẩu phần bất khả thi, mà
    // đóng góp calo cũng nhỏ.
    'tự do': 1,
  }
  const steps: [FoodRole, keyof MacroTarget][] = [
    ['đạm', 'protein'],
    ['chất béo', 'fat'],
    ['tinh bột', 'carb'],
  ]

  for (let pass = 0; pass < 8; pass++) {
    for (const [role, macro] of steps) {
      let ownBase = 0
      let others = 0
      for (const b of basis) {
        const value = macrosOf(b.food, b.grams)[macro as keyof Macros] ?? 0
        if (b.role === role) ownBase += value
        else others += value * scales[b.role]
      }
      if (ownBase <= 0) continue
      scales[role] = clamp((target[macro] - others) / ownBase, MIN_SCALE, MAX_SCALE)
    }
  }
  return scales
}

/**
 * Khớp thực đơn mẫu vào chỉ tiêu của học viên.
 *
 * Thực đơn được dựng cho một cân nặng tham chiếu; hàm này co giãn TỪNG NHÓM
 * thực phẩm theo chỉ tiêu tương ứng (đạm/tinh bột/béo) thay vì nhân đều theo
 * calo — nhân đều làm calo khớp nhưng đạm lệch xa chỉ tiêu.
 * Không có chỉ tiêu (chưa có cân nặng) thì trả nguyên khẩu phần gốc.
 */
export function fitPlan(plan: WithId<MealPlan>, targets?: NutritionTargets): ScaledPlan {
  const basis: Basis[] = plan.meals.flatMap((meal) =>
    meal.items.flatMap((it) => {
      const food = foodById.get(it.foodId)
      return food ? [{ food, grams: it.grams, role: foodRole(food) }] : []
    }),
  )

  const target = targets ? macroTargetOf(targets) : undefined
  const scales = target
    ? solveScales(basis, target)
    : { đạm: 1, 'tinh bột': 1, 'chất béo': 1, 'tự do': 1 }

  const meals: ScaledMeal[] = plan.meals.map((meal) => {
    let macros = emptyMacros()
    let cost = 0
    const items = meal.items.flatMap((it) => {
      const food = foodById.get(it.foodId)
      if (!food) return []
      const grams = roundGrams(it.grams * scales[foodRole(food)])
      macros = addMacros(macros, macrosOf(food, grams))
      cost += costOf(food, grams)
      return [{ food, grams }]
    })
    return { name: meal.name, note: meal.note, macros, cost, items }
  })

  return {
    plan,
    meals,
    total: meals.reduce((acc, m) => addMacros(acc, m.macros), emptyMacros()),
    cost: meals.reduce((acc, m) => acc + m.cost, 0),
    target,
    scales,
  }
}

/**
 * Áp khẩu phần PT chỉnh tay lên thực đơn đã khớp chỉ tiêu, rồi cộng lại macro,
 * chi phí từng bữa và cả ngày. Giữ nguyên `target` để độ lệch hiện ra đúng
 * (vd tăng thịt → đạm +12% so với chỉ tiêu) — chỉnh tay là PT chủ động lệch,
 * app không tự bớt món khác để kéo calo về.
 */
export function applyPortions(
  fitted: ScaledPlan,
  gramsFor: (mealName: string, foodId: string) => number | undefined,
): ScaledPlan {
  let changed = false
  const meals = fitted.meals.map((meal) => {
    const items = meal.items.map((it) => {
      const g = gramsFor(meal.name, it.food.id)
      if (g === undefined || g === it.grams) return it
      changed = true
      return { ...it, grams: g }
    })
    if (!changed) return meal
    return {
      ...meal,
      items,
      macros: items.reduce((acc, it) => addMacros(acc, macrosOf(it.food, it.grams)), emptyMacros()),
      cost: items.reduce((acc, it) => acc + costOf(it.food, it.grams), 0),
    }
  })
  if (!changed) return fitted
  return {
    ...fitted,
    meals,
    total: meals.reduce((acc, m) => addMacros(acc, m.macros), emptyMacros()),
    cost: meals.reduce((acc, m) => acc + m.cost, 0),
  }
}

/** Bước 5 g cho số đọc được khi cân; khẩu phần nhỏ (dầu, hạt) giữ bước 1 g. */
export function roundGrams(grams: number): number {
  if (grams < 25) return Math.max(1, Math.round(grams))
  return Math.round(grams / 5) * 5
}

/** Độ lệch so với chỉ tiêu (%) — UI dùng để báo thực đơn khớp hay chưa. */
export function fitDeviation(fitted: ScaledPlan): Record<keyof MacroTarget, number> | undefined {
  const t = fitted.target
  if (!t) return undefined
  const pct = (actual: number, want: number) => (want > 0 ? (actual - want) / want : 0)
  return {
    kcal: pct(fitted.total.kcal, t.kcal),
    protein: pct(fitted.total.protein, t.protein),
    carb: pct(fitted.total.carb, t.carb),
    fat: pct(fitted.total.fat, t.fat),
  }
}

/** Thực đơn khớp mục tiêu học viên; không có bản đúng hạng thì trả toàn bộ của mục tiêu. */
export function plansFor(goal: Goal, tier?: BudgetTier): WithId<MealPlan>[] {
  const sameGoal = mealPlans.filter((p) => p.goal === goal)
  if (!tier) return sameGoal
  const exact = sameGoal.filter((p) => p.budgetTier === tier)
  return exact.length ? exact : sameGoal
}

// ---------------------------------------------------------------------------
// Ngân sách: chi phí đạt chỉ tiêu đạm ở từng hạng
// ---------------------------------------------------------------------------

export interface TierCost {
  tier: BudgetTier
  /** VNĐ/ngày để đạt mức đạm mục tiêu bằng nguồn đạm rẻ nhất của hạng đó. */
  proteinCostPerDay: number
  cheapestSource: string
  /** VNĐ/ngày cho cả thực đơn mẫu của hạng (nếu có bản khớp mục tiêu). */
  planCostPerDay?: number
}

const TIERS: BudgetTier[] = ['tiết kiệm', 'phổ thông', 'cao cấp']

/**
 * So sánh chi phí 3 hạng ngân sách cho cùng một chỉ tiêu đạm — dùng để nói
 * chuyện tiền với học viên bằng số, thay vì cảm tính "ăn sạch thì tốn".
 */
export function tierCosts(goal: Goal, targets?: NutritionTargets): TierCost[] {
  // Mức đạm dùng để tính chi phí: đáy khoảng chỉ tiêu (mức tối thiểu phải đạt).
  const proteinTargetG = targets?.proteinG.min ?? 0
  return TIERS.map((tier) => {
    // Nguồn đạm rẻ nhất TRONG chính hạng đó — cho thấy mức sàn chi phí khi học
    // viên chọn ăn ở tầm này.
    const ranked = vietFoods
      .filter((f) => f.budgetTier === tier && isProteinSource(f))
      .map((f) => ({ f, c: costPer10gProtein(f) ?? Infinity }))
      .sort((a, b) => a.c - b.c)

    const pick = ranked[0]
    const plan = plansFor(goal, tier).find((p) => p.budgetTier === tier)
    return {
      tier,
      proteinCostPerDay: pick ? Math.round((pick.c * proteinTargetG) / 10) : 0,
      cheapestSource: pick?.f.name ?? '—',
      planCostPerDay: plan ? Math.round(fitPlan(plan, targets).cost) : undefined,
    }
  })
}

/**
 * Quy đổi khẩu phần ra đơn vị bếp: "1.5 bát cơm", "4.5 quả", "1 thìa canh".
 *
 * Trả về `undefined` khi món chưa khai đơn vị, hoặc khi phần quy đổi nhỏ hơn
 * 0.4 đơn vị — "0.2 quả trứng" không giúp gì cho người đang đứng ở chợ, để
 * trống thì học viên đọc số gam như cũ.
 */
export function householdOf(food: FoodItem, grams: number): string | undefined {
  const h = food.household
  if (!h || h.grams <= 0) return undefined
  const qty = grams / h.grams
  if (qty < 0.4) return undefined
  // Làm tròn tới 0.5: cân bếp không phân biệt nổi 1.3 với 1.4 bát cơm.
  const rounded = Math.round(qty * 2) / 2
  return `${rounded % 1 === 0 ? rounded : rounded.toFixed(1)} ${h.unit}`
}

/** Định dạng tiền Việt gọn: 82.000 đ. */
export function vnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')} đ`
}
