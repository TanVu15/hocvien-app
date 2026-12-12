import type { NutritionTargets, ScaledPlan } from '@/lib/nutritionCalc'
import { isProteinSource } from '@/lib/nutritionCalc'

/**
 * RÀ SOÁT THỰC ĐƠN theo khuyến nghị chính thức.
 *
 * Vấn đề đang giải: `fitPlan` co giãn khẩu phần cho TỔNG ngày khớp chỉ tiêu —
 * và một thực đơn khớp tổng vẫn có thể sai ở những chỗ tổng không nhìn thấy:
 * đạm dồn vào hai bữa, rau dưới mốc WHO, chất béo tụt dưới sàn nội tiết, đạm
 * toàn thực vật. PT không có cách nào phát hiện bằng mắt vì mọi con số lớn đều
 * xanh.
 *
 * Nên ở đây kiểm từng điều kiện một, mỗi điều kiện ghi rõ NGUỒN. PT đọc được
 * "chỗ này chưa đạt vì sao, chuẩn nào nói thế, chỉnh cách nào" — và trả lời
 * được khi học viên hỏi lấy ở đâu ra.
 *
 * Chỉ kiểm cái TÍNH ĐƯỢC từ bảng thực phẩm. Muối và đường thêm vào lúc nấu
 * không có trong dữ liệu nên cố tình không kiểm — đoán bừa còn tệ hơn im lặng.
 */

export type AuditStatus = 'đạt' | 'cần chỉnh' | 'chưa đủ dữ liệu'

export interface AuditCheck {
  id: string
  label: string
  status: AuditStatus
  /** Số đo được, đặt cạnh mốc chuẩn. */
  detail: string
  /** Cách chỉnh — chỉ có khi chưa đạt. */
  fix?: string
  sourceRef: string
}

export interface MealAudit {
  checks: AuditCheck[]
  passed: number
  /** Số mục cần chỉnh — hiện ngay trên nhãn để PT biết có phải mở ra không. */
  needsWork: number
}

/** Rau quả tối thiểu (g/ngày) — WHO. */
const VEG_FRUIT_MIN_G = 400
/** Chất xơ tối thiểu (g/ngày) — WHO. */
const FIBER_MIN_G = 25
/** Số bữa tối thiểu chạm ngưỡng đạm — ISSN khuyến nghị 3–4 bữa. */
const MIN_PROTEIN_MEALS = 3
/** Lệch calo còn chấp nhận được so với chỉ tiêu. */
const KCAL_TOLERANCE = 0.1

/**
 * Cá nhiều EPA/DHA trong bảng thực phẩm. Liệt kê thẳng id thay vì đoán theo
 * tên: «cá rô phi» và «cá basa» là cá nạc, đưa vào đây thì lời khuyên omega-3
 * thành sai.
 */
const OMEGA3_FISH_IDS = new Set([
  'f-ca-nuc',
  'f-ca-thu',
  'f-ca-hoi',
  'f-ca-ngu-hop',
  'f-ca-com-kho',
])

const SRC = {
  issnProtein: 'ISSN Position Stand: Protein & Exercise (2017); Schoenfeld & Aragon (2018)',
  who: 'WHO guideline: Carbohydrate intake for adults and children (2023) — ≥400 g rau quả và ≥25 g chất xơ/ngày',
  issnDiet: 'ISSN Position Stand: Diets & Body Composition (2017)',
  fat: 'ISSN Diets & Body Composition (2017); sàn chất béo theo giới — IOC REDs consensus (2023)',
  fish: 'Nhu cầu dinh dưỡng khuyến nghị cho người Việt Nam (2016); QĐ 3594/QĐ-BYT 2024 — ưu tiên cá, ăn cá ít nhất 2 bữa/tuần',
}

const g = (n: number) => `${Math.round(n)} g`

/**
 * Các mốc dưới đây cho qua khi còn thiếu vài phần trăm — số liệu thành phần
 * thực phẩm vốn đã là giá trị trung bình, siết đúng từng gam là giả vờ chính
 * xác. Nhưng đã cho qua thì phải NÓI là đang sát mốc, nếu không PT nhìn nhãn
 * «đạt» rồi tưởng còn dư.
 */
const nearly = (actual: number, floor: number) =>
  actual < floor ? ' Đang sát mốc, chưa có biên.' : ''

/**
 * Rà một thực đơn ĐÃ co giãn theo chỉ tiêu. Không có `targets` (chưa nhập cân
 * nặng) thì các mục phụ thuộc chỉ tiêu trả về «chưa đủ dữ liệu» thay vì bịa mốc.
 */
export function auditPlan(fitted: ScaledPlan, targets?: NutritionTargets): MealAudit {
  const checks: AuditCheck[] = []
  const total = fitted.total
  const allItems = fitted.meals.flatMap((m) => m.items)

  // 1. Calo cả ngày -------------------------------------------------------
  if (targets?.calories) {
    const dev = (total.kcal - targets.calories) / targets.calories
    checks.push({
      id: 'kcal',
      label: 'Calo cả ngày khớp chỉ tiêu',
      status: Math.abs(dev) <= KCAL_TOLERANCE ? 'đạt' : 'cần chỉnh',
      detail: `${Math.round(total.kcal)} kcal so với chỉ tiêu ${targets.calories} kcal (lệch ${
        dev >= 0 ? '+' : ''
      }${Math.round(dev * 100)}%).`,
      fix:
        Math.abs(dev) <= KCAL_TOLERANCE
          ? undefined
          : dev > 0
            ? 'Bớt khẩu phần tinh bột ở bữa phụ, hoặc bỏ bớt một nguồn chất béo.'
            : 'Thêm một nguồn tinh bột hoặc chất béo — nhóm món hiện tại không đủ để nhồi calo.',
      sourceRef: SRC.issnDiet,
    })
  } else {
    checks.push({
      id: 'kcal',
      label: 'Calo cả ngày khớp chỉ tiêu',
      status: 'chưa đủ dữ liệu',
      detail: 'Chưa có chỉ tiêu calo — cần cân nặng và (%mỡ hoặc chiều cao + tuổi).',
      sourceRef: SRC.issnDiet,
    })
  }

  // 2. Tổng đạm -----------------------------------------------------------
  if (targets) {
    const { min, max } = targets.proteinG
    const ok = total.protein >= min * 0.95
    checks.push({
      id: 'protein-day',
      label: 'Tổng đạm trong khoảng mục tiêu',
      status: ok ? 'đạt' : 'cần chỉnh',
      detail: `${g(total.protein)} so với ${min}–${max} g/ngày.${nearly(total.protein, min)}`,
      fix: ok
        ? undefined
        : 'Tăng khẩu phần món đạm ở bữa chính, hoặc thêm một nguồn đạm nữa để chia tải.',
      sourceRef: SRC.issnProtein,
    })

    // 3. Đạm mỗi bữa — chỗ tổng ngày che mất -----------------------------
    const floor = targets.proteinPerMealG
    const hits = fitted.meals.filter((m) => m.macros.protein >= floor * 0.9)
    const weak = fitted.meals.filter((m) => m.macros.protein < floor * 0.9)
    const okMeals = hits.length >= Math.min(MIN_PROTEIN_MEALS, fitted.meals.length)
    checks.push({
      id: 'protein-meal',
      label: `Đạm mỗi bữa chạm ngưỡng ${floor} g`,
      status: okMeals ? 'đạt' : 'cần chỉnh',
      detail: `${hits.length}/${fitted.meals.length} bữa đạt ngưỡng${
        weak.length
          ? ` — thấp nhất: ${weak
              .slice(0, 2)
              .map((m) => `${m.name} ${g(m.macros.protein)}`)
              .join(', ')}`
          : ''
      }. ${targets.proteinPerMealNote}`,
      fix: okMeals
        ? undefined
        : 'Chuyển bớt đạm sang bữa yếu (thêm trứng/sữa chua/đậu phụ vào bữa đó) — tổng hợp cơ được kích theo từng lần ăn, không theo tổng ngày.',
      sourceRef: SRC.issnProtein,
    })

    // 4. Sàn chất béo ----------------------------------------------------
    const fatOk = total.fat >= targets.fatG.min * 0.95
    checks.push({
      id: 'fat-floor',
      label: 'Chất béo không dưới sàn nội tiết',
      status: fatOk ? 'đạt' : 'cần chỉnh',
      detail: `${g(total.fat)} so với sàn ${targets.fatG.min} g/ngày.${nearly(total.fat, targets.fatG.min)}`,
      fix: fatOk ? undefined : 'Thêm dầu/hạt/bơ lạc vào bữa có xào nấu — đừng cắt béo để bù calo.',
      sourceRef: SRC.fat,
    })
  }

  // 5. Rau & trái cây -----------------------------------------------------
  const vegFruitG = allItems
    .filter((it) => it.food.group === 'rau củ' || it.food.group === 'trái cây')
    .reduce((a, it) => a + it.grams, 0)
  const vegOk = vegFruitG >= VEG_FRUIT_MIN_G
  checks.push({
    id: 'veg-fruit',
    label: 'Rau quả ≥ 400 g/ngày',
    status: vegOk ? 'đạt' : 'cần chỉnh',
    detail: `${g(vegFruitG)} rau củ & trái cây trong thực đơn.`,
    fix: vegOk
      ? undefined
      : 'Thêm một loại rau vào bữa trưa/tối, hoặc một phần trái cây vào bữa phụ. Trên 60% người Việt đang ăn thiếu so với mốc này.',
    sourceRef: SRC.who,
  })

  // 6. Chất xơ ------------------------------------------------------------
  const fiber = total.fiber ?? 0
  const fiberFloor = Math.max(FIBER_MIN_G, targets?.fiberG.min ?? 0)
  const fiberOk = fiber >= fiberFloor * 0.9
  checks.push({
    id: 'fiber',
    label: `Chất xơ ≥ ${fiberFloor} g/ngày`,
    status: fiberOk ? 'đạt' : 'cần chỉnh',
    detail: `${g(fiber)} tính được từ bảng thực phẩm.${fiberOk ? nearly(fiber, fiberFloor) : ''}`,
    fix: fiberOk
      ? undefined
      : 'Đổi một phần gạo trắng sang khoai lang/yến mạch, hoặc thêm rau và đậu — chất xơ là thứ quyết định no lâu ở mức calo thấp.',
    sourceRef: SRC.who,
  })

  // 7. Nguồn đạm: đa dạng & chất lượng ------------------------------------
  const proteinFoods = [...new Map(allItems.map((it) => [it.food.id, it.food])).values()].filter(
    (f) => isProteinSource(f),
  )
  const allPlant = proteinFoods.length > 0 && proteinFoods.every((f) => f.group === 'đạm thực vật')
  const diverse = proteinFoods.length >= 2
  checks.push({
    id: 'protein-quality',
    label: 'Nguồn đạm đủ đa dạng',
    status: diverse && !allPlant ? 'đạt' : 'cần chỉnh',
    detail: allPlant
      ? `${proteinFoods.length} nguồn đạm, tất cả đều là đạm thực vật.`
      : `${proteinFoods.length} nguồn đạm: ${proteinFoods.map((f) => f.name.toLowerCase()).join(', ')}.`,
    fix: allPlant
      ? 'Đạm thực vật hấp thu và leucine thấp hơn: nhắm cận trên khoảng đạm (khoảng +10–20%) và phối đậu với ngũ cốc trong cùng bữa.'
      : diverse
        ? undefined
        : 'Thêm ít nhất một nguồn đạm nữa — một món cho cả tuần thì học viên ngán và bỏ trước khi thấy kết quả.',
    sourceRef: SRC.issnProtein,
  })

  // 8. Cá & omega-3 -------------------------------------------------------
  const hasFattyFish = allItems.some((it) => OMEGA3_FISH_IDS.has(it.food.id))
  checks.push({
    id: 'omega3',
    label: 'Có cá béo (nguồn omega-3)',
    status: hasFattyFish ? 'đạt' : 'cần chỉnh',
    detail: hasFattyFish
      ? 'Thực đơn có cá giàu EPA/DHA.'
      : 'Không có cá béo trong thực đơn này.',
    fix: hasFattyFish
      ? undefined
      : 'Đổi 2 bữa đạm mỗi tuần sang cá nục/cá thu/cá ngừ — rẻ hơn cá hồi và cùng nhóm omega-3. Đây là mục theo TUẦN, một ngày không có cá thì chưa phải vấn đề.',
    sourceRef: SRC.fish,
  })

  return {
    checks,
    passed: checks.filter((c) => c.status === 'đạt').length,
    needsWork: checks.filter((c) => c.status === 'cần chỉnh').length,
  }
}
