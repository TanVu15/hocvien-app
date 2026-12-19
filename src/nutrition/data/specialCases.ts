import type { SpecialCaseProfile } from '@/types'

/**
 * Giáo án & chế độ ăn cho các trường hợp đặc thù.
 *
 * Cách dùng: chọn MỘT ca cho học viên. Ca ghi đè có chọn lọc lên phác đồ theo
 * mục tiêu (calo, đạm, béo) và lên khung buổi của trợ lý dựng giáo án; phần
 * không khai thì giữ nguyên logic chung. Mọi ca đều có `redFlags` — chạm vào
 * là chuyển học viên sang bác sĩ/chuyên khoa, PT không xử lý tiếp.
 *
 * NGƯỠNG: dùng mốc châu Á (WHO/IDF khu vực Tây Thái Bình Dương) vì người Việt
 * tích mỡ nội tạng ở BMI thấp hơn người Âu — thừa cân từ BMI 23, béo phì từ 25,
 * vòng eo nguy cơ nam ≥ 90 cm, nữ ≥ 80 cm.
 *
 * NGUỒN CHÍNH:
 * - Barakat et al., "Body Recomposition: Can Trained Individuals Build Muscle and
 *   Lose Fat at the Same Time?" (Strength Cond J 2020) — điều kiện tái cấu trúc.
 * - De Lorenzo et al. (2006) & Endotext "Thin Fat Obesity" — béo phì cân nặng
 *   bình thường / kiểu hình "thin-fat" đặc trưng ở châu Á.
 * - ACSM Position Stand: Appropriate Physical Activity Intervention Strategies for
 *   Weight Loss (Donnelly et al.) — 150→300 phút/tuần.
 * - IOC Consensus Statement on REDs (Mountjoy et al., BJSM 2023).
 * - International Evidence-based Guideline for the Assessment and Management of
 *   PCOS 2023 (Teede et al., J Clin Endocrinol Metab).
 * - ACOG Committee Opinion 804 — vận động trong và sau thai kỳ.
 * - PROT-AGE (Bauer 2013) & ESPEN Expert Group (Deutz 2014) — đạm cho người
 *   lớn tuổi; ICFSR/EWGSOP2 — tập kháng lực trị mất cơ do tuổi.
 * - Nhu cầu dinh dưỡng khuyến nghị cho người Việt Nam (Viện Dinh dưỡng, 2016);
 *   QĐ 3594/QĐ-BYT 2024 (muối < 5 g/ngày, rau quả ≥ 400 g/ngày).
 */

export const specialCases: SpecialCaseProfile[] = [
  // -------------------------------------------------------------------------
  {
    id: 'sc-skinny-fat',
    name: 'Skinny fat — gầy nhưng nhiều mỡ',
    shortName: 'Skinny fat',
    summary:
      'Cân nặng và BMI bình thường nhưng khối cơ ít, mỡ nhiều (nhất là quanh bụng). Vấn đề là THIẾU CƠ chứ không phải thừa cân.',
    appliesTo: 'any',
    whoItFits: [
      'BMI 18.5–24.9 nhưng %mỡ cao: nam ≥ 20%, nữ ≥ 30%.',
      'Vòng eo chạm mốc nguy cơ (nam ≥ 90 cm, nữ ≥ 80 cm) dù cân nặng "đẹp".',
      'Mặc quần áo trông gầy, cởi ra thì bụng mềm, tay chân nhỏ, vai xuôi.',
      'Tiền sử ăn kiêng nhiều lần, cardio nhiều mà chưa từng tập tạ nghiêm túc.',
      'Kiểu hình rất phổ biến ở người Việt/châu Á — tích mỡ nội tạng ở mức BMI thấp hơn người Âu.',
    ],
    detect: [
      { bmiMin: 17, bmiMax: 24.9, sex: 'male', bodyFatMin: 20 },
      { bmiMin: 17, bmiMax: 24.9, sex: 'female', bodyFatMin: 30 },
      { bmiMin: 17, bmiMax: 24.9, sex: 'male', waistMin: 90 },
      { bmiMin: 17, bmiMax: 24.9, sex: 'female', waistMin: 80 },
    ],
    training: {
      splitName: 'Full body ×3 (tái cấu trúc)',
      sessionsPerWeek: [3, 4],
      template: [
        {
          name: 'Toàn thân A',
          slots: [
            { group: 'Chân', count: 2 },
            { group: 'Lưng', count: 2 },
            { group: 'Ngực', count: 1 },
            { group: 'Vai', count: 1 },
            { group: 'Bụng', count: 1 },
          ],
        },
        {
          name: 'Toàn thân B',
          slots: [
            { group: 'Mông', count: 2 },
            { group: 'Ngực', count: 2 },
            { group: 'Lưng', count: 1 },
            { group: 'Tay sau', count: 1 },
            { group: 'Bụng', count: 1 },
          ],
        },
        {
          name: 'Toàn thân C',
          slots: [
            { group: 'Chân', count: 2 },
            { group: 'Lưng', count: 2 },
            { group: 'Vai', count: 1 },
            { group: 'Tay trước', count: 1 },
            { group: 'Bụng', count: 1 },
          ],
        },
      ],
      prescription: { sets: 3, reps: '6-10', restSeconds: 120 },
      priorities: [
        'Ưu tiên số một là TĂNG CƠ, không phải đốt mỡ. Người mới tập + %mỡ tương đối cao là đúng hai điều kiện thuận lợi nhất để tăng cơ và giảm mỡ cùng lúc (tái cấu trúc).',
        'Compound nặng làm trục: squat/leg press, hip hinge, đẩy ngang, kéo ngang, kéo dọc. Mỗi nhóm cơ chạm 2 lần/tuần.',
        'Rep 6–10 với tải đủ nặng (còn 2 rep dự trữ), tăng tạ đều — đây mới là thứ tạo thay đổi hình thể, không phải bài đốt mỡ.',
        'Kéo (lưng, vai sau) nhiều hơn đẩy theo tỷ lệ 1.5:1 — nhóm này gần như luôn có vai xuôi, lưng trên yếu.',
        'Đo vòng eo + chụp ảnh mỗi 4 tuần. Cân KHÔNG đổi mấy trong 3 tháng đầu là kết quả ĐÚNG: mỡ xuống, cơ lên.',
      ],
      avoid: [
        'Cardio cường độ cao mỗi ngày để "đốt mỡ" — ăn vào phục hồi và làm mất chính phần cơ đang cần xây.',
        'Thâm hụt calo sâu ngay từ đầu — người vốn đã ít cơ mà siết mạnh sẽ ra kết quả "gầy hơn nhưng vẫn mềm".',
        'Chỉ tập bụng và cardio để "hết mỡ bụng" — không có giảm mỡ cục bộ.',
        'Nhảy lên nhảy xuống giữa các giáo án mỗi 3 tuần: chưa kịp lũy tiến thì đã đổi.',
      ],
      cardio:
        '8 000–10 000 bước/ngày làm nền + tối đa 2 buổi cardio nhẹ 20–30 phút (đi bộ dốc, xe đạp) vào ngày không tập tạ. Không thêm HIIT trong 12 tuần đầu.',
    },
    nutrition: {
      // Quanh mức duy trì: đủ nguyên liệu xây cơ mà mỡ vẫn đi xuống nhờ đạm cao
      // + tập kháng lực (điều kiện tái cấu trúc của Barakat 2020).
      calorieFactor: [0.95, 1.05],
      weeklyWeightChangePct: [-0.25, 0.25],
      proteinPerKg: [2, 2.4],
      fatPerKg: [0.8, 1],
      rules: [
        'Ăn quanh mức DUY TRÌ, không cắt sâu. Đạm cao 2.0–2.4 g/kg là biến số quan trọng nhất của giai đoạn này.',
        'Chia đạm 4 bữa, mỗi bữa 25–40 g — nhóm này thường ăn sáng qua loa và dồn hết vào bữa tối.',
        'Giữ tinh bột quanh buổi tập để tập được nặng. Cắt carb ở người ít cơ chỉ làm tập yếu đi.',
        'Cắt calo lỏng (trà sữa, cà phê sữa, bia) trước khi động tới bữa cơm — thường đủ để cân đứng yên mà mỡ vẫn giảm.',
        'Sau 12–16 tuần nếu %mỡ vẫn cao và cơ đã lên rõ: chuyển sang thâm hụt nhẹ 10–15% trong 8–10 tuần, giữ nguyên đạm.',
      ],
    },
    phases: [
      {
        weeks: 'Tuần 1–4',
        focus: 'Dựng nền kỹ thuật & thói quen',
        detail:
          'Học 6 mẫu vận động cơ bản với tải nhẹ–vừa, 3 buổi/tuần. Ăn đúng mức duy trì, đạt chỉ tiêu đạm mỗi ngày. Chốt số đo nền: cân, vòng eo, ảnh 3 hướng.',
      },
      {
        weeks: 'Tuần 5–12',
        focus: 'Lũy tiến tải — giai đoạn ăn tiền',
        detail:
          'Tăng tạ hoặc tăng rep mỗi tuần ở bài chính. Giữ calo duy trì, đạm cao. Kỳ vọng: cân gần như đứng yên, vòng eo giảm 2–4 cm, tạ lên đều.',
      },
      {
        weeks: 'Tuần 13–24',
        focus: 'Chốt hướng theo kết quả',
        detail:
          'Vòng eo đã về mốc an toàn → chuyển sang tăng cơ nhẹ (+10% calo). Vòng eo còn cao → thâm hụt 10–15% trong 8–10 tuần rồi quay lại duy trì. Không làm cả hai cùng lúc.',
      },
    ],
    redFlags: [
      'Sụt cân không chủ đích, mệt kéo dài, rụng tóc nhiều → xét nghiệm tuyến giáp/thiếu máu trước khi tập nặng.',
      'Tiền sử rối loạn ăn uống hoặc ám ảnh cân nặng → không đặt mục tiêu %mỡ, chuyển sang chuyên gia tâm lý/dinh dưỡng lâm sàng.',
      'Vòng eo cao kèm đường huyết/mỡ máu bất thường → khám nội tiết song song với tập.',
    ],
    sourceRef:
      'Barakat 2020 (tái cấu trúc cơ thể); De Lorenzo 2006 & Endotext "Thin Fat Obesity" (béo phì cân nặng bình thường); WHO mốc BMI/vòng eo châu Á; ISSN Protein & Exercise 2017',
  },

  // -------------------------------------------------------------------------
  {
    id: 'sc-obese-beginner',
    name: 'Thừa cân – béo phì, mới bắt đầu tập',
    shortName: 'Béo phì mới tập',
    summary:
      'Khối mỡ lớn, thể lực nền thấp, khớp chịu tải kém. Việc của 12 tuần đầu là tạo thói quen bền và giữ khớp lành, không phải đốt tối đa calo.',
    appliesTo: 'any',
    whoItFits: [
      'BMI ≥ 25 (mốc châu Á) hoặc %mỡ nam ≥ 30%, nữ ≥ 40%.',
      'Hụt hơi khi leo 2–3 tầng thang; đau gối/gót khi đi bộ lâu.',
      'Đã giảm cân nhiều lần rồi tăng lại (yo-yo).',
    ],
    detect: [
      { bmiMin: 27.5 },
      { sex: 'male', bodyFatMin: 30 },
      { sex: 'female', bodyFatMin: 40 },
    ],
    training: {
      splitName: 'Full body ×2–3 (máy & ít va đập)',
      sessionsPerWeek: [2, 3],
      template: [
        {
          name: 'Toàn thân A',
          slots: [
            { group: 'Chân', count: 2 },
            { group: 'Lưng', count: 2 },
            { group: 'Ngực', count: 1 },
            { group: 'Bụng', count: 1 },
          ],
        },
        {
          name: 'Toàn thân B',
          slots: [
            { group: 'Mông', count: 2 },
            { group: 'Lưng', count: 1 },
            { group: 'Vai', count: 1 },
            { group: 'Ngực', count: 1 },
            { group: 'Bụng', count: 1 },
          ],
        },
      ],
      prescription: { sets: 2, reps: '10-15', restSeconds: 90 },
      preferEquipment: ['Máy', 'Cable', 'Smith Machine'],
      priorities: [
        'Máy và bài có điểm tựa (leg press, chest press, máy kéo, hip thrust) trước bài tự do — an toàn hơn và học viên tự tin hơn ngay buổi đầu.',
        'Tập kháng lực để GIỮ CƠ trong lúc giảm cân: giảm cân chỉ bằng ăn kiêng thì tới 25% phần cân mất là khối nạc.',
        'Đi bộ là công cụ mạnh nhất giai đoạn này: bắt đầu từ mức làm được, cộng thêm 1 000 bước/tuần cho tới 8 000–10 000 bước/ngày.',
        'Cardio tích luỹ dần tới 150 phút/tuần, hướng tới 200–300 phút/tuần — mốc gắn với việc GIỮ được cân sau khi giảm.',
        'Đo vòng eo mỗi 2 tuần: mỡ nội tạng giảm sớm hơn và nhanh hơn con số trên cân.',
      ],
      avoid: [
        'Chạy bộ, nhảy dây, burpee, box jump trong giai đoạn đầu — lực tác động lên gối/gót gấp nhiều lần trọng lượng, dễ chấn thương và bỏ tập.',
        'Buổi tập kiệt sức kiểu "đốt mỡ tối đa" — cảm giác thất bại là lý do bỏ tập số một.',
        'Nằm sấp/nằm ngửa liên tục nếu học viên khó thở; ưu tiên tư thế ngồi hoặc đứng.',
        'Cân mỗi ngày rồi tự đánh giá — dao động nước 1–2 kg làm nản.',
      ],
      cardio:
        'Đi bộ nhanh, xe đạp, máy elliptical, bơi. Bắt đầu 3 buổi × 15–20 phút, tăng dần tới 150 phút/tuần rồi 200–300 phút/tuần.',
    },
    nutrition: {
      calorieFactor: [0.8, 0.85],
      weeklyWeightChangePct: [-1, -0.5],
      // g/kg tính trên cân nặng THỰC TẾ (đang cao) — quy ra gam vẫn tương đương
      // 2.0+ g/kg cân nặng mục tiêu, đủ để giữ cơ khi thâm hụt.
      proteinPerKg: [1.4, 1.8],
      fatPerKg: [0.6, 0.8],
      rules: [
        'Đạm ghi theo cân nặng hiện tại ở mức 1.4–1.8 g/kg — quy ra gam thì tương đương ~2 g/kg cân nặng mục tiêu, đủ để giữ cơ mà không thành khẩu phần bất khả thi.',
        'Thâm hụt 15–20% TDEE, tương đương giảm 0.5–1% cân nặng/tuần. Người mỡ nhiều chịu được đầu trên của dải này.',
        'Rau ≥ 400 g/ngày và đạm mỗi bữa là hai đòn bẩy no bụng — no được thì mới theo được lâu.',
        'Cắt đồ uống có đường và rượu bia trước tiên; đây thường là 300–800 kcal/ngày ẩn.',
        'Đổi một phần cơm trắng sang khoai lang/yến mạch/gạo lứt để cùng khối lượng mà ít calo hơn, no lâu hơn.',
        'Đặt mục tiêu đầu tiên là giảm 5–10% cân nặng: đủ để cải thiện huyết áp, đường huyết và mỡ máu, và đủ gần để không bỏ cuộc.',
      ],
    },
    phases: [
      {
        weeks: 'Tuần 1–4',
        focus: 'Làm được và làm đều',
        detail:
          '2 buổi tạ/tuần trên máy + tăng bước chân hằng ngày. Chưa siết ăn gắt: chỉ cắt đồ uống ngọt/bia và đủ đạm mỗi bữa. Chỉ số theo dõi là số buổi đi tập, không phải cân nặng.',
      },
      {
        weeks: 'Tuần 5–12',
        focus: 'Vào thâm hụt & lũy tiến tải',
        detail:
          '3 buổi tạ + cardio tích luỹ 150 phút/tuần. Thâm hụt 15–20%. Kỳ vọng giảm 0.5–1%/tuần, vòng eo giảm đều.',
      },
      {
        weeks: 'Tuần 13–24',
        focus: 'Giữ tốc độ, thêm bài tự do',
        detail:
          'Chuyển dần sang bài tự do khi khớp và kỹ thuật cho phép. Sau 10–12 tuần siết liên tục thì 1–2 tuần ăn duy trì rồi vào lại.',
      },
    ],
    redFlags: [
      'Đau ngực, khó thở bất thường, choáng khi gắng sức → dừng buổi tập, đi khám tim mạch.',
      'Đang dùng thuốc huyết áp/tiểu đường → cần bác sĩ xác nhận trước khi tăng cường độ; theo dõi hạ đường huyết khi tập.',
      'Đau gối/lưng tăng dần sau mỗi buổi → giảm tải, chuyển bài, cần thiết thì đi khám cơ xương khớp.',
    ],
    sourceRef:
      'ACSM Position Stand — Physical Activity Strategies for Weight Loss (Donnelly et al.); WHO mốc BMI châu Á; ISSN Diets & Body Composition 2017; QĐ 3594/QĐ-BYT 2024',
  },

  // -------------------------------------------------------------------------
  {
    id: 'sc-hardgainer',
    name: 'Gầy kinh niên, khó tăng cân',
    shortName: 'Gầy khó tăng',
    summary:
      'Ăn "nhiều" theo cảm giác nhưng cân không nhúc nhích. Gần như luôn là vấn đề tổng calo ghi nhận thiếu, cộng NEAT cao và dạ dày nhỏ.',
    appliesTo: 'any',
    whoItFits: [
      'BMI ≤ 18.5, hoặc cân nặng đứng yên nhiều năm dù đã "cố ăn".',
      'Hay bỏ bữa, ăn nhanh no, ít khi ăn vặt.',
      'Nghề vận động nhiều hoặc rất bồn chồn (NEAT cao).',
    ],
    detect: [{ bmiMax: 18.5 }],
    training: {
      splitName: 'Full body ×3 (compound nặng)',
      sessionsPerWeek: [3, 4],
      template: [
        {
          name: 'Toàn thân A',
          slots: [
            { group: 'Chân', count: 2 },
            { group: 'Ngực', count: 2 },
            { group: 'Lưng', count: 2 },
            { group: 'Vai', count: 1 },
          ],
        },
        {
          name: 'Toàn thân B',
          slots: [
            { group: 'Mông', count: 2 },
            { group: 'Lưng', count: 2 },
            { group: 'Ngực', count: 1 },
            { group: 'Tay trước', count: 1 },
            { group: 'Tay sau', count: 1 },
          ],
        },
      ],
      prescription: { sets: 3, reps: '6-10', restSeconds: 150 },
      priorities: [
        'Ít bài, nặng, nghỉ đủ dài (2–3 phút). Mục tiêu mỗi tuần là thêm tạ hoặc thêm rep ở bài chính.',
        'Volume vừa phải (10–14 set/nhóm cơ/tuần) — thêm set chỉ làm đốt thêm calo mà nhóm này vốn đã thiếu calo.',
        'Buổi tập gọn 45–60 phút, 3 buổi/tuần. Đủ nghỉ mới lên cân được.',
      ],
      avoid: [
        'Cardio nhiều: mỗi buổi chạy 45 phút là một phần thặng dư bị xoá.',
        'Tập tới kiệt sức mỗi set — kéo dài thời gian hồi phục mà không đổi lại được nhiều cơ hơn.',
        'Đổi giáo án liên tục: không lũy tiến được thì không có tín hiệu tăng cơ.',
      ],
      cardio: 'Tối đa 1–2 buổi nhẹ 15–20 phút/tuần cho tim mạch. Không thêm nữa.',
    },
    nutrition: {
      calorieFactor: [1.15, 1.2],
      weeklyWeightChangePct: [0.25, 0.5],
      proteinPerKg: [1.6, 2],
      fatPerKg: [1, 1.2],
      rules: [
        'Thặng dư 15–20% TDEE. Nhóm này ước lượng lượng ăn của mình sai nhiều nhất — bắt ghi lại 3 ngày ăn thật trước khi kết luận "ăn nhiều rồi".',
        'Chia 5–6 bữa nhỏ thay vì 3 bữa lớn: dạ dày nhỏ là rào cản thật, không phải do lười ăn.',
        'Ưu tiên món đậm calo mà dễ nuốt: sữa nguyên kem, bơ đậu phộng, dầu ô liu rưới vào cơm, chuối, gạo trắng, thịt xay. Sữa lắc tự pha (sữa + chuối + yến mạch + bơ đậu phộng) rẻ hơn mass gainer và ít gây đầy bụng hơn.',
        'Giảm bớt rau/đồ nhiều xơ trong bữa chính — no bụng mà không mang lại calo. Xơ để dành cho bữa phụ.',
        'Uống calo giữa các bữa, không uống ngay trước bữa ăn.',
        'Mốc tăng: 0.25–0.5% cân nặng/tuần. 3 tuần không nhích thì cộng thêm 200–300 kcal, đừng chờ.',
      ],
    },
    phases: [
      {
        weeks: 'Tuần 1–2',
        focus: 'Đo thật',
        detail:
          'Ghi lại ăn uống 3 ngày (2 ngày thường + 1 ngày cuối tuần) và cân buổi sáng mỗi ngày. Gần như luôn phát hiện tổng calo thấp hơn học viên tưởng 500–800 kcal.',
      },
      {
        weeks: 'Tuần 3–12',
        focus: 'Thặng dư đều + lũy tiến tải',
        detail:
          '3 buổi tạ/tuần, thêm tạ mỗi tuần. Ăn theo lịch chứ không theo cảm giác đói. Kỳ vọng +0.5–1 kg/tháng.',
      },
      {
        weeks: 'Tuần 13–24',
        focus: 'Kiểm soát chất lượng phần tăng',
        detail:
          'Tăng > 0.5%/tuần và vòng bụng nhích lên → hạ thặng dư về +5–10%. Tiếp tục cho tới khi đạt mốc cân mong muốn rồi chuyển sang duy trì 8–12 tuần.',
      },
    ],
    redFlags: [
      'Sụt cân không chủ đích kèm mệt, sốt nhẹ, ra mồ hôi đêm → khám nội tổng quát trước.',
      'Ăn nhiều mà vẫn sụt cân, tim đập nhanh, run tay → kiểm tra cường giáp.',
      'Đầy bụng, đau bụng, tiêu chảy kéo dài → khám tiêu hoá (kém hấp thu, celiac, nhiễm ký sinh trùng).',
    ],
    sourceRef:
      'ISSN Protein & Exercise 2017; ISSN Diets & Body Composition 2017; Viện Dinh dưỡng 2016',
  },

  // -------------------------------------------------------------------------
  {
    id: 'sc-postpartum',
    name: 'Nữ sau sinh',
    shortName: 'Sau sinh',
    summary:
      'Sàn chậu và thành bụng cần thời gian phục hồi. Thứ tự đúng là thở → sàn chậu → core chống chuyển động → tải nặng, không bỏ bước nào.',
    appliesTo: 'female',
    whoItFits: [
      'Trong vòng 12 tháng sau sinh thường hoặc sinh mổ.',
      'Bụng còn "phồng thành gờ" khi gập người — dấu hiệu tách cơ thẳng bụng (diastasis recti).',
      'Rỉ nước tiểu khi ho, hắt hơi, nhảy — rối loạn sàn chậu, rất phổ biến và ĐIỀU TRỊ ĐƯỢC.',
    ],
    detect: [
      {
        sex: 'female',
        keywords: ['sau sinh', 'sinh con', 'hậu sản', 'sinh mổ', 'tách cơ bụng', 'diastasis'],
      },
    ],
    training: {
      splitName: 'Full body ×2–3 (phục hồi sàn chậu & thành bụng)',
      sessionsPerWeek: [2, 3],
      template: [
        {
          name: 'Toàn thân A',
          slots: [
            { group: 'Chân', count: 2 },
            { group: 'Lưng', count: 2 },
            { group: 'Bụng', count: 1 },
          ],
        },
        {
          name: 'Toàn thân B',
          slots: [
            { group: 'Mông', count: 2 },
            { group: 'Lưng', count: 1 },
            { group: 'Ngực', count: 1 },
            { group: 'Bụng', count: 1 },
          ],
        },
      ],
      prescription: { sets: 2, reps: '10-15', restSeconds: 90 },
      preferEquipment: ['Máy', 'Cable', 'Bodyweight', 'Dumbbell'],
      priorities: [
        'Chờ bác sĩ sản cho phép vận động trở lại (thường mốc 6 tuần, sinh mổ lâu hơn) trước khi bắt đầu tập tạ.',
        'Bắt đầu bằng thở cơ hoành + co sàn chậu (Kegel) hằng ngày — có bằng chứng tốt: giảm ~37% nguy cơ tiểu không kiểm soát và ~56% nguy cơ sa tạng chậu.',
        'Core theo hướng CHỐNG chuyển động: dead bug, bird dog, pallof press, plank nghiêng theo mức chịu được — không phải gập bụng.',
        'Tạ nhẹ–vừa với bài có điểm tựa; tăng tải từ từ theo tuần. Sau sinh vẫn nên tập tạ, chỉ là vào đúng thứ tự.',
        'Kiểm tra dấu hiệu "doming" (bụng phồng thành gờ dọc giữa) ở mỗi bài core — thấy là giảm tải hoặc đổi bài, không cố.',
        'Thở ra khi gắng sức, không nín hơi rặn (Valsalva) — áp lực ổ bụng dồn xuống sàn chậu đang yếu.',
      ],
      avoid: [
        'Gập bụng, ngồi dậy, nâng hai chân, plank giữ lâu trong giai đoạn đầu — tăng áp lực lên đường trắng đang giãn.',
        'Chạy bộ, nhảy dây, HIIT trước tuần 12 và trước khi hết rỉ nước tiểu.',
        'Nâng tạ tối đa (1–3 rep) và bài nín hơi nặng.',
        'So sánh với "người ta 3 tháng đã lấy lại dáng" — tiến độ phụ thuộc ca sinh, giấc ngủ và việc cho bú.',
      ],
      cardio:
        'Đi bộ với xe đẩy là lựa chọn tốt nhất 3 tháng đầu. Xe đạp, bơi (sau khi hết sản dịch). Chạy chỉ khi đã hết rỉ nước tiểu và qua bài kiểm tra nhảy tại chỗ không triệu chứng.',
    },
    nutrition: {
      // Không siết cân trong giai đoạn phục hồi/cho bú.
      calorieFactor: [1, 1.1],
      weeklyWeightChangePct: [0, 0.25],
      proteinPerKg: [1.8, 2.2],
      fatPerKg: [0.9, 1.1],
      rules: [
        'ĐANG CHO BÚ THÌ KHÔNG SIẾT CÂN. Nhu cầu tăng thêm khoảng 500 kcal/ngày trong 6 tháng đầu cho bú hoàn toàn — cắt calo sẽ làm tụt sữa và kiệt sức.',
        'Đạm 1.8–2.2 g/kg: vừa phục hồi mô, vừa giữ cơ trong giai đoạn ngủ ít.',
        'Sắt và canxi là hai vi chất quan trọng nhất giai đoạn này (mất máu khi sinh + cho bú). Duy trì viên bổ sung theo chỉ định của bác sĩ sản.',
        'Nước 2.5–3 lít/ngày khi cho bú.',
        'Ăn được thứ chuẩn bị sẵn quan trọng hơn ăn "chuẩn": trứng luộc, sữa chua, sữa, chuối, cơm nắm để sẵn — mẹ mới sinh không có thời gian nấu ba bữa.',
        'Sau khi cai sữa mới đặt mục tiêu giảm mỡ, và giảm chậm 0.5%/tuần.',
      ],
    },
    phases: [
      {
        weeks: 'Tuần 0–6 (sau khi bác sĩ cho phép)',
        focus: 'Thở & sàn chậu',
        detail:
          'Thở cơ hoành, co sàn chậu, đi bộ nhẹ. Chưa tập tạ. Sinh mổ thì mốc này dài hơn, theo chỉ định bác sĩ.',
      },
      {
        weeks: 'Tuần 6–12',
        focus: 'Core chống chuyển động + tạ nhẹ',
        detail:
          'Dead bug, bird dog, pallof press. Bài tạ có điểm tựa, 2 buổi/tuần, tải nhẹ. Theo dõi doming và rỉ nước tiểu ở mỗi buổi.',
      },
      {
        weeks: 'Tháng 3–6',
        focus: 'Trở lại tập tạ bình thường',
        detail:
          'Tăng tải và độ khó dần, thêm bài đứng và bài tự do. Chỉ thêm chạy/nhảy khi không còn triệu chứng sàn chậu.',
      },
      {
        weeks: 'Tháng 6–12',
        focus: 'Mục tiêu hình thể',
        detail:
          'Khi đã cai sữa và sàn chậu ổn: đặt mục tiêu giảm mỡ hoặc tăng cơ như học viên bình thường.',
      },
    ],
    redFlags: [
      'Rỉ nước tiểu/phân, cảm giác nặng hoặc phồng ở vùng chậu → chuyên khoa sàn chậu (vật lý trị liệu sàn chậu), không tự tập tiếp.',
      'Khoảng tách cơ bụng > 2–3 đốt ngón tay không cải thiện sau 8–12 tuần tập đúng → khám chuyên khoa.',
      'Đau vùng khớp mu/khớp cùng chậu khi đi lại → dừng bài một chân, đi khám.',
      'Chảy máu âm đạo bất thường, sốt, đau vết mổ tăng → bác sĩ sản ngay.',
      'Khí sắc trầm, mất ngủ dù con ngủ, mất hứng thú kéo dài → tầm soát trầm cảm sau sinh.',
    ],
    sourceRef:
      'ACOG Committee Opinion 804 (vận động sau sinh); tổng quan hệ thống về tập luyện cho diastasis recti (Scientific Reports 2025; scoping review 2024); bằng chứng "moderate" về tập cơ sàn chậu giảm tiểu không kiểm soát & sa tạng chậu; Viện Dinh dưỡng 2016 (nhu cầu bà mẹ cho con bú)',
  },

  // -------------------------------------------------------------------------
  {
    id: 'sc-menopause',
    name: 'Nữ tiền mãn kinh & mãn kinh',
    shortName: 'Tiền mãn kinh',
    summary:
      'Estrogen giảm kéo theo mất cơ, mất xương và mỡ dồn về bụng. Đây là giai đoạn cần tập NẶNG hơn chứ không phải nhẹ đi.',
    appliesTo: 'female',
    whoItFits: [
      'Nữ từ khoảng 45 tuổi, chu kỳ thất thường hoặc đã mãn kinh.',
      'Cân nặng gần như cũ nhưng mỡ chuyển về vòng bụng, quần áo chật eo.',
      'Ngủ kém, bốc hoả, tâm trạng dao động, phục hồi sau tập chậm hơn trước.',
    ],
    detect: [{ sex: 'female', ageMin: 45 }],
    training: {
      splitName: 'Upper/Lower ×3–4 (tải nặng + tải xương)',
      sessionsPerWeek: [3, 4],
      template: [
        {
          name: 'Thân dưới A',
          slots: [
            { group: 'Chân', count: 2 },
            { group: 'Mông', count: 2 },
            { group: 'Bụng', count: 1 },
          ],
        },
        {
          name: 'Thân trên A',
          slots: [
            { group: 'Lưng', count: 2 },
            { group: 'Ngực', count: 2 },
            { group: 'Vai', count: 1 },
          ],
        },
        {
          name: 'Thân dưới B',
          slots: [
            { group: 'Mông', count: 2 },
            { group: 'Chân', count: 2 },
            { group: 'Bụng', count: 1 },
          ],
        },
      ],
      prescription: { sets: 3, reps: '5-8', restSeconds: 150 },
      priorities: [
        'Tải nặng là ưu tiên số một: 5–8 rep với 2–3 rep dự trữ ở bài compound. Tạ nhẹ nhiều rep không đủ kích thích để giữ cơ và xương ở giai đoạn này.',
        'Tải lên xương: bài đứng chịu tải (squat, deadlift, bước lên bục, farmer carry). Người chưa có vấn đề xương khớp có thể thêm bật nhảy nhẹ, tiếp đất chủ động — nghiên cứu cho thấy hiệu quả tốt với mật độ xương.',
        'Đủ 3 buổi tạ/tuần, mỗi nhóm cơ 2 lần/tuần.',
        'Thêm bài thăng bằng và bài một chân — phòng ngã là mục tiêu sức khoẻ dài hạn quan trọng nhất.',
        'Phục hồi chậm hơn trước là bình thường: giữ số buổi, giảm số bài mỗi buổi thay vì bỏ buổi.',
      ],
      avoid: [
        'Giáo án "tạ hồng 2 kg × 20 rep" — không tạo được kích thích cần thiết.',
        'Cardio kéo dài thay cho tập tạ: giúp tim mạch nhưng không cứu được cơ và xương.',
        'Bật nhảy mạnh nếu đã chẩn đoán loãng xương hoặc có tiền sử gãy xương do loãng xương.',
        'Ăn kiêng thấp calo kéo dài — đẩy nhanh mất cơ và mất xương.',
      ],
      cardio:
        '150 phút/tuần cường độ vừa cho tim mạch, xếp vào ngày không tập tạ hoặc sau buổi tạ. Đi bộ nhanh, đạp xe, bơi.',
    },
    nutrition: {
      calorieFactor: [0.95, 1.05],
      weeklyWeightChangePct: [-0.25, 0.25],
      // Đề kháng đồng hoá tăng theo tuổi → cần đạm cao hơn để đạt cùng đáp ứng.
      proteinPerKg: [1.6, 2.2],
      fatPerKg: [0.9, 1.1],
      proteinPerMealFloorG: 30,
      rules: [
        'Đạm 1.6–2.2 g/kg, mỗi bữa 30–40 g. Cơ thể lớn tuổi đáp ứng kém hơn với cùng lượng đạm (đề kháng đồng hoá) nên liều mỗi bữa phải cao hơn thời trẻ.',
        'Canxi 1 000 mg/ngày + vitamin D 15 µg/ngày (600 IU) — không đủ hai thứ này thì tập tạ cũng không giữ được xương.',
        'Không thâm hụt sâu. Muốn giảm mỡ thì cắt 10–15% và kéo dài hơn, giữ nguyên đạm.',
        'Giấc ngủ là đòn bẩy lớn nhất và cũng là thứ hỏng nhiều nhất giai đoạn này: hạ nhiệt độ phòng, cắt caffeine sau 14 h, hạn chế rượu (rượu làm bốc hoả và phá giấc ngủ nặng hơn).',
        'Không có thực phẩm bổ sung nào thay được liệu pháp nội tiết. Học viên có triệu chứng nặng thì tư vấn đi khám phụ khoa/nội tiết, đừng bán thực phẩm chức năng.',
      ],
    },
    phases: [
      {
        weeks: 'Tuần 1–6',
        focus: 'Xây kỹ thuật để tập được nặng',
        detail:
          'Học mẫu vận động với tải vừa (8–12 rep), dựng thói quen 3 buổi/tuần. Chốt số đo nền; nếu có điều kiện thì đo mật độ xương.',
      },
      {
        weeks: 'Tuần 7–16',
        focus: 'Vào tải nặng',
        detail:
          'Chuyển bài chính về 5–8 rep, nghỉ 2–3 phút. Thêm bài chịu tải đứng và thăng bằng. Ăn quanh mức duy trì với đạm cao.',
      },
      {
        weeks: 'Tháng 5 trở đi',
        focus: 'Duy trì dài hạn',
        detail:
          'Giữ 3 buổi/tuần quanh năm — mất cơ và mất xương chỉ dừng khi còn tập. Đánh giá lại mỗi 12 tuần.',
      },
    ],
    redFlags: [
      'Đã chẩn đoán loãng xương hoặc từng gãy xương do chấn thương nhẹ → cần chương trình riêng, tránh gập-xoay cột sống chịu tải; phối hợp bác sĩ.',
      'Chảy máu âm đạo sau khi đã mãn kinh → khám phụ khoa ngay, không phải chuyện của PT.',
      'Đau ngực, hụt hơi bất thường khi gắng sức → tầm soát tim mạch (nguy cơ tim mạch tăng sau mãn kinh).',
    ],
    sourceRef:
      'Tổng quan & phân tích gộp về tập kháng lực và mật độ xương ở phụ nữ sau mãn kinh (PMC 2023, 2025); PROT-AGE 2013 & ESPEN 2014 (đề kháng đồng hoá, đạm theo bữa); Viện Dinh dưỡng 2016 (canxi, vitamin D)',
  },

  // -------------------------------------------------------------------------
  {
    id: 'sc-pcos',
    name: 'Nữ có hội chứng buồng trứng đa nang (PCOS)',
    shortName: 'PCOS',
    summary:
      'Kháng insulin là gốc của phần lớn triệu chứng. Tập kháng lực + vận động đều đặn cải thiện chuyển hoá ngay cả khi cân nặng chưa đổi.',
    appliesTo: 'female',
    whoItFits: [
      'Đã được bác sĩ chẩn đoán PCOS, hoặc có chu kỳ thưa/mất kinh + dấu hiệu cường androgen (mụn, rậm lông, rụng tóc kiểu nam).',
      'Dễ tăng cân vùng bụng, thèm tinh bột, mệt sau bữa ăn nhiều đường.',
      'Có thể có gai đen ở gáy/nách — dấu hiệu kháng insulin.',
    ],
    detect: [
      {
        sex: 'female',
        keywords: ['pcos', 'buồng trứng đa nang', 'kháng insulin'],
      },
    ],
    training: {
      splitName: 'Full body ×3 + cardio đều',
      sessionsPerWeek: [3, 4],
      template: [
        {
          name: 'Toàn thân A',
          slots: [
            { group: 'Chân', count: 2 },
            { group: 'Lưng', count: 2 },
            { group: 'Ngực', count: 1 },
            { group: 'Bụng', count: 1 },
          ],
        },
        {
          name: 'Toàn thân B',
          slots: [
            { group: 'Mông', count: 2 },
            { group: 'Lưng', count: 1 },
            { group: 'Vai', count: 1 },
            { group: 'Ngực', count: 1 },
            { group: 'Bụng', count: 1 },
          ],
        },
      ],
      prescription: { sets: 3, reps: '8-12', restSeconds: 90 },
      priorities: [
        'Tập kháng lực 2–3 buổi/tuần, 8–10 bài, 2–3 set × 8–12 rep — đúng liều mà hướng dẫn quốc tế 2023 khuyến nghị.',
        'Cộng 150 phút/tuần cardio cường độ vừa. Tổng vận động quan trọng hơn kiểu vận động.',
        'Cơ bắp là "kho chứa" glucose lớn nhất: thêm cơ = tăng khả năng dung nạp tinh bột, cải thiện insulin đói ngay cả khi cân nặng chưa giảm.',
        'Đi bộ 10–15 phút sau bữa ăn chính — biện pháp đơn giản nhất để hạ đường huyết sau ăn.',
        'Đặt mục tiêu theo hiệu suất (tạ lên, đi bộ đều) chứ không chỉ theo cân — nhóm này giảm cân chậm hơn và dễ nản.',
      ],
      avoid: [
        'Tập kiệt sức mỗi ngày + ăn rất ít: làm tăng stress, ngủ kém và thường phản tác dụng.',
        'Bỏ hẳn tinh bột: không cần thiết, khó theo lâu và làm hiệu suất tập tụt.',
        'Hứa hẹn chữa khỏi PCOS bằng tập luyện — PT hỗ trợ chuyển hoá, việc điều trị là của bác sĩ.',
      ],
      cardio:
        '150 phút/tuần cường độ vừa (đi bộ nhanh, đạp xe) + đi bộ sau ăn. Có thể thay một buổi bằng interval nếu học viên thích và phục hồi tốt.',
    },
    nutrition: {
      calorieFactor: [0.85, 0.9],
      weeklyWeightChangePct: [-0.75, -0.5],
      proteinPerKg: [1.6, 2.2],
      fatPerKg: [0.8, 1],
      rules: [
        'Giảm 5–10% cân nặng đã đủ để phục hồi rụng trứng ở một tỷ lệ đáng kể phụ nữ PCOS thừa cân — đó là mục tiêu đầu tiên, không phải con số cân "đẹp".',
        'Không có chế độ ăn đặc hiệu cho PCOS: thâm hụt calo là yếu tố quyết định. Low-carb không hơn các chế độ khác khi bằng calo và đạm.',
        'Ưu tiên tinh bột nguyên hạt + đủ đạm và xơ mỗi bữa để giảm đỉnh đường huyết sau ăn (gạo lứt, khoai lang, yến mạch thay một phần gạo trắng).',
        'Đạm cao giúp no và giữ cơ — nhóm này thường siết cân nhiều lần và mất cơ theo.',
        'Giấc ngủ và stress ảnh hưởng trực tiếp lên kháng insulin; ngủ < 6 h/đêm làm hỏng phần lớn nỗ lực ăn uống.',
        'Bổ sung inositol/berberine đang được nhắc nhiều nhưng vẫn là chỉ định của bác sĩ, không phải của PT.',
      ],
    },
    phases: [
      {
        weeks: 'Tuần 1–8',
        focus: 'Vận động đều + đủ đạm',
        detail:
          '3 buổi tạ + đi bộ sau ăn. Chưa cần thâm hụt gắt: chỉ cần đều đặn và đủ đạm đã cải thiện insulin.',
      },
      {
        weeks: 'Tuần 9–24',
        focus: 'Giảm 5–10% cân nặng',
        detail:
          'Thâm hụt 10–15%, tốc độ 0.5%/tuần. Theo dõi chu kỳ kinh song song với cân — chu kỳ đều lại là chỉ dấu tốt hơn cả con số cân.',
      },
      {
        weeks: 'Sau tuần 24',
        focus: 'Giữ và xây cơ',
        detail:
          'Về mức duy trì, tiếp tục tăng tải. Cân nặng giữ được mới là kết quả; PCOS là chuyện quản lý dài hạn.',
      },
    ],
    redFlags: [
      'Chưa có chẩn đoán chính thức → hướng học viên đi khám nội tiết/phụ khoa, PT không chẩn đoán.',
      'Đang điều trị hiếm muộn hoặc dùng thuốc (metformin, thuốc kích rụng trứng) → phối hợp với bác sĩ trước khi vào thâm hụt calo.',
      'Có dấu hiệu rối loạn ăn uống (rất hay đi kèm PCOS) → chuyển chuyên gia, ngừng đặt mục tiêu cân nặng.',
    ],
    sourceRef:
      'International Evidence-based Guideline for the Assessment and Management of PCOS 2023 (Teede et al.); phân tích gộp so sánh các hình thức tập luyện trong PCOS (PMC 2025)',
  },

  // -------------------------------------------------------------------------
  {
    id: 'sc-reds',
    name: 'Ăn thiếu năng lượng kéo dài (REDs)',
    shortName: 'Thiếu năng lượng',
    summary:
      'Ăn quá ít so với mức vận động trong thời gian dài. Hệ quả: mất kinh, mất xương, mất cơ, mệt và khí sắc kém. Việc cần làm là ĂN THÊM, không phải tập thêm.',
    appliesTo: 'any',
    whoItFits: [
      'Năng lượng khả dụng < 30 kcal/kg khối nạc/ngày (calo ăn vào trừ calo tập, chia cho khối nạc).',
      'Nữ: chu kỳ kinh thưa dần hoặc mất hẳn mà không do thai kỳ.',
      'Nam: giảm ham muốn, mệt kéo dài, tạ tụt dù vẫn tập đều.',
      'Hay ốm vặt, dễ chấn thương/nứt xương do mỏi, lạnh tay chân, tóc rụng, ngủ kém.',
      'Ăn kiêng nhiều năm, sợ tinh bột, tập cardio rất nhiều.',
    ],
    detect: [
      { sex: 'female', bmiMax: 18.5 },
      {
        keywords: ['mất kinh', 'rối loạn ăn uống', 'nhịn ăn', 'reds'],
      },
    ],
    training: {
      splitName: 'Full body ×2–3 (giảm tải, ưu tiên tạ)',
      sessionsPerWeek: [2, 3],
      template: [
        {
          name: 'Toàn thân A',
          slots: [
            { group: 'Chân', count: 1 },
            { group: 'Lưng', count: 2 },
            { group: 'Ngực', count: 1 },
          ],
        },
        {
          name: 'Toàn thân B',
          slots: [
            { group: 'Mông', count: 1 },
            { group: 'Lưng', count: 1 },
            { group: 'Vai', count: 1 },
            { group: 'Chân', count: 1 },
          ],
        },
      ],
      prescription: { sets: 2, reps: '8-12', restSeconds: 120 },
      preferEquipment: ['Máy', 'Cable', 'Dumbbell'],
      priorities: [
        'Giảm tổng khối lượng tập trước, ăn thêm song song. Đây là ca duy nhất mà "tập ít đi" là chỉ định.',
        'Giữ lại tập kháng lực với tải vừa để bảo vệ xương và cơ; cắt phần cardio.',
        'Mục tiêu 8–12 tuần đầu là phục hồi: cân lên, chu kỳ trở lại, ngủ tốt hơn, tạ giữ được. Không đặt mục tiêu hình thể.',
        'Đưa học viên tới bác sĩ và chuyên gia dinh dưỡng lâm sàng — PT không xử lý một mình ca này.',
      ],
      avoid: [
        'Mọi hình thức thâm hụt calo, nhịn gián đoạn, "detox".',
        'Cardio cường độ cao và tập mỗi ngày.',
        'Cân hằng ngày và đo %mỡ — làm nặng thêm nỗi ám ảnh với con số.',
        'Bài bật nhảy nếu nghi ngờ mật độ xương thấp hoặc từng nứt xương do mỏi.',
      ],
      cardio:
        'Tạm ngừng cardio có chủ đích trong giai đoạn phục hồi. Đi lại sinh hoạt bình thường là đủ.',
    },
    nutrition: {
      calorieFactor: [1.1, 1.2],
      weeklyWeightChangePct: [0.25, 0.5],
      proteinPerKg: [1.6, 2],
      fatPerKg: [1, 1.2],
      rules: [
        'Ăn TRÊN mức duy trì cho tới khi các dấu hiệu (chu kỳ kinh, năng lượng, giấc ngủ, tạ) phục hồi.',
        'Giữ năng lượng khả dụng ≥ 30 kcal/kg khối nạc/ngày, hướng tới 45 kcal/kg khối nạc/ngày là mức tối ưu.',
        'Tăng calo từ từ (+ 200–300 kcal mỗi 1–2 tuần) để đường tiêu hoá thích nghi và học viên chịu được về mặt tâm lý.',
        'Không kiêng nhóm thực phẩm nào. Đưa lại tinh bột và chất béo — hai thứ nhóm này cắt đầu tiên và cũng là hai thứ cần nhất.',
        'Canxi và vitamin D theo khuyến nghị; xem xét đo mật độ xương nếu mất kinh > 6 tháng.',
      ],
    },
    phases: [
      {
        weeks: 'Tuần 1–4',
        focus: 'Dừng đào sâu',
        detail:
          'Cắt cardio, giảm buổi tập xuống 2. Tăng calo về mức duy trì. Chuyển học viên đi khám (nội tiết, dinh dưỡng lâm sàng).',
      },
      {
        weeks: 'Tuần 5–12',
        focus: 'Nạp lại',
        detail:
          'Ăn trên duy trì 10–20%. Giữ 2–3 buổi tạ nhẹ. Theo dõi dấu hiệu phục hồi, không theo dõi cân nặng trước mặt học viên.',
      },
      {
        weeks: 'Sau tuần 12',
        focus: 'Trở lại tập bình thường',
        detail:
          'Chỉ khi chu kỳ/nội tiết và năng lượng đã phục hồi, và có xác nhận của bác sĩ, mới quay lại đặt mục tiêu hình thể — bắt đầu bằng giai đoạn tăng cơ, không phải giảm mỡ.',
      },
    ],
    redFlags: [
      'Mất kinh > 3 tháng → bắt buộc khám phụ khoa/nội tiết.',
      'Có dấu hiệu rối loạn ăn uống (ăn vô độ, tự gây nôn, tập bù, ám ảnh cân nặng) → chuyển chuyên khoa tâm thần/dinh dưỡng lâm sàng, PT dừng vai trò chính.',
      'Nứt xương do mỏi, nhịp tim rất chậm, ngất, hạ huyết áp tư thế → cấp cứu/khám ngay.',
    ],
    sourceRef:
      'IOC Consensus Statement on Relative Energy Deficiency in Sport — REDs (Mountjoy et al., BJSM 2023); ISSN Female Athlete 2023',
  },

  // -------------------------------------------------------------------------
  {
    id: 'sc-sarcopenia',
    name: 'Trung niên & lớn tuổi — chống mất cơ',
    shortName: 'Lớn tuổi',
    summary:
      'Từ 50 tuổi, mỗi thập kỷ mất dần cơ và mất sức nhanh hơn mất cơ. Mục tiêu là sức mạnh, tốc độ co cơ và khả năng không ngã.',
    appliesTo: 'any',
    whoItFits: [
      'Từ 55 tuổi trở lên, hoặc trên 50 và ít vận động nhiều năm.',
      'Đứng lên khỏi ghế phải chống tay; đi chậm lại; hay hụt hơi khi leo cầu thang.',
      'Đã từng ngã hoặc sợ ngã.',
    ],
    detect: [{ ageMin: 55 }],
    training: {
      splitName: 'Full body ×2–3 (sức mạnh · lực nổ · thăng bằng)',
      sessionsPerWeek: [2, 3],
      template: [
        {
          name: 'Toàn thân A',
          slots: [
            { group: 'Chân', count: 2 },
            { group: 'Lưng', count: 2 },
            { group: 'Ngực', count: 1 },
            { group: 'Bụng', count: 1 },
          ],
        },
        {
          name: 'Toàn thân B',
          slots: [
            { group: 'Mông', count: 2 },
            { group: 'Chân', count: 1 },
            { group: 'Lưng', count: 1 },
            { group: 'Vai', count: 1 },
            { group: 'Bụng', count: 1 },
          ],
        },
      ],
      prescription: { sets: 3, reps: '8-12', restSeconds: 120 },
      preferEquipment: ['Máy', 'Cable', 'Smith Machine'],
      priorities: [
        'Tập kháng lực lũy tiến là can thiệp có bằng chứng mạnh nhất cho mất cơ do tuổi — mạnh hơn mọi thực phẩm bổ sung.',
        'Tập LỰC NỔ ở pha đẩy: đẩy/đứng lên NHANH, hạ xuống có kiểm soát. Sức mạnh tốc độ mất nhanh hơn khối cơ và là thứ quyết định có ngã hay không.',
        'Bài đứng lên ngồi xuống, bước lên bục, xách vật nặng đi bộ — dịch thẳng ra sinh hoạt hằng ngày.',
        'Thăng bằng mỗi buổi: đứng một chân, đi nối gót, có điểm vịn.',
        'Tăng tải chậm nhưng phải tăng. "Tập nhẹ cho an toàn" mãi là cách chắc chắn nhất để tiếp tục yếu đi.',
      ],
      avoid: [
        'Bài nín hơi rặn nặng nếu có tăng huyết áp — thở đều, không Valsalva.',
        'Gập-xoay cột sống chịu tải ở người loãng xương.',
        'Bật nhảy tiếp đất mạnh khi chưa đủ sức mạnh nền hoặc đã loãng xương.',
        'Chạy theo cảm giác "phải mệt mới hiệu quả" — mệt quá làm mất buổi kế tiếp.',
      ],
      cardio:
        'Đi bộ nhanh 20–30 phút, 3–5 buổi/tuần; đạp xe, bơi nếu khớp đau. Cộng dồn trong ngày cũng tính.',
    },
    nutrition: {
      calorieFactor: [0.95, 1.05],
      weeklyWeightChangePct: [-0.25, 0.25],
      proteinPerKg: [1.2, 1.6],
      fatPerKg: [0.8, 1],
      proteinPerMealFloorG: 30,
      rules: [
        'Đạm 1.2–1.6 g/kg/ngày (cao hơn mức 0.8 g/kg dành cho người không tập) — khuyến nghị của PROT-AGE và ESPEN cho người lớn tuổi.',
        'Mỗi bữa 30–40 g đạm chất lượng cao. Chia đều 3–4 bữa quan trọng hơn tổng lượng: người lớn tuổi cần liều mỗi bữa lớn hơn để kích hoạt tổng hợp cơ (đề kháng đồng hoá).',
        'Bữa sáng là bữa thiếu đạm nhất ở người Việt lớn tuổi — thêm trứng, sữa, đậu phụ vào bữa sáng là thay đổi hiệu quả nhất.',
        'Vitamin D 15–20 µg/ngày và canxi 1 000 mg/ngày cho xương và chức năng cơ.',
        'Không ăn kiêng giảm cân mạnh: giảm cân nhanh ở tuổi này lấy đi cơ và xương nhiều hơn mỡ.',
        'Đủ nước — cảm giác khát giảm theo tuổi nên dễ thiếu nước mà không biết.',
      ],
    },
    phases: [
      {
        weeks: 'Tuần 1–6',
        focus: 'Làm quen & kiểm tra chức năng',
        detail:
          'Đo mốc chức năng: đứng lên khỏi ghế 30 giây, đi bộ 6 phút, đứng một chân. Tập máy/bài có điểm tựa, 2 buổi/tuần, 10–15 rep.',
      },
      {
        weeks: 'Tuần 7–16',
        focus: 'Tăng tải & thêm lực nổ',
        detail:
          'Chuyển về 8–12 rep với tải nặng hơn, thêm pha đẩy nhanh. Thêm bài thăng bằng và bài mang vác.',
      },
      {
        weeks: 'Sau tuần 16',
        focus: 'Duy trì trọn đời',
        detail:
          'Giữ 2–3 buổi/tuần quanh năm. Đo lại mốc chức năng mỗi 12 tuần — đây mới là chỉ số quan trọng, không phải cân nặng.',
      },
    ],
    redFlags: [
      'Đau ngực, hụt hơi bất thường, choáng khi gắng sức → dừng, khám tim mạch.',
      'Ngã kèm chấn thương, hoặc ngã nhiều lần → khám lão khoa (thuốc, huyết áp tư thế, thị lực).',
      'Đã chẩn đoán loãng xương → cần chương trình riêng, phối hợp bác sĩ.',
      'Sụt cân không chủ đích > 5% trong 6 tháng → tầm soát bệnh lý nền.',
    ],
    sourceRef:
      'PROT-AGE Study Group (Bauer et al. 2013); ESPEN Expert Group (Deutz et al. 2014); tổng quan tập kháng lực & sarcopenia (EWGSOP2, ICFSR)',
  },

  // -------------------------------------------------------------------------
  {
    id: 'sc-metabolic',
    name: 'Tăng huyết áp · tiền đái tháo đường · gan nhiễm mỡ',
    shortName: 'Chuyển hoá',
    summary:
      'Học viên có bệnh nền chuyển hoá. Tập luyện là thuốc thật ở nhóm này, nhưng phải tập đúng cách và luôn song hành với bác sĩ.',
    appliesTo: 'any',
    whoItFits: [
      'Đã được chẩn đoán tăng huyết áp, tiền đái tháo đường/đái tháo đường type 2, rối loạn mỡ máu hoặc gan nhiễm mỡ.',
      'Vòng eo vượt mốc nguy cơ (nam ≥ 90 cm, nữ ≥ 80 cm) kèm chỉ số xét nghiệm bất thường.',
      'Đang dùng thuốc huyết áp, metformin hoặc statin.',
    ],
    detect: [
      {
        keywords: [
          'huyết áp',
          'tiểu đường',
          'đái tháo đường',
          'mỡ máu',
          'gan nhiễm mỡ',
          'rối loạn lipid',
        ],
      },
    ],
    training: {
      splitName: 'Full body ×3 + cardio đều',
      sessionsPerWeek: [3, 4],
      template: [
        {
          name: 'Toàn thân A',
          slots: [
            { group: 'Chân', count: 2 },
            { group: 'Lưng', count: 2 },
            { group: 'Ngực', count: 1 },
            { group: 'Bụng', count: 1 },
          ],
        },
        {
          name: 'Toàn thân B',
          slots: [
            { group: 'Mông', count: 2 },
            { group: 'Lưng', count: 1 },
            { group: 'Vai', count: 1 },
            { group: 'Ngực', count: 1 },
            { group: 'Bụng', count: 1 },
          ],
        },
      ],
      prescription: { sets: 3, reps: '10-15', restSeconds: 90 },
      preferEquipment: ['Máy', 'Cable', 'Smith Machine'],
      priorities: [
        'Kết hợp kháng lực + cardio cho kết quả tốt hơn từng loại riêng lẻ ở nhóm này.',
        'Cardio cường độ vừa 150–300 phút/tuần, chia đều các ngày — hiệu quả hạ đường huyết của một buổi tập kéo dài khoảng 24–48 giờ, nên tập đều quan trọng hơn tập nhiều một hôm.',
        'Đi bộ 10–15 phút sau mỗi bữa chính: biện pháp đơn giản và hiệu quả nhất để giảm đường huyết sau ăn.',
        'Thở đều khi tập tạ, KHÔNG nín hơi rặn — Valsalva đẩy huyết áp lên rất cao trong vài giây.',
        'Rep vừa (10–15), tránh set tối đa 1–3 rep ở người tăng huyết áp chưa kiểm soát.',
        'Giảm 5–7% cân nặng là mốc cải thiện rõ đường huyết, huyết áp và men gan.',
      ],
      avoid: [
        'Nín hơi rặn, bài dốc ngược đầu, bài giữ tĩnh nặng kéo dài với người tăng huyết áp.',
        'Tập khi huyết áp lúc nghỉ > 180/110 mmHg — hoãn buổi tập, báo bác sĩ.',
        'Tập lúc đói bụng với học viên dùng insulin/thuốc hạ đường huyết — nguy cơ hạ đường huyết.',
        'Tự khuyên bỏ hoặc giảm thuốc khi thấy chỉ số cải thiện — đó là việc của bác sĩ.',
      ],
      cardio:
        '150–300 phút/tuần cường độ vừa, chia ít nhất 5 ngày, không nghỉ quá 2 ngày liên tiếp. Đi bộ nhanh, đạp xe, bơi.',
    },
    nutrition: {
      calorieFactor: [0.85, 0.9],
      weeklyWeightChangePct: [-0.75, -0.5],
      proteinPerKg: [1.4, 1.8],
      fatPerKg: [0.7, 0.9],
      rules: [
        'Muối < 5 g/ngày (khuyến nghị Bộ Y tế). Người Việt đang ăn ~8 g: nước mắm, nước chấm, nước dùng, dưa cà, mì gói là các nguồn chính — chỉnh những thứ này trước khi chỉnh bữa cơm.',
        'Tăng kali từ rau quả (≥ 400 g/ngày) — hỗ trợ hạ huyết áp cùng với việc giảm muối.',
        'Đường và đồ uống ngọt là ưu tiên cắt số một với gan nhiễm mỡ và tiền đái tháo đường (đặc biệt đồ uống có fructose).',
        'Giữ đạm cao và tinh bột nguyên hạt; kết hợp đạm + xơ + tinh bột trong cùng bữa để giảm đỉnh đường huyết.',
        'Rượu bia: cắt hẳn với gan nhiễm mỡ; hạn chế tối đa với tăng huyết áp.',
        'Giảm 5–7% cân nặng đã cải thiện rõ chỉ số; 10% thì có thể đảo ngược tiền đái tháo đường ở nhiều người.',
      ],
    },
    phases: [
      {
        weeks: 'Trước khi bắt đầu',
        focus: 'Có xác nhận của bác sĩ',
        detail:
          'Lấy chỉ số nền: huyết áp, đường huyết/HbA1c, mỡ máu, men gan, danh sách thuốc đang dùng. Ghi vào cảnh báo ghim của hồ sơ.',
      },
      {
        weeks: 'Tuần 1–8',
        focus: 'Vận động đều trước, cường độ sau',
        detail:
          'Cardio vừa 5 ngày/tuần + 2–3 buổi tạ. Đi bộ sau ăn. Đo huyết áp trước buổi tập trong vài tuần đầu.',
      },
      {
        weeks: 'Tuần 9–24',
        focus: 'Giảm 5–7% cân nặng & tăng tải',
        detail:
          'Thâm hụt 10–15%. Tăng dần tải tạ. Đi khám lại theo lịch bác sĩ — cải thiện xét nghiệm là thước đo chính, không phải cân nặng.',
      },
    ],
    redFlags: [
      'Đau ngực, đau lan tay/hàm, khó thở, vã mồ hôi lạnh khi gắng sức → dừng ngay, gọi cấp cứu.',
      'Huyết áp lúc nghỉ > 180/110 mmHg → không tập, chuyển bác sĩ.',
      'Run tay, vã mồ hôi, hoa mắt ở học viên dùng thuốc hạ đường huyết → nghi hạ đường huyết, cho ăn/uống đường nhanh, dừng buổi tập.',
      'Bàn chân người đái tháo đường có vết loét/mất cảm giác → tránh bài chịu tải nhiều lên bàn chân, chuyển bác sĩ.',
    ],
    sourceRef:
      'ACSM/ADA Exercise and Type 2 Diabetes Position Stand; ACSM Position Stand — Exercise and Hypertension; QĐ 3594/QĐ-BYT 2024 (muối < 5 g/ngày, rau quả ≥ 400 g/ngày)',
  },

  // -------------------------------------------------------------------------
  {
    id: 'sc-desk-posture',
    name: 'Dân văn phòng — đau cổ vai gáy & lưng dưới',
    shortName: 'Văn phòng',
    summary:
      'Ngồi 8–10 tiếng/ngày. Vấn đề không phải "tư thế xấu" mà là thiếu vận động và thiếu sức chịu tải ở lưng trên, mông, cơ lõi.',
    appliesTo: 'any',
    whoItFits: [
      'Ngồi máy tính phần lớn thời gian, đau mỏi cổ vai gáy cuối ngày.',
      'Đau lưng dưới âm ỉ khi ngồi lâu, đỡ hơn khi đi lại.',
      'Vai xuôi trước, đầu đưa ra trước, lưng trên tròn.',
      'Hông cứng, không ngồi xổm sâu được, mông "không biết co".',
    ],
    detect: [
      {
        keywords: [
          'văn phòng',
          'đau lưng',
          // Cụm đầy đủ, không dùng 'đau cổ' trống: nó khớp luôn cả "đau cổ tay"
          // và "đau cổ chân" — hai thứ chẳng liên quan gì tới ca này.
          'cổ vai gáy',
          'vai gáy',
          'lưng gù',
          'ngồi nhiều',
          'thoái hoá',
        ],
      },
    ],
    training: {
      splitName: 'Full body ×3 (ưu tiên kéo & chuỗi sau)',
      sessionsPerWeek: [3, 4],
      template: [
        {
          name: 'Toàn thân A',
          slots: [
            { group: 'Lưng', count: 3 },
            { group: 'Mông', count: 2 },
            { group: 'Bụng', count: 1 },
          ],
        },
        {
          name: 'Toàn thân B',
          slots: [
            { group: 'Lưng', count: 2 },
            { group: 'Chân', count: 2 },
            { group: 'Vai', count: 1 },
            { group: 'Ngực', count: 1 },
          ],
        },
      ],
      prescription: { sets: 3, reps: '10-15', restSeconds: 75 },
      priorities: [
        'Tỷ lệ kéo : đẩy tối thiểu 2:1 trong 8–12 tuần đầu. Lưng trên và vai sau là phần yếu nhất của nhóm này.',
        'Đánh thức mông: hip thrust, cầu mông, bước lên bục — ngồi nhiều làm mông "quên việc" và lưng dưới phải gánh thay.',
        'Cơ lõi theo hướng CHỐNG chuyển động (dead bug, bird dog, pallof press, plank nghiêng) thay vì gập bụng — đúng với chức năng thật của cơ lõi là giữ cột sống ổn định.',
        'Mở ngực & lưng ngực: kéo giãn ngực, xoay ngực trên con lăn, bài kéo cáp mặt (face pull).',
        'Quan trọng hơn mọi bài tập: đứng dậy đi lại 3–5 phút mỗi giờ. Tư thế tốt nhất là tư thế TIẾP THEO.',
        'Đau lưng dưới không đặc hiệu: vận động và tăng dần sức chịu tải hiệu quả hơn nghỉ ngơi. Đau nhẹ khi tập không đồng nghĩa với tổn thương.',
      ],
      avoid: [
        'Gập bụng số lượng lớn và bài gập-xoay cột sống chịu tải khi đang đau lưng.',
        'Ngồi thêm để tập (máy ngồi liên tục cả buổi) — ưu tiên bài đứng và bài nửa quỳ.',
        'Deadlift nặng tối đa khi chưa dựng được sức chịu tải nền và chưa kiểm soát được tư thế trung tính.',
        'Đổ lỗi cho "tư thế xấu" rồi chỉ đi kéo giãn — kéo giãn giảm khó chịu tạm thời, không tăng sức chịu tải.',
      ],
      cardio:
        'Đi bộ 8 000–10 000 bước/ngày, chia nhỏ trong ngày. Đạp xe nếu đau khi đi bộ lâu.',
    },
    nutrition: {
      rules: [
        'Không có chế độ ăn riêng cho ca này — dùng phác đồ theo mục tiêu chính của học viên.',
        'Vitamin D thường thiếu ở dân văn phòng (ít nắng): 15 µg/ngày, ưu tiên nắng sớm 15–20 phút.',
        'Đủ nước và hạn chế caffeine sau 14 h — thiếu ngủ làm ngưỡng chịu đau giảm rõ rệt.',
        'Ăn trưa đủ đạm và rau thay vì cơm hộp nhiều tinh bột + ít đạm; buổi chiều đỡ lả và đỡ ăn vặt.',
      ],
    },
    phases: [
      {
        weeks: 'Tuần 1–4',
        focus: 'Giảm triệu chứng & dựng nền',
        detail:
          'Kéo 2:1, cơ lõi chống chuyển động, đánh thức mông. Thêm nhắc nhở đứng dậy mỗi giờ. Tải nhẹ, tập trung vào cảm nhận cơ đúng.',
      },
      {
        weeks: 'Tuần 5–12',
        focus: 'Tăng sức chịu tải',
        detail:
          'Tăng tải ở bài kéo, hip hinge và bài mông. Thêm bài mang vác (farmer carry) — rất tốt cho lưng và vai. Triệu chứng thường giảm rõ ở giai đoạn này.',
      },
      {
        weeks: 'Sau tuần 12',
        focus: 'Chuyển sang mục tiêu chính',
        detail:
          'Về giáo án theo mục tiêu (giảm mỡ/tăng cơ), giữ lại tỷ lệ kéo cao và bài cơ lõi làm phần cố định.',
      },
    ],
    redFlags: [
      'Tê, yếu, kiến bò lan xuống chân hoặc xuống tay → khám thần kinh/cột sống, không tập tiếp bài chịu tải cột sống.',
      'Rối loạn tiểu tiện/đại tiện, tê vùng yên ngựa → cấp cứu (hội chứng chùm đuôi ngựa).',
      'Đau lưng ban đêm không đỡ khi đổi tư thế, sụt cân, sốt → khám để loại trừ bệnh lý.',
      'Đau sau chấn thương rõ ràng (ngã, tai nạn) → chẩn đoán hình ảnh trước khi tập.',
    ],
    sourceRef:
      'Hướng dẫn xử trí đau lưng dưới không đặc hiệu (NICE NG59; Lancet Low Back Pain Series 2018) — ưu tiên vận động & tập luyện; McGill (bài cơ lõi chống chuyển động); WHO khuyến nghị hoạt động thể lực 2020 (giảm thời gian ngồi)',
  },
]

export const specialCaseById = new Map(specialCases.map((c) => [c.id, c]))
