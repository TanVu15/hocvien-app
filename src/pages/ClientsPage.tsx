import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { DownloadCloud, Plus, Search, UserRound } from 'lucide-react'
import { useUid } from '../lib/auth'
import { useAppointments, useClients } from '../lib/db'
import { fmtDay, fmtShort, pkgStatus, today } from '../lib/dates'
import { nextFor, nextLabel } from '../lib/schedule'
import { Avatar, Bar, BigTitle, Empty, Pill, Screen, Spinner, cx, toneOf } from '../components/ui'
import type { Client } from '../lib/types'
import { importFromPtsp, importTrainingFromPtsp, isPtspAccount } from '../lib/importPtsp'

type Filter = 'all' | 'active' | 'soon' | 'pause'

function pkgLine(c: Client): string {
  const s = pkgStatus(c)
  if (!c.pkg) return 'Chưa có gói tập'
  const base = `Gói ${c.pkg.days} ngày`
  switch (s.kind) {
    case 'paused':
      return `${base} · tạm dừng đến ${fmtShort(c.pause!.to)}`
    case 'expired':
      return `${base} · đã hết hạn ${fmtShort(c.pkg.end)}`
    case 'soon':
      return `${base} · hết hạn ${fmtShort(c.pkg.end)}`
    case 'upcoming':
      return `${base} · bắt đầu ${fmtShort(c.pkg.start)}`
    default:
      return `${base} · còn ${s.left} ngày`
  }
}

export default function ClientsPage() {
  const uid = useUid()
  const { data: clients, loading } = useClients(uid)
  const { data: appts } = useAppointments(uid)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [importing, setImporting] = useState(false)
  const [importMsg, setImportMsg] = useState<string | null>(null)

  async function runImport() {
    if (!window.confirm('Chép học viên, giáo án và lịch sử buổi tập từ app PTSp cũ sang đây? Dữ liệu bên PTSp giữ nguyên, phần đã có ở đây sẽ được bỏ qua.')) return
    setImporting(true)
    setImportMsg(null)
    try {
      const r = await importFromPtsp(uid)
      const t = await importTrainingFromPtsp(uid)
      setImportMsg(
        (r.found === 0
          ? 'Tài khoản này không có học viên nào bên PTSp.'
          : `Đã chép ${r.copied.length} học viên` +
            (r.skipped.length ? `, bỏ qua ${r.skipped.length} người đã có sẵn` : '') +
            (r.copied.length ? `: ${r.copied.join(', ')}.` : '.')) +
          ` Giáo án: chép ${t.plans}${t.skippedPlans ? `, bỏ qua ${t.skippedPlans} đã có` : ''}.` +
          ` Buổi tập cũ: chép ${t.workouts}${t.skippedWorkouts ? `, bỏ qua ${t.skippedWorkouts} đã có` : ''}.`,
      )
    } catch (e) {
      setImportMsg(`Không chép được: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setImporting(false)
    }
  }

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase()
    return clients
      .map((c) => ({ c, s: pkgStatus(c), next: nextFor(appts, c.id) }))
      .filter(({ c }) => !term || c.name.toLowerCase().includes(term) || c.phone.replace(/\s/g, '').includes(term.replace(/\s/g, '')))
      .filter(({ s }) => {
        if (filter === 'active') return s.kind === 'active' || s.kind === 'soon'
        if (filter === 'soon') return s.kind === 'soon' || s.kind === 'expired'
        if (filter === 'pause') return s.kind === 'paused'
        return true
      })
      .sort((a, b) => {
        // Có lịch hôm nay lên đầu, rồi sắp hết gói, rồi theo tên
        const ka = a.next?.date === today() ? 0 : a.s.kind === 'soon' || a.s.kind === 'expired' ? 1 : 2
        const kb = b.next?.date === today() ? 0 : b.s.kind === 'soon' || b.s.kind === 'expired' ? 1 : 2
        return ka - kb || a.c.name.localeCompare(b.c.name, 'vi')
      })
  }, [clients, appts, q, filter])

  const counts = useMemo(() => {
    const st = clients.map((c) => pkgStatus(c).kind)
    return {
      active: st.filter((k) => k === 'active' || k === 'soon').length,
      soon: st.filter((k) => k === 'soon' || k === 'expired').length,
      pause: st.filter((k) => k === 'paused').length,
    }
  }, [clients])

  return (
    <Screen nav>
      <BigTitle
        kicker={fmtDay(today())}
        title="Học viên"
        right={
          <div className="flex gap-2">
            {isPtspAccount(uid) && (
              <button
                type="button"
                aria-label="Chép học viên từ PTSp"
                title="Chép học viên từ PTSp"
                disabled={importing}
                onClick={runImport}
                className={cx('flex size-12 items-center justify-center rounded-2xl text-mute hover:bg-card', importing && 'animate-pulse')}
              >
                <DownloadCloud size={20} />
              </button>
            )}
            <Link to="/tai-khoan" aria-label="Tài khoản" className="flex size-12 items-center justify-center rounded-2xl text-mute hover:bg-card">
              <UserRound size={20} />
            </Link>
            <Link to="/hoc-vien/moi" aria-label="Thêm học viên" className="flex size-12 items-center justify-center rounded-2xl bg-lime text-bg">
              <Plus size={22} strokeWidth={2.4} />
            </Link>
          </div>
        }
      />

      <div className="flex flex-col gap-4 px-5 pt-4">
        {importMsg && (
          <button type="button" onClick={() => setImportMsg(null)} className="rounded-[14px] border border-line bg-card px-3.5 py-3 text-left text-[13px] text-soft">
            {importMsg}
          </button>
        )}
        <div className="grid grid-cols-3 gap-2">
          <Stat n={counts.active} label="Đang tập" />
          <Stat n={counts.soon} label="Sắp / đã hết gói" tone="text-warn" />
          <Stat n={counts.pause} label="Bảo lưu" tone="text-pause" />
        </div>

        <label className="flex h-12 items-center gap-2.5 rounded-[14px] border border-line bg-card px-3.5">
          <Search size={18} className="text-mute" />
          <span className="sr-only">Tìm học viên</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm theo tên hoặc số điện thoại"
            className="min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none"
          />
        </label>

        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          <Pill on={filter === 'all'} onClick={() => setFilter('all')}>Tất cả</Pill>
          <Pill on={filter === 'active'} onClick={() => setFilter('active')}>Đang tập</Pill>
          <Pill on={filter === 'soon'} onClick={() => setFilter('soon')}>Sắp hết</Pill>
          <Pill on={filter === 'pause'} onClick={() => setFilter('pause')}>Bảo lưu</Pill>
        </div>
      </div>

      <div className="flex flex-col gap-2 px-5 pt-3">
        {loading ? (
          <Spinner />
        ) : clients.length === 0 ? (
          <Empty
            action={
              <div className="flex flex-col items-center gap-2">
                <Link to="/hoc-vien/moi" className="rounded-xl bg-lime px-4 py-3 text-sm font-bold text-bg">
                  Thêm học viên đầu tiên
                </Link>
                {isPtspAccount(uid) && (
                  <button type="button" disabled={importing} onClick={runImport} className="rounded-xl border border-line px-4 py-3 text-sm font-bold text-ink">
                    {importing ? 'Đang chép…' : 'Chép học viên từ app PTSp cũ'}
                  </button>
                )}
              </div>
            }
          >
            Chưa có học viên nào.
          </Empty>
        ) : rows.length === 0 ? (
          <Empty>Không có học viên khớp bộ lọc.</Empty>
        ) : (
          rows.map(({ c, s, next }) => {
            const tone = toneOf(s)
            return (
              <Link key={c.id} to={`/hoc-vien/${c.id}`} className="flex items-center gap-3 rounded-[18px] bg-card p-3.5">
                <Avatar name={c.name} tone={tone} />
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-base font-bold">{c.name}</span>
                    <Badge s={s.kind} left={s.left} nextText={next ? nextLabel(next) : null} today={next?.date === today()} />
                  </div>
                  <span className="truncate text-[13px] text-mute">{pkgLine(c)}</span>
                  {c.pkg && <Bar value={s.progress} tone={tone} />}
                </div>
              </Link>
            )
          })
        )}
      </div>
    </Screen>
  )
}

function Stat({ n, label, tone }: { n: number; label: string; tone?: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-[14px] bg-card p-3">
      <span className={cx('text-[22px] font-extrabold', tone)}>{n}</span>
      <span className="text-xs text-mute">{label}</span>
    </div>
  )
}

function Badge({ s, left, nextText, today: isToday }: { s: string; left: number; nextText: string | null; today: boolean }) {
  const base = 'shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap'
  if (s === 'paused') return <span className={cx(base, 'border border-pause text-pause')}>Bảo lưu</span>
  if (s === 'expired') return <span className={cx(base, 'border border-warn text-warn')}>Hết hạn</span>
  if (isToday && nextText) return <span className={cx(base, 'bg-lime text-bg')}>{nextText}</span>
  if (s === 'soon') return <span className={cx(base, 'border border-warn text-warn')}>Còn {left} ngày</span>
  if (nextText) return <span className={cx(base, 'border border-line2 text-mute')}>{nextText}</span>
  return null
}
