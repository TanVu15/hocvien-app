import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Check, ClipboardList, X } from 'lucide-react'
import { useUid } from '../lib/auth'
import { saveWorkout, useAppointments, useClient, usePlans } from '../lib/db'
import { clock, today } from '../lib/dates'
import { alternativesFor } from '../lib/alternatives'
import RestTimer, { type RestTimerHandle } from '../components/RestTimer'
import { Screen, Spinner, cx } from '../components/ui'
import type { Plan, WorkoutExercise } from '../lib/types'

interface Draft {
  startedAt: number
  date: string
  planId: string | null
  planName: string
  exercises: WorkoutExercise[]
  note: string
  saveBack: boolean
}

const draftKey = (clientId: string) => `hv-draft-${clientId}`

export function hasDraft(clientId: string): boolean {
  return localStorage.getItem(draftKey(clientId)) !== null
}

function loadDraft(clientId: string): Draft | null {
  try {
    const raw = localStorage.getItem(draftKey(clientId))
    return raw ? (JSON.parse(raw) as Draft) : null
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

export default function WorkoutPage() {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const uid = useUid()
  const { data: client } = useClient(uid, id)
  const { data: plans, loading: plansLoading } = usePlans(uid)
  const { data: appts, loading: apptsLoading } = useAppointments(uid)
  const timer = useRef<RestTimerHandle>(null)

  const [draft, setDraft] = useState<Draft | null>(() => loadDraft(id))
  const [swap, setSwap] = useState(-1)
  const [now, setNow] = useState(Date.now())
  const [saving, setSaving] = useState(false)

  // Bắt đầu buổi mới: lấy giáo án gắn với lịch (nếu có)
  useEffect(() => {
    if (draft || plansLoading || apptsLoading) return
    const appt = appts.find((a) => a.id === params.get('appt'))
    const plan = plans.find((p) => p.id === appt?.planId) ?? null
    setDraft({
      startedAt: Date.now(),
      date: today(),
      planId: plan?.id ?? null,
      planName: plan?.name ?? '',
      exercises: fromPlan(plan),
      note: '',
      saveBack: true,
    })
  }, [draft, plansLoading, apptsLoading, plans, appts, params])

  // Lưu nháp liên tục: lỡ tắt app vẫn mở lại được. Chỉ lưu khi đã ghi gì đó —
  // mở ra xem rồi quay lại thì không để lại buổi "đang tập dở".
  useEffect(() => {
    if (!draft) return
    const touched =
      draft.note.trim() !== '' ||
      draft.exercises.some((e) => e.sets.some((s) => s.done || s.kg || s.reps))
    if (touched) localStorage.setItem(draftKey(id), JSON.stringify(draft))
    else localStorage.removeItem(draftKey(id))
  }, [draft, id])

  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(iv)
  }, [])

  const pool = useMemo(() => [...new Set(plans.flatMap((p) => p.items.map((i) => i.name)))], [plans])

  if (!draft || !client)
    return (
      <Screen>
        <Spinner />
      </Screen>
    )

  const d = draft
  const set = (patch: Partial<Draft>) => setDraft({ ...d, ...patch })
  const setEx = (ei: number, fn: (e: WorkoutExercise) => WorkoutExercise) => set({ exercises: d.exercises.map((e, i) => (i === ei ? fn(e) : e)) })

  function choosePlan(plan: Plan | null) {
    const untouched = d.exercises.every((e) => e.sets.every((s) => !s.done && !s.kg && !s.reps))
    if (!untouched && !confirm('Đổi giáo án sẽ thay toàn bộ bài đang ghi. Tiếp tục?')) return
    set({ planId: plan?.id ?? null, planName: plan?.name ?? '', exercises: fromPlan(plan) })
  }

  function toggleSet(ei: number, si: number) {
    const e = d.exercises[ei]
    const s = e.sets[si]
    const nowDone = !s.done
    const filled = nowDone
      ? { done: true, kg: s.kg || e.plan?.kg || '', reps: s.reps || e.plan?.reps || '' }
      : { done: false }
    setEx(ei, (x) => ({ ...x, sets: x.sets.map((y, k) => (k === si ? { ...y, ...filled } : y)) }))
    if (nowDone) timer.current?.start()
  }

  async function finish() {
    const exercises = d.exercises
      .filter((e) => e.name.trim() || e.sets.some((s) => s.done))
      .map((e) => ({ ...e, name: e.name.trim() || 'Bài chưa đặt tên' }))
    const doneSets = exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0)
    if (doneSets === 0 && !confirm('Chưa tích set nào. Vẫn lưu buổi tập?')) return
    setSaving(true)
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
      },
      plan,
    )
    localStorage.removeItem(draftKey(id))
    navigate(`/hoc-vien/${id}/lich-su`, { replace: true })
  }

  function discard() {
    if (!confirm('Huỷ buổi tập này? Dữ liệu đang ghi sẽ mất.')) return
    localStorage.removeItem(draftKey(id))
    navigate(-1)
  }

  const plan = plans.find((p) => p.id === d.planId)

  return (
    <div className="mx-auto flex h-dvh w-full max-w-md flex-col bg-bg">
      <header className="flex items-center gap-2 border-b border-line px-3 pb-2.5 pt-[max(16px,env(safe-area-inset-top))]">
        <button type="button" aria-label="Huỷ buổi" onClick={discard} className="flex size-11 shrink-0 items-center justify-center rounded-xl text-mute">
          <X size={22} />
        </button>
        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="truncate text-lg font-extrabold">{client.name}</h1>
          <span className="text-[13px] text-mute">
            Đã tập <span className="font-bold text-lime tabular-nums">{clock((now - d.startedAt) / 1000)}</span>
          </span>
        </div>
        <button type="button" onClick={finish} disabled={saving} className="h-10 rounded-xl bg-lime px-4 text-[13px] font-bold text-bg disabled:opacity-50">
          {saving ? 'Đang lưu…' : 'Kết thúc'}
        </button>
      </header>

      <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 pb-4 pt-3">
        <div className="flex items-center gap-2.5 rounded-[14px] bg-lime-deep px-3 py-2.5">
          <ClipboardList size={18} className="shrink-0 text-lime" />
          <label className="flex min-w-0 flex-1 flex-col">
            <span className="text-xs text-soft">Theo giáo án</span>
            <select
              value={d.planId ?? ''}
              onChange={(e) => choosePlan(plans.find((p) => p.id === e.target.value) ?? null)}
              className="-ml-1 h-7 bg-transparent text-[15px] font-bold text-lime-hi outline-none"
            >
              <option value="">Buổi tự do</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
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
                      placeholder={(k === 'kg' ? p?.kg : p?.reps) || (si > 0 ? ex.sets[si - 1][k] : '') || (k === 'kg' ? 'kg' : 'lần')}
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
            Lưu các bài đã đổi vào giáo án cho buổi sau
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

      <RestTimer ref={timer} />
    </div>
  )
}
