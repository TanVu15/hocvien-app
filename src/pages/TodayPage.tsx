import { Link } from 'react-router-dom'
import { Play } from 'lucide-react'
import { useUid } from '../lib/auth'
import { useAppointments, useClients, usePlans, useWorkouts } from '../lib/db'
import { fmtDay, today } from '../lib/dates'
import { onDay } from '../lib/schedule'
import { Avatar, BigTitle, Empty, Label, Screen } from '../components/ui'
import { draftPartner, hasDraft } from './WorkoutPage'

export default function TodayPage() {
  const uid = useUid()
  const { data: appts } = useAppointments(uid)
  const { data: clients } = useClients(uid)
  const { data: plans } = usePlans(uid)
  const { data: workouts } = useWorkouts(uid)
  const t = today()
  const items = onDay(appts, t)
  const done = new Set(workouts.filter((w) => w.date === t).map((w) => w.clientId))
  const nameOf = (id: string) => clients.find((x) => x.id === id)?.name ?? 'Học viên đã xoá'
  // Buổi tập đôi dở: hiện một dòng cho cả 2 người
  const drafts = clients
    .filter((c) => hasDraft(c.id))
    .map((c) => ({ c, partner: draftPartner(c.id) }))
    .filter(({ c, partner }, i, all) => !partner || !all.slice(0, i).some((x) => x.c.id === partner || x.partner === c.id))
  const sorted = [...clients].sort((a, b) => a.name.localeCompare(b.name, 'vi'))

  return (
    <Screen nav>
      <BigTitle kicker={fmtDay(t)} title="Buổi tập" />
      <div className="flex flex-col gap-3 px-5 pt-5">
        {drafts.length > 0 && (
          <>
            <Label>Đang tập dở</Label>
            {drafts.map(({ c, partner }) => (
              <Link
                key={c.id}
                to={`/hoc-vien/${c.id}/tap${partner ? `?with=${partner}` : ''}`}
                className="flex items-center gap-3 rounded-[18px] border border-lime-line bg-lime-tint p-3.5"
              >
                <Avatar name={c.name} />
                <span className="flex-1 font-bold">{partner ? `${c.name} & ${nameOf(partner)}` : c.name}</span>
                <span className="text-sm font-bold text-lime">Tiếp tục</span>
              </Link>
            ))}
          </>
        )}

        <Label>Hôm nay · {items.length} buổi</Label>
        {items.length === 0 && <Empty>Hôm nay chưa có lịch. Chọn học viên bên dưới để tập buổi tự do.</Empty>}
        {items.map((a) => {
          const c = clients.find((x) => x.id === a.clientId)
          const plan = plans.find((p) => p.id === a.planId)
          const isDone = done.has(a.clientId) || (a.partnerId ? done.has(a.partnerId) : false)
          return (
            <Link
              key={a.id}
              to={`/hoc-vien/${a.clientId}/tap?appt=${a.id}`}
              className="flex items-center gap-3 rounded-[18px] bg-card p-3.5"
            >
              <span className="w-12 text-sm font-bold">{a.time}</span>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-bold">
                  {c?.name ?? 'Học viên đã xoá'}
                  {a.partnerId ? ` & ${nameOf(a.partnerId)}` : ''}
                </span>
                <span className="truncate text-[13px] text-mute">
                  {a.partnerId ? 'Tập đôi · ' : ''}
                  {plan ? `Giáo án: ${plan.name}` : 'Buổi tự do'}
                  {isDone ? ' · đã xong' : ''}
                </span>
              </div>
              <span className="flex size-11 items-center justify-center rounded-full bg-lime text-bg">
                <Play size={18} fill="currentColor" />
              </span>
            </Link>
          )
        })}

        <Label className="pt-2">Buổi tự do</Label>
        <div className="flex flex-col gap-1.5">
          {sorted.map((c) => (
            <Link key={c.id} to={`/hoc-vien/${c.id}/tap`} className="flex min-h-12 items-center justify-between rounded-[14px] bg-card px-3.5 text-[15px]">
              {c.name}
              <span className="text-[13px] font-semibold text-lime">Bắt đầu</span>
            </Link>
          ))}
        </div>
      </div>
    </Screen>
  )
}
