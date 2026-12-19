/** Chuẩn hoá chuỗi tiếng Việt để so khớp: thường hoá + bỏ dấu ("Tay trước" → "tay truoc"). */
export function normalizeVi(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
}

/**
 * Mô tả tự do `haystackNorm` (đã chuẩn hoá) có nhắc tới `term` hay không.
 *
 * Dùng cho chấn thương: PT ghi tự do nên "gối trái đau khi lên cầu thang"
 * không chứa nguyên cụm "đau gối" — so khớp chuỗi liền sẽ bỏ sót, tức là app
 * im lặng xếp bài chống chỉ định vào giáo án.
 *
 * Cách khớp: đủ MỌI TỪ của `term` và phải nằm trong CÙNG MỘT MỆNH ĐỀ. Bỏ ràng
 * buộc mệnh đề thì "mỏi cổ vai gáy; gối trái đau" sẽ khớp luôn "đau vai" (chữ
 * «đau» ở vế sau, chữ «vai» ở vế trước) và loại oan hàng loạt bài ngực–vai.
 */
export function containsAllWords(haystackNorm: string, term: string): boolean {
  const words = normalizeVi(term).split(/\s+/).filter(Boolean)
  if (!words.length) return false
  return haystackNorm
    .split(/[,.;:·\n()]+/)
    .some((clause) => words.every((w) => clause.includes(w)))
}
