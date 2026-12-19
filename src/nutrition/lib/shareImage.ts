/**
 * Bộ dựng ảnh PNG dùng chung để gửi học viên qua Zalo/Messenger.
 *
 * Mô tả nội dung dạng khai báo (`ImageDoc` + `Block[]`), bộ dựng tự đo chiều
 * cao rồi vẽ — nhờ vậy mọi ảnh xuất ra (giáo án, dinh dưỡng, số đo) cùng một
 * ngôn ngữ thị giác «Kinetic Noir» và không phải tính toạ độ tay ở từng nơi.
 *
 * Vẽ bằng canvas thuần, không thêm dependency.
 */

const W = 1000
const PAD = 56
const CONTENT_W = W - PAD * 2
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

/** Bảng màu — khớp design system trong src/index.css. */
const C = {
  bg: '#161310',
  accent: '#ffba20',
  onSurface: '#f0e9dd',
  variant: '#9d8f79',
  muted: '#6f6553',
  border: '#3a352c',
  good: '#22c55e',
  bad: '#ef4444',
}

export interface StatItem {
  label: string
  value: string
  unit?: string
  hint?: string
}

export interface RowItem {
  left: string
  right?: string
  /** Dòng phụ nhỏ dưới `left`. */
  sub?: string
  /** Tô màu cho `right` — dùng cho mức tăng/giảm số đo. */
  tone?: 'good' | 'bad'
}

export type Block =
  | { kind: 'sectionTitle'; text: string }
  | { kind: 'subTitle'; text: string; right?: string }
  | { kind: 'stats'; items: StatItem[]; cols?: number }
  | { kind: 'rows'; items: RowItem[] }
  | { kind: 'bullets'; items: string[] }
  | { kind: 'note'; text: string }
  | { kind: 'divider' }

export interface ImageDoc {
  /** Nhãn nhỏ màu hổ phách trên tiêu đề, vd "CHỈ TIÊU DINH DƯỠNG". */
  eyebrow: string
  title: string
  subtitle?: string
  blocks: Block[]
  /** Ghi chú cuối ảnh, cạnh dòng PT COMMAND. */
  footerNote?: string
}

// --- Font & đo chữ ---------------------------------------------------------

const F = {
  eyebrow: `700 24px ${FONT}`,
  title: `800 46px ${FONT}`,
  subtitle: `400 27px ${FONT}`,
  sectionTitle: `700 31px ${FONT}`,
  subTitle: `700 25px ${FONT}`,
  statLabel: `600 19px ${FONT}`,
  statValue: `800 38px ${FONT}`,
  statUnit: `400 20px ${FONT}`,
  statHint: `400 19px ${FONT}`,
  rowLeft: `500 27px ${FONT}`,
  rowRight: `600 26px ${FONT}`,
  rowSub: `400 21px ${FONT}`,
  bullet: `400 26px ${FONT}`,
  note: `400 23px ${FONT}`,
  footer: `400 22px ${FONT}`,
}

/** Cắt chữ vừa bề rộng cho trước (thêm … nếu phải cắt). */
function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  let t = text
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxWidth) t = t.slice(0, -1)
  return `${t.trimEnd()}…`
}

/** Cỡ chữ số liệu, thử từ lớn xuống nhỏ để giá trị dài vẫn hiện đủ. */
const STAT_VALUE_FONTS = [
  F.statValue,
  `800 32px ${FONT}`,
  `800 27px ${FONT}`,
  `800 23px ${FONT}`,
]

/** Đo bề rộng chữ với một font cụ thể (không giữ lại font đã set). */
function measureAt(ctx: CanvasRenderingContext2D, font: string, text: string): number {
  ctx.font = font
  return ctx.measureText(text).width
}

/** Ngắt chữ thành nhiều dòng vừa bề rộng. Từ quá dài thì để tràn 1 dòng riêng. */
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    const next = line ? `${line} ${w}` : w
    if (ctx.measureText(next).width <= maxWidth) {
      line = next
    } else {
      if (line) lines.push(line)
      line = w
    }
  }
  if (line) lines.push(line)
  return lines.length ? lines : ['']
}

// --- Chiều cao từng block --------------------------------------------------

const STAT_ROW_H = 112
const ROW_H = 44
const ROW_SUB_H = 28
const BULLET_LINE_H = 37
const BULLET_GAP = 14
const NOTE_LINE_H = 32

function statCols(b: Extract<Block, { kind: 'stats' }>): number {
  return b.cols ?? Math.min(4, b.items.length)
}

function blockHeight(ctx: CanvasRenderingContext2D, b: Block): number {
  switch (b.kind) {
    case 'sectionTitle':
      return 38 + 44
    case 'subTitle':
      return 26 + 38
    case 'stats':
      return Math.ceil(b.items.length / statCols(b)) * STAT_ROW_H
    case 'rows':
      return b.items.reduce((h, r) => h + ROW_H + (r.sub ? ROW_SUB_H : 0), 0) + 8
    case 'bullets': {
      ctx.font = F.bullet
      const inner = CONTENT_W - 34
      return (
        b.items.reduce(
          (h, t) => h + wrapText(ctx, t, inner).length * BULLET_LINE_H + BULLET_GAP,
          0,
        ) + 6
      )
    }
    case 'note': {
      ctx.font = F.note
      return wrapText(ctx, b.text, CONTENT_W).length * NOTE_LINE_H + 18
    }
    case 'divider':
      return 34
  }
}

// --- Vẽ từng block ---------------------------------------------------------

function drawBlock(ctx: CanvasRenderingContext2D, b: Block, y: number): number {
  switch (b.kind) {
    case 'sectionTitle': {
      const top = y + 38
      ctx.fillStyle = C.accent
      ctx.font = F.sectionTitle
      ctx.fillText(fitText(ctx, b.text, CONTENT_W), PAD, top + 26)
      return y + blockHeight(ctx, b)
    }

    case 'subTitle': {
      const top = y + 26
      ctx.font = F.subTitle
      let leftMax = CONTENT_W
      if (b.right) {
        ctx.font = F.rowSub
        const rw = ctx.measureText(b.right).width
        leftMax = CONTENT_W - rw - 24
        ctx.fillStyle = C.variant
        ctx.textAlign = 'right'
        ctx.fillText(b.right, W - PAD, top + 24)
        ctx.textAlign = 'left'
      }
      ctx.fillStyle = C.onSurface
      ctx.font = F.subTitle
      ctx.fillText(fitText(ctx, b.text, leftMax), PAD, top + 24)
      return y + blockHeight(ctx, b)
    }

    case 'stats': {
      const cols = statCols(b)
      const cellW = CONTENT_W / cols
      b.items.forEach((s, i) => {
        const cx = PAD + (i % cols) * cellW
        const cy = y + Math.floor(i / cols) * STAT_ROW_H

        ctx.fillStyle = C.variant
        ctx.font = F.statLabel
        ctx.fillText(fitText(ctx, s.label.toUpperCase(), cellW - 16), cx, cy + 22)

        // Tự co cỡ chữ trước khi cắt: giá trị dạng khoảng ("-0.8 … -0.4") dài
        // hơn một con số đơn, cắt bằng "…" sẽ mất luôn nửa sau của khoảng.
        const unitW = s.unit ? 8 + measureAt(ctx, F.statUnit, s.unit) : 0
        const avail = cellW - 16 - unitW
        const valueFont = STAT_VALUE_FONTS.find((f) => measureAt(ctx, f, s.value) <= avail)
        ctx.font = valueFont ?? STAT_VALUE_FONTS[STAT_VALUE_FONTS.length - 1]
        const valueText = valueFont ? s.value : fitText(ctx, s.value, avail)
        ctx.fillStyle = i === 0 ? C.accent : C.onSurface
        ctx.fillText(valueText, cx, cy + 66)
        if (s.unit) {
          const vw = ctx.measureText(valueText).width
          ctx.fillStyle = C.variant
          ctx.font = F.statUnit
          ctx.fillText(s.unit, cx + vw + 7, cy + 66)
        }

        if (s.hint) {
          ctx.fillStyle = C.muted
          ctx.font = F.statHint
          ctx.fillText(fitText(ctx, s.hint, cellW - 16), cx, cy + 92)
        }
      })
      return y + blockHeight(ctx, b)
    }

    case 'rows': {
      let cy = y
      for (const r of b.items) {
        ctx.font = F.rowRight
        let leftMax = CONTENT_W
        if (r.right) {
          const rw = ctx.measureText(r.right).width
          leftMax = CONTENT_W - rw - 28
          ctx.fillStyle = r.tone === 'good' ? C.good : r.tone === 'bad' ? C.bad : C.onSurface
          ctx.textAlign = 'right'
          ctx.fillText(r.right, W - PAD, cy + 28)
          ctx.textAlign = 'left'
        }
        ctx.fillStyle = C.onSurface
        ctx.font = F.rowLeft
        ctx.fillText(fitText(ctx, r.left, leftMax), PAD, cy + 28)
        cy += ROW_H
        if (r.sub) {
          ctx.fillStyle = C.muted
          ctx.font = F.rowSub
          ctx.fillText(fitText(ctx, r.sub, CONTENT_W), PAD, cy + 6)
          cy += ROW_SUB_H
        }
      }
      return y + blockHeight(ctx, b)
    }

    case 'bullets': {
      const inner = CONTENT_W - 34
      let cy = y + 6
      for (const t of b.items) {
        ctx.font = F.bullet
        const lines = wrapText(ctx, t, inner)
        ctx.fillStyle = C.accent
        ctx.fillText('•', PAD, cy + 26)
        ctx.fillStyle = C.onSurface
        lines.forEach((ln, i) => ctx.fillText(ln, PAD + 34, cy + 26 + i * BULLET_LINE_H))
        cy += lines.length * BULLET_LINE_H + BULLET_GAP
      }
      return y + blockHeight(ctx, b)
    }

    case 'note': {
      ctx.font = F.note
      ctx.fillStyle = C.muted
      wrapText(ctx, b.text, CONTENT_W).forEach((ln, i) =>
        ctx.fillText(ln, PAD, y + 24 + i * NOTE_LINE_H),
      )
      return y + blockHeight(ctx, b)
    }

    case 'divider': {
      ctx.strokeStyle = C.border
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(PAD, y + 17)
      ctx.lineTo(W - PAD, y + 17)
      ctx.stroke()
      return y + 34
    }
  }
}

// --- Dựng ảnh --------------------------------------------------------------

export function renderDocPng(doc: ImageDoc): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = 100 // tạm — đo xong mới đặt chiều cao thật
  const ctx = canvas.getContext('2d')!

  // Lượt 1: đo. Header cao 236 khi có subtitle, 196 khi không.
  const headerH = doc.subtitle ? 236 : 196
  const bodyH = doc.blocks.reduce((h, b) => h + blockHeight(ctx, b), 0)
  const height = Math.ceil(headerH + bodyH + 88)

  // Đặt lại chiều cao xoá sạch canvas & ctx state — vẽ lại từ đầu bên dưới.
  canvas.height = height

  ctx.fillStyle = C.bg
  ctx.fillRect(0, 0, W, height)
  ctx.fillStyle = C.accent
  ctx.fillRect(0, 0, W, 8)

  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = C.accent
  ctx.font = F.eyebrow
  ctx.fillText(doc.eyebrow.toUpperCase(), PAD, PAD + 16)
  ctx.fillStyle = C.onSurface
  ctx.font = F.title
  ctx.fillText(fitText(ctx, doc.title, CONTENT_W), PAD, PAD + 74)
  if (doc.subtitle) {
    ctx.fillStyle = C.variant
    ctx.font = F.subtitle
    ctx.fillText(fitText(ctx, doc.subtitle, CONTENT_W), PAD, PAD + 116)
  }
  ctx.strokeStyle = C.border
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(PAD, headerH - 88)
  ctx.lineTo(W - PAD, headerH - 88)
  ctx.stroke()

  // Lượt 2: vẽ.
  let y = headerH
  for (const b of doc.blocks) y = drawBlock(ctx, b, y)

  ctx.fillStyle = C.muted
  ctx.font = F.footer
  const footer = `PT COMMAND · ${new Date().toLocaleDateString('vi-VN')}`
  ctx.fillText(footer, PAD, height - 36)
  if (doc.footerNote) {
    ctx.textAlign = 'right'
    ctx.fillText(fitText(ctx, doc.footerNote, CONTENT_W - 300), W - PAD, height - 36)
    ctx.textAlign = 'left'
  }

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png'),
  )
}

/** Chuẩn hoá tên file: bỏ dấu/ký tự lạ, gạch nối. */
export function slugify(text: string): string {
  return (
    text
      .normalize('NFD')
      // Bỏ dấu thanh/dấu phụ (combining diacritics) — viết dạng escape cho dễ đọc.
      .replace(/[̀-ͯ]/g, '')
      .replace(/đ/gi, 'd')
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase() || 'pt-command'
  )
}

/** Mở share sheet của máy (mobile → gửi thẳng Zalo); không có thì tải file về. */
export async function sharePng(blob: Blob, fileName: string, title: string): Promise<void> {
  const file = new File([blob], fileName, { type: 'image/png' })

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title })
      return
    } catch (err) {
      // Người dùng bấm huỷ share sheet → không làm gì thêm.
      if ((err as DOMException).name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  URL.revokeObjectURL(url)
}

/** Dựng rồi chia sẻ ngay — lối vào duy nhất mà UI cần dùng. */
export async function shareDoc(doc: ImageDoc, fileName: string): Promise<void> {
  const blob = await renderDocPng(doc)
  await sharePng(blob, fileName, doc.title)
}
