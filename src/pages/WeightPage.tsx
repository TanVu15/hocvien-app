import { useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Trash2 } from 'lucide-react'
import { useUid } from '../lib/auth'
import { deleteWeight, saveWeight, useClient, useWeights } from '../lib/db'
import { fmt, fmtShort, parseVN, today } from '../lib/dates'
import { Card, Label, Screen, TopBar, cx, parseNum, vn } from '../components/ui'
import type { WeightEntry } from '../lib/types'

export default function WeightPage() {
  const { id = '' } = useParams()
  const uid = useUid()
  const { data: c } = useClient(uid, id)
  const { data: weights } = useWeights(uid, id)
  const [kg, setKg] = useState('')
  const [date, setDate] = useState(fmt(today()))
  const [err, setErr] = useState('')

  const asc = useMemo(() => [...weights].sort((a, b) => a.date.localeCompare(b.date)), [weights])
  const desc = [...asc].reverse()
  const first = asc[0]
  const last = asc[asc.length - 1]
  const change = first && last ? last.kg - first.kg : 0

  async function save() {
    const v = parseNum(kg)
    const iso = parseVN(date)
    if (!v || v < 20 || v > 300) return setErr('Nhập cân nặng hợp lệ, ví dụ 68,2.')
    if (!iso) return setErr('Ngày chưa đúng, ví dụ 10/12/2026.')
    setErr('')
    await saveWeight(uid, id, iso, Math.round(v * 10) / 10)
    setKg('')
  }

  return (
    <Screen>
      <TopBar back={`/hoc-vien/${id}`} title="Cân nặng" sub={c?.name} />
      <div className="flex flex-col gap-4 px-5 pb-8 pt-2">
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Hiện tại" value={last ? vn(last.kg) : '—'} />
          <Stat label="Ban đầu" value={first ? vn(first.kg) : '—'} className="text-soft" />
          <Stat
            label="Thay đổi"
            value={asc.length > 1 ? `${change < 0 ? '−' : change > 0 ? '+' : '±'}${vn(Math.abs(change))}` : '—'}
            className={change <= 0 ? 'text-lime' : 'text-warn'}
            tint
          />
        </div>

        {asc.length > 1 && (
          <Card className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <Label>Biểu đồ</Label>
              <span className="text-xs text-mute">kg</span>
            </div>
            <Chart data={asc.slice(-12)} />
          </Card>
        )}

        <Card className="flex flex-col gap-2.5">
          <Label>Ghi cân nặng</Label>
          <div className="flex gap-2.5">
            <label className="flex h-[52px] min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-field px-3.5">
              <span className="sr-only">Cân nặng (kg)</span>
              <input
                inputMode="decimal"
                value={kg}
                onChange={(e) => setKg(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && save()}
                placeholder={last ? vn(last.kg) : '68,2'}
                className="min-w-0 flex-1 bg-transparent text-xl font-bold text-ink outline-none"
              />
              <span className="text-sm text-mute">kg</span>
            </label>
            <button type="button" onClick={save} className="h-[52px] rounded-xl bg-lime px-6 text-[15px] font-bold text-bg">
              Lưu
            </button>
          </div>
          <label className="flex items-center gap-2 text-xs text-mute">
            Ngày
            <input value={date} onChange={(e) => setDate(e.target.value)} className="h-9 w-28 rounded-lg border border-line bg-field px-2 text-sm text-ink outline-none" />
            · cân lại cùng ngày sẽ ghi đè
          </label>
          {err && <p className="text-sm text-warn">{err}</p>}
        </Card>

        <div className="flex flex-col">
          <Label className="pb-1">Nhật ký</Label>
          {desc.length === 0 && <span className="py-2 text-sm text-mute">Chưa có số đo nào.</span>}
          {desc.map((w, i) => {
            const prev = desc[i + 1]
            const d = prev ? Math.round((w.kg - prev.kg) * 10) / 10 : 0
            return (
              <div key={w.id} className="flex min-h-12 items-center justify-between border-b border-line">
                <span className="text-sm text-soft">{fmt(w.date)}</span>
                <div className="flex items-center gap-3">
                  <span className={cx('text-[13px] font-semibold', d < 0 ? 'text-lime' : d > 0 ? 'text-warn' : 'text-mute')}>
                    {prev ? (d === 0 ? '±0' : `${d > 0 ? '+' : '−'}${vn(Math.abs(d))}`) : ''}
                  </span>
                  <span className="w-16 text-right text-[15px] font-bold">{vn(w.kg)} kg</span>
                  <button
                    type="button"
                    aria-label={`Xoá số đo ngày ${fmt(w.date)}`}
                    onClick={() => confirm('Xoá số đo này?') && deleteWeight(uid, id, w.id)}
                    className="flex size-9 items-center justify-center text-dim hover:text-warn"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </Screen>
  )
}

function Stat({ label, value, className, tint }: { label: string; value: string; className?: string; tint?: boolean }) {
  return (
    <div className={cx('flex flex-col gap-0.5 rounded-[14px] p-3', tint ? 'bg-lime-tint' : 'bg-card')}>
      <span className="text-xs text-mute">{label}</span>
      <span className={cx('text-xl font-extrabold', className)}>{value}</span>
    </div>
  )
}

function Chart({ data }: { data: WeightEntry[] }) {
  const W = 318
  const H = 150
  const top = 10
  const bottom = 120
  const left = 36
  const right = W - 10
  const vals = data.map((d) => d.kg)
  const min = Math.floor(Math.min(...vals) - 0.5)
  const max = Math.ceil(Math.max(...vals) + 0.5)
  const y = (v: number) => top + ((max - v) / (max - min)) * (bottom - top)
  const x = (i: number) => left + (i * (right - left)) / Math.max(1, data.length - 1)
  const mid = (min + max) / 2
  const labelIdx = [...new Set([0, Math.floor((data.length - 1) / 2), data.length - 1])]
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Cân nặng từ ${vn(vals[0])} đến ${vn(vals[vals.length - 1])} kg`}>
      {[max, mid, min].map((v) => (
        <g key={v}>
          <line x1={left} x2={right} y1={y(v)} y2={y(v)} stroke="var(--color-line)" strokeDasharray="3 4" />
          <text x={0} y={y(v) + 4} fill="var(--color-mute)" fontSize={11}>
            {vn(v, v % 1 ? 1 : 0)}
          </text>
        </g>
      ))}
      <polyline
        points={data.map((d, i) => `${x(i)},${y(d.kg)}`).join(' ')}
        fill="none"
        stroke="var(--color-lime)"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {data.map((d, i) => (
        <circle key={d.id} cx={x(i)} cy={y(d.kg)} r={i === data.length - 1 ? 5 : 3} fill={i === data.length - 1 ? 'var(--color-lime)' : 'var(--color-card)'} stroke="var(--color-lime)" strokeWidth={2} />
      ))}
      {labelIdx.map((i) => (
        <text key={i} x={x(i)} y={H - 4} fill="var(--color-mute)" fontSize={11} textAnchor="middle">
          {fmtShort(data[i].date)}
        </text>
      ))}
    </svg>
  )
}
