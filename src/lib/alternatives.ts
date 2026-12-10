/** Gợi ý bài thay thế khi máy bận hoặc học viên đau. Khớp theo từ khoá trong tên bài. */
const ALTS: [RegExp, string[]][] = [
  [/đẩy ngực.*(dốc lên|incline)/i, ['Đẩy ngực dốc lên đòn', 'Đẩy ngực dốc lên tạ đơn', 'Đẩy ngực máy dốc lên', 'Smith dốc lên']],
  [/đẩy ngực|bench/i, ['Đẩy ngực tạ đơn', 'Đẩy ngực máy', 'Đẩy ngực Smith', 'Hít đất']],
  [/ép ngực|bay|fly/i, ['Ép ngực máy', 'Ép ngực cáp', 'Bay tạ đơn']],
  [/tay sau|tricep|skull|dips/i, ['Đẩy tay sau dây cáp', 'Đẩy tay sau qua đầu', 'Skull crusher', 'Dips']],
  [/tay trước|cuốn|curl|bicep/i, ['Cuốn tạ đơn', 'Cuốn tạ đòn', 'Cuốn cáp', 'Cuốn búa']],
  [/xà đơn|pull.?up|lat|kéo xô/i, ['Kéo xà đơn', 'Kéo xà máy hỗ trợ', 'Lat pulldown', 'Kéo xô tay hẹp']],
  [/chèo|row/i, ['Chèo tạ đòn', 'Chèo tạ đơn', 'Kéo cáp ngồi', 'Chèo máy']],
  [/squat|leg press|hack/i, ['Squat', 'Goblet squat', 'Leg press', 'Hack squat', 'Bulgarian split squat']],
  [/deadlift|rdl|romanian/i, ['Romanian deadlift', 'Deadlift', 'Good morning', 'Hip hinge cáp']],
  [/hip thrust|mông|glute/i, ['Hip thrust', 'Glute bridge', 'Đá mông cáp', 'Máy đẩy mông']],
  [/đá chân|leg ext|đùi trước/i, ['Đá chân máy', 'Sissy squat', 'Lunge']],
  [/móc chân|leg curl|đùi sau/i, ['Móc chân nằm', 'Móc chân ngồi', 'Romanian deadlift']],
  [/đẩy vai|vai|shoulder press/i, ['Đẩy vai tạ đơn', 'Đẩy vai máy', 'Đẩy vai đòn', 'Arnold press']],
  [/dang vai|lateral/i, ['Dang vai tạ đơn', 'Dang vai cáp', 'Dang vai máy']],
  [/bụng|plank|crunch|abs/i, ['Plank', 'Gập bụng cáp', 'Treo người nâng chân', 'Dead bug']],
]

export function alternativesFor(name: string, pool: string[]): string[] {
  const n = name.trim()
  const hit = ALTS.find(([re]) => re.test(n))
  const base = hit ? hit[1] : []
  // Bài từng soạn trong các giáo án: cùng nhóm thì ưu tiên, không nhận ra nhóm thì gợi ý chung
  const fromPlans = pool.filter((x) => x && (!hit || hit[0].test(x)))
  const out: string[] = []
  for (const x of [...base, ...fromPlans]) {
    if (x.toLowerCase() === n.toLowerCase()) continue
    if (!out.some((o) => o.toLowerCase() === x.toLowerCase())) out.push(x)
    if (out.length >= 6) break
  }
  return out
}
