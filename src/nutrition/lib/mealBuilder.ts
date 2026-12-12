import { vietFoods } from '@/data/nutrition'
import { foodById, foodRole, macrosOf, roundGrams, type MacroTarget } from '@/lib/nutritionCalc'
import type { BudgetTier, FoodItem, Goal, MealPlan, MealPlanMeal, WithId } from '@/types'

/**
 * Dựng thực đơn từ MÓN QUEN của học viên.
 *
 * Thực đơn mẫu (src/data/nutrition.ts) khớp chỉ tiêu rất tốt nhưng cố định
 * nguyên liệu: học viên không ăn cá nục thì cả bữa tối vô dụng, PT phải ngồi
 * thay tay. Ở đây PT chọn vài món học viên VỐN ĐÃ ăn, còn app lo phần chia bữa
 * và cân khẩu phần.
 *
 * Ba việc app làm, theo thứ tự:
 *
 * 1. BỔ SUNG món còn thiếu (`autoFill`). Bám 100% danh sách chọn nghe thì tôn
 *    trọng học viên, nhưng "ức gà + rau muống" không bao giờ gánh nổi 220 g
 *    tinh bột; kết quả là một thực đơn hụt 40% calo mà PT vẫn phải tự chữa.
 *    App thêm món rẻ & phổ biến cho vai trò còn trống, và thêm nguồn thứ hai
 *    khi một món phải kê kịch mức của một bữa. Mọi món thêm đều được đánh dấu
 *    để PT thấy — đây là ĐỀ XUẤT, không phải chuyện đã rồi.
 *
 * 2. XẾP BỮA theo vai trò: đạm rải đều mọi bữa để chạm ngưỡng leucine mỗi lần
 *    ăn; tinh bột vào bữa chính + bữa trước tập; chất béo chỉ vào bữa có xào
 *    nấu; rau vào trưa/tối; trái cây vào bữa phụ.
 *
 * 3. XOAY VÒNG 2–3 ngày. Một thực đơn kèm ghi chú "có thể thay bằng…" trên lý
 *    thuyết là đa dạng, thực tế học viên ăn đúng một kiểu tới lúc ngán rồi bỏ.
 *    Cùng nhóm món đó, app đảo món giữa các bữa để ra vài ngày ăn khác nhau,
 *    ngày nào cũng khớp cùng một chỉ tiêu.
 *
 * Khẩu phần gieo xong được trả về dưới dạng `MealPlan` để `fitPlan` co giãn lần
 * cuối — dùng chung một đường tính với thực đơn mẫu, nên số liệu, chi phí và
 * ảnh xuất ra đều nhất quán.
 */

/**
 * Vai trò dùng khi xếp bữa — tách rau/trái cây ra khỏi nhóm «tự do» của
 * `foodRole`: hai nhóm này vào những bữa khác nhau (rau ở trưa/tối, trái cây ở
 * bữa phụ) nên không thể gộp chung.
 */
export type CoreKind = 'đạm' | 'tinh bột' | 'chất béo' | 'rau' | 'quả'
type Kind = CoreKind

export const KIND_LABEL: Record<Kind, string> = {
  đạm: 'đạm',
  'tinh bột': 'tinh bột',
  'chất béo': 'chất béo',
  rau: 'rau củ',
  quả: 'trái cây',
}

export function coreKindOf(food: FoodItem): Kind {
  const role = foodRole(food)
  if (role !== 'tự do') return role
  return food.group === 'trái cây' ? 'quả' : 'rau'
}

const kindOf = coreKindOf

/** Một khe bữa trong ngày. Bữa phụ gánh ít macro hơn nên có trọng số riêng. */
interface Slot {
  name: string
  main: boolean
  note?: string
}

/**
 * Khung bữa: 4 bữa cho người tập ≤ 4 buổi/tuần, 5 bữa khi tập dày (thêm bữa
 * trước ngủ). Giữ đúng tên bữa của thực đơn mẫu để PT đọc quen mắt.
 */
function slotsFor(mealsPerDay: number): Slot[] {
  const base: Slot[] = [
    { name: 'Sáng', main: true },
    { name: 'Trưa', main: true },
    {
      name: 'Chiều (trước tập)',
      main: false,
      note: 'Bữa nhẹ 1–2 h trước buổi tập: ưu tiên tinh bột dễ tiêu, tránh nhiều dầu mỡ và chất xơ.',
    },
    { name: 'Tối', main: true },
  ]
  if (mealsPerDay < 5) return base
  return [
    ...base,
    {
      name: 'Trước ngủ',
      main: false,
      note: 'Đạm chậm (sữa chua, phô mai tươi, sữa) hỗ trợ phục hồi qua đêm.',
    },
  ]
}

/** Bữa chính gánh phần macro gấp đôi bữa phụ. */
const slotWeight = (s: Slot) => (s.main ? 1 : 0.45)

/**
 * Riêng ĐẠM chia gần đều mọi bữa.
 *
 * Tổng hợp cơ được kích theo TỪNG lần ăn và mỗi lần phải chạm ngưỡng ~0.4 g/kg
 * (ISSN Protein & Exercise 2017; Schoenfeld & Aragon 2018). Chia bữa phụ theo
 * trọng số calo 0.45 thì bữa đó rơi xuống ~18 g đạm: đủ cộng vào tổng ngày
 * nhưng không kích nổi một lần tổng hợp nào — mất trắng một trong bốn cơ hội
 * mỗi ngày, trong khi tổng đạm vẫn "đạt" trên giấy.
 */
const proteinSlotWeight = (s: Slot) => (s.main ? 1 : 0.85)

/**
 * Rau + trái cây tối thiểu mỗi ngày (g) — WHO khuyến nghị ≥400 g rau quả và
 * ≥25 g chất xơ tự nhiên cho người lớn (hướng dẫn carbohydrate 2023).
 */
const VEG_FRUIT_DAILY_G = 400
/** Trần một bữa rau — trên mức này thì đĩa rau không ăn hết. */
const VEG_PER_MEAL_MAX_G = 250

interface DraftItem {
  food: WithId<FoodItem>
  kind: Kind
  grams: number
}

interface Draft {
  slot: Slot
  items: DraftItem[]
}

/**
 * Khoảng gam hợp lý cho một khẩu phần — chặn kết quả kiểu "420 g gạo khô" hay
 * "3 g ức gà" khi học viên chọn quá ít món cho một vai trò. Chặn ở đây chỉ ảnh
 * hưởng khẩu phần GIEO; `fitPlan` vẫn co giãn tiếp để tổng ngày khớp chỉ tiêu.
 */
function gramLimits(food: FoodItem, kind: Kind): [number, number] {
  switch (kind) {
    case 'đạm':
      if (food.state === 'lỏng') return [100, 500]
      // Đậu hạt khô & whey: cân ở dạng khô nên số gam nhỏ hơn hẳn thịt cá.
      if (food.state === 'khô') return [20, 100]
      return [40, 350]
    case 'tinh bột':
      // 150 g gạo/yến mạch khô ≈ 2 bát cơm đầy — quá mức đó trong MỘT bữa là
      // dấu hiệu học viên chỉ có duy nhất một nguồn tinh bột, không phải khẩu
      // phần nên kê.
      if (food.state === 'khô') return [30, 150]
      if (food.state === 'tươi') return [80, 500]
      return [50, 400]
    case 'chất béo':
      if (food.state === 'lỏng') return [3, 25]
      if (food.state === 'tươi') return [30, 150]
      return [8, 60]
    case 'rau':
      return [100, 300]
    case 'quả':
      return [80, 250]
  }
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/**
 * Lượng béo (g) tối thiểu đáng ghi vào một bữa — dưới mức này thì khẩu phần ra
 * kiểu "1 thìa cà phê dầu chia cho 3 bữa", học viên không cân nổi mà cũng không
 * đổi được gì. ~8 g béo ≈ 9 ml dầu ≈ 15 g hạt điều: một lần xào.
 */
const FAT_PER_SERVING_G = 8

/**
 * Rải một nhóm món vào các khe bữa theo vòng tròn.
 *
 * Số món và số bữa hiếm khi bằng nhau: ít món hơn bữa thì món lặp lại ở bữa sau
 * (2 nguồn đạm cho 4 bữa = mỗi món ăn 2 lần/ngày, đúng cách người Việt ăn);
 * nhiều món hơn bữa thì bữa nhận thêm món thứ hai.
 *
 * Danh sách `foods` phải được sắp trước (xem `rotate` / `orderForBreakfast`):
 * món đầu danh sách rơi vào khe đầu tiên.
 */
function spread(foods: WithId<FoodItem>[], slots: Draft[], kind: Kind): void {
  if (!foods.length || !slots.length) return
  const rounds = Math.max(foods.length, slots.length)
  for (let i = 0; i < rounds; i++) {
    const slot = slots[i % slots.length]
    const food = foods[i % foods.length]
    if (slot.items.some((it) => it.food.id === food.id)) continue
    slot.items.push({ food, kind, grams: 0 })
  }
}

/** Xoay danh sách — đây là thứ tạo ra các NGÀY ăn khác nhau từ cùng nhóm món. */
function rotate<T>(list: T[], by: number): T[] {
  if (list.length < 2) return list
  const n = ((by % list.length) + list.length) % list.length
  return [...list.slice(n), ...list.slice(0, n)]
}

/**
 * Món người Việt thật sự ăn vào buổi sáng.
 *
 * Không có danh sách này thì thuật toán xoay vòng rất dễ đặt "ức gà 155 g +
 * cơm" vào 7 h sáng — đúng macro, nhưng không ai ăn, và PT mất uy tín ngay ở
 * dòng đầu tiên của thực đơn. Đây là bữa mà tuân thủ mỏng manh nhất: học viên
 * vội, ăn ngoài, nên món phải là thứ mua được ở đầu ngõ.
 */
const BREAKFAST_IDS = new Set([
  'f-trung-ga',
  'f-banh-mi',
  'f-yen-mach',
  'f-sua-tuoi',
  'f-sua-tach-beo',
  'f-sua-chua-kd',
  'f-sua-dau-nanh',
  'f-pho-mai-tuoi',
  'f-whey',
  'f-gio-lua',
  'f-bun-tuoi',
  'f-banh-pho',
  'f-mien',
  'f-khoai-lang',
  'f-ngo',
  'f-gao-nep',
  'f-mi-goi',
  'f-chuoi',
  'f-bo-dau-phong',
])

/**
 * Sắp thứ tự món sao cho món ĐẦU DANH SÁCH (rơi vào bữa sáng) là món ăn sáng
 * được. Vẫn xoay vòng giữa các món hợp bữa sáng để mỗi ngày một khác; nhóm món
 * không có món nào hợp bữa sáng thì xoay như thường.
 */
function orderForBreakfast(list: WithId<FoodItem>[], offset: number): WithId<FoodItem>[] {
  const morning = list.filter((f) => BREAKFAST_IDS.has(f.id))
  if (!morning.length || morning.length === list.length) return rotate(list, offset)
  // Chỉ có ĐÚNG một món hợp bữa sáng: ghim nó cho ngày đầu, nhưng từ ngày thứ
  // hai thì thả ra. Ghim cả 3 ngày là khoá luôn thứ tự của cả nhóm món — ba
  // ngày ra giống hệt nhau, mất sạch lý do có nhiều ngày.
  if (offset > 0 && morning.length === 1) return rotate(list, offset)
  const first = morning[offset % morning.length]
  return [first, ...rotate(list.filter((f) => f.id !== first.id), offset)]
}

/** Tổng một macro của các khẩu phần đã gieo, BỎ QUA vai trò đang xét. */
function sumMacroExcept(
  drafts: Draft[],
  kind: Kind | undefined,
  macro: 'protein' | 'carb' | 'fat',
): number {
  return drafts.reduce(
    (acc, d) =>
      acc +
      d.items.reduce(
        (a, it) => a + (it.kind !== kind && it.grams ? macrosOf(it.food, it.grams)[macro] : 0),
        0,
      ),
    0,
  )
}

/**
 * Gieo khẩu phần cho một vai trò: phần macro còn THIẾU sau khi trừ đóng góp của
 * các vai trò khác, chia cho các bữa theo trọng số, trong mỗi bữa chia đều cho
 * các món cùng vai trò.
 *
 * Trừ đóng góp chéo là bắt buộc chứ không phải tinh chỉnh: yến mạch mang 13 g
 * đạm/100 g, ăn 600 g/ngày là đã 78 g đạm — gieo đạm mà lờ đi phần đó thì tổng
 * vọt lên, `fitPlan` nén nhóm đạm xuống và ra "thịt bò 70 g/bữa".
 */
function seed(
  drafts: Draft[],
  kind: Kind,
  macro: 'protein' | 'carb' | 'fat',
  targetAmount: number,
): void {
  const weightOf = macro === 'protein' ? proteinSlotWeight : slotWeight
  const holders = drafts.filter((d) => d.items.some((it) => it.kind === kind))
  const totalWeight = holders.reduce((a, d) => a + weightOf(d.slot), 0)
  if (!holders.length || totalWeight <= 0) return

  const need = Math.max(targetAmount - sumMacroExcept(drafts, kind, macro), 0)
  for (const d of holders) {
    const mine = d.items.filter((it) => it.kind === kind)
    const share = (need * weightOf(d.slot)) / totalWeight / mine.length
    for (const it of mine) {
      const per100 = it.food.per100g[macro]
      const [lo, hi] = gramLimits(it.food, kind)
      it.grams = roundGrams(per100 > 0 ? clamp((share / per100) * 100, lo, hi) : lo)
    }
  }
}

interface Assembly {
  drafts: Draft[]
  /** Có xếp được nguồn béo vào bữa nào không. */
  fatUsed: boolean
}

/** Xếp bữa + gieo khẩu phần cho MỘT ngày (một giá trị `offset`). */
function assemble(
  pool: WithId<FoodItem>[],
  mealsPerDay: number,
  target: MacroTarget,
  offset: number,
): Assembly {
  const of = (k: Kind) => pool.filter((f) => kindOf(f) === k)
  const fats = of('chất béo')

  const drafts: Draft[] = slotsFor(mealsPerDay).map((slot) => ({ slot, items: [] }))
  const mains = drafts.filter((d) => d.slot.main)
  const snacks = drafts.filter((d) => !d.slot.main)

  // Đạm rải đều MỌI bữa — mỗi bữa phải chạm ~0.4 g/kg mới kích tổng hợp cơ.
  // Khe đầu tiên là bữa sáng nên ưu tiên món ăn sáng được.
  spread(orderForBreakfast(of('đạm'), offset), drafts, 'đạm')
  // Tinh bột: bữa chính + bữa trước tập (nạp glycogen), không vào bữa trước ngủ.
  const carbSlots = [...mains, ...snacks.filter((d) => d.slot.name.includes('trước tập'))]
  spread(orderForBreakfast(of('tinh bột'), offset), carbSlots, 'tinh bột')
  // Rau vào trưa & tối — bữa sáng kiểu Việt hiếm khi có rau, ép vào thì PT phải
  // giải thích với học viên tại sao thực đơn ghi "rau muống 150 g" lúc 7 h sáng.
  spread(rotate(of('rau'), offset), mains.length > 1 ? mains.slice(1) : mains, 'rau')
  spread(rotate(of('quả'), offset), snacks.length ? snacks : mains, 'quả')

  // Rau & trái cây cố định khẩu phần: nhân theo macro thì ra "rau muống 40 g"
  // hoặc "chuối 400 g", trong khi đóng góp calo của chúng vốn nhỏ.
  for (const d of drafts) {
    for (const it of d.items) {
      if (it.kind === 'rau') it.grams = 150
      if (it.kind === 'quả') it.grams = 120
    }
  }
  // Kéo rau lên cho đủ mốc 400 g rau quả/ngày của WHO. Rau đi vào 2 bữa nên
  // 150 g/bữa chỉ ra 300 g — thiếu mốc khi học viên không chọn trái cây nào, và
  // đó cũng chính là lúc chất xơ hụt nhiều nhất.
  const vegItems = drafts.flatMap((d) => d.items.filter((it) => it.kind === 'rau'))
  const fruitG = drafts.reduce(
    (a, d) => a + d.items.reduce((s, it) => s + (it.kind === 'quả' ? it.grams : 0), 0),
    0,
  )
  if (vegItems.length) {
    const needVeg = VEG_FRUIT_DAILY_G - fruitG
    const perMeal = Math.min(VEG_PER_MEAL_MAX_G, Math.ceil(needVeg / vegItems.length / 10) * 10)
    for (const it of vegItems) it.grams = Math.max(it.grams, perMeal)
  }
  // Gieo lặp: hai vai trò mang macro của nhau (yến mạch có đạm, thịt có béo)
  // nên lượt đầu luôn chồng lấn. Ba lượt là đủ hội tụ — cùng cách làm với
  // `solveScales` của fitPlan.
  for (let pass = 0; pass < 3; pass++) {
    seed(drafts, 'đạm', 'protein', target.protein)
    seed(drafts, 'tinh bột', 'carb', target.carb)
  }

  // Chất béo xếp SAU CÙNG vì nó chỉ gánh phần béo mà thịt/cá/trứng chưa mang
  // sẵn — và phần đó thường rất nhỏ. Rải dầu vào cả 3 bữa chính khi chỉ còn
  // thiếu 5 g béo sẽ ra "dầu ăn 1 ml/bữa": đúng số học, vô dụng khi nấu.
  //
  // Phải đo phần thiếu SAU khi đạm & tinh bột đã hội tụ: đo ở lượt gieo đầu thì
  // khẩu phần đạm còn đang cao, béo trông như đã đủ, và ngày đó mất luôn dầu.
  const fatNeed = target.fat - sumMacroExcept(drafts, 'chất béo', 'fat')
  const fatSlots = Math.min(Math.round(fatNeed / FAT_PER_SERVING_G), mains.length)
  const fatUsed = fats.length > 0 && fatSlots >= 1
  if (fatUsed) {
    // Ưu tiên bữa cuối ngày: trưa & tối là bữa có xào nấu, sáng thì không.
    spread(rotate(fats, offset), mains.slice(-fatSlots), 'chất béo')
    for (let pass = 0; pass < 2; pass++) {
      seed(drafts, 'chất béo', 'fat', target.fat)
      seed(drafts, 'đạm', 'protein', target.protein)
      seed(drafts, 'tinh bột', 'carb', target.carb)
    }
  }

  return { drafts, fatUsed }
}

/**
 * Những món phải kê tới mức tối đa hợp lý của một bữa — nghĩa là nhóm món đang
 * có không đủ rộng để gánh chỉ tiêu, học viên sẽ phải ăn dồn một món.
 */
function maxedOut(drafts: Draft[]): Maxed[] {
  const seen = new Set<string>()
  const out: Maxed[] = []
  for (const d of drafts) {
    for (const it of d.items) {
      if (it.kind === 'rau' || it.kind === 'quả') continue
      const limit = gramLimits(it.food, it.kind)[1]
      if (it.grams < limit || seen.has(it.food.id)) continue
      seen.add(it.food.id)
      out.push({ food: it.food, kind: it.kind, limit })
    }
  }
  return out
}

/**
 * Độ lệch tệ nhất của một ngày so với chỉ tiêu (0.39 = lệch 39%).
 *
 * Đo trên khẩu phần GIEO chứ không đợi `fitPlan`: phần lệch đáng lo là phần
 * fitPlan không chữa được (béo đến từ chính món đạm, nhân hệ số nào cũng còn
 * nguyên), và nó đã hiện ra ở bước gieo.
 */
function deviationScore(drafts: Draft[], target: MacroTarget): number {
  const macros: ('protein' | 'carb' | 'fat')[] = ['protein', 'carb', 'fat']
  return Math.max(
    ...macros.map((m) => {
      const want = target[m === 'protein' ? 'protein' : m === 'carb' ? 'carb' : 'fat']
      if (want <= 0) return 0
      return Math.abs(sumMacroExcept(drafts, undefined, m) - want) / want
    }),
  )
}

interface Maxed {
  food: FoodItem
  kind: Kind
  /** Mức gam tối đa của một bữa mà món này đã chạm. */
  limit: number
}

// ---------------------------------------------------------------------------
// Bổ sung món ngoài danh sách chọn
// ---------------------------------------------------------------------------

/**
 * Món app tự thêm khi một vai trò còn trống hoặc quá tải, xếp theo thứ tự ưu
 * tiên: rẻ, bán ở mọi chợ, hợp bữa cơm Việt và dễ nấu. Đây là mặc định an toàn
 * để PT sửa, không phải khuyến nghị tối ưu — nên danh sách cố tình ngắn.
 */
const FALLBACK_IDS: Record<Kind, string[]> = {
  đạm: ['f-trung-ga', 'f-uc-ga', 'f-ca-nuc', 'f-dau-phu', 'f-sua-chua-kd'],
  'tinh bột': ['f-gao-trang', 'f-khoai-lang', 'f-banh-mi'],
  'chất béo': ['f-dau-an', 'f-lac', 'f-me'],
  rau: ['f-rau-muong', 'f-bap-cai', 'f-bi-xanh'],
  quả: ['f-chuoi', 'f-du-du'],
}

const TIER_ORDER: BudgetTier[] = ['tiết kiệm', 'phổ thông', 'cao cấp']

/**
 * Hạng ngân sách của thực đơn = hạng cao nhất trong nhóm món đã chọn — thêm
 * một món cao cấp là chi phí cả ngày đã không còn nằm ở hạng tiết kiệm nữa.
 */
function tierOf(picks: FoodItem[]): BudgetTier {
  return picks.reduce<BudgetTier>(
    (top, f) => (TIER_ORDER.indexOf(f.budgetTier) > TIER_ORDER.indexOf(top) ? f.budgetTier : top),
    'tiết kiệm',
  )
}

/**
 * Chọn một món bù cho vai trò còn thiếu.
 *
 * Hai ràng buộc bắt buộc, vì món app tự thêm mà sai thì tệ hơn là không thêm:
 * - KHÔNG vượt hạng ngân sách của nhóm món đang có (đừng kê cá hồi cho học viên
 *   đang ăn cá nục).
 * - KHÔNG thêm thịt cá cho người đang ăn toàn đồ thực vật, cũng không thêm sữa
 *   cho người không có món sữa nào — suy từ chính danh sách PT đã chọn.
 */
function pickFallback(kind: Kind, pool: WithId<FoodItem>[]): WithId<FoodItem> | undefined {
  const maxTier = TIER_ORDER.indexOf(tierOf(pool))
  const noMeat = !pool.some((f) => f.group === 'đạm động vật')
  const noDairy = !pool.some((f) => f.group === 'sữa & chế phẩm')

  for (const id of FALLBACK_IDS[kind]) {
    const f = foodById.get(id)
    if (!f || pool.some((p) => p.id === id)) continue
    if (TIER_ORDER.indexOf(f.budgetTier) > maxTier) continue
    if (noMeat && f.group === 'đạm động vật') continue
    if (noDairy && f.group === 'sữa & chế phẩm') continue
    return f
  }
  // Danh sách ưu tiên hết chỗ (vd đã chọn cả gạo lẫn khoai): lấy món rẻ nhất
  // cùng vai trò trong bảng thực phẩm.
  return vietFoods
    .filter(
      (f) =>
        kindOf(f) === kind &&
        !pool.some((p) => p.id === f.id) &&
        TIER_ORDER.indexOf(f.budgetTier) <= maxTier &&
        !(noMeat && f.group === 'đạm động vật') &&
        !(noDairy && f.group === 'sữa & chế phẩm'),
    )
    .sort((a, b) => a.pricePerKg - b.pricePerKg)[0]
}

/**
 * Món giàu chất xơ để kéo cả ngày lên mốc 25 g — xếp theo thứ tự "rẻ, chợ nào
 * cũng có, không phá cấu trúc bữa cơm Việt".
 *
 * Cần danh sách riêng vì `FALLBACK_IDS` chọn theo vai trò (đạm/tinh bột/rau…)
 * chứ không theo chất xơ: rau muống 400 g chỉ mang 4 g xơ, nên "đã có rau" hoàn
 * toàn không đồng nghĩa với "đủ xơ".
 */
const FIBER_FALLBACK_IDS = ['f-oi', 'f-khoai-lang', 'f-dau-bap', 'f-ca-rot']

/** Chất xơ tối thiểu (g/ngày) — WHO. */
const FIBER_TARGET_G = 25

function dayFiber(drafts: Draft[]): number {
  return drafts.reduce(
    (a, d) => a + d.items.reduce((s, it) => s + (macrosOf(it.food, it.grams).fiber ?? 0), 0),
    0,
  )
}

/** Món tăng xơ đầu tiên hợp hạng ngân sách & khẩu vị suy từ nhóm món đã có. */
function pickFiberBooster(pool: WithId<FoodItem>[]): WithId<FoodItem> | undefined {
  const maxTier = TIER_ORDER.indexOf(tierOf(pool))
  for (const id of FIBER_FALLBACK_IDS) {
    const f = foodById.get(id)
    if (!f || pool.some((p) => p.id === id)) continue
    if (TIER_ORDER.indexOf(f.budgetTier) > maxTier) continue
    return f
  }
  return undefined
}

/** Món app tự thêm, kèm lý do để PT quyết giữ hay bỏ. */
export interface AddedFood {
  food: WithId<FoodItem>
  reason: string
}

/** Trần số món tự thêm — quá đây thì danh sách của PT đã bị app viết lại. */
const MAX_ADDED = 4

function autoFillPool(
  picks: WithId<FoodItem>[],
  mealsPerDay: number,
  target: MacroTarget,
): { pool: WithId<FoodItem>[]; added: AddedFood[] } {
  const pool = [...picks]
  const added: AddedFood[] = []
  const add = (food: WithId<FoodItem> | undefined, reason: string) => {
    if (!food || added.length >= MAX_ADDED) return
    pool.push(food)
    added.push({ food, reason })
  }

  // 1. Vai trò còn trống. Thiếu tinh bột/rau là hụt calo & chất xơ thấy rõ;
  //    thiếu béo thì thường vẫn đủ từ thịt cá nên để bước 3 quyết.
  for (const kind of ['tinh bột', 'rau'] as Kind[]) {
    if (pool.some((f) => kindOf(f) === kind)) continue
    add(pickFallback(kind, pool), `chưa có nguồn ${KIND_LABEL[kind]} nào trong danh sách`)
  }

  // 2. Chỉ một nguồn đạm: ăn 4–5 bữa/ngày suốt tuần là ngán, mà xoay vòng ngày
  //    A/B/C cũng không xoay được gì.
  if (pool.filter((f) => kindOf(f) === 'đạm').length === 1)
    add(pickFallback('đạm', pool), 'chỉ có 1 nguồn đạm, không đủ để xoay vòng các ngày')

  // 3. Món phải kê kịch mức một bữa → thêm nguồn cùng vai trò để chia tải. Thử
  //    dựng rồi mới biết, nên chạy hai lượt: thêm một món có thể lộ ra món kế.
  for (let round = 0; round < 2; round++) {
    const maxed = maxedOut(assemble(pool, mealsPerDay, target, 0).drafts)
    if (!maxed.length || added.length >= MAX_ADDED) break
    const before = added.length
    for (const m of maxed)
      add(
        pickFallback(m.kind, pool),
        `${m.food.name.toLowerCase()} phải kê kịch mức một bữa mới đủ chỉ tiêu`,
      )
    if (added.length === before) break
  }

  // 4. Chưa có nguồn béo mà thịt cá cũng không mang đủ. Xét cả 3 ngày: trứng
  //    rơi vào bữa nào thì ngày đó dư béo, ngày còn lại hụt — chỉ nhìn ngày A
  //    là bỏ sót.
  if (!pool.some((f) => kindOf(f) === 'chất béo')) {
    let worst = 0
    for (let offset = 0; offset < DAY_LABELS.length; offset++) {
      const { drafts } = assemble(pool, mealsPerDay, target, offset)
      worst = Math.max(worst, target.fat - sumMacroExcept(drafts, undefined, 'fat'))
    }
    if (worst >= FAT_PER_SERVING_G)
      add(
        pickFallback('chất béo', pool),
        `có ngày hụt tới ~${Math.round(worst)} g béo mà món đã chọn không mang đủ`,
      )
  }

  // 5. Chất xơ. Mốc 400 g rau quả và mốc 25 g xơ KHÔNG thay thế được cho nhau:
  //    rau muống 400 g mới mang 4 g xơ, nên nhóm món "có rau đầy đủ" vẫn có thể
  //    hụt xơ một nửa. Thêm tối đa 2 món, đo lại sau mỗi lần.
  for (let round = 0; round < 3; round++) {
    if (added.length >= MAX_ADDED) break
    const fiber = dayFiber(assemble(pool, mealsPerDay, target, 0).drafts)
    if (fiber >= FIBER_TARGET_G) break
    const before = added.length
    add(
      pickFiberBooster(pool),
      `chất xơ cả ngày mới ~${Math.round(fiber)} g, dưới mốc 25 g/ngày của WHO`,
    )
    if (added.length === before) break
  }

  return { pool, added }
}

// ---------------------------------------------------------------------------
// Kết quả
// ---------------------------------------------------------------------------

export interface BuiltMenu {
  /** 1–3 ngày ăn khác nhau, ngày nào cũng khớp cùng một chỉ tiêu. */
  variants: WithId<MealPlan>[]
  /** Món app tự thêm ngoài danh sách PT chọn (rỗng khi tắt `autoFill`). */
  added: AddedFood[]
  /** Vấn đề còn lại của nhóm món — thứ app không tự chữa được. */
  warnings: string[]
}

const DAY_LABELS = ['A', 'B', 'C']

/** Trả về `undefined` khi nhóm món đã chọn không có nguồn đạm nào. */
export function buildMenuFromPicks(opts: {
  foodIds: string[]
  goal: Goal
  /** Chỉ tiêu macro của học viên — quyết định khẩu phần gieo. */
  target: MacroTarget
  /** Số bữa/ngày lấy từ chỉ tiêu (4 hoặc 5). */
  mealsPerDay: number
  referenceWeightKg: number
  /** Cho app thêm món ngoài danh sách khi nhóm món không gánh nổi chỉ tiêu. */
  autoFill: boolean
}): BuiltMenu | undefined {
  const { goal, target, mealsPerDay, referenceWeightKg, autoFill } = opts
  const picks = opts.foodIds.flatMap((id) => {
    const f = foodById.get(id)
    return f ? [f] : []
  })
  if (!picks.some((f) => kindOf(f) === 'đạm')) return undefined

  const filled = autoFill
    ? autoFillPool(picks, mealsPerDay, target)
    : { pool: picks, added: [] as AddedFood[] }
  const pool = filled.pool

  // Mỗi `offset` là một ngày ăn. Hai lần lọc:
  //  - TRÙNG: với 1 đạm + 1 tinh bột thì đảo kiểu gì cũng ra đúng một ngày, hiện
  //    3 thẻ giống hệt nhau chỉ làm PT tưởng app hỏng.
  //  - KÉM HẲN: trứng rơi vào 2 bữa chính thay vì 1 bữa chính + 1 bữa phụ là
  //    ngày đó vọt +39% béo. "Ăn ngày nào cũng được" chỉ đúng khi mọi ngày đều
  //    khớp chỉ tiêu; một ngày lệch xa làm hỏng cả lời hứa đó.
  const seen = new Set<string>()
  const candidates: { drafts: Draft[]; score: number; morningOk: boolean }[] = []
  let fatUsedAnywhere = false

  for (let offset = 0; offset < DAY_LABELS.length; offset++) {
    const { drafts, fatUsed } = assemble(pool, mealsPerDay, target, offset)
    fatUsedAnywhere = fatUsedAnywhere || fatUsed
    // Chữ ký chỉ tính đạm & tinh bột: hai ngày chỉ khác nhau ở chỗ cà rốt nằm
    // bữa trưa hay bữa tối thì với học viên vẫn là một ngày ăn.
    const signature = drafts
      .map(
        (d) =>
          `${d.slot.name}:${d.items
            .filter((it) => it.kind === 'đạm' || it.kind === 'tinh bột')
            .map((it) => it.food.id)
            .join(',')}`,
      )
      .join('|')
    if (seen.has(signature)) continue
    seen.add(signature)
    candidates.push({
      drafts,
      score: deviationScore(drafts, target),
      morningOk: drafts[0].items.some((it) => BREAKFAST_IDS.has(it.food.id)),
    })
  }

  // Ngày A là ngày PT đọc đầu tiên và hay gửi đi luôn: trong số các ngày khớp
  // chỉ tiêu tương đương nhau, cho ngày có bữa sáng ăn được lên trước.
  const best = Math.min(...candidates.map((c) => c.score))
  const kept = candidates
    .filter((c) => c.score <= best + 0.1)
    .sort((a, b) => Number(b.morningOk) - Number(a.morningOk))
  const swaps = swapsFor(pool)
  const variants: WithId<MealPlan>[] = kept.map((c, i) => ({
      id: `mp-core-${i}`,
      name: `Thực đơn từ món quen · Ngày ${DAY_LABELS[i]}`,
      goal,
      budgetTier: tierOf(pool),
      referenceWeightKg,
      meals: c.drafts
        .filter((d) => d.items.length > 0)
        .map<MealPlanMeal>((d) => ({
          name: d.slot.name,
          note: d.slot.note,
          items: d.items.map((it) => ({ foodId: it.food.id, grams: it.grams })),
        })),
      swaps,
      note: `Dựng từ ${picks.length} món học viên đang ăn sẵn${
        filled.added.length ? ` + ${filled.added.length} món app thêm` : ''
      }. Cân nguyên liệu ở trạng thái ghi trong bảng thực phẩm (tươi/khô), không phải sau khi nấu.`,
    }))

  // Một ngày duy nhất thì đừng gọi là "Ngày A" — không có ngày B để so.
  if (variants.length === 1) variants[0].name = 'Thực đơn từ món quen'

  // Cảnh báo phải nói về NGÀY ĐANG HIỆN. Đo trên offset 0 thì có khi đang mô tả
  // đúng cái ngày vừa bị lọc bỏ vì lệch quá — PT đọc số không khớp thẻ ngay
  // dưới và mất tin vào cả trang.
  const dayOne = kept[0].drafts
  const usedIds = new Set(variants.flatMap((v) => v.meals.flatMap((m) => m.items.map((i) => i.foodId))))
  return {
    variants,
    // Món thêm mà rốt cuộc không nằm trong bữa nào thì đừng khoe: PT đi tìm sẽ
    // không thấy nó ở đâu.
    added: filled.added.filter((a) => usedIds.has(a.food.id)),
    warnings: warningsFor({
      pool,
      autoFill,
      target,
      fatSkipped: pool.some((f) => kindOf(f) === 'chất béo') && !fatUsedAnywhere,
      maxed: maxedOut(dayOne),
      // Béo của cả ngày khi CHƯA tính nguồn béo riêng: vượt chỉ tiêu ở đây nghĩa
      // là chính món đạm đang mang thừa mỡ, và không có cách nào co lại được.
      fatFromProtein: sumMacroExcept(dayOne, 'chất béo', 'fat'),
    }),
  }
}

/**
 * Gợi ý đổi món trong cùng vai trò, quy đổi theo MACRO CHÍNH chứ không theo gam.
 * "Ức gà ↔ cá nục cùng 100 g" là sai (23 g đạm vs 20 g); học viên đổi vài lần
 * là lệch chỉ tiêu mà không hiểu vì sao.
 */
function swapsFor(pool: WithId<FoodItem>[]): string[] {
  const macroOf: Record<Kind, 'protein' | 'carb' | 'fat'> = {
    đạm: 'protein',
    'tinh bột': 'carb',
    'chất béo': 'fat',
    rau: 'carb',
    quả: 'carb',
  }
  const out: string[] = []

  for (const kind of ['đạm', 'tinh bột', 'chất béo'] as const) {
    const list = pool.filter((f) => kindOf(f) === kind)
    if (list.length < 2) continue
    const macro = macroOf[kind]
    const base = kind === 'chất béo' ? 10 : 100
    const [a, ...rest] = list
    const amount = (a.per100g[macro] * base) / 100
    if (amount <= 0) continue
    const parts = rest.flatMap((b) => {
      const per100 = b.per100g[macro]
      if (per100 <= 0) return []
      return [`${roundGrams((amount / per100) * 100)} g ${b.name.toLowerCase()}`]
    })
    if (parts.length)
      out.push(
        `${base} g ${a.name.toLowerCase()} ↔ ${parts.join(' ↔ ')} — cùng ~${
          Math.round(amount * 10) / 10
        } g ${KIND_LABEL[kind]}.`,
      )
  }

  if (pool.filter((f) => kindOf(f) === 'rau' || kindOf(f) === 'quả').length > 1)
    out.push('Rau củ & trái cây đổi tự do cho nhau theo cùng số gam — chênh lệch calo không đáng kể.')
  out.push(
    'Bữa nào bận thì gộp: ăn dồn khẩu phần của bữa phụ vào bữa chính gần nhất, tổng ngày vẫn giữ nguyên.',
  )
  return out
}

// ---------------------------------------------------------------------------
// Đổi món ngay trên thực đơn
// ---------------------------------------------------------------------------

/** Macro quy đổi khi đổi món — đổi cùng vai trò thì giữ nguyên phần macro chính. */
const SWAP_MACRO: Record<Kind, 'protein' | 'carb' | 'fat' | undefined> = {
  đạm: 'protein',
  'tinh bột': 'carb',
  'chất béo': 'fat',
  // Rau & trái cây đổi theo cùng số gam: calo nhỏ, quy theo carb ra "dưa hấu 400 g".
  rau: undefined,
  quả: undefined,
}

/**
 * Khẩu phần món mới mang cùng lượng macro chính với `grams` món cũ (chưa làm
 * tròn). `undefined` khi món mới không có macro đó.
 */
function swapGrams(from: FoodItem, to: FoodItem, grams: number): number | undefined {
  const macro = SWAP_MACRO[kindOf(from)]
  if (!macro) return grams
  const per100 = to.per100g[macro]
  if (per100 <= 0) return undefined
  return (from.per100g[macro] * grams) / per100
}

/**
 * Áp các món đã đổi vào thực đơn. Khoá theo "tên bữa + món gốc" chứ không theo
 * vị trí: thực đơn dựng từ món quen dựng lại mỗi lần đổi danh sách, vị trí xê
 * dịch nhưng "bữa sáng, trứng gà" thì vẫn là chính nó. Món đổi luôn quy đổi từ
 * khẩu phần GỐC hiện tại, nên thực đơn gieo lại khẩu phần cũng không lệch.
 */
export function applyFoodSwaps(
  plan: WithId<MealPlan>,
  swaps: Record<string, string>,
): WithId<MealPlan> {
  if (Object.keys(swaps).length === 0) return plan
  return {
    ...plan,
    meals: plan.meals.map((m) => ({
      ...m,
      items: m.items.map((it) => {
        const toId = swaps[foodSwapKey(m.name, it.foodId)]
        const from = foodById.get(it.foodId)
        const to = toId ? foodById.get(toId) : undefined
        if (!from || !to || m.items.some((x) => x.foodId === to.id)) return it
        const g = swapGrams(from, to, it.grams)
        return g === undefined ? it : { foodId: to.id, grams: Math.max(1, Math.round(g)) }
      }),
    })),
  }
}

export const foodSwapKey = (mealName: string, foodId: string) => `${mealName}|${foodId}`

export interface SwapOption {
  food: WithId<FoodItem>
  /** Khẩu phần quy đổi (trước khi `fitPlan` co giãn lại). */
  grams: number
}

/** Kcal trên mỗi gam macro chính — ức gà ~5, trứng ~11: đo độ "nạc" để xếp món gần nhau. */
function density(food: FoodItem, kind: Kind): number {
  const macro = SWAP_MACRO[kind]
  const main = macro ? food.per100g[macro] : 0
  return main > 0 ? food.per100g.kcal / main : food.per100g.kcal
}

/**
 * Món thay thế cho MỘT món trong bữa — tương tự danh sách bài thay thế bên giáo án.
 *
 * Chỉ đề xuất món cùng vai trò (fitPlan co giãn theo vai trò, nên đổi trong vai
 * trò thì tổng ngày vẫn khớp chỉ tiêu) và loại những món quy đổi ra khẩu phần
 * không ăn nổi. Thứ tự: cùng nhóm thực phẩm trước (thịt ↔ cá trước thịt ↔ đậu),
 * rồi món có độ nạc gần nhất — đổi ức gà sang ba chỉ cùng lượng đạm là dư cả
 * chục gam béo.
 */
export function swapOptionsFor(
  foodId: string,
  grams: number,
  opts: {
    /** Món đã có trong bữa — không đề xuất trùng. */
    excludeIds: string[]
    /** Trần hạng ngân sách của thực đơn. */
    maxTier: BudgetTier
    /** Bữa sáng: đưa món ăn sáng được lên đầu. */
    breakfast?: boolean
    limit?: number
  },
): SwapOption[] {
  const food = foodById.get(foodId)
  if (!food) return []
  const kind = kindOf(food)
  const maxTier = TIER_ORDER.indexOf(opts.maxTier)
  const base = density(food, kind) || 1

  const options = vietFoods.flatMap((f) => {
    if (f.id === foodId || opts.excludeIds.includes(f.id)) return []
    if (kindOf(f) !== kind || TIER_ORDER.indexOf(f.budgetTier) > maxTier) return []
    // Lỏng chỉ đổi với lỏng: 150 g ức gà → 750 ml sữa là đúng số, sai bữa ăn.
    if ((f.state === 'lỏng') !== (food.state === 'lỏng')) return []
    const g = swapGrams(food, f, grams)
    if (g === undefined) return []
    const [lo, hi] = gramLimits(f, kind)
    if (g < lo * 0.5 || g > hi) return []
    return [{ food: f, grams: roundGrams(g) }]
  })

  const score = (o: SwapOption) =>
    (opts.breakfast && !BREAKFAST_IDS.has(o.food.id) ? 10 : 0) +
    (o.food.group === food.group ? 0 : 5) +
    Math.abs(Math.log(density(o.food, kind) / base))
  return options.sort((a, b) => score(a) - score(b)).slice(0, opts.limit ?? 6)
}

function warningsFor(g: {
  pool: WithId<FoodItem>[]
  autoFill: boolean
  /** Đã có nguồn béo nhưng không ngày nào xếp vào bữa. */
  fatSkipped: boolean
  /** Món phải kê kịch mức tối đa của một bữa. */
  maxed: Maxed[]
  /** Chỉ tiêu macro/ngày — để nói rõ món đang phải gánh bao nhiêu. */
  target: MacroTarget
  /** Chất béo cả ngày đến từ đạm/tinh bột/rau, chưa tính dầu mỡ thêm vào. */
  fatFromProtein: number
}): string[] {
  const has = (k: Kind) => g.pool.some((f) => kindOf(f) === k)
  const fats = g.pool.filter((f) => kindOf(f) === 'chất béo')
  const out: string[] = []

  for (const m of g.maxed) {
    const daily =
      m.kind === 'đạm' ? g.target.protein : m.kind === 'tinh bột' ? g.target.carb : g.target.fat
    // Món dạng lỏng là trường hợp riêng: thêm bao nhiêu nguồn khác cũng không
    // chữa được chuyện phải uống 500 ml mới có 15 g đạm.
    const liquid =
      m.food.state === 'lỏng'
        ? ' Món dạng lỏng khó gánh một bữa — cân nhắc bỏ khỏi danh sách.'
        : ''
    out.push(
      `Khẩu phần ${m.food.name.toLowerCase()} đã chạm mức tối đa hợp lý cho một bữa (${m.limit} ${
        m.food.state === 'lỏng' ? 'ml' : 'g'
      }) mà vẫn chưa gánh hết ${Math.round(daily)} g ${
        KIND_LABEL[m.kind]
      }/ngày. Thêm một nguồn ${KIND_LABEL[m.kind]} nữa để chia tải, nếu không học viên phải ăn dồn một món.${liquid}`,
    )
  }
  // Trứng, thịt lợn, cá béo mang sẵn nhiều mỡ: khi tổng đã vượt chỉ tiêu thì
  // không còn gì để co lại (dầu đã bằng 0), PT phải đổi ở nguồn đạm.
  if (g.fatFromProtein > g.target.fat * 1.15)
    out.push(
      `Món đạm đã chọn mang sẵn ~${Math.round(
        g.fatFromProtein,
      )} g béo, vượt chỉ tiêu ${Math.round(g.target.fat)} g/ngày. Thực đơn không có cách nào kéo xuống ngoài việc đổi món: thêm một nguồn đạm nạc (ức gà, cá rô phi, lòng trắng trứng) để thay bớt.`,
    )
  if (g.fatSkipped)
    out.push(
      `Thực đơn không xếp ${fats
        .map((f) => f.name.toLowerCase())
        .join(', ')} vào bữa nào: món đạm đã chọn mang sẵn đủ chất béo. Vẫn dùng dầu để xào nấu, nhưng giữ ở mức ≤ 1 thìa cà phê/bữa.`,
    )

  // Đạm toàn thực vật: app cố tình KHÔNG tự thêm thịt cá cho nhóm món kiểu này
  // (xem `pickFallback`), nên cảnh báo phải nói cả khi đang bật tự thêm.
  const proteins = g.pool.filter((f) => kindOf(f) === 'đạm')
  if (proteins.length > 0 && proteins.every((f) => f.group === 'đạm thực vật'))
    out.push(
      'Toàn bộ nguồn đạm là thực vật: hấp thu và hàm lượng leucine thấp hơn đạm động vật, nên cùng một con số g/kg sẽ kích tổng hợp cơ yếu hơn. Nhắm cận TRÊN của khoảng đạm (khoảng +10–20%) và phối đậu với ngũ cốc trong cùng bữa.',
    )

  // Khi bật tự thêm, những thiếu hụt dưới đây đã được app bù — còn báo nữa là
  // báo sai. Chỉ nói khi PT chủ động tắt.
  if (g.autoFill) return out

  if (g.pool.filter((f) => kindOf(f) === 'đạm').length === 1)
    out.push(
      'Chỉ có 1 nguồn đạm — ăn 4–5 bữa/ngày sẽ ngán rất nhanh, và không xoay vòng được nhiều ngày. Chọn thêm 1–2 món, hoặc bật «app tự thêm món».',
    )
  if (!has('tinh bột'))
    out.push(
      'Chưa chọn nguồn tinh bột. Phần calo còn thiếu sẽ bị dồn hết vào đạm & béo, và học viên dễ tụt hiệu suất buổi tập.',
    )
  if (!has('chất béo'))
    out.push(
      'Chưa chọn nguồn chất béo (dầu, hạt, bơ). Chất béo trong thực đơn chỉ còn phần đi kèm thịt cá — thường không đủ sàn nội tiết.',
    )
  if (!has('rau')) out.push('Chưa chọn rau củ — chất xơ sẽ dưới 25 g/ngày và bữa ăn kém no.')
  return out
}
