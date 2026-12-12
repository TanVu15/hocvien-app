import type { Timestamp } from 'firebase/firestore'

/**
 * Mô hình dữ liệu Firestore — bám sát mục 3 của PT-APP-SPEC.md
 *
 * Quy ước: các document type KHÔNG bao gồm `id` (id nằm ở doc reference).
 * Dùng `WithId<T>` khi cần cả id + data ở tầng UI/store.
 */

export type WithId<T> = T & { id: string }

/** Ngày tháng: lưu Firestore Timestamp, đọc ra dùng Date. Alias cho rõ ý định. */
export type FsDate = Timestamp

// ---------------------------------------------------------------------------
// 3.1 Học viên & huấn luyện
// ---------------------------------------------------------------------------

export type Gender = 'male' | 'female' | 'other'
/**
 * «giảm mỡ» và «giảm cân» là hai mục tiêu khác nhau, không phải hai cách gọi:
 * giảm mỡ dành cho người cân nặng gần bình thường muốn đổi thành phần cơ thể
 * (thâm hụt vừa, đạm cao theo cân nặng thật); giảm cân dành cho người thừa cân
 * – béo phì, nơi đạm phải neo theo cân nặng MỤC TIÊU và thước đo là mốc giảm
 * 5–10% cân nặng cùng vòng eo. Xem `nutritionProtocols` trong data/nutrition.ts.
 */
export type Goal =
  | 'giảm mỡ'
  | 'giảm cân'
  | 'tăng cơ'
  | 'phục hồi'
  | 'sức khỏe chung'
  | 'tăng sức mạnh'

export interface ClientConstraints {
  sessionsPerWeek: number
  sessionDuration: number // phút
  equipment: string // mô tả trang thiết bị sẵn có
}

/** Gói buổi tập đã bán — theo dõi còn bao nhiêu buổi để nhắc gia hạn. */
export interface SessionPackage {
  total: number // tổng số buổi của gói
  used: number // đã dùng (tự tăng khi log buổi)
}

export interface Client {
  name: string
  age: number
  gender: Gender
  /** cm — cần cho công thức Mifflin-St Jeor khi chưa đo được %mỡ. */
  heightCm?: number
  phone: string
  goals: string[] // giảm mỡ, tăng cơ, phục hồi...
  injuries: string // mô tả tự do
  pinnedWarnings: string[] // cảnh báo nổi bật, hiện ngay đầu hồ sơ
  constraints: ClientConstraints
  package?: SessionPackage | null // null = không dùng gói
  /** Ngày bắt đầu học 'YYYY-MM-DD' — hồ sơ cũ không có thì lấy theo createdAt. */
  startDate?: string
  /** Ngày kết thúc 'YYYY-MM-DD', mặc định 1 tháng sau ngày bắt đầu. Xem lib/clientTerm.ts. */
  endDate?: string
  /** Lựa chọn ở trang Dinh dưỡng — lưu kèm hồ sơ để máy nào mở cũng thấy. */
  nutritionPrefs?: NutritionPrefs
  /** Cân nặng ban đầu trong hồ sơ app mới — dùng khi chưa ghi cân lần nào. */
  startWeight?: number | null
  /** UID của PT sở hữu hồ sơ — mỗi PT chỉ thấy học viên của mình. */
  ownerId?: string
  createdAt: FsDate
}

/** Một món đã đổi trên thực đơn của học viên. */
export interface MealSwap {
  planId: string
  /** `foodSwapKey(tên bữa, món gốc)` — xem src/lib/mealBuilder.ts. */
  key: string
  foodId: string
}

/**
 * Khẩu phần PT chỉnh tay trên thực đơn (vd cho học viên ăn nhiều đạm hơn chỉ
 * tiêu app tính). Gam là số CUỐI, đã sau bước khớp chỉ tiêu.
 */
export interface MealPortion {
  planId: string
  /** `foodSwapKey(tên bữa, món đang hiện)` — đổi món thì khẩu phần chỉnh tay tự bỏ. */
  key: string
  grams: number
}

export interface NutritionPrefs {
  /** Món quen học viên hay ăn — nền của thực đơn tự dựng. */
  corePicks?: string[]
  mealSwaps?: MealSwap[]
  mealPortions?: MealPortion[]
}

export interface Measurements {
  waist?: number
  hip?: number
  chest?: number
  arm?: number
  thigh?: number
}

export interface Assessment {
  date: FsDate
  weight: number
  bodyFatPercent?: number
  measurements: Measurements
  movementScreenNotes: string
  fitnessTests: Record<string, string>
  nextAssessmentDue: FsDate // nhắc đánh giá lại sau 4-6 tuần
}

export type ProgramStatus = 'active' | 'archived'

export interface ProgramSessionExercise {
  exerciseId: string
  sets: number
  reps: string // "8-12" hoặc số cụ thể
  tempo?: string // vd "3-1-1"
  restSeconds: number
}

export interface ProgramSession {
  name?: string // vd "Buổi Push"
  exercises: ProgramSessionExercise[]
}

export interface ProgramWeek {
  weekNumber: number
  sessions: ProgramSession[]
}

export interface Program {
  name: string
  goal: string
  startDate: FsDate
  status: ProgramStatus
  weeks: ProgramWeek[]
}

export interface CheckIn {
  sleep: number // 1-5
  energy: number // 1-5
  soreness: number // 1-5 (cao = đau nhiều)
}

/** Một set thực tế đã tập — log theo từng set để thấy tụt sức/top set. */
export interface PerformedSet {
  reps: number
  weight: number // kg
  rpe: number // 1-10
}

export interface PerformedExercise {
  exerciseId: string
  sets: PerformedSet[]
  /** PT đã bấm «Xong» bài này — giữ lại để thoát ra vào lại vẫn thấy. */
  done?: boolean
}

export interface SessionLog {
  sessionDate: FsDate
  checkIn: CheckIn
  exercisesPerformed: PerformedExercise[]
  ptNotes: string
}

// ---------------------------------------------------------------------------
// Lịch hẹn buổi tập
// ---------------------------------------------------------------------------

export type AppointmentStatus = 'scheduled' | 'done' | 'no-show'

export interface Appointment {
  clientId: string
  startsAt: FsDate
  note: string
  status: AppointmentStatus
  /** UID của PT sở hữu lịch hẹn. */
  ownerId?: string
}

// ---------------------------------------------------------------------------
// 3.2 Thư viện bài tập
// ---------------------------------------------------------------------------

export type Difficulty = 'cơ bản' | 'trung cấp' | 'nâng cao'

export interface Exercise {
  name: string
  muscleGroup: string
  equipment: string
  difficulty: Difficulty
  alternatives: string[] // exerciseId[] — bài thay thế khi chấn thương/hạn chế
  contraindications: string[] // vd "đau gối", "đau vai chưa đủ mobility"
}

// ---------------------------------------------------------------------------
// 3.3 Bộ nhớ tri thức (Knowledge Base)
// ---------------------------------------------------------------------------

/** "Cách tập đúng" — dùng khi DẠY học viên */
export interface Technique {
  muscleGroup: string
  exerciseName: string
  keyPoints: string[] // vd "Posterior Pelvic Tilt", "bracing"
  myNotes: string // diễn giải bằng lời của PT, không copy nguyên văn nguồn
  sourceRef: string // tên/link video để tra lại, KHÔNG lưu transcript
}

/** "Sai lầm thường gặp" — dùng khi QUAN SÁT học viên tập */
export interface CommonMistake {
  muscleGroup: string
  mistake: string
  whyItMatters: string
  howToFix: string
  relatedInjuryRisk: string[]
}

/**
 * Hạng bài tập — thang 'kim cương' (tối ưu tuyệt đối) → 'E' (kém/nên tránh),
 * theo hệ xếp hạng cơ sinh học (ổn định · resistance curve · khả năng lũy tiến).
 * 3 giá trị cuối là dữ liệu cũ — được quy đổi khi hiển thị (src/lib/tiers.ts).
 */
export type RankingTier =
  | 'kim cương'
  | 'A'
  | 'B'
  | 'C'
  | 'D'
  | 'E'
  | 'tốt nhất'
  | 'trung bình'
  | 'nên tránh'

/** "Xếp hạng tốt-tệ" — dùng khi BUILD giáo án */
export interface ExerciseRanking {
  muscleGroup: string
  exerciseName: string
  tier: RankingTier
  reason: string
  alternativeIfInjured?: string // exerciseId
}

/** Chủ đề xuyên suốt — vai, gối, khuỷu tay, lưng dưới */
export interface InjuryPrevention {
  jointArea: string
  riskFactor: string
  principle: string
  appliesTo: string[] // exerciseId[]
}

export type NutritionTopic =
  | 'protein'
  | 'creatine'
  | 'timing'
  | 'sleep'
  | 'nguyên tắc'
  | 'đối tượng đặc thù'
  | 'ngân sách'
  | 'ăn ngoài'
  | 'vi chất'
export type NutritionGoal = 'tăng cơ' | 'giảm mỡ' | 'cả hai'

export interface Nutrition {
  topic: NutritionTopic
  keyPoint: string
  appliesTo: NutritionGoal
  /** Nguồn tham khảo (khuyến nghị chính thức / position stand) — để tra lại. */
  sourceRef?: string
}

// ---------------------------------------------------------------------------
// Hệ dinh dưỡng: thực phẩm · thực đơn · phác đồ theo mục tiêu · bổ sung
// ---------------------------------------------------------------------------

/**
 * Hạng ngân sách — chia theo chi phí thực tế ở chợ/siêu thị Việt Nam.
 * Dùng để lọc thực đơn & thực phẩm bổ sung theo khả năng chi trả của học viên.
 */
export type BudgetTier = 'tiết kiệm' | 'phổ thông' | 'cao cấp'

export type FoodGroup =
  | 'đạm động vật'
  | 'đạm thực vật'
  | 'tinh bột'
  | 'chất béo'
  | 'rau củ'
  | 'trái cây'
  | 'sữa & chế phẩm'
  | 'thực phẩm bổ sung'

/** Thành phần dinh dưỡng trên 100 g (hoặc 100 ml) phần ăn được. */
export interface Macros {
  kcal: number
  protein: number
  carb: number
  fat: number
  fiber?: number
}

/**
 * Quy đổi sang đơn vị nhà bếp Việt — bát cơm, quả trứng, thìa dầu, lạng thịt.
 *
 * Học viên không có cân tiểu ly, và "ức gà 155 g" là con số không hành động
 * được với đa số. Ghi kèm "≈1.5 lạng" thì mua ở chợ là ra đúng phần.
 */
export interface HouseholdUnit {
  /** Số gam (hoặc ml) của MỘT đơn vị. */
  grams: number
  /** Tên đơn vị ở dạng số ít: "bát cơm", "quả", "thìa canh", "lạng". */
  unit: string
}

export interface FoodItem {
  name: string
  group: FoodGroup
  /** Trạng thái đo: nguyên liệu tươi/khô hay đã nấu — tránh nhầm khi cân. */
  state: 'tươi' | 'khô' | 'đã nấu' | 'lỏng'
  per100g: Macros
  /** Giá tham khảo (VNĐ/kg hoặc VNĐ/lít), giá chợ & siêu thị ~2026. */
  pricePerKg: number
  budgetTier: BudgetTier
  /** Quy đổi ra đơn vị bếp để học viên cân đong được mà không cần cân. */
  household?: HouseholdUnit
  /** Ghi chú thực chiến: mua ở đâu, ai nên/không nên dùng, cách chế biến. */
  note?: string
}

/** Phác đồ dinh dưỡng cho một mục tiêu — khung số để tính chỉ tiêu. */
export interface NutritionProtocol {
  goal: Goal
  /** Hệ số nhân TDEE (min–max), vd 0.80–0.85 cho giảm mỡ. */
  calorieFactor: [number, number]
  /** g protein / kg cân nặng / ngày. */
  proteinPerKg: [number, number]
  /** g fat / kg / ngày — sàn nội tiết. */
  fatPerKg: [number, number]
  /** % thay đổi cân nặng mỗi tuần kỳ vọng (âm = giảm). */
  weeklyWeightChangePct: [number, number]
  /** Nguyên tắc cốt lõi — hiện ở thẻ chỉ tiêu. */
  principles: string[]
  /** Luật theo dõi & điều chỉnh sau 2–4 tuần. */
  adjustRules: string[]
  sourceRef: string
}

export interface MealPlanItem {
  foodId: string
  /** gam (hoặc ml) phần ăn được. */
  grams: number
}

export interface MealPlanMeal {
  name: string
  items: MealPlanItem[]
  note?: string
}

/**
 * Thực đơn mẫu = mục tiêu × hạng ngân sách, dựng cho một cân nặng tham chiếu.
 * Macro & chi phí được TÍNH từ `meals` (không nhập tay) để luôn khớp bảng thực phẩm.
 */
export interface MealPlan {
  name: string
  goal: Goal
  budgetTier: BudgetTier
  /** kg — cân nặng làm chuẩn khi dựng khẩu phần; UI nhân/chia theo calo mục tiêu. */
  referenceWeightKg: number
  meals: MealPlanMeal[]
  swaps: string[]
  note?: string
}

/** Mức bằng chứng khoa học — quyết định có nên tiêu tiền hay không. */
export type EvidenceLevel = 'bằng chứng mạnh' | 'có ích tuỳ ca' | 'không đáng tiền'

export interface Supplement {
  name: string
  evidence: EvidenceLevel
  /** Liều dùng theo position stand / khuyến nghị. */
  dose: string
  /** Chi phí ước tính mỗi tháng (VNĐ) — [thấp, cao]. */
  monthlyCost: [number, number]
  budgetTier: BudgetTier
  appliesTo: NutritionGoal
  note: string
  sourceRef?: string
}

// ---------------------------------------------------------------------------
// Tư vấn theo giới & theo trường hợp đặc thù
// ---------------------------------------------------------------------------

/**
 * Giới dùng để ra khuyến nghị. Hẹp hơn `Gender`: khung số sinh lý chỉ có hai
 * bộ (nội tiết sinh dục, khối nạc, dự trữ sắt), nên `other` được quy về khung
 * trung tính ở tầng lib thay vì có bộ số riêng.
 */
export type AdviceSex = 'male' | 'female'

/** Một hiểu lầm phổ biến + đính chính — phần PT hay phải nói lại nhất. */
export interface Myth {
  claim: string
  truth: string
}

/** Vi chất cần để mắt cho một nhóm — kèm lý do và nguồn thực phẩm Việt. */
export interface MicronutrientNote {
  name: string
  amount: string
  why: string
  foods: string
}

/**
 * Bộ khuyến nghị riêng cho một giới — chồng LÊN phác đồ theo mục tiêu, không
 * thay thế nó. Phác đồ trả lời "mục tiêu này ăn/tập thế nào"; bộ này trả lời
 * "cùng mục tiêu đó, cơ thể nam/nữ khác nhau chỗ nào".
 */
export interface SexGuide {
  sex: AdviceSex
  label: string
  /** Câu tóm tắt hiện ở đầu thẻ. */
  headline: string
  nutrition: {
    /**
     * Sàn chất béo g/kg — ghi đè sàn của phác đồ nếu cao hơn. Nữ cần sàn cao
     * hơn để bảo vệ chu kỳ & nội tiết khi siết cân.
     */
    fatFloorPerKg?: number
    /**
     * Sàn năng lượng khả dụng (kcal / kg khối nạc / ngày). Dưới mốc này là
     * vùng nguy cơ REDs — cảnh báo, không phải chống chỉ định tuyệt đối.
     */
    energyAvailabilityFloor?: number
    points: string[]
    micronutrients: MicronutrientNote[]
  }
  training: {
    points: string[]
    /** Nhóm cơ nên thêm bài khi dựng khung — vd nữ +1 slot Mông. */
    emphasis: { group: string; extra: number }[]
    /** Hệ số chỉnh thời gian nghỉ (1 = giữ nguyên). */
    restFactor: number
  }
  myths: Myth[]
  sourceRef: string
}

/**
 * Điều kiện nhận diện một ca đặc thù từ hồ sơ + đánh giá gần nhất.
 * Mọi trường đều tuỳ chọn; ca chỉ khớp khi TẤT CẢ trường đã khai đều đúng.
 */
export interface CaseDetectRule {
  sex?: AdviceSex
  ageMin?: number
  ageMax?: number
  /** BMI — dùng ngưỡng châu Á (thừa cân ≥ 23, béo phì ≥ 25). */
  bmiMin?: number
  bmiMax?: number
  bodyFatMin?: number
  bodyFatMax?: number
  /** Vòng eo (cm) — mốc nguy cơ châu Á: nam ≥ 90, nữ ≥ 80. */
  waistMin?: number
  /** Từ khoá trong mục tiêu / chấn thương / cảnh báo ghim (so khớp bỏ dấu). */
  keywords?: string[]
}

export interface CasePhase {
  /** Nhãn thời lượng, vd "Tuần 1–4". */
  weeks: string
  focus: string
  detail: string
}

/**
 * Giáo án & chế độ ăn cho một trường hợp đặc thù (skinny fat, sau sinh…).
 *
 * Ghi đè có chọn lọc: phần nào khai thì đè lên phác đồ/khung mặc định, phần
 * nào bỏ trống thì giữ nguyên logic chung. PT vẫn là người chốt.
 */
export interface SpecialCaseProfile {
  id: string
  name: string
  /** Nhãn ngắn cho chip. */
  shortName: string
  /** Một câu mô tả ca này là ai. */
  summary: string
  appliesTo: AdviceSex | 'any'
  /** Dấu hiệu nhận biết bằng mắt & bằng số — để PT tự đối chiếu. */
  whoItFits: string[]
  /** Khớp khi BẤT KỲ rule nào đúng — cho phép ngưỡng khác nhau theo giới. */
  detect?: CaseDetectRule[]
  training: {
    splitName: string
    /** Số buổi/tuần khuyến nghị [min, max]. */
    sessionsPerWeek: [number, number]
    /** Khung buổi ghi đè cho trợ lý dựng giáo án; bỏ trống = dùng split mặc định. */
    template?: { name: string; slots: { group: string; count: number }[] }[]
    prescription?: { sets: number; reps: string; restSeconds: number }
    /**
     * Dụng cụ ưu tiên khi trợ lý chọn bài (khớp `Exercise.equipment`). Ca cần
     * bài có điểm tựa — sau sinh, béo phì mới tập, lớn tuổi — sẽ lấy bài máy
     * trước, thay vì cứ bám hạng cao mà ra toàn bài tự do nặng.
     */
    preferEquipment?: string[]
    priorities: string[]
    avoid: string[]
    cardio: string
  }
  nutrition: {
    /** Ghi đè hệ số calo của phác đồ mục tiêu. */
    calorieFactor?: [number, number]
    /**
     * Bắt buộc khai kèm `calorieFactor`: đổi mức calo mà giữ nguyên kỳ vọng
     * cân nặng của phác đồ gốc sẽ ra thẻ chỉ tiêu tự mâu thuẫn (ăn duy trì mà
     * hứa giảm 1%/tuần).
     */
    weeklyWeightChangePct?: [number, number]
    proteinPerKg?: [number, number]
    fatPerKg?: [number, number]
    /**
     * Sàn đạm mỗi bữa (g) — dùng cho ca có đề kháng đồng hoá (lớn tuổi, mãn
     * kinh): cùng 0.4 g/kg vẫn không đủ kích hoạt tổng hợp cơ, cần liều tuyệt
     * đối cao hơn. Không khai thì giữ công thức 0.4 g/kg.
     */
    proteinPerMealFloorG?: number
    rules: string[]
  }
  phases: CasePhase[]
  /** Dấu hiệu vượt phạm vi PT — phải chuyển sang bác sĩ/chuyên khoa. */
  redFlags: string[]
  sourceRef: string
}

/** Loại tri thức — dùng để lọc ở trang tra cứu (mục 4.7) */
export type KnowledgeKind =
  | 'techniques'
  | 'commonMistakes'
  | 'exerciseRankings'
  | 'injuryPrevention'
  | 'nutrition'

// ---------------------------------------------------------------------------
// Giáo án mẫu cho người mới — lộ trình 3 tháng / 6 tháng / 1 năm
// ---------------------------------------------------------------------------

/** Độ dài lộ trình. Người mới cần thấy đường đi dài hơn một tuần mẫu. */
export type ProgramHorizon = '3 tháng' | '6 tháng' | '1 năm'

/** Một buổi trong khung của pha — cùng dạng slot mà trợ lý dựng khung dùng. */
export interface TemplateSession {
  name: string
  slots: { group: string; count: number }[]
}

/**
 * Một PHA của lộ trình: vài tuần dùng chung một khung buổi và một cách kê.
 *
 * Pha là đơn vị PT thao tác: bấm «dùng khung pha này» là ra một giáo án tuần
 * mẫu để lưu cho học viên, hết pha thì quay lại lấy pha kế.
 */
export interface TemplatePhase {
  /** Nhãn hiển thị, vd "Tuần 1–4". */
  weeks: string
  weekFrom: number
  weekTo: number
  /** Tên pha, vd "Học động tác". */
  name: string
  focus: string
  splitName: string
  sessionsPerWeek: number
  sessions: TemplateSession[]
  prescription: {
    sets: number
    reps: string
    restSeconds: number
    /** Số rep còn dư trong hộc (RIR) — cách nói cường độ mà người mới hiểu được. */
    rir?: string
  }
  /** Luật lũy tiến của pha — khi nào tăng tạ, tăng bao nhiêu. */
  progression: string
  cardio: string
  /** Việc PT phải đo/kiểm trong pha. */
  checkpoints: string[]
  /** Cái dễ hỏng nhất ở pha này. */
  cautions?: string[]
}

/** Mốc kỳ vọng thực tế — dựng để chặn kỳ vọng ảo, không phải để hứa. */
export interface TemplateMilestone {
  at: string
  expect: string
}

/**
 * Giáo án mẫu cho NGƯỜI MỚI theo một mục tiêu và một độ dài lộ trình.
 *
 * Khác `SpecialCaseProfile` (ca đặc thù, ghi đè khi cơ thể có ràng buộc riêng):
 * đây là đường đi mặc định của người khoẻ mạnh mới tập, chia thành pha để PT
 * biết tháng sau đổi gì và vì sao.
 */
export interface ProgramTemplate {
  id: string
  name: string
  goal: Goal
  horizon: ProgramHorizon
  totalWeeks: number
  summary: string
  whoItFits: string[]
  /** Số buổi/tuần lộ trình cần [min, max]. */
  sessionsPerWeek: [number, number]
  phases: TemplatePhase[]
  milestones: TemplateMilestone[]
  /** Hiểu lầm hay gặp đúng với lộ trình này. */
  myths: Myth[]
  /** Nối sang tab dinh dưỡng — giáo án không tự chạy được nếu ăn sai. */
  nutritionHint: string
  sourceRef: string
}
