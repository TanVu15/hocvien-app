import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ChevronDown, ChevronUp, Plus, X } from 'lucide-react'
import { useUid } from '../lib/auth'
import { deletePlan, savePlan, useClients, usePlans } from '../lib/db'
import { alternativesFor } from '../lib/alternatives'
import { BigTitle, Button, Empty, Label, Screen, Spinner, TopBar, cx } from '../components/ui'
import type { Plan, PlanItem } from '../lib/types'

const STARTERS: Omit<Plan, 'id' | 'updatedAt'>[] = [
  {
    name: 'Ngực + tay sau',
    items: [
      { name: 'Đẩy ngực ghế phẳng', sets: '4', reps: '8', kg: '' },
      { name: 'Đẩy ngực dốc lên tạ đơn', sets: '3', reps: '10', kg: '' },
      { name: 'Ép ngực cáp', sets: '3', reps: '12', kg: '' },
      { name: 'Đẩy tay sau dây cáp', sets: '3', reps: '12', kg: '' },
    ],
  },
  {
    name: 'Lưng + tay trước',
    items: [
      { name: 'Kéo xà đơn', sets: '4', reps: '6', kg: '' },
      { name: 'Chèo tạ đòn', sets: '4', reps: '10', kg: '' },
      { name: 'Kéo cáp ngồi', sets: '3', reps: '12', kg: '' },
      { name: 'Cuốn tạ đơn', sets: '3', reps: '12', kg: '' },
    ],
  },
  {
    name: 'Chân + mông',
    items: [
      { name: 'Squat', sets: '4', reps: '8', kg: '' },
      { name: 'Romanian deadlift', sets: '3', reps: '10', kg: '' },
      { name: 'Hip thrust', sets: '4', reps: '10', kg: '' },
      { name: 'Đá chân máy', sets: '3', reps: '15', kg: '' },
    ],
  },
  {
    name: 'Vai + bụng',
    items: [
      { name: 'Đẩy vai tạ đơn', sets: '4', reps: '10', kg: '' },
      { name: 'Dang vai tạ đơn', sets: '3', reps: '15', kg: '' },
      { name: 'Plank', sets: '3', reps: '45s', kg: '' },
      { name: 'Gập bụng cáp', sets: '3', reps: '15', kg: '' },
    ],
  },
]

export default function PlansPage() {
  const { planId } = useParams()
  return planId ? <Editor key={planId} planId={planId} /> : <PlanList />
}

function PlanList() {
  const uid = useUid()
  const { data: plans, loading } = usePlans(uid)
  const { data: clients } = useClients(uid)
  const [busy, setBusy] = useState(false)
  const sorted = [...plans].sort((a, b) => a.name.localeCompare(b.name, 'vi'))
  // Giáo án của từng học viên (theo tên học viên), rồi nhóm mẫu chung
  const groups = [
    ...[...clients]
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
      .map((c) => ({ key: c.id, clientId: c.id, title: c.name, plans: sorted.filter((p) => p.clientId === c.id) })),
    { key: 'mau', clientId: null, title: 'Mẫu chung · nhân bản cho học viên', plans: sorted.filter((p) => !p.clientId || !clients.some((c) => c.id === p.clientId)) },
  ].filter((g) => g.plans.length)

  async function seed() {
    setBusy(true)
    for (const p of STARTERS) await savePlan(uid, p)
    setBusy(false)
  }

  return (
    <Screen nav>
      <BigTitle
        kicker="Mỗi học viên một bộ giáo án riêng"
        title="Giáo án"
        right={
          <Link to="/giao-an/moi" aria-label="Giáo án mới" className="flex size-12 items-center justify-center rounded-2xl bg-lime text-bg">
            <Plus size={22} strokeWidth={2.4} />
          </Link>
        }
      />
      <div className="flex flex-col gap-2.5 px-5 pt-5">
        {loading ? (
          <Spinner />
        ) : sorted.length === 0 ? (
          <Empty
            action={
              <div className="flex flex-col gap-2">
                <button type="button" disabled={busy} onClick={seed} className="rounded-xl bg-lime px-4 py-3 text-sm font-bold text-bg">
                  {busy ? 'Đang tạo…' : 'Tạo 4 giáo án mẫu để sửa'}
                </button>
                <Link to="/giao-an/moi" className="py-2 text-sm font-semibold text-lime">
                  Hoặc tự soạn từ đầu
                </Link>
              </div>
            }
          >
            Chưa có giáo án nào.
          </Empty>
        ) : (
          groups.map((g) => (
            <section key={g.key} className="flex flex-col gap-2">
              <div className="flex items-center justify-between pt-2">
                <Label>{g.title}</Label>
                {g.clientId && (
                  <Link to={`/hoc-vien/${g.clientId}`} className="text-[13px] font-semibold text-lime">
                    Hồ sơ
                  </Link>
                )}
              </div>
              {g.plans.map((p) => (
                <Link key={p.id} to={`/giao-an/${p.id}`} className="flex flex-col gap-1.5 rounded-[18px] bg-card p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[17px] font-bold">{p.name}</span>
                    <span className="text-[13px] text-mute">{p.items.length} bài</span>
                  </div>
                  <span className="truncate text-[13px] text-soft">{p.items.map((i) => i.name).filter(Boolean).join(' · ') || 'Chưa có bài'}</span>
                </Link>
              ))}
            </section>
          ))
        )}
      </div>
    </Screen>
  )
}

const blank = (): PlanItem => ({ name: '', sets: '3', reps: '10', kg: '' })

function Editor({ planId }: { planId: string }) {
  const uid = useUid()
  const navigate = useNavigate()
  const { data: plans, loading } = usePlans(uid)
  const { data: clients } = useClients(uid)
  const [params] = useSearchParams()
  const isNew = planId === 'moi'
  const existing = plans.find((p) => p.id === planId)
  const fromClient = params.get('hv')

  const [name, setName] = useState('')
  const [owner, setOwner] = useState<string>(fromClient ?? '')
  const [items, setItems] = useState<PlanItem[]>([blank()])
  const [ready, setReady] = useState(isNew)
  const [swap, setSwap] = useState(-1)
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (ready || loading) return
    if (existing) {
      setName(existing.name)
      setOwner(existing.clientId ?? '')
      setItems(existing.items.length ? existing.items : [blank()])
    }
    setReady(true)
  }, [ready, loading, existing])

  const pool = useMemo(() => [...new Set(plans.flatMap((p) => p.items.map((i) => i.name)))], [plans])

  const edit = (fn: (xs: PlanItem[]) => PlanItem[]) => {
    setItems(fn)
    setDirty(true)
  }
  const field = (i: number, k: keyof PlanItem, v: string) => edit((xs) => xs.map((x, j) => (j === i ? { ...x, [k]: v } : x)))
  const move = (i: number, d: -1 | 1) =>
    edit((xs) => {
      const j = i + d
      if (j < 0 || j >= xs.length) return xs
      const a = [...xs]
      ;[a[i], a[j]] = [a[j], a[i]]
      return a
    })

  async function save() {
    setBusy(true)
    const id = await savePlan(uid, {
      id: isNew ? undefined : planId,
      clientId: owner || null,
      name: name.trim() || 'Giáo án chưa đặt tên',
      items: items.filter((x) => x.name.trim()).map((x) => ({ ...x, name: x.name.trim() })),
    })
    setBusy(false)
    setDirty(false)
    if (isNew) navigate(`/giao-an/${id}${fromClient ? `?hv=${fromClient}` : ''}`, { replace: true })
  }

  async function duplicate() {
    const id = await savePlan(uid, { clientId: owner || null, name: `${name.trim() || 'Giáo án'} (bản sao)`, items })
    navigate(`/giao-an/${id}${fromClient ? `?hv=${fromClient}` : ''}`, { replace: true })
  }

  async function remove() {
    if (!confirm('Xoá giáo án này? Các lịch đang gắn sẽ thành "chưa gắn giáo án".')) return
    await deletePlan(uid, planId)
    navigate(backTo, { replace: true })
  }

  const backTo = fromClient ? `/hoc-vien/${fromClient}` : '/giao-an'
  const ownerClient = clients.find((c) => c.id === owner)

  if (!ready)
    return (
      <Screen>
        <TopBar back={backTo} title="Giáo án" />
        <Spinner />
      </Screen>
    )

  if (!isNew && !existing)
    return (
      <Screen>
        <TopBar back={backTo} title="Giáo án" />
        <div className="px-5">
          <Empty>Giáo án này đã bị xoá.</Empty>
        </div>
      </Screen>
    )

  return (
    <div className="mx-auto flex h-dvh w-full max-w-md flex-col bg-bg">
      <TopBar
        back={backTo}
        title={isNew ? 'Giáo án mới' : 'Sửa giáo án'}
        sub={dirty ? 'Có thay đổi chưa lưu' : ownerClient ? `Của ${ownerClient.name}` : 'Mẫu chung'}
        right={
          !isNew && (
            <button type="button" onClick={remove} className="h-11 px-3 text-sm font-semibold text-warn">
              Xoá
            </button>
          )
        }
      />
      <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto px-5 pb-4 pt-2">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-bold tracking-[0.08em] text-mute">TÊN GIÁO ÁN</span>
          <input
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setDirty(true)
            }}
            placeholder="Ví dụ: Ngực + tay sau"
            className="h-11 border-b border-line2 bg-transparent text-[22px] font-extrabold text-ink outline-none focus:border-lime"
          />
        </label>
        <label className="flex items-center justify-between gap-3 text-[13px] text-soft">
          Của học viên
          <select
            value={owner}
            onChange={(e) => {
              setOwner(e.target.value)
              setDirty(true)
            }}
            className="h-10 min-w-0 max-w-[60%] rounded-xl border border-line bg-field px-3 text-[15px] font-semibold text-ink"
          >
            <option value="">Mẫu chung (không của ai)</option>
            {[...clients]
              .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        </label>
        <span className="text-[13px] text-mute">{items.filter((x) => x.name.trim()).length} bài</span>

        {items.map((it, i) => {
          const swapping = swap === i
          return (
            <div key={i} className="flex flex-col gap-2.5 rounded-2xl border border-line bg-card p-3">
              <div className="flex items-center gap-1.5">
                <span className="flex size-[26px] shrink-0 items-center justify-center rounded-lg bg-lime-deep text-[13px] font-extrabold text-lime">{i + 1}</span>
                <input
                  aria-label="Tên bài tập"
                  value={it.name}
                  onChange={(e) => field(i, 'name', e.target.value)}
                  placeholder="Gõ tên bài tập…"
                  className="h-9 min-w-0 flex-1 bg-transparent text-base font-bold text-ink outline-none"
                />
                <IconBtn label="Đưa lên" onClick={() => move(i, -1)} disabled={i === 0}>
                  <ChevronUp size={18} />
                </IconBtn>
                <IconBtn label="Đưa xuống" onClick={() => move(i, 1)} disabled={i === items.length - 1}>
                  <ChevronDown size={18} />
                </IconBtn>
                <IconBtn
                  label="Xoá bài"
                  onClick={() => {
                    edit((xs) => (xs.length > 1 ? xs.filter((_, j) => j !== i) : [blank()]))
                    setSwap(-1)
                  }}
                  className="text-warn"
                >
                  <X size={18} />
                </IconBtn>
              </div>
              <div className="grid grid-cols-[repeat(3,minmax(0,1fr))_auto] items-end gap-2">
                {(
                  [
                    ['sets', 'SET', 'numeric'],
                    ['reps', 'REPS', 'text'],
                    ['kg', 'KG GỢI Ý', 'decimal'],
                  ] as const
                ).map(([k, label, mode]) => (
                  <label key={k} className="flex flex-col gap-1 text-[11px] font-bold text-mute">
                    {label}
                    <input
                      inputMode={mode}
                      value={it[k]}
                      onChange={(e) => field(i, k, e.target.value)}
                      className="h-10 min-w-0 rounded-[10px] border border-line bg-field px-2.5 text-[15px] font-semibold text-ink outline-none focus:border-lime"
                    />
                  </label>
                ))}
                <button
                  type="button"
                  onClick={() => setSwap(swapping ? -1 : i)}
                  className={cx('h-10 rounded-[10px] border px-3 text-[13px] font-bold whitespace-nowrap', swapping ? 'border-lime bg-lime text-bg' : 'border-lime-line text-lime')}
                >
                  Đổi bài
                </button>
              </div>
              {swapping && (
                <div className="flex flex-col gap-1.5 rounded-xl bg-field p-2.5">
                  <span className="text-xs text-mute">Chọn bài thay thế, hoặc gõ thẳng vào tên bài ở trên</span>
                  <div className="flex flex-wrap gap-1.5">
                    {alternativesFor(it.name, pool).map((alt) => (
                      <button
                        key={alt}
                        type="button"
                        onClick={() => {
                          field(i, 'name', alt)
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
            </div>
          )
        })}

        <button
          type="button"
          onClick={() => edit((xs) => [...xs, blank()])}
          className="h-[50px] shrink-0 rounded-[14px] border-[1.5px] border-dashed border-line2 text-[15px] font-bold text-lime"
        >
          + Thêm bài tập
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2.5 border-t border-line bg-sheet px-5 pb-[max(22px,env(safe-area-inset-bottom))] pt-3">
        {!isNew && !dirty && existing?.clientId ? (
          <Button tone="ghost" className="h-[52px] text-[15px]" onClick={() => navigate(`/hoc-vien/${existing.clientId}/tap?plan=${existing.id}`)}>
            Tập buổi này
          </Button>
        ) : (
          <Button tone="ghost" className="h-[52px] text-[15px]" onClick={duplicate} disabled={isNew}>
            Nhân bản
          </Button>
        )}
        <Button className="h-[52px] text-[15px]" onClick={save} disabled={busy}>
          {busy ? 'Đang lưu…' : 'Lưu giáo án'}
        </Button>
      </div>
    </div>
  )
}

function IconBtn({ label, onClick, disabled, className, children }: { label: string; onClick: () => void; disabled?: boolean; className?: string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={cx('flex size-9 shrink-0 items-center justify-center rounded-lg text-mute disabled:opacity-30', className)}
    >
      {children}
    </button>
  )
}
