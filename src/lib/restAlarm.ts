/**
 * Âm báo cho đồng hồ nghỉ — tạo bằng Web Audio, không cần file âm thanh.
 *
 * Trình duyệt di động (nhất là iOS Safari) chỉ cho phát tiếng khi AudioContext
 * được mở trong một thao tác chạm của người dùng, nên phải gọi `primeAlarm()`
 * ngay trong onClick bấm hẹn giờ; lúc hết giờ (không có thao tác nào) mới phát được.
 */

let ctx: AudioContext | null = null

function getCtx(): AudioContext | null {
  if (ctx) return ctx
  const AC =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return null
  ctx = new AC()
  return ctx
}

/** Gọi trong handler của thao tác chạm để mở khoá âm thanh. */
export function primeAlarm() {
  const c = getCtx()
  if (c && c.state === 'suspended') void c.resume()
}

function tone(c: AudioContext, at: number, freq: number, dur: number, gain: number) {
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = 'sine'
  osc.frequency.value = freq
  // Lên/xuống âm lượng thật nhanh để không bị tiếng "bụp" ở đầu và cuối.
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(gain, at + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  osc.connect(g).connect(c.destination)
  osc.start(at)
  osc.stop(at + dur + 0.02)
}

/** Tiếng tích ngắn — đếm lùi 3 giây cuối. */
export function playTick() {
  const c = getCtx()
  if (!c) return
  tone(c, c.currentTime, 660, 0.12, 0.25)
}

/** Hết giờ nghỉ — ba tiếng bíp cao, đủ nghe giữa tiếng nhạc phòng tập. */
export function playAlarm() {
  const c = getCtx()
  if (!c) return
  const t = c.currentTime
  for (let k = 0; k < 3; k++) tone(c, t + k * 0.28, 1046, 0.2, 0.6)
}

/**
 * Rung máy khi hết giờ. Android: Vibration API. iOS Safari không có API rung —
 * từ iOS 18, bật/tắt một `<input type="checkbox" switch>` phát một nhịp haptic
 * của hệ thống, nên bấm hộ nó vài lần. Máy/trình duyệt không hỗ trợ thì im lặng.
 */
let hapticLabel: HTMLLabelElement | null = null

function iosHaptic() {
  if (!hapticLabel) {
    const label = document.createElement('label')
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.setAttribute('switch', '')
    label.appendChild(input)
    label.setAttribute('aria-hidden', 'true')
    label.style.cssText = 'position:fixed;left:-9999px;width:1px;height:1px;overflow:hidden'
    document.body.appendChild(label)
    hapticLabel = label
  }
  hapticLabel.click()
}

export function buzz(pulses = 3) {
  if (typeof navigator.vibrate === 'function') {
    const pattern: number[] = []
    for (let k = 0; k < pulses; k++) pattern.push(300, 150)
    navigator.vibrate(pattern)
    return
  }
  for (let k = 0; k < pulses; k++) setTimeout(iosHaptic, k * 450)
}
