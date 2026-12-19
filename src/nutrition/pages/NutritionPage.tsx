import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Apple,
  ArrowDownUp,
  BatteryLow,
  BookOpenText,
  Calculator,
  CircleCheck,
  CircleMinus,
  CircleSlash,
  Coins,
  Flame,
  Scale,
  Lightbulb,
  ListChecks,
  Pill,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  UtensilsCrossed,
  PersonStanding,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useClients } from '@/store/clients'
import { useAssessments } from '@/store/assessments'
import { normalizeVi } from '@/lib/normalize'
import {
  adviceSexOf,
  detectInputFrom,
  detectSpecialCases,
  type CaseMatch,
} from '@/lib/specialCase'
import { CasePicker } from '@/components/CasePicker'
import {
  Bullets,
  Collapsible,
  RedFlags,
  Section,
  Segmented,
  SourceNote,
} from '@/components/ui'
import { NumberField } from '@/components/NumberField'
import {
  applyPortions,
  costPer10gProtein,
  fitDeviation,
  fitPlan,
  foodById,
  householdOf,
  isProteinSource,
  macroTargetOf,
  nutritionTargets,
  plansFor,
  protocolForGoals,
  tierCosts,
  vnd,
  type NutritionTargets,
  type ScaledPlan,
} from '@/lib/nutritionCalc'
import { auditPlan } from '@/lib/mealAudit'
import {
  KIND_LABEL,
  buildMenuFromPicks,
  coreKindOf,
  applyFoodSwaps,
  foodSwapKey,
  swapOptionsFor,
  type CoreKind,
} from '@/lib/mealBuilder'
import { useNutritionPrefs } from '@/store/nutritionPrefs'
import { shareNutritionImage } from '@/lib/nutritionImage'
import { shareSupplementImage } from '@/lib/supplementImage'
import { ShareImageButton } from '@/components/ShareImageButton'
import { supplements, vietDishes, vietFoods } from '@/data/nutrition'
import type {
  BudgetTier,
  EvidenceLevel,
  FoodGroup,
  Goal,
  MealPlan,
  SexGuide,
  WithId,
} from '@/types'

/**
 * Trang Dinh dưỡng — 4 việc PT cần làm tại chỗ:
 *   1. Chỉ tiêu   → ra số cho một học viên (hoặc nhập tay cho khách mới)
 *   2. Thực đơn   → thực đơn mẫu theo mục tiêu × ngân sách, tự co theo calo
 *   3. Thực phẩm  → tra macro & so giá đạm ở chợ Việt
 *   4. Bổ sung    → nên/không nên tiêu tiền vào đâu
 *
 * Mọi khung số & nguồn tham khảo: xem đầu src/data/nutrition.ts.
 */

type Tab = 'targets' | 'plans' | 'foods' | 'supps'

const tabs: { key: Tab; label: string; icon: LucideIcon }[] = [
  { key: 'targets', label: 'Chỉ tiêu', icon: Calculator },
  { key: 'plans', label: 'Thực đơn', icon: UtensilsCrossed },
  { key: 'foods', label: 'Thực phẩm', icon: Apple },
  { key: 'supps', label: 'Bổ sung', icon: Pill },
]

const GOALS: Goal[] = [
  'giảm mỡ',
  'giảm cân',
  'tăng cơ',
  'tăng sức mạnh',
  'phục hồi',
  'sức khỏe chung',
]
const TIERS: BudgetTier[] = ['tiết kiệm', 'phổ thông', 'cao cấp']
/** Bộ lọc nhóm — dùng chung cho bộ chọn món quen (tab 2) và bảng thực phẩm (tab 3). */
const GROUPS: (FoodGroup | 'Tất cả')[] = [
  'Tất cả',
  'đạm động vật',
  'đạm thực vật',
  'tinh bột',
  'chất béo',
  'rau củ',
  'trái cây',
  'sữa & chế phẩm',
  'thực phẩm bổ sung',
]

const fieldClass = 'field px-3 py-2 text-sm'
const labelClass = 'label-caps text-[0.6875rem] text-on-surface-variant'

const tierClass: Record<BudgetTier, string> = {
  'tiết kiệm': 'bg-status-active/15 text-status-active border-status-active/30',
  'phổ thông': 'bg-primary-container/15 text-primary border-primary-container/30',
  'cao cấp': 'bg-secondary-container/25 text-secondary border-secondary/30',
}

function TierChip({ tier }: { tier: BudgetTier }) {
  return (
    <span
      className={`label-caps shrink-0 rounded-md border px-1.5 py-0.5 text-[0.625rem] ${tierClass[tier]}`}
    >
      {tier}
    </span>
  )
}

/** Nút chọn dạng pill — dùng cho bộ lọc mục tiêu / ngân sách / nhóm. */
function Pills<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly T[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div className="scroll-x -mx-4 flex gap-2 px-4">
      {options.map((o) => (
        <button
          key={o}
          onClick={() => onChange(o)}
          className={`label-caps shrink-0 rounded-lg border px-3 py-1.5 text-[0.6875rem] transition-colors ${
            value === o
              ? 'border-primary-container/60 bg-primary-container/15 text-primary'
              : 'border-outline-variant/50 text-on-surface-variant'
          }`}
        >
          {o}
        </button>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Tab 1 — Chỉ tiêu
// ---------------------------------------------------------------------------

function Stat({
  label,
  value,
  unit,
  hint,
  /** Ô hẹp (lưới 3 cột trên máy 375px) phải dùng cỡ nhỏ, nếu không «kg» bị cắt. */
  size = 'md',
}: {
  label: string
  value: string
  unit?: string
  hint?: string
  size?: 'md' | 'sm'
}) {
  return (
    <div className="min-w-0">
      <p className={`${labelClass} mb-1`}>{label}</p>
      <span className={`stat-value text-on-surface ${size === 'md' ? 'text-xl' : 'text-base'}`}>
        {value}
        {unit && <span className="ml-1 text-xs text-on-surface-variant">{unit}</span>}
      </span>
      {hint && (
        <p className="mt-0.5 text-[0.6875rem] leading-snug text-on-surface-variant/60">{hint}</p>
      )}
    </div>
  )
}

function TargetsPanel({
  targets,
  goal,
  clientName,
  onOpenPlans,
}: {
  targets: NutritionTargets
  goal: Goal
  /** Tên hiện trên ảnh xuất ra; khách nhập tay thì để nhãn chung. */
  clientName: string
  onOpenPlans: (tier: BudgetTier) => void
}) {
  const p = targets.protocol
  const costs = useMemo(
    () => tierCosts(goal, targets),
    [goal, targets],
  )

  return (
    <>
      <Section
        title="Chỉ tiêu hằng ngày"
        icon={Flame}
        className="space-y-4"
        right={
          <div className="flex items-center gap-2">
            <span className="label-caps text-[0.6875rem] text-primary">{p.goal}</span>
            <ShareImageButton
              ariaLabel="Xuất chỉ tiêu thành ảnh"
              onShare={() => shareNutritionImage({ clientName, targets })}
            />
          </div>
        }
      >
        {targets.calories ? (
          <div className="flex items-end gap-4">
            <div>
              <p className={`${labelClass} mb-1`}>Calo mục tiêu</p>
              <span className="stat-value text-4xl text-primary">
                {targets.calories}
                <span className="ml-1 text-sm text-on-surface-variant">kcal</span>
              </span>
            </div>
            <div className="pb-1">
              <p className="text-[0.75rem] text-on-surface-variant">
                Duy trì ~{targets.tdee} kcal · {targets.calorieNote}
              </p>
              <p className="text-[0.6875rem] text-on-surface-variant/60">
                {targets.method === 'katch'
                  ? 'Katch-McArdle (từ khối nạc)'
                  : 'Mifflin-St Jeor (cân · cao · tuổi)'}
              </p>
            </div>
          </div>
        ) : (
          <p className="rounded-lg border border-status-warning/30 bg-status-warning/10 px-3 py-2 text-xs text-status-warning">
            {targets.missingForCalories}
          </p>
        )}

        <div className="grid grid-cols-2 gap-4 border-t border-outline-variant/30 pt-4 sm:grid-cols-4">
          <Stat
            label="Đạm"
            value={`${targets.proteinG.min}–${targets.proteinG.max}`}
            unit="g"
            hint={`${targets.effective.proteinPerKg[0]}–${targets.effective.proteinPerKg[1]} g/kg`}
          />
          {targets.carbG && (
            <Stat
              label="Tinh bột"
              value={`${targets.carbG.min}–${targets.carbG.max}`}
              unit="g"
              hint="phần calo còn lại"
            />
          )}
          <Stat
            label="Chất béo"
            value={`${targets.fatG.min}–${targets.fatG.max}`}
            unit="g"
            hint={`sàn ${targets.effective.fatPerKg[0]} g/kg`}
          />
          <Stat
            label="Chất xơ"
            value={`${targets.fiberG.min}–${targets.fiberG.max}`}
            unit="g"
            hint="rau quả ≥ 400 g"
          />
        </div>

        <div className="grid grid-cols-3 gap-3 border-t border-outline-variant/30 pt-4">
          <Stat
            size="sm"
            label="Đạm mỗi bữa"
            value={`~${targets.proteinPerMealG}`}
            unit="g"
            hint={`× ${targets.mealsPerDay} bữa · ${targets.proteinPerMealNote}`}
          />
          <Stat
            size="sm"
            label="Nước"
            value={`${(targets.waterMl / 1000).toFixed(1)}`}
            unit="lít"
            hint="35 ml/kg"
          />
          <Stat
            size="sm"
            label="Cân/tuần"
            value={
              targets.weeklyChangeKg.min === 0 && targets.weeklyChangeKg.max === 0
                ? 'giữ'
                : `${targets.weeklyChangeKg.min}…${targets.weeklyChangeKg.max}`
            }
            unit="kg"
            hint={`${targets.effective.weeklyWeightChangePct[0]}…${targets.effective.weeklyWeightChangePct[1]}%/tuần`}
          />
        </div>
      </Section>

      {/* Cảnh báo & ghi đè đặt NGAY dưới số liệu: chúng giải thích vì sao số
          liệu ra như vậy, đọc rời ra thì mất ngữ cảnh. Nội dung tra cứu (phác
          đồ, khung giới, vi chất) đẩy xuống cuối và thu gọn. */}

      {/* Năng lượng khả dụng — cảnh báo REDs, chỉ tính được khi có %mỡ */}
      {targets.energyAvailability?.low && (
        <Section title="Năng lượng khả dụng thấp" icon={BatteryLow} tone="warning">
          <p className="text-sm leading-relaxed text-on-surface">
            Ước tính ~{targets.energyAvailability.kcalPerKgLean} kcal/kg khối nạc/ngày, dưới
            sàn {targets.energyAvailability.floor}. Đây là vùng nguy cơ REDs: rối loạn chu
            kỳ, mất xương, mất cơ, mệt kéo dài.
          </p>
          <p className="text-[0.75rem] leading-relaxed text-on-surface-variant">
            Ước tính thô (trừ ~350 kcal cho mỗi buổi tập, rải đều 7 ngày). Cách xử lý: nâng
            calo hoặc giảm khối lượng tập, đừng cắt thêm.
          </p>
        </Section>
      )}

      {/* Đạm quy ra khối nạc — bắt trường hợp kê đạm cho cả phần mỡ */}
      {targets.proteinVsLean?.over && (
        <Section title="Đạm vượt khung khi siết" icon={Scale} tone="warning">
          <p className="text-sm leading-relaxed text-on-surface">
            Mức giữa dải trên tương đương {targets.proteinVsLean.perKgLeanMid} g/kg{' '}
            <b>khối nạc</b> (cả dải {targets.proteinVsLean.perKgLeanMin}–
            {targets.proteinVsLean.perKgLeanMax}), trên trần {targets.proteinVsLean.ceiling} g/kg
            của khung siết cân. Phác đồ kê theo cân nặng thật, nên phần mỡ cũng được tính đạm.
          </p>
          <p className="text-[0.75rem] leading-relaxed text-on-surface-variant">
            Cách xử lý: đổi mục tiêu sang «giảm cân» — phác đồ đó neo đạm theo cân nặng mục
            tiêu. Ăn thừa đạm không hại, nhưng tốn tiền và chiếm mất quỹ calo của tinh bột.
            Khung 2.3–3.1 g/kg khối nạc: Helms 2014 / ISSN Diets &amp; Body Composition 2017.
          </p>
        </Section>
      )}

      {targets.proteinVsLean?.under && (
        <Section title="Đạm dưới khung khi siết" icon={Scale} tone="warning">
          <p className="text-sm leading-relaxed text-on-surface">
            Mức giữa dải trên chỉ tương đương {targets.proteinVsLean.perKgLeanMid} g/kg{' '}
            <b>khối nạc</b>, dưới sàn {targets.proteinVsLean.floor} g/kg — đang siết mà thiếu
            đạm là mất cơ.
          </p>
          <p className="text-[0.75rem] leading-relaxed text-on-surface-variant">
            Nâng đạm lên đầu trên của dải, hoặc kiểm lại %mỡ đã nhập.
          </p>
        </Section>
      )}

      {/* Ghi đè do ca đặc thù / giới — nói rõ vì sao số khác phác đồ gốc */}
      {targets.overrides.length > 0 && (
        <Section title={`Đã điều chỉnh so với phác đồ «${p.goal}»`} icon={SlidersHorizontal}>
          <Bullets items={targets.overrides} size="xs" />
        </Section>
      )}

      {/* Ăn uống riêng cho ca đặc thù */}
      {targets.specialCase && (
        <Section
          title={`Ăn uống cho ca «${targets.specialCase.shortName}»`}
          icon={Target}
          tone="accent"
        >
          <p className="text-[0.75rem] leading-relaxed text-on-surface-variant">
            {targets.specialCase.summary}
          </p>
          <Bullets items={targets.specialCase.nutrition.rules} />
          <RedFlags items={targets.specialCase.redFlags} />
          <SourceNote>{targets.specialCase.sourceRef}</SourceNote>
        </Section>
      )}

      {/* Chi phí 3 hạng — nói chuyện tiền bằng số */}
      <Section title={`Chi phí để đạt ${targets.proteinG.min} g đạm`} icon={Coins}>
        <div className="space-y-2">
          {costs.map((c) => (
            <button
              key={c.tier}
              onClick={() => onOpenPlans(c.tier)}
              className="flex w-full items-center justify-between gap-3 rounded-lg border border-outline-variant/40 bg-surface-container-low px-3 py-2.5 text-left transition-colors hover:border-primary-container/40"
            >
              <div className="min-w-0">
                <TierChip tier={c.tier} />
                <p className="mt-1 text-[0.75rem] leading-snug text-on-surface-variant">
                  rẻ nhất: {c.cheapestSource}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="stat-value text-base text-on-surface">
                  {vnd(c.proteinCostPerDay)}
                  <span className="ml-1 text-[0.6875rem] text-on-surface-variant">/ngày</span>
                </p>
                {c.planCostPerDay !== undefined && (
                  <p className="text-[0.6875rem] text-on-surface-variant/60">
                    cả thực đơn ~{vnd(c.planCostPerDay)}
                  </p>
                )}
              </div>
            </button>
          ))}
        </div>
        <p className="text-[0.75rem] leading-relaxed text-on-surface-variant/70">
          Chỉ phần đạm — chênh lệch kết quả giữa 3 hạng gần như bằng 0 khi tổng calo & đạm bằng
          nhau. Bấm một hạng để xem thực đơn tương ứng.
        </p>
      </Section>

      {/* Kiến thức nền — PT đọc một lần rồi thôi, nên mặc định thu gọn. Mở sẵn
          thì hai màn hình đầu toàn chữ và số liệu thật bị đẩy khuất. */}
      <p className="label-caps px-1 pt-2 text-[0.6875rem] text-on-surface-variant/50">Tra cứu</p>

      <Collapsible
        title={`Phác đồ «${p.goal}»`}
        icon={BookOpenText}
        subtitle={`${p.principles.length} nguyên tắc · ${p.adjustRules.length} quy tắc theo dõi & điều chỉnh`}
      >
        <Bullets items={p.principles} />
        <div className="space-y-2 border-t border-outline-variant/25 pt-3">
          <p className={labelClass}>Theo dõi & điều chỉnh</p>
          <ul className="space-y-2">
            {p.adjustRules.map((s) => (
              <li key={s} className="flex gap-2 text-sm leading-relaxed text-on-surface">
                <ArrowDownUp size={13} className="mt-1 shrink-0 text-secondary" />
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>
        <SourceNote>{p.sourceRef}</SourceNote>
      </Collapsible>

      {targets.sexGuide && <SexGuidePanel guide={targets.sexGuide} />}
    </>
  )
}

/**
 * Khác biệt theo giới — phần dinh dưỡng, vi chất và những hiểu lầm PT hay phải
 * đính chính. Phần tập luyện của cùng bộ dữ liệu này nằm ở trang Giáo án.
 */
function SexGuidePanel({ guide }: { guide: SexGuide }) {
  return (
    <Collapsible
      title={`Khung ${guide.label.toLowerCase()}`}
      icon={PersonStanding}
      subtitle={guide.headline}
    >
      <Bullets items={guide.nutrition.points} />

      <div className="space-y-3 border-t border-outline-variant/25 pt-3">
        <p className={labelClass}>Vi chất cần để mắt</p>
        {guide.nutrition.micronutrients.map((m) => (
          <div key={m.name} className="border-l-2 border-primary-container/50 pl-3">
            <p className="text-sm font-semibold text-on-surface">
              {m.name}{' '}
              <span className="font-normal text-on-surface-variant">— {m.amount}</span>
            </p>
            <p className="text-[0.75rem] leading-relaxed text-on-surface-variant">{m.why}</p>
            <p className="mt-0.5 text-[0.75rem] leading-relaxed text-on-surface-variant/70">
              Nguồn ăn: {m.foods}
            </p>
          </div>
        ))}
      </div>

      <div className="space-y-3 border-t border-outline-variant/25 pt-3">
        <p className="label-caps flex items-center gap-2 text-[0.6875rem] text-on-surface-variant">
          <Lightbulb size={13} className="text-secondary" /> Hiểu lầm hay gặp
        </p>
        {guide.myths.map((m) => (
          <div key={m.claim}>
            <p className="text-sm text-error line-through decoration-error/40">
              “{m.claim}”
            </p>
            <p className="text-[0.8125rem] leading-relaxed text-on-surface-variant">{m.truth}</p>
          </div>
        ))}
      </div>

      <SourceNote>{guide.sourceRef}</SourceNote>
    </Collapsible>
  )
}

/** Chỉ tiêu + tên + mục tiêu đã xác định ở tab 1, chia sẻ sang tab Thực đơn. */
export interface ShareContext {
  clientName: string
  /** Khoá lưu món quen — mỗi học viên một danh sách; rỗng = khách nhập tay. */
  clientId?: string
  targets?: NutritionTargets
  /** Mục tiêu của học viên — tab Thực đơn phải theo đây, không tự chọn mặc định. */
  goal: Goal
  /** kg — cân nặng đã dùng để tính chỉ tiêu, ghi lên thực đơn tự dựng. */
  weightKg: number
}

function TargetsTab({
  onOpenPlans,
  onContext,
  lockedClientId,
}: {
  /** Mở từ hồ sơ học viên: cố định học viên này, ẩn ô chọn. */
  lockedClientId?: string
  onOpenPlans: (goal: Goal, tier: BudgetTier) => void
  /** Đẩy chỉ tiêu lên trang để tab Thực đơn co giãn khẩu phần & xuất ảnh. */
  onContext: (ctx: ShareContext) => void
}) {
  const clients = useClients((s) => s.clients)
  const subscribeAssessments = useAssessments((s) => s.subscribe)

  // `?client=` — mở thẳng chỉ tiêu của một học viên (từ hồ sơ, hoặc quay về sau
  // khi nhập đánh giá) thay vì bắt PT chọn lại trong danh sách.
  const [searchParams] = useSearchParams()
  const [clientId, setClientId] = useState(() => lockedClientId ?? searchParams.get('client') ?? '')
  // Nhập tay — cho khách mới chưa có hồ sơ, hoặc khi chưa kịp đánh giá.
  const [manual, setManual] = useState({ weight: '70', bodyFat: '', height: '170', age: '30' })
  const [manualGoal, setManualGoal] = useState<Goal>('giảm mỡ')
  const [gender, setGender] = useState<'male' | 'female'>('male')
  const [sessions, setSessions] = useState('3')
  /** Ca đặc thù — ghi đè khung calo/đạm/béo của phác đồ mục tiêu. */
  const [caseId, setCaseId] = useState('')

  const client = clients.find((c) => c.id === clientId)
  const startKg = client?.startWeight ?? null

  useEffect(() => {
    if (!clientId) return
    return subscribeAssessments(clientId, startKg)
  }, [clientId, startKg, subscribeAssessments])
  // Phải chọn GIÁ TRỊ, không chọn hàm `s.latest`: hàm có identity cố định nên
  // Zustand không re-render khi snapshot Firestore về sau, và trang sẽ mãi báo
  // "chưa có đánh giá" dù dữ liệu đã tới.
  const assessment = useAssessments((s) =>
    clientId ? s.byClient[clientId]?.[0] : undefined,
  )

  // Đổi học viên thì bỏ ca đã chọn: ca của người này không áp cho người khác.
  useEffect(() => setCaseId(''), [clientId])

  const { targets, goal } = useMemo(() => {
    if (client) {
      const g = protocolForGoals(client.goals).goal
      return {
        goal: g,
        targets: nutritionTargets({
          weight: assessment?.weight ?? 0,
          bodyFatPercent: assessment?.bodyFatPercent,
          heightCm: client.heightCm,
          age: client.age,
          gender: client.gender,
          goals: client.goals,
          sessionsPerWeek: client.constraints.sessionsPerWeek,
          specialCaseId: caseId,
        }),
      }
    }
    return {
      goal: manualGoal,
      targets: nutritionTargets({
        weight: Number(manual.weight) || 0,
        bodyFatPercent: manual.bodyFat ? Number(manual.bodyFat) : undefined,
        heightCm: Number(manual.height) || undefined,
        age: Number(manual.age) || undefined,
        gender,
        goals: [manualGoal],
        sessionsPerWeek: Number(sessions) || 3,
        specialCaseId: caseId,
      }),
    }
  }, [client, assessment, manual, manualGoal, gender, sessions, caseId])

  /** Giới & ca gợi ý — hồ sơ thì lấy từ đánh giá, nhập tay thì từ ô đang gõ. */
  const sex = adviceSexOf(client?.gender ?? gender)
  const caseMatches: CaseMatch[] = useMemo(() => {
    if (client) return detectSpecialCases(detectInputFrom(client, assessment))
    return detectSpecialCases({
      sex: gender,
      age: Number(manual.age) || undefined,
      heightCm: Number(manual.height) || undefined,
      weight: Number(manual.weight) || undefined,
      bodyFatPercent: manual.bodyFat ? Number(manual.bodyFat) : undefined,
      text: manualGoal,
    })
  }, [client, assessment, gender, manual, manualGoal])

  const weightKg = client ? (assessment?.weight ?? 0) : Number(manual.weight) || 0
  const noWeight = !weightKg
  const clientName = client?.name ?? 'Kế hoạch dinh dưỡng'

  useEffect(() => {
    onContext({
      clientName,
      clientId,
      goal,
      weightKg,
      targets: noWeight ? undefined : targets,
    })
  }, [targets, noWeight, clientName, clientId, goal, weightKg, onContext])

  return (
    <div className="space-y-4">
      <section className="card space-y-3 p-4">
        <div className={lockedClientId ? 'hidden' : 'space-y-1'}>
          <label className={labelClass}>Học viên</label>
          <select
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            className={fieldClass}
          >
            <option value="">— Nhập tay (khách mới) —</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {client ? (
          <p className="text-[0.75rem] text-on-surface-variant">
            {client.goals.join(' · ') || 'chưa đặt mục tiêu'} ·{' '}
            {client.constraints.sessionsPerWeek} buổi/tuần
            {assessment
              ? ` · ${assessment.weight} kg${
                  assessment.bodyFatPercent ? ` · ${assessment.bodyFatPercent}% mỡ` : ''
                }`
              : ' · chưa có đánh giá'}
            {!client.heightCm && !assessment?.bodyFatPercent && (
              <>
                {' · '}
                <Link to={`/hoc-vien/${client.id}/sua`} className="text-status-warning underline">
                  chưa có chiều cao
                </Link>
              </>
            )}
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className={labelClass}>Cân nặng (kg)</label>
                <input
                  inputMode="decimal"
                  value={manual.weight}
                  onChange={(e) => setManual((s) => ({ ...s, weight: e.target.value }))}
                  className={fieldClass}
                />
              </div>
              <div className="space-y-1">
                <label className={labelClass}>% mỡ (nếu có)</label>
                <input
                  inputMode="decimal"
                  placeholder="—"
                  value={manual.bodyFat}
                  onChange={(e) => setManual((s) => ({ ...s, bodyFat: e.target.value }))}
                  className={fieldClass}
                />
              </div>
              <div className="space-y-1">
                <label className={labelClass}>Chiều cao (cm)</label>
                <input
                  inputMode="numeric"
                  value={manual.height}
                  onChange={(e) => setManual((s) => ({ ...s, height: e.target.value }))}
                  className={fieldClass}
                />
              </div>
              <div className="space-y-1">
                <label className={labelClass}>Tuổi</label>
                <input
                  inputMode="numeric"
                  value={manual.age}
                  onChange={(e) => setManual((s) => ({ ...s, age: e.target.value }))}
                  className={fieldClass}
                />
              </div>
              <div className="space-y-1">
                <label className={labelClass}>Giới</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as 'male' | 'female')}
                  className={fieldClass}
                >
                  <option value="male">Nam</option>
                  <option value="female">Nữ</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className={labelClass}>Buổi/tuần</label>
                <input
                  inputMode="numeric"
                  value={sessions}
                  onChange={(e) => setSessions(e.target.value)}
                  className={fieldClass}
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className={labelClass}>Mục tiêu</label>
              <Pills options={GOALS} value={manualGoal} onChange={setManualGoal} />
            </div>
          </>
        )}

        <div className="border-t border-outline-variant/30 pt-3">
          <CasePicker sex={sex} matches={caseMatches} value={caseId} onChange={setCaseId} />
        </div>
      </section>

      {noWeight ? (
        client ? (
          // Đưa luôn đường đi nhập, đừng để PT tự đoán số đo nằm ở trang nào.
          <div className="card space-y-3 p-5">
            <p className="text-sm text-on-surface-variant">
              {client.name} chưa có số đo nào — cần cân nặng để tính chỉ tiêu.
            </p>
            <Link
              to={`/hoc-vien/${client.id}/can-nang`}
              className="btn-primary label-caps inline-flex px-4 py-2 text-[0.6875rem]"
            >
              Ghi cân nặng →
            </Link>
          </div>
        ) : (
          <p className="card p-5 text-sm text-on-surface-variant">
            Nhập cân nặng để tính chỉ tiêu.
          </p>
        )
      ) : (
        <TargetsPanel
          targets={targets}
          goal={goal}
          clientName={clientName}
          onOpenPlans={(t) => onOpenPlans(goal, t)}
        />
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Tab 2 — Thực đơn
// ---------------------------------------------------------------------------

/**
 * Một macro của thực đơn, đối chiếu với chỉ tiêu. Lệch > 10% thì tô vàng —
 * dấu hiệu thực đơn mẫu này không kéo được về chỉ số của học viên, nên đổi
 * thực đơn hoặc sửa món thay vì cứ dùng.
 */
function MacroFit({
  label,
  actual,
  target,
  dev,
  unit,
}: {
  label: string
  actual: number
  target?: number
  dev?: number
  unit: string
}) {
  const off = dev !== undefined && Math.abs(dev) > 0.1
  return (
    <div>
      <p className={`${labelClass} mb-1`}>{label}</p>
      <span className={`stat-value text-xl ${off ? 'text-status-warning' : 'text-on-surface'}`}>
        {Math.round(actual)}
        <span className="ml-1 text-xs text-on-surface-variant">{unit}</span>
      </span>
      {target !== undefined && (
        <p className="mt-0.5 text-[0.6875rem] text-on-surface-variant/60">
          chỉ tiêu {Math.round(target)}
          {dev !== undefined && Math.abs(dev) >= 0.02 && (
            <span className={off ? 'text-status-warning' : ''}>
              {' '}
              ({dev > 0 ? '+' : ''}
              {Math.round(dev * 100)}%)
            </span>
          )}
        </p>
      )}
    </div>
  )
}

/**
 * Rà soát thực đơn theo khuyến nghị chính thức.
 *
 * Thẻ macro ở trên chỉ nói tổng ngày có khớp chỉ tiêu không — và một thực đơn
 * khớp tổng vẫn có thể dồn đạm vào hai bữa, thiếu rau, hoặc tụt dưới sàn béo.
 * Khối này kiểm từng điều kiện kèm nguồn, để PT trả lời được «lấy ở đâu ra».
 */
function MenuAuditPanel({
  fitted,
  targets,
}: {
  fitted: ScaledPlan
  targets?: NutritionTargets
}) {
  const audit = useMemo(() => auditPlan(fitted, targets), [fitted, targets])

  return (
    <Collapsible
      title="Rà soát theo khuyến nghị"
      icon={ShieldCheck}
      tone={audit.needsWork > 0 ? 'warning' : 'default'}
      subtitle={
        audit.needsWork > 0
          ? `${audit.passed}/${audit.checks.length} mục đạt · ${audit.needsWork} mục cần chỉnh`
          : `${audit.passed}/${audit.checks.length} mục đạt — thực đơn qua toàn bộ mốc kiểm được`
      }
    >
      {audit.checks.map((c) => {
        const Icon =
          c.status === 'đạt' ? CircleCheck : c.status === 'cần chỉnh' ? CircleSlash : CircleMinus
        const tone =
          c.status === 'đạt'
            ? 'text-status-active'
            : c.status === 'cần chỉnh'
              ? 'text-status-warning'
              : 'text-on-surface-variant/50'
        return (
          <div key={c.id} className="space-y-1 border-b border-outline-variant/20 pb-2.5 last:border-0">
            <p className="flex items-start gap-2 text-[0.75rem] font-medium text-on-surface">
              <Icon size={13} className={`mt-0.5 shrink-0 ${tone}`} />
              {c.label}
            </p>
            <p className="pl-[21px] text-[0.75rem] leading-relaxed text-on-surface-variant">
              {c.detail}
            </p>
            {c.fix && (
              <p className="pl-[21px] text-[0.75rem] leading-relaxed text-status-warning/90">
                → {c.fix}
              </p>
            )}
            <p className="pl-[21px] text-[0.625rem] leading-relaxed text-on-surface-variant/45">
              {c.sourceRef}
            </p>
          </div>
        )
      })}
      <p className="text-[0.75rem] leading-relaxed text-on-surface-variant/70">
        Muối và đường thêm lúc nấu không có trong bảng thực phẩm nên không kiểm được ở đây — mốc cần
        nhớ: muối &lt; 5 g/ngày, trong khi người Việt đang ăn khoảng 8.1 g.
      </p>
    </Collapsible>
  )
}

/** Một thực đơn (mẫu hoặc tự dựng) đã khớp chỉ tiêu — khối hiển thị dùng chung. */
function PlanCard({
  plan,
  share,
  addedFoodIds,
  children,
}: {
  plan: WithId<MealPlan>
  share: ShareContext
  /** Món app tự thêm — đánh dấu trong bữa để PT không tưởng học viên đã chọn. */
  addedFoodIds?: Set<string>
  /** Nội dung chèn trên phần bữa ăn — vd cảnh báo của thực đơn tự dựng. */
  children?: ReactNode
}) {
  const t = share.targets

  // Đổi món ngay trên thực đơn, lưu theo TỪNG học viên: học viên nói "em không
  // ăn cá nục" một lần là lần sau mở lại thực đơn vẫn phải thấy món đã đổi.
  // Đổi trong cùng vai trò nên fitPlan vẫn kéo tổng ngày về đúng chỉ tiêu.
  const {
    swaps: allSwaps,
    updateSwaps,
    portions: allPortions,
    updatePortions,
  } = useNutritionPrefs(share.clientId)
  const [swapOpen, setSwapOpen] = useState<string | null>(null)
  const swaps = useMemo(
    () =>
      Object.fromEntries(
        allSwaps.filter((x) => x.planId === plan.id).map((x) => [x.key, x.foodId]),
      ),
    [allSwaps, plan.id],
  )
  const working = useMemo(() => applyFoodSwaps(plan, swaps), [plan, swaps])
  const fitted = fitPlan(working, t)

  // Chỉnh gam tay (vd cho học viên ăn nhiều thịt hơn app đề ra), lưu theo học
  // viên như món đã đổi. Đang gõ thì dùng số nháp để tổng nhảy theo ngay, rời ô
  // mới ghi — không ghi Firestore theo từng phím.
  const portions = useMemo(
    () =>
      Object.fromEntries(
        allPortions.filter((x) => x.planId === plan.id).map((x) => [x.key, x.grams]),
      ),
    [allPortions, plan.id],
  )
  const [edit, setEdit] = useState<{ key: string; grams: number } | null>(null)
  const s = applyPortions(fitted, (meal, foodId) => {
    const key = foodSwapKey(meal, foodId)
    return edit?.key === key ? edit.grams : portions[key]
  })
  const dev = fitDeviation(s)
  const editedCount = Object.keys(portions).length

  /** Ghi khẩu phần; bằng đúng số app gợi ý thì coi như bỏ chỉnh tay. */
  function commitPortion(key: string, grams: number, suggested: number) {
    updatePortions((prev) => {
      const next = prev.filter((x) => !(x.planId === plan.id && x.key === key))
      return grams === suggested ? next : [...next, { planId: plan.id, key, grams }]
    })
  }
  function resetPortions() {
    setEdit(null)
    updatePortions((prev) => prev.filter((x) => x.planId !== plan.id))
  }

  /** `toId` = undefined → trả lại món gốc. */
  function chooseSwap(key: string, toId?: string) {
    setSwapOpen(null)
    updateSwaps((prev) => {
      const next = prev.filter((x) => !(x.planId === plan.id && x.key === key))
      return toId ? [...next, { planId: plan.id, key, foodId: toId }] : next
    })
  }

  return (
    <section className="card space-y-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display font-bold text-on-surface">{plan.name}</p>
          <p className="mt-0.5 text-[0.75rem] text-on-surface-variant/70">
            {s.target
              ? `đã khớp chỉ tiêu · đạm ×${s.scales['đạm'].toFixed(2)} · tinh bột ×${s.scales[
                  'tinh bột'
                ].toFixed(2)} · béo ×${s.scales['chất béo'].toFixed(2)}`
              : `khẩu phần mẫu, dựng cho ${plan.referenceWeightKg} kg`}
          </p>
          {editedCount > 0 && (
            <button
              onClick={resetPortions}
              className="label-caps mt-1 inline-flex items-center gap-1 text-[0.6875rem] text-primary"
            >
              <RotateCcw size={11} /> {editedCount} món chỉnh tay · về khẩu phần app
            </button>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <TierChip tier={plan.budgetTier} />
          {t && (
            <ShareImageButton
              ariaLabel={`Xuất thực đơn ${plan.name} thành ảnh`}
              onShare={() =>
                shareNutritionImage({
                  clientName: share.clientName,
                  targets: t,
                  plan: s,
                })
              }
            />
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 rounded-lg border border-outline-variant/40 bg-surface-container-low p-3 sm:grid-cols-5">
        <MacroFit
          label="Calo"
          actual={s.total.kcal}
          target={s.target?.kcal}
          dev={dev?.kcal}
          unit="kcal"
        />
        <MacroFit
          label="Đạm"
          actual={s.total.protein}
          target={s.target?.protein}
          dev={dev?.protein}
          unit="g"
        />
        <MacroFit
          label="Carb"
          actual={s.total.carb}
          target={s.target?.carb}
          dev={dev?.carb}
          unit="g"
        />
        <MacroFit
          label="Béo"
          actual={s.total.fat}
          target={s.target?.fat}
          dev={dev?.fat}
          unit="g"
        />
        <Stat label="Chi phí" value={vnd(s.cost)} hint="mỗi ngày" />
      </div>

      <MenuAuditPanel fitted={s} targets={t} />

      {children}

      <div className="space-y-3">
        {s.meals.map((m, mi) => (
          <div key={m.name} className="border-l-2 border-primary-container/40 pl-3">
            <div className="flex items-baseline justify-between gap-2">
              <p className="label-caps text-[0.6875rem] text-primary">{m.name}</p>
              <p className="label-caps text-[0.625rem] text-on-surface-variant/60">
                {Math.round(m.macros.kcal)} kcal · {Math.round(m.macros.protein)} g đạm ·{' '}
                {vnd(m.cost)}
              </p>
            </div>
            <ul className="mt-1 space-y-0.5">
              {m.items.map((it, ii) => {
                const origId = plan.meals[mi]?.items[ii]?.foodId ?? it.food.id
                const key = foodSwapKey(m.name, origId)
                const origFood = origId !== it.food.id ? foodById.get(origId) : undefined
                const open = swapOpen === key
                const unit = it.food.state === 'lỏng' ? 'ml' : 'g'
                const pKey = foodSwapKey(m.name, it.food.id)
                const suggested = fitted.meals[mi]?.items[ii]?.grams ?? it.grams
                const editing = edit?.key === pKey
                const manual = it.grams !== suggested
                const step = it.grams < 25 ? 1 : it.grams < 100 ? 5 : 10
                const nudge = (d: number) => {
                  const g = Math.max(0, it.grams + d)
                  setEdit({ key: pKey, grams: g })
                  commitPortion(pKey, g, suggested)
                }
                return (
                  <li key={it.food.id} className="text-[0.8125rem] text-on-surface">
                    <div className="flex justify-between gap-2">
                      <span className="flex min-w-0 items-start gap-1.5">
                        <button
                          onClick={() => setSwapOpen(open ? null : key)}
                          aria-label={`Đổi món ${it.food.name}`}
                          aria-expanded={open}
                          className={`mt-[3px] shrink-0 transition-colors ${
                            open || origFood
                              ? 'text-primary'
                              : 'text-on-surface-variant/50 hover:text-primary'
                          }`}
                        >
                          <RefreshCw size={12} />
                        </button>
                        <span className="min-w-0">
                          <span className="block truncate">
                            {it.food.name}
                            {addedFoodIds?.has(it.food.id) && (
                              <span className="label-caps ml-1.5 rounded border border-secondary/40 px-1 py-px text-[0.5625rem] text-secondary">
                                app thêm
                              </span>
                            )}
                          </span>
                          {origFood && (
                            <span className="block text-[0.6875rem] leading-tight text-primary/70">
                              thay cho {origFood.name.toLowerCase()}
                            </span>
                          )}
                        </span>
                      </span>
                      <button
                        // Ô đang gõ tự ghi khi mất focus (chạm nút này là mất focus).
                        onClick={() => setEdit(editing ? null : { key: pKey, grams: it.grams })}
                        aria-label={`Chỉnh khẩu phần ${it.food.name}`}
                        aria-expanded={editing}
                        className={`shrink-0 text-right ${manual ? 'text-primary' : 'text-on-surface-variant'}`}
                      >
                        <span
                          className={`underline decoration-dotted underline-offset-4 ${
                            manual ? 'decoration-primary/60' : 'decoration-on-surface-variant/30'
                          }`}
                        >
                          {it.grams} {unit}
                        </span>
                        {/* Học viên không có cân: "≈1.5 bát cơm" mới là con số
                            làm theo được. */}
                        {householdOf(it.food, it.grams) && (
                          <span className="block text-[0.6875rem] leading-tight text-on-surface-variant/60">
                            ≈{householdOf(it.food, it.grams)}
                          </span>
                        )}
                      </button>
                    </div>

                    {/* Chỉnh gam tay — tổng bữa & ngày, độ lệch chỉ tiêu nhảy theo */}
                    {editing && (
                      <div className="mb-1.5 mt-1 flex flex-wrap items-center gap-2 pl-[18px]">
                        <button
                          onClick={() => nudge(-step)}
                          aria-label="Bớt"
                          className="btn-ghost size-9 shrink-0"
                        >
                          <Minus size={14} />
                        </button>
                        <NumberField
                          value={edit.grams}
                          onValueChange={(g) => setEdit({ key: pKey, grams: g })}
                          onBlur={() => commitPortion(pKey, edit.grams, suggested)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') e.currentTarget.blur()
                          }}
                          aria-label={`Số ${unit} ${it.food.name}`}
                          className="field w-20 px-2 py-1.5 text-center"
                        />
                        <button
                          onClick={() => nudge(step)}
                          aria-label="Thêm"
                          className="btn-ghost size-9 shrink-0"
                        >
                          <Plus size={14} />
                        </button>
                        <span className="text-[0.75rem] text-on-surface-variant">{unit}</span>
                        {manual && (
                          <button
                            onClick={() => {
                              setEdit({ key: pKey, grams: suggested })
                              commitPortion(pKey, suggested, suggested)
                            }}
                            className="label-caps inline-flex items-center gap-1 text-[0.6875rem] text-primary"
                          >
                            <RotateCcw size={11} /> app gợi ý {suggested} {unit}
                          </button>
                        )}
                      </div>
                    )}

                    {/* Món thay thế cùng vai trò, đã quy đổi khẩu phần theo macro chính */}
                    {open && (
                      <div className="mb-1.5 mt-1 flex flex-wrap gap-1.5 pl-[18px]">
                        {origFood && (
                          <button
                            onClick={() => chooseSwap(key)}
                            className="label-caps rounded-full border border-outline-variant/55 px-2.5 py-1 text-[0.6875rem] text-on-surface-variant transition-colors hover:border-primary-container hover:text-primary"
                          >
                            ↺ {origFood.name}
                          </button>
                        )}
                        {(() => {
                          const options = swapOptionsFor(it.food.id, it.grams, {
                            excludeIds: m.items.map((x) => x.food.id),
                            maxTier: plan.budgetTier,
                            breakfast: mi === 0 && /sáng/i.test(m.name),
                          }).filter((o) => o.food.id !== origFood?.id)
                          if (!options.length)
                            return (
                              <span className="text-[0.75rem] text-on-surface-variant/60">
                                Chưa có món cùng vai trò phù hợp để đổi.
                              </span>
                            )
                          return options.map((o) => (
                            <button
                              key={o.food.id}
                              onClick={() => chooseSwap(key, o.food.id)}
                              className="label-caps rounded-full border border-outline-variant/55 px-2.5 py-1 text-[0.6875rem] text-secondary transition-colors hover:border-primary-container hover:text-primary"
                            >
                              ⇄ {o.food.name} · {o.grams} {o.food.state === 'lỏng' ? 'ml' : 'g'}
                            </button>
                          ))
                        })()}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
            {m.note && <p className="mt-1 text-[0.75rem] text-on-surface-variant/70">{m.note}</p>}
          </div>
        ))}
      </div>

      <div className="space-y-1.5 border-t border-outline-variant/30 pt-3">
        <p className={labelClass}>Thay thế & lưu ý</p>
        {plan.swaps.map((sw) => (
          <p key={sw} className="text-[0.75rem] text-on-surface-variant">
            · {sw}
          </p>
        ))}
        {plan.note && <p className="pt-1 text-[0.75rem] text-primary/80">{plan.note}</p>}
      </div>
    </section>
  )
}

/**
 * Bộ chọn MÓN QUEN — nền của thực đơn tự dựng.
 *
 * Thứ tự hiển thị bám đúng cách PT hỏi học viên: liệt kê món đang chọn trước
 * (để đọc lại cho học viên xác nhận), rồi mới tới ô tìm. Danh sách chọn giới
 * hạn chiều cao và cuộn riêng, nếu không 46 món đẩy thực đơn xuống quá xa.
 */
function CoreFoodPicker({
  picks,
  autoFill,
  onToggle,
  onClear,
  onAutoFill,
}: {
  picks: string[]
  autoFill: boolean
  onToggle: (id: string) => void
  onClear: () => void
  onAutoFill: (v: boolean) => void
}) {
  const [q, setQ] = useState('')
  const [group, setGroup] = useState<FoodGroup | 'Tất cả'>('Tất cả')

  const rows = useMemo(() => {
    const nq = normalizeVi(q.trim())
    return vietFoods
      .filter((f) => group === 'Tất cả' || f.group === group)
      .filter((f) => !nq || normalizeVi(f.name).includes(nq))
  }, [q, group])

  const chosen = picks.flatMap((id) => {
    const f = vietFoods.find((x) => x.id === id)
    return f ? [f] : []
  })
  const countOf = (kind: CoreKind) => chosen.filter((f) => coreKindOf(f) === kind).length

  return (
    <section className="card space-y-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="label-caps flex items-center gap-2 text-[0.6875rem] text-on-surface-variant">
            <ListChecks size={13} className="shrink-0 text-primary" /> Món học viên hay ăn
          </p>
          <p className="mt-1 text-[0.75rem] leading-relaxed text-on-surface-variant/70">
            Chọn những món học viên vốn đã ăn — app chia bữa và cân khẩu phần theo chỉ tiêu.
          </p>
        </div>
        {picks.length > 0 && (
          <button
            onClick={onClear}
            className="label-caps shrink-0 rounded-lg border border-outline-variant/50 px-2 py-1 text-[0.625rem] text-on-surface-variant"
          >
            Xoá hết
          </button>
        )}
      </div>

      {chosen.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {chosen.map((f) => (
            <button
              key={f.id}
              onClick={() => onToggle(f.id)}
              className="flex items-center gap-1 rounded-lg border border-primary-container/60 bg-primary-container/15 px-2 py-1 text-[0.75rem] text-primary"
            >
              {f.name}
              <X size={11} className="shrink-0 opacity-70" />
            </button>
          ))}
        </div>
      )}

      <p className="text-[0.6875rem] text-on-surface-variant/70">
        Đã chọn: {countOf('đạm')} đạm · {countOf('tinh bột')} tinh bột · {countOf('chất béo')} béo ·{' '}
        {countOf('rau') + countOf('quả')} rau/quả
      </p>

      {/* Bám 100% danh sách chọn nghe thì tôn trọng học viên, nhưng "ức gà +
          rau muống" không gánh nổi 220 g tinh bột — kết quả là thực đơn hụt
          calo mà PT vẫn phải tự chữa. Mặc định bật, tắt được khi PT muốn thấy
          đúng những gì học viên nói. */}
      <button
        onClick={() => onAutoFill(!autoFill)}
        aria-pressed={autoFill}
        className={`flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors ${
          autoFill
            ? 'border-primary-container/60 bg-primary-container/15'
            : 'border-outline-variant/50'
        }`}
      >
        <Sparkles size={14} className={`shrink-0 ${autoFill ? 'text-primary' : 'text-on-surface-variant/60'}`} />
        <span className="min-w-0">
          <span className={`block text-[0.75rem] ${autoFill ? 'text-primary' : 'text-on-surface'}`}>
            Cho app thêm món để đủ chỉ tiêu
          </span>
          <span className="block text-[0.6875rem] leading-snug text-on-surface-variant/70">
            Thiếu vai trò nào hoặc một món phải ăn dồn thì app bù bằng món rẻ, phổ biến — có đánh dấu
            «app thêm».
          </span>
        </span>
      </button>

      <div className="relative">
        <Search
          size={16}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant/50"
        />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Tìm món để thêm…"
          className={`${fieldClass} pl-9`}
        />
      </div>
      <Pills options={GROUPS} value={group} onChange={setGroup} />

      <div className="max-h-72 space-y-1 overflow-y-auto">
        {rows.map((f) => {
          const on = picks.includes(f.id)
          return (
            <button
              key={f.id}
              onClick={() => onToggle(f.id)}
              aria-pressed={on}
              className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                on
                  ? 'border-primary-container/60 bg-primary-container/15'
                  : 'border-outline-variant/40'
              }`}
            >
              <span className="min-w-0">
                <span
                  className={`block truncate text-[0.8125rem] ${on ? 'text-primary' : 'text-on-surface'}`}
                >
                  {f.name}
                </span>
                <span className="label-caps text-[0.625rem] text-on-surface-variant/60">
                  {KIND_LABEL[coreKindOf(f)]} · {f.per100g.kcal} kcal · {f.per100g.protein} g đạm
                  /100 g
                </span>
              </span>
              <TierChip tier={f.budgetTier} />
            </button>
          )
        })}
        {rows.length === 0 && (
          <p className="py-3 text-sm text-on-surface-variant">Không có thực phẩm khớp.</p>
        )}
      </div>
    </section>
  )
}

type PlanMode = 'thực đơn mẫu' | 'từ món quen'
const PLAN_MODES: PlanMode[] = ['thực đơn mẫu', 'từ món quen']

function PlansTab({
  goal,
  tier,
  mode,
  share,
  onGoal,
  onTier,
  onMode,
}: {
  goal: Goal
  tier: BudgetTier
  /** Giữ ở trang cha để không mất khi PT nhảy sang tab khác rồi quay lại. */
  mode: PlanMode
  /** Chỉ tiêu từ tab 1 — dùng để co giãn khẩu phần và xuất ảnh kèm chỉ tiêu. */
  share: ShareContext
  onGoal: (g: Goal) => void
  onTier: (t: BudgetTier) => void
  onMode: (m: PlanMode) => void
}) {
  const plans = plansFor(goal, tier)
  const t = share.targets

  // Món quen lưu theo TỪNG học viên và sống qua lần mở app sau: hỏi lại "em hay
  // ăn gì" mỗi buổi là công việc PT không nên phải làm hai lần.
  const { picks, setPicks: savePicks } = useNutritionPrefs(share.clientId)

  const [autoFill, setAutoFill] = useState(true)
  const [day, setDay] = useState(0)

  const menu = useMemo(() => {
    const target = t ? macroTargetOf(t) : undefined
    if (!t || !target) return undefined
    return buildMenuFromPicks({
      foodIds: picks,
      goal,
      target,
      mealsPerDay: t.mealsPerDay,
      referenceWeightKg: share.weightKg,
      autoFill,
    })
  }, [picks, goal, t, share.weightKg, autoFill])

  // Đổi món/mục tiêu là số ngày dựng được có thể ít đi — giữ nguyên chỉ số cũ
  // thì trỏ vào ngày không còn tồn tại.
  const dayIndex = menu ? Math.min(day, menu.variants.length - 1) : 0
  const addedIds = useMemo(
    () => new Set(menu?.added.map((a) => a.food.id) ?? []),
    [menu],
  )

  return (
    <div className="space-y-4">
      <section className="card space-y-3 p-4">
        <div className="space-y-1">
          <label className={labelClass}>Cách dựng</label>
          <Pills options={PLAN_MODES} value={mode} onChange={onMode} />
        </div>
        <div className="space-y-1">
          <label className={labelClass}>Mục tiêu</label>
          <Pills options={GOALS} value={goal} onChange={onGoal} />
        </div>
        {mode === 'thực đơn mẫu' && (
          <div className="space-y-1">
            <label className={labelClass}>Ngân sách</label>
            <Pills options={TIERS} value={tier} onChange={onTier} />
          </div>
        )}
        {t?.calories ? (
          <p className="text-[0.75rem] text-on-surface-variant">
            Khẩu phần đã khớp chỉ tiêu của <span className="text-primary">{share.clientName}</span>
            : {t.calories} kcal · {t.proteinG.min}–{t.proteinG.max} g đạm.
          </p>
        ) : (
          <p className="text-[0.75rem] text-status-warning">
            Chưa có chỉ tiêu — thực đơn đang là khẩu phần mẫu gốc. Chọn học viên ở tab Chỉ tiêu để
            khớp theo chỉ số thật.
          </p>
        )}
      </section>

      {mode === 'thực đơn mẫu' ? (
        <>
          {plans.length === 0 && (
            <p className="card p-5 text-sm text-on-surface-variant">
              Chưa có thực đơn mẫu cho mục tiêu này. Dùng tab Chỉ tiêu + tab Thực phẩm để tự dựng.
            </p>
          )}
          {plans.map((p) => (
            <PlanCard key={p.id} plan={p} share={share} />
          ))}
        </>
      ) : (
        <>
          <CoreFoodPicker
            picks={picks}
            autoFill={autoFill}
            onToggle={(id) =>
              savePicks(picks.includes(id) ? picks.filter((x) => x !== id) : [...picks, id])
            }
            onClear={() => savePicks([])}
            onAutoFill={setAutoFill}
          />

          {!t?.calories ? (
            <p className="card p-5 text-sm text-on-surface-variant">
              Cần chỉ tiêu calo mới dựng được thực đơn theo món quen — bổ sung cân nặng (và %mỡ
              hoặc chiều cao + tuổi) ở tab Chỉ tiêu.
            </p>
          ) : !menu ? (
            <p className="card p-5 text-sm text-on-surface-variant">
              {picks.length
                ? 'Chưa có nguồn đạm nào trong danh sách — chọn ít nhất một món đạm (thịt, cá, trứng, đậu phụ, sữa) để dựng thực đơn.'
                : 'Chọn vài món ở trên để app dựng thực đơn.'}
            </p>
          ) : (
            <>
              {menu.added.length > 0 && (
                <Section title="Món app thêm vào" icon={Sparkles} tone="accent">
                  {menu.added.map((a) => (
                    <p key={a.food.id} className="text-[0.75rem] leading-relaxed text-on-surface">
                      <span className="text-secondary">{a.food.name}</span>
                      <span className="text-on-surface-variant"> — {a.reason}.</span>
                    </p>
                  ))}
                  <p className="text-[0.75rem] leading-relaxed text-on-surface-variant/70">
                    Bỏ món nào thì thêm món khác cùng vai trò vào danh sách trên, hoặc tắt «cho app
                    thêm món» để giữ đúng những gì học viên nói.
                  </p>
                </Section>
              )}

              {/* Một thực đơn kèm ghi chú "có thể thay bằng…" trên lý thuyết là
                  đa dạng; thực tế học viên ăn đúng một kiểu tới lúc ngán rồi bỏ.
                  Vài ngày ăn khác nhau, cùng một chỉ tiêu, thì xoay vòng được. */}
              {menu.variants.length > 1 && (
                <section className="card space-y-2 p-4">
                  <label className={labelClass}>Ngày ăn — xoay vòng cho đỡ ngán</label>
                  <Pills
                    options={menu.variants.map((_, i) => `Ngày ${'ABC'[i]}`)}
                    value={`Ngày ${'ABC'[dayIndex]}`}
                    onChange={(v) => setDay('ABC'.indexOf(v.slice(-1)))}
                  />
                  <p className="text-[0.75rem] leading-relaxed text-on-surface-variant/70">
                    {menu.variants.length} ngày dùng cùng nhóm món nhưng đảo món giữa các bữa — ngày
                    nào cũng khớp cùng một chỉ tiêu, cứ ăn luân phiên.
                  </p>
                </section>
              )}

              <PlanCard
                plan={menu.variants[dayIndex]}
                share={share}
                addedFoodIds={addedIds}
              >
                {menu.warnings.length > 0 && (
                  <div className="space-y-1.5 rounded-lg border border-status-warning/30 bg-status-warning/10 p-3">
                    <p className="label-caps text-[0.6875rem] text-status-warning">
                      Cần lưu ý về nhóm món đã chọn
                    </p>
                    {menu.warnings.map((w) => (
                      <p key={w} className="text-[0.75rem] leading-relaxed text-on-surface-variant">
                        · {w}
                      </p>
                    ))}
                  </div>
                )}
              </PlanCard>
            </>
          )}
        </>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Tab 3 — Thực phẩm
// ---------------------------------------------------------------------------

function FoodsTab() {
  const [q, setQ] = useState('')
  const [group, setGroup] = useState<FoodGroup | 'Tất cả'>('Tất cả')
  const [byProteinCost, setByProteinCost] = useState(true)

  const rows = useMemo(() => {
    const nq = normalizeVi(q.trim())
    const list = vietFoods
      .filter((f) => group === 'Tất cả' || f.group === group)
      .filter((f) => !nq || normalizeVi(`${f.name} ${f.note ?? ''}`).includes(nq))
      // Chỉ hiện giá đạm cho nguồn đạm thật — yến mạch/lạc "nhiều đạm" nhưng
      // calo chủ yếu là tinh bột/béo, so giá đạm ở đó là so sai.
      .map((f) => ({ f, cost: isProteinSource(f) ? costPer10gProtein(f) : undefined }))
    if (byProteinCost) {
      list.sort((a, b) => (a.cost ?? Infinity) - (b.cost ?? Infinity))
    }
    return list
  }, [q, group, byProteinCost])

  return (
    <div className="space-y-4">
      <section className="card space-y-3 p-4">
        <div className="relative">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant/50"
          />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm thực phẩm…"
            className={`${fieldClass} pl-9`}
          />
        </div>
        <Pills options={GROUPS} value={group} onChange={setGroup} />
        <button
          onClick={() => setByProteinCost((v) => !v)}
          className={`label-caps flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[0.6875rem] ${
            byProteinCost
              ? 'border-primary-container/60 bg-primary-container/15 text-primary'
              : 'border-outline-variant/50 text-on-surface-variant'
          }`}
        >
          <ArrowDownUp size={12} /> Sắp theo giá mỗi 10 g đạm
        </button>
      </section>

      <section className="card divide-y divide-outline-variant/25 overflow-hidden">
        {rows.map(({ f, cost }) => (
          <div key={f.id} className="space-y-1.5 p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-medium text-on-surface">{f.name}</p>
                <p className="label-caps mt-0.5 text-[0.625rem] text-on-surface-variant/60">
                  {f.group} · {f.state} · {vnd(f.pricePerKg)}/
                  {f.state === 'lỏng' ? 'lít' : 'kg'}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <TierChip tier={f.budgetTier} />
                {cost !== undefined && (
                  <p className="stat-value mt-1 text-sm text-primary">
                    {vnd(cost)}
                    <span className="ml-0.5 text-[0.625rem] text-on-surface-variant">/10g đạm</span>
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[0.75rem] text-on-surface-variant">
              <span>{f.per100g.kcal} kcal</span>
              <span>Đ {f.per100g.protein} g</span>
              <span>C {f.per100g.carb} g</span>
              <span>B {f.per100g.fat} g</span>
              {f.per100g.fiber !== undefined && <span>Xơ {f.per100g.fiber} g</span>}
              <span className="text-on-surface-variant/50">/100 g</span>
              {f.household && (
                <span className="text-primary/80">
                  1 {f.household.unit} ≈ {f.household.grams}{' '}
                  {f.state === 'lỏng' ? 'ml' : 'g'}
                </span>
              )}
            </div>
            {f.note && <p className="text-[0.75rem] text-on-surface-variant/80">{f.note}</p>}
          </div>
        ))}
        {rows.length === 0 && (
          <p className="p-5 text-sm text-on-surface-variant">Không có thực phẩm khớp.</p>
        )}
      </section>

      {/* Món ăn ngoài — phần PT dùng nhiều nhất khi học viên hỏi giữa buổi */}
      <Section title="Món Việt ăn ngoài — ước lượng nhanh" icon={UtensilsCrossed}>
        <div className="divide-y divide-outline-variant/25">
          {vietDishes.map((d) => (
            <div key={d.name} className="space-y-1 py-2.5 first:pt-0 last:pb-0">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-sm font-medium text-on-surface">{d.name}</p>
                <p className="stat-value shrink-0 text-sm text-on-surface">
                  {d.kcal}
                  <span className="text-[0.625rem] text-on-surface-variant"> kcal</span>
                  <span className="ml-2 text-primary">{d.protein}</span>
                  <span className="text-[0.625rem] text-on-surface-variant"> g đạm</span>
                </p>
              </div>
              <p className="text-[0.6875rem] text-on-surface-variant/60">{d.serving}</p>
              <p className="text-[0.75rem] text-on-surface-variant/85">{d.fix}</p>
            </div>
          ))}
        </div>
      </Section>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Tab 4 — Thực phẩm bổ sung
// ---------------------------------------------------------------------------

const evidenceMeta: Record<EvidenceLevel, { icon: LucideIcon; className: string }> = {
  'bằng chứng mạnh': { icon: CircleCheck, className: 'text-status-active' },
  'có ích tuỳ ca': { icon: CircleMinus, className: 'text-status-warning' },
  'không đáng tiền': { icon: CircleSlash, className: 'text-error' },
}

const EVIDENCE_ORDER: EvidenceLevel[] = [
  'bằng chứng mạnh',
  'có ích tuỳ ca',
  'không đáng tiền',
]

function SuppsTab({ clientName }: { clientName?: string }) {
  return (
    <div className="space-y-4">
      <div className="card flex items-start justify-between gap-3 p-4">
        <p className="text-[0.75rem] text-on-surface-variant">
          Thứ tự chi tiền đúng: <span className="text-on-surface">đủ đạm & rau</span> → creatine →
          cà phê đen → whey nếu thiếu thời gian. Mọi thứ sau đó là tuỳ chọn, và nhóm cuối bảng thì
          đừng mua.
        </p>
        {/* "Anh ơi em nên mua gì" là tin nhắn ngoài giờ nhiều nhất, và là chỗ
            học viên mất tiền nhiều nhất — trả lời một lần bằng ảnh. */}
        <ShareImageButton
          ariaLabel="Xuất tư vấn thực phẩm bổ sung thành ảnh"
          onShare={() => shareSupplementImage(supplements, clientName)}
        />
      </div>

      {EVIDENCE_ORDER.map((level) => {
        const items = supplements.filter((s) => s.evidence === level)
        const { icon: Icon, className } = evidenceMeta[level]
        return (
          <section key={level} className="space-y-2">
            <p className={`label-caps flex items-center gap-2 text-[0.6875rem] ${className}`}>
              <Icon size={14} /> {level}
            </p>
            {items.map((s) => (
              <div key={s.id} className="card space-y-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium text-on-surface">{s.name}</p>
                  <div className="shrink-0 text-right">
                    <TierChip tier={s.budgetTier} />
                    <p className="stat-value mt-1 text-[0.8125rem] text-on-surface">
                      {s.monthlyCost[1] === 0
                        ? '0 đ'
                        : `${vnd(s.monthlyCost[0])}–${vnd(s.monthlyCost[1])}`}
                      <span className="ml-1 text-[0.625rem] text-on-surface-variant">/tháng</span>
                    </p>
                  </div>
                </div>
                {s.dose !== '—' && (
                  <p className="rounded-md border border-outline-variant/40 bg-surface-container-low px-2.5 py-1.5 text-[0.75rem] text-on-surface">
                    <span className={`${labelClass} mr-1.5`}>Liều</span>
                    {s.dose}
                  </p>
                )}
                <p className="text-[0.75rem] text-on-surface-variant/85">{s.note}</p>
                {s.sourceRef && (
                  <p className="text-[0.6875rem] text-on-surface-variant/55">Nguồn: {s.sourceRef}</p>
                )}
              </div>
            ))}
          </section>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------------------

export function NutritionPage({ clientId }: { clientId?: string } = {}) {
  const [tab, setTab] = useState<Tab>('targets')
  const [tier, setTier] = useState<BudgetTier>('tiết kiệm')
  const [planMode, setPlanMode] = useState<PlanMode>('thực đơn mẫu')
  const [share, setShare] = useState<ShareContext>({
    clientName: 'Kế hoạch dinh dưỡng',
    goal: 'giảm mỡ',
    weightKg: 0,
  })
  /**
   * Mục tiêu ở tab Thực đơn MẶC ĐỊNH bám mục tiêu của học viên — khớp thực đơn
   * giảm mỡ vào chỉ tiêu tăng cơ sẽ ra khẩu phần vô lý. Chỉ khi PT chủ động bấm
   * một mục tiêu khác thì override; đổi học viên là xoá override.
   */
  const [goalOverride, setGoalOverride] = useState<Goal | null>(null)
  const goal = goalOverride ?? share.goal

  // Đổi học viên (hoặc đổi mục tiêu của họ ở tab Chỉ tiêu) → bỏ override, quay
  // về bám mục tiêu học viên. `onContext` phải là setter ổn định, nếu truyền
  // lambda vào TargetsTab thì effect bên đó chạy lặp vô hạn.
  useEffect(() => {
    setGoalOverride(null)
  }, [share.goal, share.clientName])

  return (
    <div className="space-y-4">
      <div className={clientId ? 'hidden' : ''}>
        <h2 className="font-display text-2xl font-extrabold tracking-tight text-on-surface">
          Dinh dưỡng
        </h2>
        <p className="mt-0.5 text-xs text-on-surface-variant">
          Khung số theo khuyến nghị Viện Dinh dưỡng & ISSN · thực phẩm và giá theo chợ Việt
        </p>
      </div>

      <Segmented options={tabs} value={tab} onChange={setTab} />

      {/* Tab Chỉ tiêu luôn mounted: giữ lựa chọn học viên & calo mục tiêu khi PT
          nhảy qua tab Thực đơn rồi quay lại. */}
      <div className={tab === 'targets' ? '' : 'hidden'}>
        <TargetsTab
          onContext={setShare}
          lockedClientId={clientId}
          onOpenPlans={(g, t) => {
            setGoalOverride(g)
            setTier(t)
            setTab('plans')
          }}
        />
      </div>
      {tab === 'plans' && (
        <PlansTab
          goal={goal}
          tier={tier}
          mode={planMode}
          share={share}
          onGoal={setGoalOverride}
          onTier={setTier}
          onMode={setPlanMode}
        />
      )}
      {tab === 'foods' && <FoodsTab />}
      {tab === 'supps' && <SuppsTab clientName={share.clientId ? share.clientName : undefined} />}
    </div>
  )
}
