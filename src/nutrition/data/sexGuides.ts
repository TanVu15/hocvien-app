import type { SexGuide } from '@/types'

/**
 * Khuyến nghị riêng theo giới — chồng LÊN phác đồ theo mục tiêu.
 *
 * Nguyên tắc biên soạn: chỉ ghi những khác biệt CÓ BẰNG CHỨNG và CÓ HỆ QUẢ
 * thực hành. Những chỗ khoa học nói "không khác biệt đáng kể" (đáp ứng cơ bắp
 * tương đối, tổng hợp protein cơ, tổn thương cơ sau tập) thì ghi rõ là không
 * khác — để PT không kê một giáo án "dành cho nữ" nhẹ hều chỉ vì thói quen.
 *
 * NGUỒN:
 * - ISSN Position Stand: Nutritional Concerns of the Female Athlete (Sims et al.,
 *   J Int Soc Sports Nutr 2023) — đạm ≥1.6 g/kg, chia 20–30 g/bữa.
 *   https://www.tandfonline.com/doi/full/10.1080/15502783.2023.2204066
 * - IOC Consensus Statement on Relative Energy Deficiency in Sport — REDs
 *   (Mountjoy et al., Br J Sports Med 2023) — năng lượng khả dụng thấp & hệ quả.
 * - Roberts, Nuckols & Krieger, "Sex Differences in Resistance Training: A
 *   Systematic Review and Meta-Analysis" (J Strength Cond Res 2020) — tăng
 *   sức mạnh/cơ tương đối tương đương; nữ nhỉnh hơn ở thân trên.
 * - Colenso-Semple et al., "No influence of menstrual cycle phase on acute
 *   strength performance or adaptations" (Front Sports Act Living 2023).
 * - Nhu cầu dinh dưỡng khuyến nghị cho người Việt Nam (Viện Dinh dưỡng – Bộ Y
 *   tế, 2016) — sắt, canxi theo giới & độ tuổi.
 * - ISSN Position Stand: Protein and Exercise (Jäger et al. 2017).
 */

export const sexGuides: SexGuide[] = [
  {
    sex: 'female',
    label: 'Nữ',
    headline:
      'Khác biệt thật nằm ở NĂNG LƯỢNG và VI CHẤT, không nằm ở việc phải tập nhẹ hơn.',
    nutrition: {
      // Sàn cao hơn nam: cắt béo quá sâu là con đường ngắn nhất tới rối loạn
      // chu kỳ khi đang siết cân.
      fatFloorPerKg: 0.8,
      // 30 kcal/kg khối nạc/ngày — mốc kinh điển của năng lượng khả dụng thấp.
      energyAvailabilityFloor: 30,
      points: [
        'Đạm tính theo cân nặng thì KHÔNG khác nam: ≥ 1.6 g/kg khi tập tạ, chia 20–30 g mỗi bữa. Nữ ăn ít đạm hơn nam chỉ vì ăn ít hơn về tổng lượng, không phải vì nhu cầu tương đối thấp hơn.',
        'Giữ chất béo ≥ 0.8 g/kg (≈ 20–25% calo) kể cả khi siết. Ăn béo quá thấp kéo dài làm rối loạn chu kỳ và giảm hấp thu vitamin tan trong dầu.',
        'Năng lượng khả dụng < 30 kcal/kg khối nạc/ngày là vùng nguy cơ REDs: mất kinh, mất xương, mất cơ, rối loạn khí sắc. Mất kinh KHÔNG phải "dấu hiệu tập đủ chăm" — đó là dấu hiệu ăn thiếu.',
        'Thâm hụt vừa (10–20% TDEE) hiệu quả hơn thâm hụt sâu ở nữ vì quỹ calo vốn đã nhỏ: 1 400 kcal cắt 25% chỉ còn ~1 050 kcal — gần như không thể đủ vi chất.',
        'Giai đoạn tiền kinh nguyệt tăng cảm giác thèm ăn và giữ nước 1–2 kg là bình thường. Đừng đọc cân ngày đó rồi cắt thêm calo — so trung bình tuần với tuần.',
      ],
      micronutrients: [
        {
          name: 'Sắt',
          amount: '~26 mg/ngày (nữ 19–49 tuổi, khẩu phần hấp thu ~10%)',
          why: 'Mất theo kinh nguyệt hằng tháng; thiếu sắt gây mệt, tụt sức bền và hụt hơi khi tập — rất hay bị nhầm là "lười".',
          foods: 'Thịt bò, gan (1–2 lần/tuần), huyết, nghêu sò, rau dền/rau ngót. Ăn kèm nguồn vitamin C (chanh, ổi, cam) để tăng hấp thu; tránh uống trà đặc ngay sau bữa.',
        },
        {
          name: 'Canxi',
          amount: '800–1 000 mg/ngày (lên 1 000 mg từ 50 tuổi)',
          why: 'Khối xương đỉnh đạt quanh tuổi 30 rồi đi xuống, mất nhanh sau mãn kinh. Tập tạ chỉ giữ được xương khi có đủ nguyên liệu.',
          foods: 'Sữa & sữa chua, đậu phụ, cá nhỏ ăn cả xương (cá cơm), rau lá xanh đậm, vừng.',
        },
        {
          name: 'Vitamin D',
          amount: '15 µg (600 IU)/ngày',
          why: 'Không đủ D thì canxi ăn vào cũng không vào xương; liên quan tới sức mạnh cơ.',
          foods: 'Nắng sớm 15–20 phút, cá béo, trứng, sữa tăng cường. Người làm văn phòng che chắn kín gần như luôn thiếu.',
        },
        {
          name: 'Folate',
          amount: '400 µg/ngày (nữ có kế hoạch mang thai: bổ sung theo bác sĩ)',
          why: 'Cần trước khi mang thai chứ không phải sau khi biết mình mang thai.',
          foods: 'Rau lá xanh, đậu đỗ, gan, ngũ cốc tăng cường.',
        },
      ],
    },
    training: {
      points: [
        'Mức tăng sức mạnh và cơ bắp TƯƠNG ĐỐI của nữ ngang nam; riêng thân trên nữ còn tiến bộ nhanh hơn tính theo %. Không có lý do gì cho học viên nữ tập tạ nhẹ hơn hay ít bài compound hơn.',
        'Nữ chịu mệt tốt hơn ở cùng %1RM (tỷ lệ sợi type I cao hơn, hồi phục giữa set nhanh hơn) — làm được nhiều rep hơn ở cùng mức tạ và nghỉ ngắn hơn ~15%. Nhưng với set nặng 3–5 rep thì vẫn phải nghỉ đủ 2–3 phút.',
        'Chịu mệt tốt hơn cũng có nghĩa chịu được volume và tần suất cao hơn: 2 lần/nhóm cơ/tuần là mức nên nhắm, thay vì mỗi nhóm 1 buổi.',
        'Ưu tiên mông & đùi sau là vì MỤC TIÊU thẩm mỹ của số đông học viên nữ, không phải vì sinh lý bắt buộc — vẫn phải đủ bài đẩy/kéo thân trên, nếu không lưng trên và vai sẽ tụt lại và tư thế xấu đi.',
        'Tải trọng lên xương (tạ nặng + nhảy/bật nhẹ) nên có mặt từ tuổi 25–30, không đợi tới lúc loãng xương mới tập. Người đã có vấn đề xương khớp thì bỏ phần bật nhảy.',
        'Không cần chia giáo án theo pha chu kỳ kinh: tổng hợp nghiên cứu chất lượng cao cho thấy pha chu kỳ không ảnh hưởng đáng kể tới sức mạnh cấp thời hay đáp ứng dài hạn. Điều chỉnh theo TRIỆU CHỨNG của từng người (đau bụng, mệt, mất ngủ) — giảm tải buổi đó, không đổi cả chương trình theo lịch.',
      ],
      emphasis: [
        { group: 'Mông', extra: 1 },
        { group: 'Lưng', extra: 1 },
      ],
      restFactor: 0.85,
    },
    myths: [
      {
        claim: 'Tập tạ nặng làm nữ to như đàn ông.',
        truth:
          'Testosterone của nữ chỉ bằng ~1/10–1/15 nam. Nữ tập tạ nặng nhiều năm vẫn tăng cơ chậm; cái người ta gọi là "to ra" hầu hết là mỡ chưa giảm cộng với cơ đầy lên do glycogen & nước.',
      },
      {
        claim: 'Muốn săn chắc thì tập tạ nhẹ nhiều rep.',
        truth:
          '"Săn chắc" = có cơ + đủ ít mỡ. Cơ đến từ tải trọng đủ nặng và lũy tiến; ít mỡ đến từ chế độ ăn. Tạ nhẹ 30 rep chỉ đốt vài chục calo và không tạo kích thích tăng cơ đáng kể.',
      },
      {
        claim: 'Tập bụng/đùi nhiều thì giảm mỡ đúng chỗ đó.',
        truth:
          'Không có giảm mỡ cục bộ. Vị trí mỡ giảm trước do gen quyết định; việc của PT là tạo thâm hụt và giữ cơ, cơ thể tự chọn thứ tự.',
      },
      {
        claim: 'Đang có kinh thì nên nghỉ tập.',
        truth:
          'Không có chỉ định nghỉ. Ai đau nhiều thì giảm tải hoặc đổi bài, ai bình thường thì tập như thường lệ — nhiều người còn thấy tập đỡ đau bụng kinh.',
      },
    ],
    sourceRef:
      'ISSN Female Athlete 2023; IOC REDs Consensus 2023; Roberts/Nuckols/Krieger JSCR 2020; Colenso-Semple 2023 (chu kỳ kinh); Viện Dinh dưỡng 2016 (sắt, canxi)',
  },
  {
    sex: 'male',
    label: 'Nam',
    headline:
      'Khung số dễ hơn, nhưng hai chỗ hỏng kinh điển: rượu bia và giáo án lệch thân trên.',
    nutrition: {
      fatFloorPerKg: 0.6,
      points: [
        'Quỹ calo lớn hơn (khối nạc nhiều hơn → TDEE cao hơn ~15–25% ở cùng cân nặng), nên vẫn ăn no khi siết. Đừng bê nguyên thực đơn 1 400 kcal của học viên nữ sang.',
        'Rượu bia là đòn bẩy số một ở học viên nam Việt: 5 lon bia ≈ 700 kcal rỗng, lại ức chế tổng hợp cơ và phá giấc ngủ đêm đó. Cắt nhậu thường tạo đủ thâm hụt mà không phải đổi bữa cơm nào.',
        'Mỡ nội tạng là vấn đề đặc trưng của nam: vòng eo ≥ 90 cm là mốc can thiệp dù cân nặng "bình thường". Theo vòng eo song song với cân — mỡ nội tạng giảm sớm và nhanh khi bắt đầu giảm cân.',
        'Thâm hụt sâu kéo dài + ăn béo rất thấp + thiếu ngủ làm giảm testosterone và ham muốn. Giữ béo ≥ 0.6–0.8 g/kg, ngủ 7–9 h; nếu học viên than mệt và giảm ham muốn thì đó là dấu hiệu siết quá tay, không phải "chưa đủ kỷ luật".',
        'Trên 2.2 g đạm/kg không tăng thêm cơ — tiền dư nên chuyển sang mua rau quả và cá, hai thứ nam Việt ăn thiếu nhiều nhất.',
      ],
      micronutrients: [
        {
          name: 'Sắt',
          amount: '~12 mg/ngày (khẩu phần hấp thu ~10%)',
          why: 'Nhu cầu chỉ bằng khoảng một nửa nữ. Nam KHÔNG nên tự uống viên sắt liều cao khi không có chỉ định — thừa sắt tích luỹ gây hại gan.',
          foods: 'Thịt đỏ, gan, huyết — đã đủ trong khẩu phần thông thường.',
        },
        {
          name: 'Kẽm',
          amount: '~10 mg/ngày (khẩu phần hấp thu vừa)',
          why: 'Liên quan tới testosterone và miễn dịch; mất qua mồ hôi khi tập nhiều. Thiếu mới cần bù — đủ rồi thì uống thêm không tăng thêm gì.',
          foods: 'Hàu, nghêu sò, thịt bò, hạt bí, trứng.',
        },
        {
          name: 'Vitamin D',
          amount: '15 µg (600 IU)/ngày',
          why: 'Ảnh hưởng sức mạnh cơ và mật độ xương; dân văn phòng ở thành phố thiếu rất phổ biến.',
          foods: 'Nắng sớm, cá béo, trứng, sữa tăng cường.',
        },
        {
          name: 'Chất xơ',
          amount: '25–35 g/ngày, rau quả ≥ 400 g/ngày',
          why: 'Nhóm ăn thiếu rau nặng nhất. Thiếu xơ → táo bón, đói nhanh, mỡ máu xấu.',
          foods: 'Rau luộc mỗi bữa, trái cây 2 phần/ngày, đổi một phần gạo trắng sang khoai/yến mạch.',
        },
      ],
    },
    training: {
      points: [
        'Lỗi kinh điển: volume dồn vào ngực – tay – vai trước, bỏ bê chân và chuỗi sau. Hệ quả là chân "que tăm", vai gù trước và lưng dưới yếu. Khung giáo án nên khoá cứng slot chân & lưng thay vì để học viên tự chọn.',
        'Nam sinh lực tuyệt đối lớn hơn nên set nặng gây mệt hệ thần kinh nhiều hơn: nghỉ đủ 2–3 phút ở bài compound nặng, đừng bắt chước nghỉ 45 giây kiểu "đốt mỡ".',
        'Ego lifting là nguyên nhân chấn thương số một ở nhóm này (vai, lưng dưới, khuỷu). Chốt chặn: giữ 2–3 rep dự trữ (RIR) ở bài compound, tăng tạ chỉ khi đạt đủ rep với kỹ thuật sạch 2 buổi liên tiếp.',
        'Cardio bị bỏ nhiều nhất ở học viên nam. Không cần chạy bộ: 8 000–10 000 bước/ngày + 1–2 buổi cardio nhẹ là đủ cho sức khoẻ tim mạch mà không ăn vào phục hồi.',
        'Nam mới tập tiến bộ rất nhanh 3–6 tháng đầu (giai đoạn "newbie gains") — tận dụng bằng tần suất 3–4 buổi/tuần và tăng tải đều, đừng đổi giáo án liên tục.',
      ],
      emphasis: [
        { group: 'Chân', extra: 1 },
        { group: 'Lưng', extra: 1 },
      ],
      restFactor: 1.1,
    },
    myths: [
      {
        claim: 'Ăn nhiều đạm hại thận.',
        truth:
          'Ở người có chức năng thận bình thường, đạm cao tới ~3 g/kg trong nhiều tháng không cho thấy tổn thương thận trong các nghiên cứu can thiệp. Người đã có bệnh thận thì phải theo bác sĩ, không theo PT.',
      },
      {
        claim: 'Tập chân nặng làm chậm chạp / ảnh hưởng sinh lý.',
        truth:
          'Ngược lại: bài chân nặng là kích thích mạnh nhất cho toàn bộ hệ thần kinh cơ. Cái làm giảm sinh lý là thâm hụt calo sâu kéo dài, thiếu ngủ và rượu bia — không phải squat.',
      },
      {
        claim: 'Tập càng nhiều buổi càng nhanh to.',
        truth:
          'Cơ lớn lên lúc nghỉ. Quá tải mà không đủ ngủ/ăn thì chỉ tích mệt: dấu hiệu là tạ đứng yên 2–3 tuần, ngủ kém, hết hứng tập.',
      },
      {
        claim: 'Muốn có múi thì phải tập bụng mỗi ngày.',
        truth:
          'Múi hiện ra ở mức mỡ đủ thấp (nam thường dưới ~15%). Tập bụng làm dày cơ bụng nhưng không đốt mỡ bụng; phần quyết định nằm ở thâm hụt calo.',
      },
    ],
    sourceRef:
      'ISSN Protein & Exercise 2017; ISSN Diets & Body Composition 2017; Viện Dinh dưỡng 2016; QĐ 3594/QĐ-BYT 2024 (rau quả, muối)',
  },
]

/**
 * Bộ khuyến nghị theo giới. Trả undefined khi giới là 'other'/chưa rõ: khung số
 * ở đây là khung sinh lý hai chiều, gán bừa một bên còn tệ hơn không gán —
 * lúc đó chỉ dùng phác đồ theo mục tiêu.
 */
export function sexGuideFor(sex: string | undefined): SexGuide | undefined {
  return sexGuides.find((g) => g.sex === sex)
}
