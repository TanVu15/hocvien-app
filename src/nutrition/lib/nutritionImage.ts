import type { Block, ImageDoc } from '@/lib/shareImage'
import { shareDoc, slugify } from '@/lib/shareImage'
import { householdOf, vnd, type NutritionTargets, type ScaledPlan } from '@/lib/nutritionCalc'

/**
 * Ảnh dinh dưỡng gửi học viên: chỉ tiêu hằng ngày + (tuỳ chọn) thực đơn mẫu
 * kèm khẩu phần theo gam. Ngôn ngữ hướng tới HỌC VIÊN, không phải PT — nên bỏ
 * tên công thức (Katch-McArdle…) và các luật điều chỉnh nội bộ.
 */

export function nutritionDoc(opts: {
  clientName: string
  targets: NutritionTargets
  plan?: ScaledPlan
}): ImageDoc {
  const { clientName, targets: t, plan } = opts
  const blocks: Block[] = []

  const stats = []
  if (t.calories) {
    stats.push({ label: 'Calo mỗi ngày', value: String(t.calories), unit: 'kcal' })
  }
  stats.push({
    label: 'Đạm',
    value: `${t.proteinG.min}–${t.proteinG.max}`,
    unit: 'g',
    hint: `~${t.proteinPerMealG} g × ${t.mealsPerDay} bữa`,
  })
  if (t.carbG) {
    stats.push({ label: 'Tinh bột', value: `${t.carbG.min}–${t.carbG.max}`, unit: 'g' })
  }
  stats.push({ label: 'Chất béo', value: `${t.fatG.min}–${t.fatG.max}`, unit: 'g' })
  stats.push({ label: 'Chất xơ', value: `${t.fiberG.min}–${t.fiberG.max}`, unit: 'g' })
  stats.push({ label: 'Nước', value: (t.waterMl / 1000).toFixed(1), unit: 'lít' })
  // Nói theo hướng (giảm/tăng) với trị tuyệt đối — dễ hiểu hơn số âm, và ngắn
  // hơn nên không bị co chữ trong ô số liệu.
  const { min, max } = t.weeklyChangeKg
  if (min !== 0 || max !== 0) {
    const lo = Math.min(Math.abs(min), Math.abs(max))
    const hi = Math.max(Math.abs(min), Math.abs(max))
    stats.push({
      label: max <= 0 ? 'Giảm mỗi tuần' : 'Tăng mỗi tuần',
      value: `${lo.toFixed(1)}–${hi.toFixed(1)}`,
      unit: 'kg',
    })
  }
  blocks.push({ kind: 'stats', items: stats, cols: 4 })

  blocks.push({ kind: 'divider' })
  blocks.push({ kind: 'sectionTitle', text: 'Nguyên tắc cần giữ' })
  blocks.push({ kind: 'bullets', items: t.protocol.principles })

  // Ca đặc thù đã đổi chính những con số ở trên — không đưa luật riêng của nó
  // vào ảnh thì học viên đọc được chỉ tiêu mà không hiểu vì sao khác thông thường.
  if (t.specialCase) {
    blocks.push({ kind: 'divider' })
    blocks.push({ kind: 'sectionTitle', text: `Riêng cho ${t.specialCase.name.toLowerCase()}` })
    blocks.push({ kind: 'bullets', items: t.specialCase.nutrition.rules })
  }

  if (plan) {
    blocks.push({ kind: 'divider' })
    blocks.push({ kind: 'sectionTitle', text: `Thực đơn gợi ý — ${plan.plan.budgetTier}` })
    for (const meal of plan.meals) {
      blocks.push({
        kind: 'subTitle',
        text: meal.name,
        right: `${Math.round(meal.macros.kcal)} kcal · ${Math.round(meal.macros.protein)} g đạm`,
      })
      blocks.push({
        kind: 'rows',
        items: meal.items.map((it) => {
          const unit = it.food.state === 'lỏng' ? 'ml' : 'g'
          // Ảnh này gửi cho HỌC VIÊN, người phần lớn không có cân bếp — quy đổi
          // ra bát/quả/thìa là thứ quyết định họ làm được hay không.
          const hh = householdOf(it.food, it.grams)
          return {
            left: it.food.name,
            right: hh ? `${it.grams} ${unit} (≈${hh})` : `${it.grams} ${unit}`,
          }
        }),
      })
      if (meal.note) blocks.push({ kind: 'note', text: meal.note })
    }
    blocks.push({ kind: 'divider' })
    blocks.push({ kind: 'sectionTitle', text: 'Thay thế linh hoạt' })
    blocks.push({ kind: 'bullets', items: plan.plan.swaps })
    blocks.push({
      kind: 'note',
      text: `Tổng ngày: ${Math.round(plan.total.kcal)} kcal · ${Math.round(
        plan.total.protein,
      )} g đạm · chi phí nguyên liệu khoảng ${vnd(plan.cost)}. Cân nguyên liệu ở trạng thái ghi trong bảng (tươi/khô), không phải sau khi nấu.`,
    })
  }

  blocks.push({
    kind: 'note',
    text: 'Số liệu là điểm khởi đầu, không phải luật cứng. Theo dõi cân nặng 2–4 tuần rồi PT sẽ điều chỉnh cùng bạn.',
  })

  return {
    eyebrow: 'Chỉ tiêu dinh dưỡng',
    title: clientName,
    subtitle: `Mục tiêu: ${t.protocol.goal}`,
    blocks,
    footerNote: plan ? plan.plan.name : undefined,
  }
}

export function shareNutritionImage(opts: {
  clientName: string
  targets: NutritionTargets
  plan?: ScaledPlan
}): Promise<void> {
  // Tên file phải phân biệt bản chỉ-tiêu và bản kèm-thực-đơn, nếu không xuất
  // cả hai cho cùng một học viên thì file sau đè lên file trước. Lấy TÊN thực
  // đơn chứ không lấy hạng ngân sách: thực đơn tự dựng từ món quen cũng có hạng,
  // và sẽ đè lên bản mẫu cùng hạng.
  const kind = opts.plan ? `thuc-don-${slugify(opts.plan.plan.name)}` : 'chi-tieu'
  return shareDoc(nutritionDoc(opts), `dinh-duong-${kind}-${slugify(opts.clientName)}.png`)
}
