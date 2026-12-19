import { useState } from 'react'
import { ImageDown, Loader2 } from 'lucide-react'

/**
 * Nút xuất ảnh PNG gửi học viên — mobile mở share sheet (Zalo/Messenger),
 * desktop tải file về. Tự quản trạng thái đang dựng để không bấm trùng.
 */
export function ShareImageButton({
  onShare,
  label,
  ariaLabel = 'Xuất ảnh gửi học viên',
}: {
  onShare: () => Promise<void>
  /** Có nhãn → nút chữ; không có → nút chỉ icon (dùng ở header thẻ). */
  label?: string
  ariaLabel?: string
}) {
  const [busy, setBusy] = useState(false)

  async function run() {
    if (busy) return
    setBusy(true)
    try {
      await onShare()
    } finally {
      setBusy(false)
    }
  }

  const Icon = busy ? Loader2 : ImageDown

  return (
    <button
      type="button"
      onClick={() => void run()}
      disabled={busy}
      aria-label={ariaLabel}
      title="Xuất ảnh gửi Zalo"
      className={`btn-ghost label-caps shrink-0 text-[0.6875rem] disabled:opacity-50 ${
        label ? 'px-3 py-2' : 'px-2.5 py-2'
      }`}
    >
      <Icon size={label ? 13 : 15} className={`text-primary ${busy ? 'animate-spin' : ''}`} />
      {label}
    </button>
  )
}
