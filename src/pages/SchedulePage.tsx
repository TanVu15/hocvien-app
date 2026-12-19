import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useUid } from '../lib/auth'
import { addAppointment, deleteAppointment, updateAppointment, useAppointments, useClients, usePlans, useWorkouts } from '../lib/db'
import { addDays, DOW_LONG, DOW_SHORT, fmt, fmtShort, parseVN, pkgStatus, startOfWeek, today, weekday } from '../lib/dates'
import { onDay, repeatLabel } from '../lib/schedule'
import { plansFor } from '../lib/plans'
import PlanPicker from '../components/PlanPicker'
import { BigTitle, Button, Chip, Empty, Field, Label, Screen, Sheet, cx } from '../components/ui'
import type { Appointment } from '../lib/types'

export default function SchedulePage() {
  const uid = useUid()
  const navigate = useNavigate()
  const { data: appts } = useAppointments(uid)
  const { data: clients } = useClients(uid)
  const { data: plans } = usePlans(uid)
  const { data: workouts } = useWorkouts(uid)

  const [params] = useSearchParams()
  // Mở từ hồ sơ học viên (?hv=): mở luôn bảng lên lịch cho người đó
  const fromClient = params.get('hv')
  const [day, setDay] = useState(today())
  const [open, setOpen] = useState(Boolean(fromClient))
  const [picked, setPicked] = useState<Appointment | null>(null)
  const [choosing, setChoosing] = useState(false)

  const week = useMemo(() => {
    const s = startOfWeek(day)
    return Array.from({ length: 7 }, (_, i) => addDays(s, i))
  }, [day])

  const items = onDay(appts, day)
  const doneKey = new Set(workouts.map((w) => `${w.clientId}|${w.date}`))
  const nameOf = (id: string) => clients.find((c) => c.id === id)?.name ?? 'Học viên đã xoá'
  const namesOf = (a: Appointment) => (a.partnerId ? `${nameOf(a.clientId)} & ${nameOf(a.partnerId)}` : nameOf(a.clientId))
  const planOf = (id: string | null) => (id ? plans.find((p) => p.id === id) : undefined)
  const [y, m] = day.split('-')

  return (
    <Screen nav>
      <BigTitle
        kicker={`Tháng ${Number(m)}/${y}`}
        title="Lịch tập"
        right={
          <button type="button" aria-label="Thêm lịch tập" onClick={() => setOpen(true)} className="flex size-12 items-center justify-center rounded-2xl bg-lime text-bg">
            <Plus size={22} strokeWidth={2.4} />
          </button>
        }
      />

      <div className="flex items-center gap-1 px-3 pt-4">
        <button type="button" aria-label="Tuần trước" onClick={() => setDay(addDays(day, -7))} className="flex size-11 shrink-0 items-center justify-center text-mute">
          <ChevronLeft size={20} />
        </button>
        <div className="grid flex-1 grid-cols-7 gap-1.5">
          {week.map((d) => {
            const on = d === day
            const busy = onDay(appts, d).length > 0
            return (
              <button
                key={d}
                type="button"
                onClick={() => setDay(d)}
                className={cx('flex h-16 flex-col items-center justify-center gap-0.5 rounded-[14px]', on ? 'bg-lime text-bg' : 'bg-card', d === today() && !on && 'ring-1 ring-lime')}
              >
                <span className="text-[11px] opacity-80">{DOW_SHORT[weekday(d)]}</span>
                <span className="text-[17px] font-bold">{Number(d.slice(8))}</span>
                <span className={cx('size-[5px] rounded-full', busy ? (on ? 'bg-bg' : 'bg-lime') : 'bg-transparent')} />
              </button>
            )
          })}
        </div>
        <button type="button" aria-label="Tuần sau" onClick={() => setDay(addDays(day, 7))} className="flex size-11 shrink-0 items-center justify-center text-mute">
          <ChevronRight size={20} />
        </button>
      </div>

      <div className="flex flex-col gap-2.5 px-5 pt-5">
        <Label>
          {DOW_LONG[weekday(day)]}, {fmtShort(day)} · {items.length} buổi
        </Label>
        {items.length === 0 && <Empty>Ngày này chưa có buổi tập.</Empty>}
        {items.map((a) => {
          const c = clients.find((x) => x.id === a.clientId)
          const done = doneKey.has(`${a.clientId}|${day}`) || (a.partnerId ? doneKey.has(`${a.partnerId}|${day}`) : false)
          const s = c ? pkgStatus(c, day) : null
          const warn = s && (s.kind === 'soon' || s.kind === 'expired')
          const plan = planOf(a.planId)
          return (
            <div key={a.id} className="flex gap-3">
              <span className="w-12 pt-3.5 text-sm font-bold">{a.time}</span>
              <button
                type="button"
                onClick={() => {
                  setPicked(a)
                  setChoosing(false)
                }}
                className={cx(
                  'flex flex-1 flex-col gap-0.5 rounded-[14px] border-t-[3px] px-3.5 py-3 text-left',
                  done ? 'border-dim bg-card' : day === today() ? 'border-lime bg-lime-tint' : warn ? 'border-warn bg-card' : 'border-line2 bg-card',
                )}
              >
                <span className={cx('text-[15px] font-bold', done && 'text-soft')}>
                  {namesOf(a)}
                  {a.partnerId && <span className="ml-1.5 rounded-full border border-lime-line px-1.5 py-0.5 text-[11px] font-bold text-lime">Tập đôi</span>}
                </span>
                <span className="text-[13px] text-mute">
                  {plan ? `Giáo án: ${plan.name}` : 'Chưa gắn giáo án'}
                  {done ? ' · đã xong' : ''}
                  {!done && warn && s ? (s.kind === 'expired' ? ' · gói đã hết hạn' : ` · gói còn ${s.left} ngày`) : ''}
                  {!done && !warn && a.repeat.length ? ` · ${repeatLabel(a)}` : ''}
                </span>
              </button>
            </div>
          )
        })}
      </div>

      <ScheduleSheet
        key={open ? 'open' : 'closed'}
        open={open}
        onClose={() => setOpen(false)}
        defaultDate={day}
        defaultClient={fromClient}
        onSaved={() => setOpen(false)}
      />

      <Sheet open={Boolean(picked)} onClose={() => setPicked(null)} title={picked ? namesOf(picked) : ''}>
        {picked && (
          <>
            <span className="text-sm text-soft">
              {DOW_LONG[weekday(day)]}, {fmt(day)} · {picked.time}
              {picked.repeat.length ? ` · ${repeatLabel(picked)}` : ''}
            </span>
            <Button onClick={() => navigate(`/hoc-vien/${picked.clientId}/tap?appt=${picked.id}`)}>Bắt đầu buổi tập</Button>
            <button
              type="button"
              aria-expanded={choosing}
              onClick={() => setChoosing((v) => !v)}
              className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-line2 px-3.5 py-2 text-left text-sm"
            >
              <span className="min-w-0 truncate">
                Giáo án: <b>{planOf(picked.planId)?.name ?? 'chưa gắn'}</b>
              </span>
              <span className="shrink-0 font-bold text-lime">{choosing ? 'Đóng' : 'Đổi'}</span>
            </button>
            {choosing && (
              <PlanPicker
                plans={plansFor(plans, picked.partnerId ? [picked.clientId, picked.partnerId] : [picked.clientId])}
                value={picked.planId}
                noneLabel="Không dùng giáo án"
                onPick={(p) => {
                  const planId = p?.id ?? null
                  setPicked({ ...picked, planId })
                  setChoosing(false)
                  void updateAppointment(uid, picked.id, { planId })
                }}
              />
            )}
            <Link to={`/hoc-vien/${picked.clientId}`} className="flex h-12 items-center justify-center rounded-xl border border-line2 text-sm font-bold">
              Xem hồ sơ
            </Link>
            {picked.repeat.length > 0 && (
              <Button
                tone="ghost"
                className="h-12 text-sm"
                onClick={async () => {
                  await updateAppointment(uid, picked.id, { skip: [...(picked.skip ?? []), day] })
                  setPicked(null)
                }}
              >
                Huỷ riêng buổi ngày {fmtShort(day)}
              </Button>
            )}
            <Button
              tone="danger"
              className="h-12 text-sm"
              onClick={async () => {
                if (!confirm(picked.repeat.length ? 'Xoá cả lịch lặp này?' : 'Xoá buổi này?')) return
                await deleteAppointment(uid, picked.id)
                setPicked(null)
              }}
            >
              {picked.repeat.length ? 'Xoá cả lịch lặp' : 'Xoá buổi này'}
            </Button>
          </>
        )}
      </Sheet>
    </Screen>
  )
}

function ScheduleSheet({
  open,
  onClose,
  defaultDate,
  defaultClient,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  defaultDate: string
  defaultClient: string | null
  onSaved: () => void
}) {
  const uid = useUid()
  const { data: clients } = useClients(uid)
  const { data: plans } = usePlans(uid)
  const sortedClients = [...clients].sort((a, b) => a.name.localeCompare(b.name, 'vi'))
  const [clientId, setClientId] = useState(defaultClient ?? '')
  const [date, setDate] = useState(fmt(defaultDate))
  const [time, setTime] = useState('17:30')
  const [planId, setPlanId] = useState<string | null>(null)
  const [repeat, setRepeat] = useState<number[]>([])
  const [duo, setDuo] = useState(false)
  const [partnerId, setPartnerId] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const cid = clientId || sortedClients[0]?.id || ''
  const partners = sortedClients.filter((c) => c.id !== cid)
  const pid = duo ? (partnerId && partnerId !== cid ? partnerId : partners[0]?.id ?? '') : ''
  // Chỉ giáo án của học viên này (và người tập cùng), rồi mẫu chung
  const sortedPlans = plansFor(plans, pid ? [cid, pid] : [cid])
  // Đổi học viên thì giáo án riêng của người trước không còn được chọn
  const plan = sortedPlans.find((p) => p.id === planId)

  async function save() {
    const iso = parseVN(date)
    if (!cid) return setErr('Chưa có học viên nào.')
    if (duo && !pid) return setErr('Cần ít nhất 2 học viên để xếp buổi tập đôi.')
    if (!iso) return setErr('Ngày chưa đúng, ví dụ 11/12/2026.')
    if (!/^\d{1,2}:\d{2}$/.test(time)) return setErr('Giờ chưa đúng, ví dụ 06:00.')
    setBusy(true)
    await addAppointment(uid, { clientId: cid, planId: plan?.id ?? null, date: iso, time: time.padStart(5, '0'), repeat: [...repeat].sort(), partnerId: pid || null })
    setBusy(false)
    onSaved()
  }

  return (
    <Sheet open={open} onClose={onClose} title="Lên lịch tập">
      <label className="flex flex-col gap-1.5 text-[13px] text-soft">
        Học viên
        <select value={cid} onChange={(e) => setClientId(e.target.value)} className="h-12 rounded-xl border border-line bg-field px-3 text-[15px] text-ink">
          {sortedClients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2">
        <Chip on={!duo} onClick={() => setDuo(false)}>
          Tập 1 kèm 1
        </Chip>
        <Chip on={duo} onClick={() => setDuo(true)}>
          Tập đôi (2 người)
        </Chip>
      </div>
      {duo && (
        <label className="flex flex-col gap-1.5 text-[13px] text-soft">
          Người tập cùng
          <select value={pid} onChange={(e) => setPartnerId(e.target.value)} className="h-12 rounded-xl border border-line bg-field px-3 text-[15px] text-ink">
            {partners.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="grid grid-cols-2 gap-2.5">
        <Field label="Ngày" value={date} onChange={(e) => setDate(e.target.value)} placeholder="dd/mm/yyyy" inputClass="bg-field" />
        <Field label="Giờ" type="time" value={time} onChange={(e) => setTime(e.target.value)} inputClass="bg-field" />
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[13px] text-soft">Giáo án soạn sẵn</span>
          <Link to={plan ? `/giao-an/${plan.id}` : '/giao-an'} className="py-1 text-[13px] font-bold text-lime">
            {plan ? 'Sửa giáo án' : 'Soạn giáo án'}
          </Link>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setPlanId(null)}
            className={cx('min-h-10 rounded-full border px-3 text-[13px] font-bold', !plan ? 'border-lime bg-lime text-bg' : 'border-line2 bg-card text-soft')}
          >
            Không dùng
          </button>
          {sortedPlans.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPlanId(p.id)}
              className={cx('min-h-10 max-w-full rounded-full border px-3 text-left text-[13px] font-bold', planId === p.id ? 'border-lime bg-lime text-bg' : 'border-line2 bg-card text-soft')}
            >
              {p.name}
              {!p.clientId && <span className="font-medium opacity-70"> · mẫu</span>}
            </button>
          ))}
        </div>
        {plan && (
          <div className="flex flex-col gap-1 rounded-xl bg-field px-3 py-2.5">
            {plan.items.slice(0, 3).map((it, i) => (
              <div key={i} className="flex justify-between gap-2 text-[13px]">
                <span className="truncate font-semibold">{it.name || 'Bài chưa đặt tên'}</span>
                <span className="shrink-0 text-mute">
                  {it.sets} × {it.reps}
                  {it.kg ? ` · ${it.kg} kg` : ''}
                </span>
              </div>
            ))}
            <span className="text-xs text-mute">
              {plan.items.length > 3 ? `+${plan.items.length - 3} bài nữa · ` : ''}đổi bài thoải mái lúc tập
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] text-soft">Lặp lại hằng tuần</span>
        <div className="grid grid-cols-7 gap-1.5">
          {DOW_SHORT.map((label, i) => {
            const on = repeat.includes(i)
            return (
              <button
                key={label}
                type="button"
                aria-pressed={on}
                onClick={() => setRepeat(on ? repeat.filter((x) => x !== i) : [...repeat, i])}
                className={cx('h-11 rounded-xl border text-[13px] font-bold', on ? 'border-lime bg-lime text-bg' : 'border-line bg-field text-soft')}
              >
                {label}
              </button>
            )
          })}
        </div>
      </div>
      {err && <p className="text-sm text-warn">{err}</p>}
      <Button onClick={save} disabled={busy}>
        Lưu lịch
      </Button>
    </Sheet>
  )
}
