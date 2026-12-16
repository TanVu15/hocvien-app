import { useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, CreditCard, Scale, Trash2 } from 'lucide-react'
import { useUid } from '../lib/auth'
import { deleteWorkout, useClient, useEvents, useWeights, useWorkouts } from '../lib/db'
import { DOW_SHORT, fmt, fmtDay, fromISO, toISO, today } from '../lib/dates'
import { Empty, Label, Pill, Screen, TopBar, cx, vn } from '../components/ui'
import type { ISODate, PkgEvent, WeightEntry, Workout } from '../lib/types'

type Filter = 'all' | 'train' | 'weight' | 'pack'

interface DayBucket {
  date: ISODate
  workouts: Workout[]
  weight: WeightEntry | null
  events: PkgEvent[]
}

export default function HistoryPage() {
  const { id = '' } = useParams()
  const uid = useUid()
  const { data: c } = useClient(uid, id)
  const { data: workouts } = useWorkouts(uid, id)
  const { data: weights } = useWeights(uid, id)
  const { data: events } = useEvents(uid, id)
  const [filter, setFilter] = useState<Filter>('all')
  const [month, setMonth] = useState(today().slice(0, 7))
  const [picked, setPicked] = useState<ISODate | null>(null)

  const weightsAsc = useMemo(() => [...weights].sort((a, b) => a.date.localeCompare(b.date)), [weights])

  const days = useMemo(() => {
    const map = new Map<ISODate, DayBucket>()
    const get = (d: ISODate) => {
      if (!map.has(d)) map.set(d, { date: d, workouts: [], weight: null, events: [] })
      return map.get(d)!
    }
    if (filter === 'all' || filter === 'train') workouts.forEach((w) => get(w.date).workouts.push(w))
    if (filter === 'all' || filter === 'weight') weights.forEach((w) => (get(w.date).weight = w))
    if (filter === 'all' || filter === 'pack') events.forEach((e) => get(e.at).events.push(e))
    return [...map.values()]
      .filter((b) => (picked ? b.date === picked : true))
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [workouts, weights, events, filter, picked])

  const trained = new Set(workouts.map((w) => w.date))
  const cells = useMemo(() => {
    const first = fromISO(`${month}-01`)
    const lead = (first.getDay() + 6) % 7
    const out: (ISODate | null)[] = Array(lead).fill(null)
    const d = new Date(first)
    while (d.getMonth() === first.getMonth()) {
      out.push(toISO(d))
      d.setDate(d.getDate() + 1)
    }
    while (out.length % 7) out.push(null)
    return out
  }, [month])
  const monthCount = workouts.filter((w) => w.date.startsWith(month)).length
  const [yy, mm] = month.split('-').map(Number)
  const shiftMonth = (n: number) => {
    const d = new Date(yy, mm - 1 + n, 1)
    setMonth(toISO(d).slice(0, 7))
    setPicked(null)
  }

  return (
    <Screen>
      <TopBar back={`/hoc-vien/${id}`} title="Lịch sử" sub={c?.name} />
      <div className="flex flex-col gap-3.5 px-5 pt-2">
        <div className="flex flex-col gap-2.5 rounded-[18px] bg-card px-4 py-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1">
              <button type="button" aria-label="Tháng trước" onClick={() => shiftMonth(-1)} className="flex size-9 items-center justify-center text-mute">
                <ChevronLeft size={18} />
              </button>
              <span className="text-[15px] font-bold">
                Tháng {mm}/{yy}
              </span>
              <button type="button" aria-label="Tháng sau" onClick={() => shiftMonth(1)} className="flex size-9 items-center justify-center text-mute">
                <ChevronRight size={18} />
              </button>
            </div>
            <span className="text-xs text-mute">{monthCount} buổi đã tập</span>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-mute">
            {DOW_SHORT.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((d, i) =>
              d ? (
                <button
                  key={d}
                  type="button"
                  onClick={() => setPicked(picked === d ? null : d)}
                  className={cx(
                    'flex h-[30px] items-center justify-center rounded-lg text-xs font-semibold',
                    picked === d ? 'bg-ink text-bg' : trained.has(d) ? 'bg-lime-line text-lime-hi' : d === today() ? 'ring-[1.5px] ring-lime' : d > today() ? 'text-[#5c636b]' : 'text-mute',
                  )}
                >
                  {Number(d.slice(8))}
                </button>
              ) : (
                <span key={`e${i}`} />
              ),
            )}
          </div>
        </div>

        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          <Pill on={filter === 'all'} onClick={() => setFilter('all')}>Tất cả</Pill>
          <Pill on={filter === 'train'} onClick={() => setFilter('train')}>Buổi tập</Pill>
          <Pill on={filter === 'weight'} onClick={() => setFilter('weight')}>Cân nặng</Pill>
          <Pill on={filter === 'pack'} onClick={() => setFilter('pack')}>Gói tập</Pill>
        </div>
        {picked && (
          <button type="button" onClick={() => setPicked(null)} className="self-start text-[13px] font-semibold text-lime">
            Đang xem ngày {fmt(picked)} · bỏ lọc
          </button>
        )}
      </div>

      <div className="flex flex-col gap-4 px-5 pb-8 pt-3.5">
        {days.length === 0 && <Empty>Chưa có gì để hiển thị.</Empty>}
        {days.map((b) => (
          <div key={b.date} className="flex flex-col gap-2">
            <Label>{fmtDay(b.date).replace(/^Chủ nhật/, 'CN')}</Label>
            {b.workouts.map((w) => (
              <WorkoutCard key={w.id} w={w} onDelete={() => confirm('Xoá buổi tập này?') && deleteWorkout(uid, w.id)} />
            ))}
            {b.weight && (
              <div className="flex items-center justify-between rounded-2xl bg-card px-3.5 py-3">
                <span className="flex items-center gap-2 text-sm text-soft">
                  <Scale size={16} /> Cân nặng
                </span>
                <span className="text-sm font-bold">
                  {vn(b.weight.kg)} kg <WeightDelta list={weightsAsc} entry={b.weight} />
                </span>
              </div>
            )}
            {b.events.map((e) => (
              <div
                key={e.id}
                className={cx('flex items-center gap-3 rounded-2xl border px-3.5 py-3', e.type === 'pause' ? 'border-pause-line bg-pause-tint' : 'border-lime-line bg-lime-tint')}
              >
                <CreditCard size={20} className={e.type === 'pause' ? 'text-pause' : 'text-lime'} />
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm font-bold">
                    {e.type === 'edit' ? `Sửa ngày gói (${e.days} ngày)` : e.type === 'start' ? `Đăng ký gói ${e.days} ngày` : e.type === 'renew' ? `Gia hạn ${e.days} ngày` : e.days < 0 ? 'Kết thúc bảo lưu sớm' : `Bảo lưu ${e.days} ngày`}
                  </span>
                  <span className="text-xs text-mute">Hiệu lực đến {fmt(e.endAfter)}</span>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </Screen>
  )
}

function WeightDelta({ list, entry }: { list: WeightEntry[]; entry: WeightEntry }) {
  const i = list.findIndex((w) => w.id === entry.id)
  if (i <= 0) return null
  const d = Math.round((entry.kg - list[i - 1].kg) * 10) / 10
  if (d === 0) return <span className="font-semibold text-mute">±0</span>
  return <span className={cx('font-semibold', d < 0 ? 'text-lime' : 'text-warn')}>{`${d > 0 ? '+' : '−'}${vn(Math.abs(d))}`}</span>
}

function WorkoutCard({ w, onDelete }: { w: Workout; onDelete: () => void }) {
  const [open, setOpen] = useState(false)
  const t = (ms: number) => new Date(ms).toTimeString().slice(0, 5)
  const shown = open ? w.exercises : w.exercises.slice(0, 3)
  return (
    <div className="flex flex-col gap-2.5 rounded-2xl bg-card p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-base font-bold">
          {w.planName || 'Buổi tự do'}
          {w.partnerName ? <span className="text-sm font-semibold text-lime"> · tập đôi với {w.partnerName}</span> : null}
        </span>
        <span className="text-xs text-mute">
          {w.endedAt > w.startedAt ? `${t(w.startedAt)} – ${t(w.endedAt)}` : 'Không ghi giờ'}
        </span>
      </div>
      <div className="flex flex-col gap-1.5 text-sm">
        {shown.map((e, i) => {
          const done = e.sets.filter((s) => s.done)
          const top = done.reduce<(typeof done)[number] | null>((b, s) => (!b || parseFloat(s.kg.replace(',', '.')) > parseFloat(b.kg.replace(',', '.')) ? s : b), null)
          return (
            <div key={i} className="flex flex-col">
              <div className="flex justify-between gap-2">
                <span className="truncate text-soft">{e.name}</span>
                <span className="shrink-0 font-semibold">
                  {done.length} set{top && top.kg ? ` · ${top.kg} kg × ${top.reps}` : ''}
                </span>
              </div>
              {open && done.length > 0 && (
                <span className="text-xs text-mute">{done.map((s) => `${s.kg || '–'}×${s.reps || '–'}`).join(' · ')}</span>
              )}
            </div>
          )
        })}
        {!open && w.exercises.length > 3 && <span className="text-[13px] text-mute">+ {w.exercises.length - 3} bài khác</span>}
      </div>
      {w.note && <div className="rounded-[10px] bg-field px-3 py-2.5 text-[13px] text-soft">{w.note}</div>}
      <div className="flex justify-between">
        <button type="button" onClick={() => setOpen(!open)} className="py-1 text-[13px] font-semibold text-lime">
          {open ? 'Thu gọn' : 'Xem chi tiết từng set'}
        </button>
        <button type="button" aria-label="Xoá buổi tập" onClick={onDelete} className="flex size-8 items-center justify-center text-dim hover:text-warn">
          <Trash2 size={15} />
        </button>
      </div>
    </div>
  )
}

