import { useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useUid } from '../lib/auth'
import { editPackageDates, endPauseEarly, pausePackage, renewPackage, useClient, useEvents } from '../lib/db'
import { addDays, diffDays, fmt, parseVN, pkgStatus, renewEnd, today } from '../lib/dates'
import { Area, Button, Card, Chip, Field, Label, Screen, Spinner, TopBar, cx } from '../components/ui'
import type { PkgEvent } from '../lib/types'

type Tab = 'renew' | 'pause' | 'edit'

const RENEW = [30, 60, 90, 180]
const PAUSE = [7, 14, 30]

export default function PackagePage() {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const uid = useUid()
  const { data: c, loading } = useClient(uid, id)
  const { data: events } = useEvents(uid, id)

  const initialTab = params.get('tab')
  const [tab, setTab] = useState<Tab>(initialTab === 'pause' || initialTab === 'edit' ? initialTab : 'renew')
  const [editStart, setEditStart] = useState<string | null>(null)
  const [editEnd, setEditEnd] = useState<string | null>(null)
  const [editNote, setEditNote] = useState('')
  const [renew, setRenew] = useState<number | null>(30)
  const [renewCustom, setRenewCustom] = useState('')
  const [amount, setAmount] = useState('')
  const [pause, setPause] = useState<number | null>(14)
  const [pauseCustom, setPauseCustom] = useState('')
  const [from, setFrom] = useState(fmt(today()))
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const history = useMemo(() => [...events].sort((a, b) => b.createdAt - a.createdAt), [events])

  if (loading || !c)
    return (
      <Screen>
        <TopBar back title="Gói tập" />
        <Spinner />
      </Screen>
    )

  const s = pkgStatus(c)
  const renewDays = renewCustom ? parseInt(renewCustom, 10) || 0 : renew ?? 0
  const pauseDays = pauseCustom ? parseInt(pauseCustom, 10) || 0 : pause ?? 0
  const fromISO = parseVN(from)
  const newRenewEnd = renewDays > 0 ? renewEnd(c, renewDays) : null
  const pauseTo = fromISO && pauseDays > 0 ? addDays(fromISO, pauseDays - 1) : null
  const pauseEnd = c.pkg && pauseDays > 0 ? addDays(c.pkg.end, pauseDays) : null
  const canPause = Boolean(c.pkg && s.kind !== 'expired')

  async function doRenew() {
    if (!c || renewDays <= 0) return
    setBusy(true)
    await renewPackage(uid, c, renewDays, amount.trim())
    setBusy(false)
    navigate(`/hoc-vien/${id}`)
  }

  async function doPause() {
    if (!c || !fromISO || pauseDays <= 0) return setMsg('Kiểm tra lại ngày bắt đầu bảo lưu.')
    if (c.pkg && fromISO > c.pkg.end) return setMsg('Ngày bảo lưu nằm sau ngày hết hạn gói.')
    setBusy(true)
    await pausePackage(uid, c, fromISO, pauseDays, reason.trim())
    setBusy(false)
    navigate(`/hoc-vien/${id}`)
  }

  async function doEndPause() {
    if (!c) return
    setBusy(true)
    await endPauseEarly(uid, c)
    setBusy(false)
    setMsg('Đã kết thúc bảo lưu, trả lại số ngày chưa dùng.')
  }

  // Ô sửa ngày: mặc định là ngày đang lưu, chưa gõ gì thì vẫn bám theo gói.
  const startText = editStart ?? (c.pkg ? fmt(c.pkg.start) : fmt(today()))
  const endText = editEnd ?? (c.pkg ? fmt(c.pkg.end) : '')
  const startISO = parseVN(startText)
  const endISO = parseVN(endText)
  const editDays = startISO && endISO ? diffDays(startISO, endISO) : null
  const editValid = editDays !== null && editDays > 0
  const editChanged = !c.pkg || startISO !== c.pkg.start || endISO !== c.pkg.end

  function shiftEnd(n: number) {
    const base = endISO ?? startISO ?? today()
    setEditEnd(fmt(addDays(base, n)))
  }

  async function doEdit() {
    if (!c || !startISO || !endISO) return setMsg('Ngày chưa đúng, ví dụ 13/12/2026.')
    if (endISO <= startISO) return setMsg('Ngày kết thúc phải sau ngày bắt đầu.')
    setBusy(true)
    setMsg('')
    await editPackageDates(uid, c, startISO, endISO, editNote.trim())
    setBusy(false)
    setEditStart(null)
    setEditEnd(null)
    setEditNote('')
    setMsg('Đã lưu ngày mới của gói.')
  }

  const pausedNowOrLater = c.pause && c.pause.to >= today()

  return (
    <Screen>
      <TopBar back={`/hoc-vien/${id}`} title="Gói tập" sub={c.name} />
      <div className="flex flex-col gap-4 px-5 pb-8 pt-2">
        <Card className="grid grid-cols-3 gap-2">
          <Info label="Gói hiện tại" value={c.pkg ? `${c.pkg.days} ngày` : '—'} />
          <Info label="Còn lại" value={c.pkg ? `${Math.max(0, s.left)} ngày` : '—'} className={s.kind === 'soon' || s.kind === 'expired' ? 'text-warn' : 'text-lime'} />
          <Info label="Hết hạn" value={c.pkg ? fmt(c.pkg.end).slice(0, 6) + fmt(c.pkg.end).slice(8) : '—'} />
        </Card>

        <div role="tablist" className="grid grid-cols-3 gap-1 rounded-[14px] bg-card p-1">
          {(['renew', 'pause', 'edit'] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => {
                setTab(t)
                setMsg('')
              }}
              className={cx('h-10 rounded-[10px] text-sm font-bold', tab === t ? 'bg-ink text-bg' : 'text-mute')}
            >
              {t === 'renew' ? (c.pkg ? 'Gia hạn' : 'Mua gói') : t === 'pause' ? 'Bảo lưu' : 'Sửa ngày'}
            </button>
          ))}
        </div>

        {tab === 'edit' ? (
          <div className="flex flex-col gap-3.5">
            <span className="text-[13px] text-soft">Sửa thẳng ngày bắt đầu và ngày hết hạn của gói hiện tại.</span>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Ngày bắt đầu" value={startText} onChange={(e) => setEditStart(e.target.value)} placeholder="dd/mm/yyyy" />
              <Field label="Ngày hết hạn" value={endText} onChange={(e) => setEditEnd(e.target.value)} placeholder="dd/mm/yyyy" />
            </div>
            <span className="text-[13px] text-soft">Dời ngày hết hạn</span>
            <div className="grid grid-cols-4 gap-2">
              {[-7, -1, 1, 7].map((n) => (
                <Chip key={n} on={false} onClick={() => shiftEnd(n)}>
                  {n > 0 ? `+${n}` : n} ngày
                </Chip>
              ))}
            </div>
            <div className="flex items-center justify-between rounded-xl border border-dashed border-line2 bg-bg px-3.5 py-3 text-sm">
              <span className="text-soft">Độ dài gói</span>
              <span className={cx('font-semibold', !editValid && 'text-warn')}>
                {editDays === null ? 'Ngày chưa đúng' : editValid ? `${editDays} ngày` : 'Hết hạn phải sau ngày bắt đầu'}
              </span>
            </div>
            <Area label="Ghi chú (không bắt buộc)" value={editNote} onChange={(e) => setEditNote(e.target.value)} placeholder="Ví dụ: tặng thêm 5 ngày, nhập sai ngày" />
            <Preview tone="lime" note="Ngày hết hạn sau khi sửa" before={c.pkg?.end ?? null} after={editValid ? endISO : null} />
            <Button onClick={doEdit} disabled={busy || !editValid || !editChanged}>
              Lưu ngày mới
            </Button>
          </div>
        ) : tab === 'renew' ? (
          <div className="flex flex-col gap-3.5">
            <span className="text-[13px] text-soft">Thêm bao nhiêu ngày?</span>
            <div className="grid grid-cols-4 gap-2">
              {RENEW.map((n) => (
                <Chip
                  key={n}
                  on={!renewCustom && renew === n}
                  onClick={() => {
                    setRenew(n)
                    setRenewCustom('')
                  }}
                >
                  +{n}
                </Chip>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Tự nhập số ngày" inputMode="numeric" value={renewCustom} onChange={(e) => setRenewCustom(e.target.value.replace(/\D/g, ''))} placeholder="Ví dụ: 45" />
              <Field label="Đã thu" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Số tiền" />
            </div>
            <Preview
              tone="lime"
              note={c.pkg && c.pkg.end >= today() ? 'Cộng nối tiếp vào ngày hết hạn cũ' : 'Gói mới tính từ hôm nay'}
              before={c.pkg?.end ?? null}
              after={newRenewEnd}
            />
            <Button onClick={doRenew} disabled={busy || renewDays <= 0}>
              Xác nhận {c.pkg ? 'gia hạn' : 'mua gói'}
            </Button>
          </div>
        ) : !canPause ? (
          <p className="rounded-xl bg-card p-4 text-sm text-mute">Cần có gói tập còn hạn mới bảo lưu được.</p>
        ) : (
          <div className="flex flex-col gap-3.5">
            {pausedNowOrLater && c.pause && (
              <div className="flex flex-col gap-2 rounded-[14px] border border-pause-line bg-pause-tint p-3.5">
                <span className="text-sm text-pause">
                  Đang bảo lưu {fmt(c.pause.from)} → {fmt(c.pause.to)}
                </span>
                <Button tone="ghost" className="h-11 text-sm" onClick={doEndPause} disabled={busy}>
                  Học viên quay lại tập sớm
                </Button>
              </div>
            )}
            <span className="text-[13px] text-soft">Tạm dừng bao lâu?</span>
            <div className="grid grid-cols-3 gap-2">
              {PAUSE.map((n) => (
                <Chip
                  key={n}
                  tone="pause"
                  on={!pauseCustom && pause === n}
                  onClick={() => {
                    setPause(n)
                    setPauseCustom('')
                  }}
                >
                  {n} ngày
                </Chip>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Tự nhập số ngày" inputMode="numeric" value={pauseCustom} onChange={(e) => setPauseCustom(e.target.value.replace(/\D/g, ''))} placeholder="Ví dụ: 10" />
              <Field label="Từ ngày" value={from} onChange={(e) => setFrom(e.target.value)} placeholder="dd/mm/yyyy" />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-dashed border-line2 bg-bg px-3.5 py-3 text-sm">
              <span className="text-soft">Đến hết ngày</span>
              <span className="font-semibold">{pauseTo ? fmt(pauseTo) : '—'}</span>
            </div>
            <Area label="Lý do" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ví dụ: đi công tác, chấn thương nhẹ" />
            <Preview tone="pause" note="Số ngày bảo lưu được cộng lùi hạn" before={c.pkg?.end ?? null} after={pauseEnd} />
            <Button tone="pause" onClick={doPause} disabled={busy || pauseDays <= 0}>
              Xác nhận bảo lưu
            </Button>
          </div>
        )}
        {msg && <p className={cx('text-sm', msg.startsWith('Đã') ? 'text-lime' : 'text-warn')}>{msg}</p>}

        <div className="mt-1 flex flex-col">
          <Label className="pb-1">Lịch sử gói</Label>
          {history.length === 0 && <span className="py-2 text-sm text-mute">Chưa có thay đổi nào.</span>}
          {history.map((e) => (
            <EventRow key={e.id} e={e} />
          ))}
        </div>
      </div>
    </Screen>
  )
}

function Info({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-mute">{label}</span>
      <span className={cx('text-[17px] font-bold', className)}>{value}</span>
    </div>
  )
}

function Preview({ tone, note, before, after }: { tone: 'lime' | 'pause'; note: string; before: string | null; after: string | null }) {
  return (
    <div className={cx('flex flex-col gap-1.5 rounded-[14px] border p-3.5', tone === 'lime' ? 'border-lime-line bg-lime-tint' : 'border-pause-line bg-pause-tint')}>
      <span className="text-[13px] text-soft">{note}</span>
      <div className="flex items-center gap-2.5 text-[15px]">
        {before && <span className="text-mute line-through">{fmt(before)}</span>}
        {before && <ArrowRight size={16} className="text-mute" />}
        <span className={cx('text-lg font-extrabold', tone === 'lime' ? 'text-lime' : 'text-pause')}>{after ? fmt(after) : '—'}</span>
      </div>
    </div>
  )
}

function EventRow({ e }: { e: PkgEvent }) {
  const title =
    e.type === 'edit'
      ? `Sửa ngày gói (${e.days} ngày)`
      : e.type === 'start'
      ? `Đăng ký gói ${e.days} ngày`
      : e.type === 'renew'
        ? `Gia hạn thêm ${e.days} ngày`
        : e.days < 0
          ? `Kết thúc bảo lưu sớm (trả ${-e.days} ngày)`
          : `Bảo lưu ${e.days} ngày`
  const dot = e.type === 'pause' ? 'bg-pause' : 'bg-lime'
  return (
    <div className="flex items-start gap-3 border-b border-line py-2.5 last:border-0">
      <span className={cx('mt-1.5 size-2 shrink-0 rounded-full', dot)} />
      <div className="flex flex-1 flex-col gap-0.5">
        <span className="text-sm font-semibold">{title}</span>
        <span className="text-xs text-mute">
          {fmt(e.at)}
          {e.from && e.to ? ` · ${e.type === 'edit' ? '' : 'nghỉ '}${fmt(e.from)} → ${fmt(e.to)}` : ''} · hạn mới {fmt(e.endAfter)}
          {e.amount ? ` · ${e.amount}` : ''}
          {e.note ? ` · ${e.note}` : ''}
        </span>
      </div>
    </div>
  )
}
