import { Check } from 'lucide-react'
import { cx } from './ui'
import type { Plan } from '../lib/types'

/**
 * Danh sách chọn giáo án, dùng nút bấm thường thay cho <select> của hệ thống:
 * thấy hết các giáo án, chạm là chọn, không phụ thuộc bảng chọn của iPhone.
 */
export default function PlanPicker({
  plans,
  value,
  onPick,
  noneLabel,
}: {
  plans: Plan[]
  value: string | null
  onPick: (plan: Plan | null) => void
  noneLabel: string
}) {
  const sorted = [...plans].sort((a, b) => a.name.localeCompare(b.name, 'vi'))
  const row = (key: string, on: boolean, name: string, sub: string | null, plan: Plan | null) => (
    <button
      key={key}
      type="button"
      aria-pressed={on}
      onClick={() => onPick(plan)}
      className={cx('flex min-h-12 shrink-0 items-center gap-3 rounded-xl border px-3.5 py-2 text-left', on ? 'border-lime bg-lime-tint' : 'border-line bg-field')}
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cx('text-[15px] font-bold', on && 'text-lime')}>{name}</span>
        {sub && <span className="truncate text-xs text-mute">{sub}</span>}
      </span>
      {on && <Check size={18} className="shrink-0 text-lime" />}
    </button>
  )
  return (
    <div className="flex flex-col gap-1.5">
      {row('none', !sorted.some((p) => p.id === value), noneLabel, null, null)}
      {sorted.map((p) =>
        row(
          p.id,
          p.id === value,
          p.name || 'Giáo án chưa đặt tên',
          `${p.items.length} bài · ${p.items.map((i) => i.name).filter(Boolean).join(', ')}`,
          p,
        ),
      )}
    </div>
  )
}
