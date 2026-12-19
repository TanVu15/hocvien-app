import { useEffect, useState, type InputHTMLAttributes } from 'react'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
  value: number
  onValueChange: (n: number) => void
  /** Cho phép số lẻ (kg, RPE) — nhận cả dấu phẩy lẫn dấu chấm. */
  decimal?: boolean
  /** Hiện ô trống thay cho số 0 (kg chưa nhập) — gõ vào là số mới, không phải xoá 0. */
  blankZero?: boolean
}

function parse(text: string): number {
  const n = Number(text.replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}

/**
 * Ô nhập số dễ sửa trên điện thoại.
 *
 * `<input type="number" value={n}>` + `Number(e.target.value)` khiến xoá hết
 * thì chuỗi rỗng thành 0 và hiện lại ngay — không bao giờ xoá được số 0, còn
 * "0" gõ tiếp thành "05". Ở đây giữ nguyên chuỗi đang gõ, chỉ báo số ra ngoài,
 * và chạm vào là bôi đen sẵn để gõ đè.
 */
export function NumberField({ value, onValueChange, decimal, blankZero, onFocus, ...rest }: Props) {
  const show = (n: number) => (blankZero && n === 0 ? '' : String(n))
  const [text, setText] = useState(() => show(value))

  // Giá trị đổi từ ngoài (nút +kg, đổi bài, khôi phục nháp) → cập nhật ô.
  useEffect(() => {
    setText((t) => (parse(t) === value ? t : show(value)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  return (
    <input
      {...rest}
      type="text"
      inputMode={decimal ? 'decimal' : 'numeric'}
      autoComplete="off"
      value={text}
      placeholder={rest.placeholder ?? (blankZero ? '0' : undefined)}
      onFocus={(e) => {
        e.currentTarget.select()
        onFocus?.(e)
      }}
      onChange={(e) => {
        const raw = e.target.value.replace(decimal ? /[^\d.,]/g : /\D/g, '')
        setText(raw)
        onValueChange(parse(raw))
      }}
      onBlur={(e) => {
        setText(show(parse(e.target.value)))
        rest.onBlur?.(e)
      }}
    />
  )
}
