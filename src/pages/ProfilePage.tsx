import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ChevronRight, ClipboardList, MessageCircle, Pause, Phone, Play, Plus, Salad } from 'lucide-react'
import { useUid } from '../lib/auth'
import { savePlan, useAppointments, useClient, usePlans, useWeights, useWorkouts } from '../lib/db'
import { fmt, fmtDay, fmtShort, pkgStatus, today, DOW_SHORT, weekday } from '../lib/dates'
import { nextFor } from '../lib/schedule'
import { Avatar, Bar, Card, Empty, Label, Screen, Spinner, TopBar, cx, toneOf, vn } from '../components/ui'
import Sparkline from '../components/Sparkline'

const STATUS_TEXT: Record<string, string> = {
  active: 'Đang tập',
  soon: 'Sắp hết gói',
  paused: 'Bảo lưu',
  expired: 'Hết hạn',
  upcoming: 'Sắp bắt đầu',
  none: 'Chưa có gói',
}

export default function ProfilePage() {
  const { id = '' } = useParams()
  const uid = useUid()
  const { data: c, loading } = useClient(uid, id)
  const { data: weights } = useWeights(uid, id)
  const { data: workouts } = useWorkouts(uid, id)
  const { data: appts } = useAppointments(uid)
  const { data: plans } = usePlans(uid)

  const sortedW = useMemo(() => [...weights].sort((a, b) => a.date.localeCompare(b.date)), [weights])
  const recent = useMemo(() => [...workouts].sort((a, b) => b.startedAt - a.startedAt).slice(0, 3), [workouts])
  const next = useMemo(() => nextFor(appts, id), [appts, id])
  const navigate = useNavigate()
  const [copying, setCopying] = useState(false)
  const myPlans = useMemo(() => plans.filter((p) => p.clientId === id).sort((a, b) => a.name.localeCompare(b.name, 'vi')), [plans, id])
  const templates = useMemo(() => plans.filter((p) => !p.clientId).sort((a, b) => a.name.localeCompare(b.name, 'vi')), [plans])

  async function copyTemplate(planId: string) {
    const t = templates.find((p) => p.id === planId)
    if (!t) return
    setCopying(true)
    const newId = await savePlan(uid, { clientId: id, name: t.name, items: t.items })
    navigate(`/giao-an/${newId}?hv=${id}`)
  }

  if (loading)
    return (
      <Screen>
        <Spinner />
      </Screen>
    )
  if (!c)
    return (
      <Screen>
        <TopBar back="/" title="Không tìm thấy" />
        <div className="px-5">
          <Empty>Học viên này không còn tồn tại.</Empty>
        </div>
      </Screen>
    )

  const s = pkgStatus(c)
  const tone = toneOf(s)
  const latest = sortedW[sortedW.length - 1]
  const first = sortedW[0]
  const change = latest && first ? latest.kg - first.kg : 0
  const nextPlan = next?.appt.planId ? plans.find((p) => p.id === next.appt.planId) : null
  const socialIsLink = /^https?:\/\//.test(c.social)
  const startHref = `/hoc-vien/${id}/tap${next && next.date === today() ? `?appt=${next.appt.id}` : ''}`

  return (
    <Screen>
      <TopBar
        back="/"
        title="Hồ sơ"
        right={
          <Link to={`/hoc-vien/${id}/sua`} className="flex h-11 items-center px-3 text-sm font-semibold text-lime">
            Sửa
          </Link>
        }
      />
      <div className="flex flex-col gap-3 px-5 pb-8">
        <div className="flex items-center gap-3.5">
          <Avatar name={c.name} tone={tone} size={64} />
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="text-2xl font-extrabold tracking-tight">{c.name}</h2>
            <span className="text-[13px] text-mute">
              {c.goal ? `Mục tiêu: ${c.goal} · ` : ''}
              {workouts.length} buổi đã tập
            </span>
          </div>
        </div>

        {(c.phone || c.social) && (
          <div className="flex flex-col rounded-[18px] bg-card px-3.5 py-1.5">
            {c.phone && (
              <div className={cx('flex min-h-[52px] items-center gap-3', c.social && 'border-b border-line')}>
                <Phone size={18} className="text-mute" />
                <span className="flex-1 text-[15px]">{c.phone}</span>
                <a href={`tel:${c.phone.replace(/\s/g, '')}`} className="flex h-9 items-center rounded-[10px] bg-line px-3.5 text-[13px] font-semibold">
                  Gọi
                </a>
              </div>
            )}
            {c.social && (
              <div className="flex min-h-[52px] items-center gap-3">
                <MessageCircle size={18} className="text-mute" />
                <span className="min-w-0 flex-1 truncate text-[15px]">{c.social}</span>
                {socialIsLink ? (
                  <a href={c.social} target="_blank" rel="noreferrer" className="flex h-9 items-center rounded-[10px] bg-line px-3.5 text-[13px] font-semibold">
                    Nhắn
                  </a>
                ) : (
                  <a
                    href={`https://zalo.me/${c.phone.replace(/\s/g, '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex h-9 items-center rounded-[10px] bg-line px-3.5 text-[13px] font-semibold"
                  >
                    Zalo
                  </a>
                )}
              </div>
            )}
          </div>
        )}

        <Card className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <Label>Gói tập</Label>
            <span
              className={cx(
                'rounded-full px-2.5 py-0.5 text-xs font-bold',
                tone === 'lime' && 'bg-lime text-bg',
                tone === 'warn' && 'bg-warn text-bg',
                tone === 'pause' && 'bg-pause text-bg',
                tone === 'dim' && 'bg-line text-soft',
              )}
            >
              {STATUS_TEXT[s.kind]}
            </span>
          </div>
          {c.pkg ? (
            <>
              <div className="flex items-baseline gap-2">
                <span className="text-[40px] leading-none font-extrabold tracking-tight">{Math.max(0, s.left)}</span>
                <span className="text-[15px] text-soft">/ {c.pkg.days} ngày còn lại</span>
              </div>
              <Bar value={s.progress} tone={tone} thick />
              <div className="flex justify-between text-[13px] text-mute">
                <span>Bắt đầu {fmt(c.pkg.start)}</span>
                <span>Hết hạn {fmt(c.pkg.end)}</span>
              </div>
              {s.kind === 'paused' && c.pause && (
                <span className="rounded-xl bg-pause-tint px-3 py-2 text-[13px] text-pause">
                  Bảo lưu {fmtShort(c.pause.from)} → {fmtShort(c.pause.to)}
                  {c.pause.reason ? ` · ${c.pause.reason}` : ''}
                </span>
              )}
            </>
          ) : (
            <span className="text-sm text-mute">Học viên chưa có gói tập.</span>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <Link to={`/hoc-vien/${id}/goi-tap`} className="flex h-[46px] items-center justify-center gap-1.5 rounded-xl bg-lime text-sm font-bold text-bg">
              <Plus size={16} strokeWidth={2.4} />
              {c.pkg ? 'Gia hạn' : 'Mua gói'}
            </Link>
            <Link
              to={`/hoc-vien/${id}/goi-tap?tab=pause`}
              aria-disabled={!c.pkg}
              className={cx(
                'flex h-[46px] items-center justify-center gap-1.5 rounded-xl border border-pause text-sm font-bold text-pause',
                !c.pkg && 'pointer-events-none opacity-40',
              )}
            >
              <Pause size={16} strokeWidth={2.4} />
              Bảo lưu
            </Link>
          </div>
        </Card>

        <Link to={`/hoc-vien/${id}/can-nang`} className="flex items-center gap-3.5 rounded-[18px] bg-card p-4">
          <div className="flex flex-1 flex-col gap-1">
            <Label>Cân nặng</Label>
            {latest ? (
              <>
                <span className="text-[26px] font-extrabold">
                  {vn(latest.kg)} <span className="text-sm font-medium text-mute">kg</span>
                </span>
                <span className={cx('text-[13px]', change <= 0 ? 'text-lime' : 'text-warn')}>
                  {change === 0 ? 'Chưa thay đổi' : `${change < 0 ? '−' : '+'}${vn(Math.abs(change))} kg từ lần cân đầu`}
                </span>
              </>
            ) : (
              <span className="text-sm text-mute">Chưa có số đo — chạm để ghi</span>
            )}
          </div>
          {sortedW.length > 1 && <Sparkline values={sortedW.slice(-8).map((w) => w.kg)} width={120} height={56} />}
        </Link>

        <Link to={`/hoc-vien/${id}/dinh-duong`} className="flex items-center gap-3.5 rounded-[18px] bg-card p-4">
          <Salad size={22} className="text-lime" />
          <div className="flex flex-1 flex-col gap-1">
            <Label>Dinh dưỡng</Label>
            <span className="text-sm text-soft">Chỉ tiêu calo, thực đơn, thực phẩm, bổ sung</span>
          </div>
          <ChevronRight size={20} className="text-mute" />
        </Link>

        <Card className="flex flex-col gap-3">
          <Label>Buổi tiếp theo</Label>
          {next ? (
            <div className="flex flex-col gap-0.5">
              <span className="text-[17px] font-bold">
                {next.date === today() ? 'Hôm nay' : `${DOW_SHORT[weekday(next.date)]}, ${fmtShort(next.date)}`} · {next.appt.time}
              </span>
              <span className="text-sm text-soft">
                {nextPlan ? `Giáo án: ${nextPlan.name} (${nextPlan.items.length} bài)` : 'Chưa gắn giáo án'}
              </span>
            </div>
          ) : (
            <span className="text-sm text-mute">
              Chưa có lịch.{' '}
              <Link to="/lich" className="font-semibold text-lime">
                Lên lịch
              </Link>
            </span>
          )}
          <Link to={startHref} className="flex h-12 items-center justify-center gap-2 rounded-xl bg-ink text-[15px] font-bold text-bg">
            <Play size={16} fill="currentColor" />
            Bắt đầu buổi tập
          </Link>
        </Card>

        <Card className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <Label>Giáo án của {c.name.split(' ').slice(-1)[0]}</Label>
            <Link to={`/lich?hv=${id}`} className="py-1 text-[13px] font-semibold text-lime">
              Lên lịch
            </Link>
          </div>
          {myPlans.length === 0 && <span className="text-sm text-mute">Chưa có giáo án riêng. Soạn mới hoặc chép từ mẫu bên dưới.</span>}
          {myPlans.map((p) => (
            <div key={p.id} className="flex items-center gap-2 rounded-[14px] bg-field p-2.5 pl-3.5">
              <Link to={`/giao-an/${p.id}?hv=${id}`} className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[15px] font-bold">{p.name}</span>
                <span className="truncate text-xs text-mute">
                  {p.items.length} bài · {p.items.map((i) => i.name).filter(Boolean).join(', ')}
                </span>
              </Link>
              <Link
                to={`/hoc-vien/${id}/tap?plan=${p.id}`}
                aria-label={`Tập theo ${p.name}`}
                className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-lime px-3 text-[13px] font-bold text-bg"
              >
                <Play size={14} fill="currentColor" /> Tập
              </Link>
            </div>
          ))}
          <div className="grid grid-cols-2 gap-2">
            <Link to={`/giao-an/moi?hv=${id}`} className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-lime-line text-[13px] font-bold text-lime">
              <Plus size={16} /> Soạn mới
            </Link>
            <label className="relative flex h-11 items-center justify-center gap-1.5 rounded-xl border border-line2 text-[13px] font-bold text-soft">
              <ClipboardList size={16} /> {copying ? 'Đang chép…' : 'Chép từ mẫu'}
              <select
                aria-label="Chép từ giáo án mẫu"
                value=""
                disabled={copying || templates.length === 0}
                onChange={(e) => e.target.value && copyTemplate(e.target.value)}
                className="absolute inset-0 opacity-0"
              >
                <option value="">Chọn giáo án mẫu</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </Card>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <Label>Lịch sử gần đây</Label>
            <Link to={`/hoc-vien/${id}/lich-su`} className="py-1 text-[13px] font-semibold text-lime">
              Xem tất cả
            </Link>
          </div>
          {recent.length === 0 ? (
            <span className="text-sm text-mute">Chưa có buổi tập nào.</span>
          ) : (
            recent.map((w) => {
              const sets = w.exercises.reduce((n, e) => n + e.sets.filter((x) => x.done).length, 0)
              const mins = Math.round((w.endedAt - w.startedAt) / 60000)
              const kg = weights.find((x) => x.date === w.date)
              return (
                <Link key={w.id} to={`/hoc-vien/${id}/lich-su`} className="flex items-center justify-between rounded-[14px] bg-card px-3.5 py-3">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-sm font-semibold">
                      {fmtDay(w.date)} · {w.planName || 'Buổi tự do'}
                    </span>
                    <span className="text-xs text-mute">
                      {w.exercises.length} bài · {sets} set{mins > 0 ? ` · ${mins} phút` : ''}
                    </span>
                  </div>
                  {kg && <span className="text-xs text-mute">{vn(kg.kg)} kg</span>}
                </Link>
              )
            })
          )}
        </div>
      </div>
    </Screen>
  )
}
