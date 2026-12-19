import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import { clock } from '../lib/dates'
import { buzz, playAlarm, playTick, primeAlarm } from '../lib/restAlarm'
import { cx } from './ui'

export interface RestTimerHandle {
  start: () => void
}

const PRESETS = [60, 90, 120, 180]
const KEY = 'hv-rest-seconds'

/**
 * Đồng hồ nghỉ đếm ngược. Tính theo mốc thời gian kết thúc nên khoá màn hình
 * hay chuyển app rồi quay lại vẫn đúng giờ.
 */
export default function RestTimer({ ref }: { ref?: Ref<RestTimerHandle> }) {
  const [total, setTotal] = useState(() => Number(localStorage.getItem(KEY)) || 90)
  const [endAt, setEndAt] = useState<number | null>(null)
  const [left, setLeft] = useState(total)
  const [finished, setFinished] = useState(false)
  const fired = useRef(false)
  const lastTick = useRef(-1)

  useEffect(() => {
    if (endAt === null) return
    const tick = () => {
      const l = Math.max(0, Math.ceil((endAt - Date.now()) / 1000))
      setLeft(l)
      // Tích nhẹ 3 giây cuối
      if (l > 0 && l <= 3 && lastTick.current !== l) {
        lastTick.current = l
        playTick()
      }
      if (l === 0 && !fired.current) {
        fired.current = true
        setEndAt(null)
        setFinished(true)
        playAlarm()
        buzz(3)
      }
    }
    tick()
    const iv = setInterval(tick, 250)
    return () => clearInterval(iv)
  }, [endAt])

  const running = endAt !== null

  // Giữ màn hình sáng khi đang nghỉ: màn tắt thì trình duyệt ngừng chạy, không
  // kêu/rung được lúc hết giờ.
  useEffect(() => {
    if (!running || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let alive = true
    navigator.wakeLock
      .request('screen')
      .then((l) => {
        if (alive) lock = l
        else void l.release()
      })
      .catch(() => {})
    return () => {
      alive = false
      void lock?.release()
    }
  }, [running])

  function start(sec = total) {
    // Gọi trong thao tác chạm (tích set / bấm chạy) để iPhone cho phát tiếng lúc hết giờ.
    primeAlarm()
    fired.current = false
    lastTick.current = -1
    setFinished(false)
    setLeft(sec)
    setEndAt(Date.now() + sec * 1000)
  }

  useImperativeHandle(ref, () => ({ start: () => start() }))

  function toggle() {
    if (running) {
      setEndAt(null)
    } else if (left === 0) {
      start()
    } else {
      start(left)
    }
  }

  function shift(d: number) {
    const l = Math.max(0, left + d)
    if (running) setEndAt(Date.now() + l * 1000)
    setLeft(l)
    if (l > total) setTotal(l)
  }

  function preset(n: number) {
    setTotal(n)
    localStorage.setItem(KEY, String(n))
    setEndAt(null)
    setFinished(false)
    setLeft(n)
  }

  const hint = finished ? 'Hết giờ nghỉ, vào set tiếp!' : running ? 'Đang nghỉ…' : 'Tích ✓ một set để tự chạy'

  return (
    <div className="flex flex-col gap-3 rounded-t-3xl border-t border-line bg-sheet px-5 pb-[max(22px,env(safe-area-inset-bottom))] pt-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold tracking-[0.08em] text-mute">ĐỒNG HỒ NGHỈ</span>
        <span className="text-xs text-mute" aria-live="polite">
          {hint}
        </span>
      </div>
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={() => shift(-15)} className="h-12 w-14 rounded-[14px] bg-line text-sm font-bold">
          −15s
        </button>
        <span
          className={cx('text-[60px] leading-none font-extrabold tracking-tight tabular-nums', finished ? 'text-warn' : running ? 'text-lime' : 'text-ink')}
        >
          {clock(left)}
        </span>
        <button type="button" onClick={() => shift(15)} className="h-12 w-14 rounded-[14px] bg-line text-sm font-bold">
          +15s
        </button>
      </div>
      <div className="h-1.5 rounded bg-line">
        <div className="h-full rounded bg-lime transition-[width] duration-200" style={{ width: `${Math.min(100, (left / total) * 100)}%` }} />
      </div>
      <div className="flex items-center gap-2">
        {PRESETS.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => preset(n)}
            className={cx('h-11 min-w-0 flex-1 rounded-xl text-[13px] font-bold', total === n ? 'bg-ink text-bg' : 'border border-line2 text-soft')}
          >
            {n >= 120 ? `${n / 60} ph` : `${n}s`}
          </button>
        ))}
        <button type="button" aria-label="Đặt lại" onClick={() => preset(total)} className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-line">
          <RotateCcw size={18} />
        </button>
        <button
          type="button"
          aria-label={running ? 'Tạm dừng' : 'Bắt đầu'}
          onClick={toggle}
          className="flex size-14 shrink-0 items-center justify-center rounded-full bg-lime text-bg"
        >
          {running ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
        </button>
      </div>
    </div>
  )
}
