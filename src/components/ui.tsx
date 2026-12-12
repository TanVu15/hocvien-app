import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { CalendarDays, ChevronLeft, ClipboardList, Dumbbell, Loader2, Salad, Users } from 'lucide-react'
import type { PkgStatus } from '../lib/dates'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

export function Screen({ children, nav = false }: { children: ReactNode; nav?: boolean }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-bg">
      <main className={cx('flex flex-1 flex-col', nav && 'pb-24')}>{children}</main>
      {nav && <BottomNav />}
    </div>
  )
}

export function TopBar({ title, sub, back, right }: { title: string; sub?: string; back?: string | true; right?: ReactNode }) {
  const navigate = useNavigate()
  return (
    <header className="sticky top-0 z-20 flex items-center gap-1 bg-bg/95 px-3 pb-2 pt-[max(20px,env(safe-area-inset-top))] backdrop-blur">
      {back && (
        <button
          type="button"
          aria-label="Quay lại"
          onClick={() => (back === true ? navigate(-1) : navigate(back))}
          className="flex size-11 shrink-0 items-center justify-center rounded-xl text-ink hover:bg-card"
        >
          <ChevronLeft size={24} />
        </button>
      )}
      <div className={cx('flex min-w-0 flex-1 flex-col', !back && 'pl-2')}>
        <h1 className="truncate text-xl font-extrabold">{title}</h1>
        {sub && <span className="truncate text-[13px] text-mute">{sub}</span>}
      </div>
      {right}
    </header>
  )
}

export function BigTitle({ kicker, title, right }: { kicker: string; title: string; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between px-5 pt-[max(28px,env(safe-area-inset-top))]">
      <div className="flex flex-col gap-0.5">
        <span className="text-[13px] text-mute">{kicker}</span>
        <h1 className="text-[28px] font-extrabold tracking-tight">{title}</h1>
      </div>
      {right}
    </div>
  )
}

function BottomNav() {
  const item = ({ isActive }: { isActive: boolean }) =>
    cx('flex flex-col items-center justify-center gap-1 text-xs font-semibold', isActive ? 'text-lime' : 'text-mute')
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto grid h-[76px] max-w-md grid-cols-5 border-t border-line bg-nav pb-[env(safe-area-inset-bottom)]">
      <NavLink to="/" end className={item}>
        <Users size={22} />
        Học viên
      </NavLink>
      <NavLink to="/lich" className={item}>
        <CalendarDays size={22} />
        Lịch tập
      </NavLink>
      <NavLink to="/giao-an" className={item}>
        <ClipboardList size={22} />
        Giáo án
      </NavLink>
      <NavLink to="/buoi-tap" className={item}>
        <Dumbbell size={22} />
        Buổi tập
      </NavLink>
      <NavLink to="/dinh-duong" className={item}>
        <Salad size={22} />
        Dinh dưỡng
      </NavLink>
    </nav>
  )
}

export const Card = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cx('rounded-[18px] bg-card p-4', className)}>{children}</div>
)

export const Label = ({ children, className }: { children: ReactNode; className?: string }) => (
  <span className={cx('text-xs font-bold tracking-[0.08em] text-mute uppercase', className)}>{children}</span>
)

const fieldCls =
  'h-12 w-full min-w-0 rounded-xl border border-line bg-card px-3.5 text-[15px] text-ink outline-none focus:border-lime'

export function Field({ label, className, inputClass, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string; inputClass?: string }) {
  return (
    <label className={cx('flex min-w-0 flex-col gap-1.5 text-[13px] text-soft', className)}>
      {label}
      <input {...rest} className={cx(fieldCls, inputClass)} />
    </label>
  )
}

export function Area({ label, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  return (
    <label className="flex flex-col gap-1.5 text-[13px] text-soft">
      {label}
      <textarea rows={2} {...rest} className="resize-none rounded-xl border border-line bg-card px-3.5 py-3 text-[15px] text-ink outline-none focus:border-lime" />
    </label>
  )
}

export function Chip({ on, tone = 'lime', className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { on: boolean; tone?: 'lime' | 'pause' | 'ink' }) {
  const onCls = tone === 'pause' ? 'border-pause bg-pause text-bg' : tone === 'ink' ? 'border-ink bg-ink text-bg' : 'border-lime bg-lime text-bg'
  return (
    <button
      type="button"
      aria-pressed={on}
      {...rest}
      className={cx('h-11 shrink-0 rounded-xl border px-3 text-[13px] font-semibold whitespace-nowrap', on ? onCls : 'border-line bg-card text-soft', className)}
    />
  )
}

export function Pill({ on, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { on: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      {...rest}
      className={cx('h-9 shrink-0 rounded-full border px-3 text-[13px] font-semibold whitespace-nowrap', on ? 'border-lime bg-lime text-bg' : 'border-line2 text-soft')}
    />
  )
}

export function Button({ tone = 'lime', className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'lime' | 'pause' | 'ghost' | 'light' | 'danger' }) {
  const t = {
    lime: 'bg-lime text-bg',
    pause: 'bg-pause text-bg',
    light: 'bg-ink text-bg',
    ghost: 'border border-line2 text-ink',
    danger: 'border border-warn/60 text-warn',
  }[tone]
  return (
    <button
      type="button"
      {...rest}
      className={cx('flex h-[54px] items-center justify-center gap-2 rounded-2xl text-base font-bold disabled:opacity-50', t, className)}
    />
  )
}

export function Avatar({ name, tone = 'lime', size = 44 }: { name: string; tone?: 'lime' | 'warn' | 'pause' | 'dim'; size?: number }) {
  const parts = name.trim().split(/\s+/)
  const initials = ((parts.length > 1 ? parts[parts.length - 2][0] : '') + (parts[parts.length - 1]?.[0] ?? '?')).toUpperCase()
  const t = { lime: 'bg-lime-deep text-lime', warn: 'bg-warn-tint text-warn', pause: 'bg-pause-deep text-pause', dim: 'bg-field text-mute' }[tone]
  return (
    <div className={cx('flex shrink-0 items-center justify-center rounded-full font-bold', t)} style={{ width: size, height: size, fontSize: size * 0.34 }}>
      {initials}
    </div>
  )
}

export function Bar({ value, tone = 'lime', thick = false }: { value: number; tone?: 'lime' | 'warn' | 'pause' | 'dim'; thick?: boolean }) {
  const t = { lime: 'bg-lime', warn: 'bg-warn', pause: 'bg-pause', dim: 'bg-dim' }[tone]
  return (
    <div className={cx('rounded bg-line', thick ? 'h-2' : 'h-1.5')}>
      <div className={cx('h-full rounded', t)} style={{ width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` }} />
    </div>
  )
}

export function toneOf(s: PkgStatus): 'lime' | 'warn' | 'pause' | 'dim' {
  if (s.kind === 'paused') return 'pause'
  if (s.kind === 'soon' || s.kind === 'expired') return 'warn'
  if (s.kind === 'none') return 'dim'
  return 'lime'
}

export function Spinner() {
  return (
    <div className="flex flex-1 items-center justify-center py-16 text-mute">
      <Loader2 className="animate-spin" />
    </div>
  )
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[18px] border border-dashed border-line2 px-6 py-10 text-center text-sm text-mute">
      {children}
      {action}
    </div>
  )
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/55" onClick={onClose}>
      <div
        role="dialog"
        aria-label={title}
        className="mx-auto flex max-h-[92dvh] w-full max-w-md flex-col gap-3.5 overflow-y-auto rounded-t-3xl border-t border-line bg-sheet px-5 pb-[max(24px,env(safe-area-inset-bottom))] pt-2.5"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="h-1 w-10 self-center rounded bg-line2" />
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold">{title}</h2>
          <button type="button" onClick={onClose} className="h-11 px-2 text-sm font-semibold text-mute">
            Đóng
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function LinkButton({ to, children, tone = 'lime' }: { to: string; children: ReactNode; tone?: 'lime' | 'light' }) {
  return (
    <Link
      to={to}
      className={cx('flex h-12 items-center justify-center gap-2 rounded-xl text-[15px] font-bold', tone === 'lime' ? 'bg-lime text-bg' : 'bg-ink text-bg')}
    >
      {children}
    </Link>
  )
}

/** Hiển thị số kiểu Việt Nam: 68,4 */
export const vn = (n: number, digits = 1) => n.toFixed(digits).replace('.', ',')
export const parseNum = (s: string) => {
  const v = parseFloat(s.replace(',', '.'))
  return Number.isFinite(v) ? v : null
}
