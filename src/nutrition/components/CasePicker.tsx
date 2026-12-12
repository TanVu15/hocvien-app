import { Sparkles } from 'lucide-react'
import { casesForSex, type CaseMatch } from '@/lib/specialCase'
import type { AdviceSex } from '@/types'

/**
 * Chọn trường hợp đặc thù cho học viên.
 *
 * App chỉ GỢI Ý (khớp số đo/từ khoá với ngưỡng đã công bố) và luôn nói rõ vì
 * sao khớp; PT là người chốt. Nhiều ca chỉ lộ ra khi hỏi chuyện — sau sinh,
 * PCOS, bệnh nền — nên danh sách chọn tay luôn có mặt đầy đủ.
 */
export function CasePicker({
  sex,
  matches,
  value,
  onChange,
  label = 'Trường hợp đặc thù',
}: {
  sex: AdviceSex | undefined
  matches: CaseMatch[]
  value: string
  onChange: (id: string) => void
  label?: string
}) {
  const options = casesForSex(sex)
  const suggested = matches.filter((m) => m.profile.id !== value)

  return (
    <div className="space-y-2">
      <label className="label-caps text-[0.6875rem] text-on-surface-variant">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="field px-3 py-2 text-sm"
      >
        <option value="">— Không áp ca đặc thù —</option>
        {options.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>

      {suggested.length > 0 && (
        <div className="space-y-1.5">
          <p className="label-caps flex items-center gap-1.5 text-[0.6875rem] text-primary">
            <Sparkles size={12} /> Hồ sơ khớp với
          </p>
          <div className="flex flex-wrap gap-1.5">
            {suggested.map((m) => (
              <button
                key={m.profile.id}
                onClick={() => onChange(m.profile.id)}
                className="rounded-lg border border-primary-container/50 bg-surface-container px-2.5 py-1.5 text-left transition-colors hover:bg-primary-container/15"
              >
                <span className="label-caps block text-[0.6875rem] text-primary">
                  {m.profile.shortName}
                </span>
                <span className="block text-[0.6875rem] text-on-surface-variant/70">
                  {m.reasons.join(' · ')}
                </span>
              </button>
            ))}
          </div>
          <p className="text-[0.6875rem] text-on-surface-variant/60">
            Gợi ý từ số đo & ghi chú hồ sơ — PT xác nhận trước khi áp.
          </p>
        </div>
      )}
    </div>
  )
}
