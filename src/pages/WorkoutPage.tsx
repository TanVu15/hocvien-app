import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref, type RefObject } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Check, ChevronDown, ClipboardList, Users, X } from 'lucide-react'
import { useUid } from '../lib/auth'
import { saveWorkout, useAppointments, useClients, usePlans, useWorkouts } from '../lib/db'
import { clock, fmtShort, today } from '../lib/dates'
import { alternativesFor } from '../lib/alternatives'
import RestTimer, { type RestTimerHandle } from '../components/RestTimer'
import PlanPicker from '../components/PlanPicker'
import { Screen, Sheet, Spinner, cx } from '../components/ui'
import { partnerIn } from '../lib/schedule'
import { lastFor, lastPerformance, ownVersion, plansFor } from '../lib/plans'
import type { Client, Plan, WorkoutExercise } from '../lib/types'

interface Draft {
  startedAt: number
  date: string
  planId: string | null
  planName: string
  exercises: WorkoutExercise[]
  note: string
  saveBack: boolean
  /** Buổi tập đôi: người tập cùng (mở lại buổi dở thì vẫn là buổi đôi) */
  partnerId?: string | null
}

const draftKey = (clientId: string) => `hv-draft-${clientId}`

/** Đã ghi gì thật chưa: tích set, nhập số, ghi chú, hoặc gõ/đổi tên bài. */
function isTouched(d: Draft): boolean {
  return (
    d.note.trim() !== '' ||
    d.exercises.some((e) => e.name.trim() !== (e.plan?.name ?? '').trim() || e.sets.some((s) => s.done || s.kg || s.reps))
  )
}

export function hasDraft(clientId: string): boolean {
  return loadDraft(clientId) !== null
}

/** Người tập cùng ghi trong buổi dở (nếu là buổi tập đôi) */
export function draftPartner(clientId: string): string | null {
  return loadDraft(clientId)?.partnerId ?? null
}

function loadDraft(clientId: string): Draft | null {
  try {
    const raw = localStorage.getItem(draftKey(clientId))
    const d = raw ? (JSON.parse(raw) as Draft) : null
    // Nháp trống (bản cũ để lại) thì bỏ qua, nếu không nó che mất giáo án gắn ở lịch.
    return d && isTouched(d) ? d : null
  } catch {
    return null
  }
}

function fromPlan(plan: Plan | null): WorkoutExercise[] {
  if (!plan) return [{ name: '', plan: null, sets: [{ kg: '', reps: '', done: false }] }]
  return plan.items.map((it) => ({
    name: it.name,
    plan: it,
    sets: Array.from({ length: Math.max(1, parseInt(it.sets, 10) || 3) }, () => ({ kg: '', reps: '', done: false })),
  }))
}

/** Đồng hồ buổi tập — tách riêng để mỗi giây chỉ vẽ lại dòng này, không vẽ lại cả trang. */
function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(iv)
  }, [])
  return <span className="font-bold text-lime tabular-nums">{clock((now - since) / 1000)}</span>
}

interface SessionHandle {
  doneSets: () => number
  save: () => Promise<void>
  discard: () => void
}

/**
 * Trang buổi tập. Tập 1 kèm 1 hoặc **tập đôi** (PT nhóm 2 người): hai học viên
 * tập cùng giờ, mỗi người một bảng bài/set riêng, chuyển qua lại bằng 2 tab
 * trên đầu, dùng chung đồng hồ nghỉ. Kết thúc thì lưu một buổi cho mỗi người.
 */
export default function WorkoutPage() {
  const { id = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const uid = useUid()
  const { data: clients, loading: clientsLoading } = useClients(uid)
  const { data: plans, loading: plansLoading } = usePlans(uid)
  const { data: appts, loading: apptsLoading } = useAppointments(uid)
  const timer = useRef<RestTimerHandle>(null)
  const sessions = useRef<(SessionHandle | null)[]>([])
  const [active, setActive] = useState(0)
  const [startedAt] = useState(() => loadDraft(id)?.startedAt ?? Date.now())
  const [saving, setSaving] = useState(false)
  const [picking, setPicking] = useState(false)

  const pool = useMemo(() => [...new Set(plans.flatMap((p) => p.items.map((i) => i.name)))], [plans])

  if (plansLoading || apptsLoading || clientsLoading)
    return (
      <Screen>
        <Spinner />
      </Screen>
    )

  const appt = appts.find((a) => a.id === params.get('appt'))
  const partnerId = params.get('with') ?? (appt ? partnerIn(appt, id) : null) ?? draftPartner(id)
  const client = clients.find((c) => c.id === id)
  const partner = partnerId && partnerId !== id ? clients.find((c) => c.id === partnerId) : undefined
  if (!client)
    return (
      <Screen>
        <Spinner />
      </Screen>
    )
  const people: Client[] = partner ? [client, partner] : [client]

  async function finish() {
    const handles = sessions.current.slice(0, people.length)
    const done = handles.reduce((n, h) => n + (h?.doneSets() ?? 0), 0)
    if (done === 0 && !confirm('Chưa tích set nào. Vẫn lưu buổi tập?')) return
    setSaving(true)
    for (const h of handles) await h?.save()
    navigate(`/hoc-vien/${id}/lich-su`, { replace: true })
  }

  function discard() {
    if (!confirm(partner ? 'Huỷ buổi tập đôi này? Dữ liệu đang ghi của cả 2 người sẽ mất.' : 'Huỷ buổi tập này? Dữ liệu đang ghi sẽ mất.')) return
    sessions.current.slice(0, people.length).forEach((h) => h?.discard())
    navigate(-1)
  }

  function addPartner(cid: string) {
    setPicking(false)
    const next = new URLSearchParams(params)
    next.set('with', cid)
    setParams(next, { replace: true })
  }

  return (
    <div className="mx-auto flex h-dvh w-full max-w-md flex-col bg-bg">
      <header className="flex flex-col gap-2 border-b border-line px-3 pb-2.5 pt-[max(16px,env(safe-area-inset-top))]">
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Huỷ buổi" onClick={discard} className="flex size-11 shrink-0 items-center justify-center rounded-xl text-mute">
            <X size={22} />
          </button>
          <div className="flex min-w-0 flex-1 flex-col">
            <h1 className="truncate text-lg font-extrabold">{partner ? 'Tập đôi' : client.name}</h1>
            <span className="text-[13px] text-mute">
              Đã tập <Elapsed since={startedAt} />
            </span>
          </div>
          {!partner && (
            <button
              type="button"
              onClick={() => setPicking((v) => !v)}
              className="flex h-10 items-center gap-1.5 rounded-xl border border-lime-line px-3 text-[13px] font-bold text-lime"
            >
              <Users size={16} /> Tập đôi
            </button>
          )}
          <button type="button" onClick={finish} disabled={saving} className="h-10 rounded-xl bg-lime px-4 text-[13px] font-bold text-bg disabled:opacity-50">
            {saving ? 'Đang lưu…' : 'Kết thúc'}
          </button>
        </div>
        {picking && !partner && (
          <label className="flex flex-col gap-1 px-1 text-xs text-soft">
            Chọn người tập cùng
            <select
              defaultValue=""
              onChange={(e) => e.target.value && addPartner(e.target.value)}
              className="h-11 rounded-xl border border-line bg-field px-3 text-[15px] text-ink"
            >
              <option value="">— Chọn học viên —</option>
              {[...clients]
                .filter((c) => c.id !== id)
                .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </label>
        )}
        {partner && (
          <div role="tablist" className="grid grid-cols-2 gap-1 rounded-[14px] bg-card p-1">
            {people.map((c, i) => (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={active === i}
                onClick={() => setActive(i)}
                className={cx('h-10 truncate rounded-[10px] px-2 text-sm font-bold', active === i ? 'bg-lime text-bg' : 'text-mute')}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}
      </header>

      {people.map((c, i) => (
        <Session
          key={c.id}
          ref={(h) => {
            sessions.current[i] = h
          }}
          uid={uid}
          client={c}
          partner={partner ? people[1 - i] : undefined}
          plans={plansFor(plans, [c.id])}
          apptPlanId={(i === 0 ? params.get('plan') : null) ?? appt?.planId ?? null}
          startedAt={startedAt}
          pool={pool}
          timer={timer}
          hidden={active !== i}
        />
      ))}

      <RestTimer ref={timer} />
    </div>
  )
}

function Session({
  ref,
  uid,
  client,
  partner,
  plans,
  apptPlanId,
  startedAt,
  pool,
  timer,
  hidden,
}: {
  ref?: Ref<SessionHandle>
  uid: string
  client: Client
  partner?: Client
  plans: Plan[]
  apptPlanId: string | null
  startedAt: number
  pool: string[]
  timer: RefObject<RestTimerHandle | null>
  hidden: boolean
}) {
  const id = client.id
  const [draft, setDraft] = useState<Draft>(() => {
    const saved = loadDraft(id)
    if (saved) return { ...saved, partnerId: partner?.id ?? saved.partnerId ?? null }
    const plan = ownVersion(plans, plans.find((p) => p.id === apptPlanId) ?? null, id)
    return {
      startedAt,
      date: today(),
      planId: plan?.id ?? null,
      planName: plan?.name ?? '',
      exercises: fromPlan(plan),
      note: '',
      // Giáo án giờ là của riêng từng học viên (mẫu chung thì tạo bản riêng khi lưu),
      // nên tập đôi cũng ghi ngược được mà không đè mức tạ của người kia.
      saveBack: true,
      partnerId: partner?.id ?? null,
    }
  })
  const [swap, setSwap] = useState(-1)
  const [choosing, setChoosing] = useState(false)
  // Mức tạ / số lần lần trước của từng bài — hiện dưới tên bài và tự điền khi tích set
  const { data: history } = useWorkouts(uid, client.id)
  const last = useMemo(() => lastPerformance(history), [history])

  // Thêm người tập đôi giữa chừng: ghi vào nháp để mở lại vẫn là buổi đôi.
  const pid = partner?.id ?? null
  useEffect(() => {
    setDraft((x) => (x.partnerId === pid ? x : { ...x, partnerId: pid }))
  }, [pid])

  // Lưu nháp liên tục: lỡ tắt app vẫn mở lại được. Chỉ lưu khi đã ghi gì đó —
  // mở ra xem rồi quay lại thì không để lại buổi "đang tập dở".
  useEffect(() => {
    if (isTouched(draft)) localStorage.setItem(draftKey(id), JSON.stringify(draft))
    else localStorage.removeItem(draftKey(id))
  }, [draft, id])

  const d = draft

  useImperativeHandle(ref, () => ({
    doneSets: () => d.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0),
    save: async () => {
      const exercises = d.exercises
        .filter((e) => e.name.trim() || e.sets.some((s) => s.done))
        .map((e) => ({ ...e, name: e.name.trim() || 'Bài chưa đặt tên' }))
      const plan = d.saveBack && d.planId ? plans.find((p) => p.id === d.planId) ?? null : null
      await saveWorkout(
        uid,
        {
          clientId: id,
          date: d.date,
          startedAt: d.startedAt,
          endedAt: Date.now(),
          planId: d.planId,
          planName: d.planName,
          exercises,
          note: d.note.trim(),
          ...(partner ? { partnerId: partner.id, partnerName: partner.name } : {}),
        },
        plan,
      )
      localStorage.removeItem(draftKey(id))
    },
    discard: () => localStorage.removeItem(draftKey(id)),
  }))

  const set = (patch: Partial<Draft>) => setDraft({ ...d, ...patch })
  const setEx = (ei: number, fn: (e: WorkoutExercise) => WorkoutExercise) => set({ exercises: d.exercises.map((e, i) => (i === ei ? fn(e) : e)) })

  function choosePlan(picked: Plan | null) {
    setChoosing(false)
    const plan = ownVersion(plans, picked, id)
    if ((plan?.id ?? null) === d.planId) return
    const untouched = d.exercises.every((e) => e.sets.every((s) => !s.done && !s.kg && !s.reps))
    if (!untouched && !confirm('Đổi giáo án sẽ thay toàn bộ bài đang ghi. Tiếp tục?')) return
    set({ planId: plan?.id ?? null, planName: plan?.name ?? '', exercises: fromPlan(plan) })
  }

  function toggleSet(ei: number, si: number) {
    const e = d.exercises[ei]
    const s = e.sets[si]
    const nowDone = !s.done
    const filled = nowDone ? { done: true, kg: s.kg || hint(e, si, 'kg'), reps: s.reps || hint(e, si, 'reps') } : { done: false }
    setEx(ei, (x) => ({ ...x, sets: x.sets.map((y, k) => (k === si ? { ...y, ...filled } : y)) }))
    if (nowDone) timer.current?.start()
  }

  /**
   * Gợi ý kg / reps cho một set: set trước trong buổi này (nếu đã ghi) → cùng set
   * lần tập trước → set cuối lần trước → số trong giáo án.
   */
  function hint(e: WorkoutExercise, si: number, k: 'kg' | 'reps'): string {
    const prev = si > 0 ? e.sets[si - 1][k] : ''
    const lp = lastFor(last, e.name)?.sets
    return prev || lp?.[si]?.[k] || lp?.[lp.length - 1]?.[k] || (k === 'kg' ? e.plan?.kg : e.plan?.reps) || ''
  }

  const plan = plans.find((p) => p.id === d.planId)

  return (
      <div className={cx('flex flex-1 flex-col gap-3 overflow-y-auto px-4 pb-4 pt-3', hidden && 'hidden')}>
        <div className="flex items-center gap-2.5 rounded-[14px] bg-lime-deep px-3 py-2.5">
          <ClipboardList size={18} className="shrink-0 text-lime" />
          <button type="button" onClick={() => setChoosing(true)} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-xs text-soft">Theo giáo án · chạm để chọn</span>
              <span className="truncate text-[15px] font-bold text-lime-hi">{plan?.name ?? 'Buổi tự do'}</span>
            </span>
            <ChevronDown size={18} className="shrink-0 text-lime" />
          </button>
          <Sheet open={choosing} onClose={() => setChoosing(false)} title="Chọn giáo án">
            <PlanPicker plans={plans} value={d.planId} onPick={choosePlan} noneLabel="Buổi tự do" />
          </Sheet>
          <Link to={plan ? `/giao-an/${plan.id}` : '/giao-an'} className="shrink-0 px-1 py-2.5 text-[13px] font-bold text-lime">
            Mở giáo án
          </Link>
        </div>

        {d.exercises.map((ex, ei) => {
          const swapping = swap === ei
          const p = ex.plan
          return (
            <div key={ei} className="flex flex-col gap-2.5 rounded-[18px] border border-line bg-card p-3.5">
              <div className="flex items-start gap-2">
                <label className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-[11px] font-bold tracking-[0.08em] text-mute">
                    BÀI {ei + 1} · {p ? `${p.sets} × ${p.reps}${p.kg ? ` · ${p.kg} KG` : ''}` : 'NGOÀI GIÁO ÁN'}
                  </span>
                  <input
                    value={ex.name}
                    onChange={(e) => setEx(ei, (x) => ({ ...x, name: e.target.value }))}
                    placeholder="Gõ tên bài tập…"
                    className="h-[38px] min-w-0 border-b border-line2 bg-transparent text-[17px] font-bold text-ink outline-none focus:border-lime"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setSwap(swapping ? -1 : ei)}
                  className={cx('mt-3.5 h-9 shrink-0 rounded-[10px] border px-2.5 text-[13px] font-bold', swapping ? 'border-lime bg-lime text-bg' : 'border-lime-line text-lime')}
                >
                  Đổi bài
                </button>
                <button
                  type="button"
                  aria-label="Bỏ bài này"
                  onClick={() => {
                    set({ exercises: d.exercises.filter((_, k) => k !== ei) })
                    setSwap(-1)
                  }}
                  className="mt-3.5 flex size-9 shrink-0 items-center justify-center rounded-[10px] text-warn"
                >
                  <X size={16} strokeWidth={2.4} />
                </button>
              </div>

              {(() => {
                const lp = lastFor(last, ex.name)
                return lp ? (
                  <span className="-mt-1 text-[13px] text-soft">
                    Lần trước {fmtShort(lp.date)}:{' '}
                    <span className="font-semibold text-lime-hi">
                      {lp.sets.map((x) => `${x.kg || '–'}×${x.reps || '–'}`).join(' · ')}
                    </span>
                  </span>
                ) : null
              })()}

              {swapping && (
                <div className="flex flex-col gap-1.5 rounded-xl bg-field p-2.5">
                  <span className="text-xs text-mute">Máy bận hay học viên đau? Chọn bài thay, hoặc gõ tên mới ở trên</span>
                  <div className="flex flex-wrap gap-1.5">
                    {alternativesFor(ex.name, pool).map((alt) => (
                      <button
                        key={alt}
                        type="button"
                        onClick={() => {
                          setEx(ei, (x) => ({ ...x, name: alt }))
                          setSwap(-1)
                        }}
                        className="h-9 rounded-full border border-lime-line bg-card px-3 text-[13px] font-semibold text-lime-hi"
                      >
                        {alt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-[36px_minmax(0,1fr)_minmax(0,1fr)_48px] gap-2 text-[11px] font-bold tracking-[0.06em] text-mute">
                <span>SET</span>
                <span>KG</span>
                <span>REPS</span>
                <span className="text-center">XONG</span>
              </div>
              {ex.sets.map((s, si) => (
                <div key={si} className="grid grid-cols-[36px_minmax(0,1fr)_minmax(0,1fr)_48px] items-center gap-2">
                  <span className="text-[15px] font-bold text-soft">{si + 1}</span>
                  {(['kg', 'reps'] as const).map((k) => (
                    <input
                      key={k}
                      inputMode={k === 'kg' ? 'decimal' : 'numeric'}
                      aria-label={k === 'kg' ? 'Mức tạ (kg)' : 'Số lần'}
                      value={s[k]}
                      placeholder={hint(ex, si, k) || (k === 'kg' ? 'kg' : 'lần')}
                      onChange={(e) => setEx(ei, (x) => ({ ...x, sets: x.sets.map((y, j) => (j === si ? { ...y, [k]: e.target.value } : y)) }))}
                      className={cx(
                        'h-11 min-w-0 rounded-[10px] border px-3 text-base font-semibold text-ink outline-none focus:border-lime',
                        s.done ? 'border-lime-line bg-lime-tint' : 'border-line bg-field',
                      )}
                    />
                  ))}
                  <button
                    type="button"
                    aria-label="Đánh dấu set xong"
                    aria-pressed={s.done}
                    onClick={() => toggleSet(ei, si)}
                    className={cx('flex h-11 w-12 items-center justify-center rounded-[10px]', s.done ? 'bg-lime text-bg' : 'border-[1.5px] border-line2 text-dim')}
                  >
                    <Check size={20} strokeWidth={2.6} />
                  </button>
                </div>
              ))}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEx(ei, (x) => ({ ...x, sets: [...x.sets, { kg: '', reps: '', done: false }] }))}
                  className="h-10 rounded-[10px] bg-field text-[13px] font-semibold text-soft"
                >
                  + Thêm set
                </button>
                <button
                  type="button"
                  disabled={ex.sets.length <= 1}
                  onClick={() => setEx(ei, (x) => ({ ...x, sets: x.sets.slice(0, -1) }))}
                  className="h-10 rounded-[10px] bg-field text-[13px] font-semibold text-soft disabled:opacity-40"
                >
                  − Bớt set
                </button>
              </div>
            </div>
          )
        })}

        <button
          type="button"
          onClick={() => set({ exercises: [...d.exercises, { name: '', plan: null, sets: [{ kg: '', reps: '', done: false }] }] })}
          className="h-[52px] shrink-0 rounded-2xl border-[1.5px] border-dashed border-line2 text-[15px] font-bold text-lime"
        >
          + Thêm bài {d.planId ? 'ngoài giáo án' : 'tập'}
        </button>

        {d.planId && (
          <label className="flex min-h-11 items-center gap-2.5 text-sm text-soft">
            <input type="checkbox" checked={d.saveBack} onChange={(e) => set({ saveBack: e.target.checked })} className="size-5 accent-lime" />
            {partner ? `Lưu bài và mức tạ của ${client.name} vào giáo án cho buổi sau` : 'Lưu các bài đã đổi vào giáo án cho buổi sau'}
          </label>
        )}

        <label className="flex flex-col gap-1.5 text-[13px] text-soft">
          Ghi chú buổi tập
          <textarea
            rows={2}
            value={d.note}
            onChange={(e) => set({ note: e.target.value })}
            placeholder="Ví dụ: vai trái hơi mỏi, buổi sau giảm tạ"
            className="resize-none rounded-xl border border-line bg-card px-3.5 py-3 text-[15px] text-ink outline-none focus:border-lime"
          />
        </label>
      </div>
  )
}
