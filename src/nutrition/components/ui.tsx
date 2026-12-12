import { useId, useState, type ReactNode } from 'react'
import { ChevronDown, type LucideIcon } from 'lucide-react'

/**
 * Primitive giao diện dùng chung.
 *
 * Vấn đề đang giải: trước đây mọi khối đều là `card space-y-3 p-5` + một dòng
 * `label-caps` tự viết, nên màn hình nào cũng là một chồng thẻ CÙNG trọng số —
 * số liệu PT cần đọc ngay trông y hệt đoạn kiến thức đọc một lần rồi thôi.
 *
 * Quy ước tông màu (`tone`) — mỗi màn hình chỉ nên có MỘT khối `accent`:
 *   default  → nội dung thường
 *   accent   → thứ PT phải để ý ngay (ca đặc thù đang áp, trợ lý)
 *   warning  → cảnh báo cần xử lý (năng lượng thấp, bài bị loại)
 *   danger   → giới hạn an toàn (chuyển bác sĩ, chống chỉ định)
 */
export type Tone = 'default' | 'accent' | 'warning' | 'danger'

const toneCard: Record<Tone, string> = {
  default: '',
  accent: 'border-primary-container/45',
  warning: 'border-status-warning/45 bg-status-warning/8',
  danger: 'border-error/40 bg-error-container/12',
}

const toneLabel: Record<Tone, string> = {
  default: 'text-on-surface-variant',
  accent: 'text-primary',
  warning: 'text-status-warning',
  danger: 'text-error',
}

function Header({
  icon: Icon,
  title,
  tone,
  right,
}: {
  icon?: LucideIcon
  title: ReactNode
  tone: Tone
  right?: ReactNode
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <p className={`label-caps flex items-center gap-2 text-[0.6875rem] ${toneLabel[tone]}`}>
        {Icon && <Icon size={13} className="shrink-0" />}
        <span>{title}</span>
      </p>
      {right && <div className="shrink-0">{right}</div>}
    </div>
  )
}

/** Khối nội dung có nhãn — thay cho `card` + dòng label-caps tự viết. */
export function Section({
  title,
  icon,
  tone = 'default',
  right,
  children,
  className = '',
}: {
  title?: ReactNode
  icon?: LucideIcon
  tone?: Tone
  /** Nút/nhãn phụ nằm cùng hàng với tiêu đề (vd: nút xuất ảnh). */
  right?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`card space-y-3 p-4 ${toneCard[tone]} ${className}`}>
      {title && <Header icon={icon} title={title} tone={tone} right={right} />}
      {children}
    </section>
  )
}

/**
 * Khối thu gọn — dùng cho nội dung TRA CỨU (nguyên tắc, vi chất, lộ trình…):
 * PT đọc một lần rồi thôi, để mở sẵn thì số liệu thật bị đẩy xuống vài màn hình.
 *
 * Không dùng `<details>` vì cần điều khiển animation & style mũi tên nhất quán
 * giữa các trình duyệt; state cục bộ là đủ (không ai cần deep-link vào đây).
 */
export function Collapsible({
  title,
  icon,
  tone = 'default',
  subtitle,
  defaultOpen = false,
  children,
}: {
  title: ReactNode
  icon?: LucideIcon
  tone?: Tone
  /** Một dòng tóm tắt luôn hiện, để PT biết bên trong có gì mà không cần mở. */
  subtitle?: ReactNode
  defaultOpen?: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  const id = useId()

  return (
    <section className={`card overflow-hidden ${toneCard[tone]}`}>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={id}
        className="flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-surface-container-high/40"
      >
        <div className="min-w-0 flex-1">
          <Header icon={icon} title={title} tone={tone} />
          {subtitle && (
            <p className="mt-1 line-clamp-2 text-[0.75rem] leading-relaxed text-on-surface-variant/70">
              {subtitle}
            </p>
          )}
        </div>
        <ChevronDown
          size={16}
          className={`shrink-0 text-on-surface-variant/60 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>
      {open && (
        <div id={id} className="space-y-3 border-t border-outline-variant/25 p-4">
          {children}
        </div>
      )}
    </section>
  )
}

/**
 * Bộ chuyển tab chia đều bề ngang — cho tập lựa chọn NGẮN & cố định.
 * Dải pill cuộn ngang bắt PT vuốt mới thấy tab cuối và không cho biết có bao
 * nhiêu tab; chia đều thì nhìn phát biết ngay.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { key: T; label: string; icon?: LucideIcon }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div
      className="grid gap-1 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-1"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map(({ key, label, icon: Icon }) => (
        <button
          key={key}
          onClick={() => onChange(key)}
          aria-pressed={value === key}
          className={`label-caps flex items-center justify-center gap-1.5 rounded-lg px-1 py-2 text-[0.6875rem] transition-colors ${
            value === key
              ? 'bg-primary-container/20 text-primary'
              : 'text-on-surface-variant/70 hover:text-on-surface'
          }`}
        >
          {/* Máy 375px: 4 ô × ~85px không đủ cho cả icon lẫn nhãn — nhãn bị cắt
              thành «THỰ…» ở hai tab liền nhau, không phân biệt được. Nhãn quan
              trọng hơn icon nên icon chỉ hiện từ sm trở lên. */}
          {Icon && <Icon size={13} className="hidden shrink-0 sm:block" />}
          <span className="truncate">{label}</span>
        </button>
      ))}
    </div>
  )
}

/** Danh sách gạch đầu dòng — kiểu chấm tròn dùng lặp ở khắp các trang. */
export function Bullets({
  items,
  tone = 'default',
  size = 'sm',
}: {
  items: string[]
  tone?: Tone
  size?: 'sm' | 'xs'
}) {
  const dot =
    tone === 'danger' ? 'bg-error/70' : tone === 'warning' ? 'bg-status-warning/70' : 'bg-primary-container'
  return (
    <ul className="space-y-2">
      {items.map((s) => (
        <li
          key={s}
          className={`flex gap-2 leading-relaxed ${
            size === 'sm' ? 'text-sm text-on-surface' : 'text-[0.75rem] text-on-surface-variant'
          }`}
        >
          <span className={`mt-[0.45em] size-1.5 shrink-0 rounded-full ${dot}`} />
          <span>{s}</span>
        </li>
      ))}
    </ul>
  )
}

/** Dòng ghi nguồn cuối khối — luôn cùng một kiểu, luôn nằm dưới vạch ngăn. */
export function SourceNote({ children }: { children: ReactNode }) {
  return (
    <p className="border-t border-outline-variant/25 pt-2.5 text-[0.6875rem] leading-relaxed text-on-surface-variant/55">
      Nguồn: {children}
    </p>
  )
}

/** Hộp giới hạn an toàn — «chuyển bác sĩ khi…». Luôn đỏ, luôn cùng bố cục. */
export function RedFlags({ items }: { items: string[] }) {
  return (
    <div className="space-y-1.5 rounded-lg border border-error/35 bg-error-container/15 p-3">
      <p className="label-caps text-[0.6875rem] text-error">Chuyển bác sĩ khi</p>
      <ul className="space-y-1">
        {items.map((r) => (
          <li key={r} className="text-[0.75rem] leading-relaxed text-on-surface-variant">
            {r}
          </li>
        ))}
      </ul>
    </div>
  )
}
