import type { EvidenceLevel, Supplement, WithId } from '@/types'
import type { Block, ImageDoc } from '@/lib/shareImage'
import { shareDoc, slugify } from '@/lib/shareImage'
import { vnd } from '@/lib/nutritionCalc'

/**
 * Ảnh TƯ VẤN THỰC PHẨM BỔ SUNG gửi học viên.
 *
 * Đây là câu hỏi PT bị nhắn nhiều nhất ngoài giờ ("anh ơi em nên mua gì"), và
 * là chỗ học viên mất tiền nhiều nhất. Gửi được một ảnh có đủ ba nhóm — đáng
 * tiền, tuỳ ca, đừng mua — cùng liều và chi phí tháng thì học viên tự quyết
 * được, và PT không phải nhắn lại từng người.
 *
 * Nhóm «không đáng tiền» phải nằm trong ảnh chứ không bị lược đi: giá trị lớn
 * nhất của thẻ này là ngăn một khoản chi, không phải gợi ý thêm một khoản.
 */

const ORDER: EvidenceLevel[] = ['bằng chứng mạnh', 'có ích tuỳ ca', 'không đáng tiền']

const HEADING: Record<EvidenceLevel, string> = {
  'bằng chứng mạnh': 'Đáng tiền — bằng chứng mạnh',
  'có ích tuỳ ca': 'Tuỳ trường hợp — hỏi PT trước khi mua',
  'không đáng tiền': 'Không đáng tiền — đừng mua',
}

/**
 * Chi phí viết gọn kiểu "300–900k/tháng".
 *
 * Dạng đầy đủ ("300.000 đ–900.000 đ/tháng") đẩy tên dài nhất trong bảng vượt
 * bề ngang và bị cắt bằng "…" — mà cột phải của `rows` không xuống dòng được.
 */
function costLabel(s: Supplement): string {
  const [lo, hi] = s.monthlyCost
  if (hi === 0) return 'không tốn tiền'
  const k = (v: number) => (v === 0 ? '0' : v >= 1000 ? `${Math.round(v / 1000)}k` : vnd(v))
  return lo === hi ? `${k(hi)}/tháng` : `${k(lo)}–${k(hi)}/tháng`
}

export function supplementDoc(
  supplements: WithId<Supplement>[],
  clientName?: string,
): ImageDoc {
  const blocks: Block[] = []

  blocks.push({
    kind: 'note',
    text: 'Thứ tự chi tiền đúng: ăn đủ đạm và rau trước đã → creatine → cà phê đen → whey nếu thiếu thời gian. Không có viên nào bù được cho ăn thiếu và ngủ thiếu.',
  })

  for (const level of ORDER) {
    const items = supplements.filter((s) => s.evidence === level)
    if (!items.length) continue
    blocks.push({ kind: 'divider' })
    blocks.push({ kind: 'sectionTitle', text: HEADING[level] })
    blocks.push({
      kind: 'rows',
      items: items.map((s) => ({
        left: s.name,
        right: costLabel(s),
        sub: s.dose !== '—' ? `Liều: ${s.dose}` : undefined,
      })),
    })
    // Lý do chỉ đưa cho hai nhóm đầu: nhóm "đừng mua" mà kèm mô tả dài thì ảnh
    // vô tình biến thành quảng cáo cho chính thứ đang khuyên bỏ.
    if (level !== 'không đáng tiền')
      blocks.push({ kind: 'bullets', items: items.map((s) => `${s.name}: ${s.note}`) })
  }

  blocks.push({ kind: 'divider' })
  blocks.push({
    kind: 'note',
    text: 'Đang dùng thuốc hoặc có bệnh nền (thận, gan, huyết áp, tuyến giáp) thì hỏi bác sĩ trước, kể cả với nhóm bằng chứng mạnh.',
  })

  return {
    eyebrow: 'Thực phẩm bổ sung',
    title: 'Nên mua gì, đừng mua gì',
    subtitle: clientName,
    blocks,
    footerNote: 'Xếp theo bằng chứng, không theo quảng cáo',
  }
}

export function shareSupplementImage(
  supplements: WithId<Supplement>[],
  clientName?: string,
): Promise<void> {
  return shareDoc(
    supplementDoc(supplements, clientName),
    `bo-sung-${slugify(clientName ?? 'pt-command')}.png`,
  )
}
