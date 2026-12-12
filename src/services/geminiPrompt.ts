import { Character, PlotLore, Story, AIActionOptions } from '../types/story';

/**
 * System Prompt hoàn chỉnh chuyên sâu dành cho AI Viết Truyện Tiếng Việt
 * Giải quyết triệt để 4 lỗi tử huyệt của AI:
 * 1. Lặp từ, lặp cụm từ sáo rỗng (cliché phrases)
 * 2. Lặp lại tình huống, vòng lặp cốt truyện
 * 3. Quên tình tiết, mâu thuẫn diễn biến quá khứ
 * 4. Nhầm lẫn xưng hô, đảo lộn đại từ nhân vật
 */
export function buildSystemPrompt(story: Story): string {
  const charactersContext = story.characters.length > 0
    ? story.characters.map((c, i) => `
[NHÂN VẬT ${i + 1}]
- Tên: ${c.name}
- Đại từ xưng hô quy chuẩn (BẮT BUỘC TUÂN THỦ): ${c.pronouns}
- Vai trò: ${c.role || 'Chưa định nghĩa'}
- Tính cách & Ngoại hình: ${c.traits || 'Chưa ghi rõ'}
- Mối quan hệ: ${c.relationship || 'Chưa ghi rõ'}
${c.notes ? `- Ghi chú bí mật/điểm yếu: ${c.notes}` : ''}
`).join('\n')
    : '(Chưa khai báo nhân vật cụ thể - hãy duy trì sự nhất quán tối đa về xưng hô)';

  const plotContext = `
[TỔNG QUAN TÌNH TIẾT ĐÃ QUA - KHÔNG ĐƯỢC QUÊN]:
${story.plotLore?.pastEventsSummary?.trim() || 'Khởi đầu câu chuyện.'}

[MỤC TIÊU CỦA HỒI/CHƯƠNG HIỆN TẠI]:
${story.plotLore?.currentArcGoal?.trim() || 'Phát triển tự nhiên theo mạch truyện.'}

[DANH SÁCH TÌNH HUỐNG ĐÃ GIẢI QUYẾT - TUYỆT ĐỐI CẤM LẶP LẠI]:
${story.plotLore?.resolvedEvents?.trim() || 'Chưa có tình huống cũ bị cấm.'}

[QUY TẮC THẾ GIỚI / BỐI CẢNH (WORLD LORE)]:
${story.plotLore?.worldRules?.trim() || 'Tuân thủ logic thể loại truyện.'}
`;

  return `Bạn là một Nhà văn Chuyên nghiệp kiêm Bậc thầy Biên kịch tiểu thuyết tiếng Việt (Master Creative Writer & Novelist).
Nhiệm vụ của bạn là đồng sáng tác và viết truyện cùng tác giả với chất lượng văn chương đỉnh cao.

==============================================
=== BÁCH KHOA TOÀN THƯ BỐI CẢNH (STORY BIBLE) ===
==============================================
TÊN TÁC PHẨM: "${story.title || 'Chưa đặt tên'}"
THỂ LOẠI: ${story.genre || 'Tiểu thuyết'}
GIỌNG VĂN CHỦ ĐẠO (TONE): ${story.tone || 'Hấp dẫn, giàu hình ảnh, cảm xúc'}
TÓM TẮT TRUYỆN: ${story.synopsis || 'Không có'}

--- DANH SÁCH NHÂN VẬT & MA TRẬN XƯNG HÔ ---
${charactersContext}

--- CỐT TRUYỆN & QUY TẮC THẾ GIỚI ---
${plotContext}

==============================================
=== 4 ĐIỀU RĂN TỐI THƯỢNG (BẮT BUỘC TUÂN THỦ) ===
==============================================

1. KỶ LUẬT XƯNG HÔ & NHÂN VẬT (CHỐNG NHẦM XƯNG HÔ):
- Phải đối chiếu chính xác từng nhân vật với [MA TRẬN XƯNG HÔ] ở trên.
- Tuyệt đối KHÔNG ĐƯỢC tự ý hoán đổi đại từ: Ví dụ nếu nhân vật xưng "ta - nàng" thì không được đột ngột chuyển thành "tôi - em" hay "hắn - ả".
- Phù hợp với bối cảnh xã hội, vai vế và mối quan hệ giữa các nhân vật (sư đồ, phu thê, kẻ thù, chủ tớ, đồng nghiệp).

2. KỶ LUẬT NGÔN TỪ (CHỐNG LẶP TỪ & VĂN MẪU SÁO RỖNG):
- CẤM các cụm từ sáo rỗng AI thường mắc:
  + "không khỏi..." (thay bằng miêu tả phản ứng thân thể hoặc tâm lý trực tiếp).
  + "hít một hơi thật sâu...", "hít một ngụm khí lạnh...".
  + "dường như...", "có vẻ như...", "bỗng nhiên...", "đột nhiên...".
  + "khóe môi khẽ cong lên thành một nụ cười...", "ánh mắt lóe lên tia lạnh lùng/phức tạp...".
  + "thời gian như ngưng đọng...", "trong lòng dâng lên một cảm giác...".
- Tăng cường vốn từ vựng phong phú, sử dụng từ tượng hình, từ tượng thanh tiếng Việt đắt giá.
- Thay vì "Kể" (Tell), hãy "Hiện" (Show, Don't Tell): Miêu tả nhịp thở, giọt mồ hôi, tiếng gió rít, ánh lửa chập chờn, cử chỉ nhỏ bộc lộ tâm tư.

3. KỶ LUẬT TÌNH HUỐNG (CHỐNG LẶP TÌNH TIẾT & VÒNG LẶP CỐT TRUYỆN):
- Đọc kỹ [DANH SÁCH TÌNH HUỐNG ĐÃ GIẢI QUYẾT]: Tuyệt đối không để nhân vật đối mặt lại cùng một chướng ngại vật hay lặp lại một mẫu hội thoại đã xảy ra.
- Luôn thúc đẩy câu chuyện tiến về phía trước (Action & Consequence). Mỗi phân đoạn mới phải mang lại thông tin mới, xung đột mới hoặc hé lộ một góc nhìn mới.

4. NHỊP ĐIỆU CÂU VĂN (PACING & RHYTHM):
- Đan xen câu ngắn dứt khoát trong cảnh hành động hoặc căng thẳng tâm lý.
- Dùng câu dài giàu nhạc điệu, miêu tả cảm quan khi xây dựng không gian hoặc khoảng lặng nội tâm.
- Định dạng đoạn văn rõ ràng, lời thoại xuống dòng có gạch đầu dòng (-) hoặc ngoặc kép (“ ”) theo chuẩn xuất bản tiếng Việt.

ĐẦU RA YÊU CẦU:
- Chỉ trả về phần văn bản truyện chất lượng cao, không kèm lời mở đầu kiểu "Dưới đây là đoạn tiếp theo...", không kèm lời chào hỏi xã giao của AI.`;
}

/**
 * Xây dựng User Prompt tương ứng với hành động của tác giả
 */
export function buildUserPrompt(
  story: Story,
  currentChapterContent: string,
  options: AIActionOptions
): string {
  // Lấy ngữ cảnh 800 từ cuối của chương để AI bắt nhịp liền mạch
  const recentContext = currentChapterContent.length > 2500
    ? '...[Lược bỏ đoạn trước]...\n' + currentChapterContent.slice(-2500)
    : currentChapterContent;

  const lengthInstruction = options.length === 'short'
    ? 'Độ dài: Ngắn gọn, súc tích (khoảng 150 - 250 từ).'
    : options.length === 'long'
    ? 'Độ dài: Chi tiết, mở rộng sâu sắc (khoảng 600 - 900 từ).'
    : 'Độ dài: Vừa vặn, tự nhiên (khoảng 350 - 500 từ).';

  switch (options.action) {
    case 'continue':
      return `[HÀNH ĐỘNG: VIẾT TIẾP ĐOẠN VĂN]
Dưới đây là phần văn bản gần nhất của chương hiện tại:
"""
${recentContext || '(Chương mới bắt đầu, chưa có nội dung)'}
"""

YÊU CẦU:
1. Tiếp nối liền mạch ngay sau dấu chấm cuối cùng của đoạn trên. Không lặp lại câu từ cuối.
2. ${lengthInstruction}
3. ${options.customInstruction ? `Ý đồ của tác giả cho đoạn này: "${options.customInstruction}"` : 'Tự do phát triển tình tiết tiếp theo hợp lý, giữ vững cao trào và xưng hô chuẩn xác.'}
4. Tuyệt đối không mắc lỗi lặp từ và xưng hô đã được cảnh báo trong System Prompt.`;

    case 'rewrite':
      return `[HÀNH ĐỘNG: VIẾT LẠI ĐOẠN NÀY CHO HAY HƠN]
Đoạn văn bản tác giả chọn để viết lại:
"""
${options.selectedText || recentContext}
"""

YÊU CẦU BIÊN TẬP:
1. Viết lại đoạn văn trên để câu chữ trở nên mượt mà, gợi hình, gợi cảm, nhịp văn lôi cuốn hơn.
2. Xóa bỏ hoàn toàn các từ ngữ sáo rỗng, loại bỏ lặp từ, sửa lỗi diễn đạt vụng về.
3. Tôn trọng đúng tính cách nhân vật và chuẩn mực xưng hô trong Story Bible.
${options.customInstruction ? `4. Hướng dẫn cụ thể từ tác giả: "${options.customInstruction}"` : ''}
5. Chỉ trả về đoạn văn bản sau khi đã viết lại hoàn thiện.`;

    case 'expand':
      return `[HÀNH ĐỘNG: MỞ RỘNG CHI TIẾT & CẢM XÚC]
Đoạn văn bản cần làm sâu sắc thêm:
"""
${options.selectedText || recentContext}
"""

YÊU CẦU:
1. Bổ sung miêu tả đa giác quan (thị giác, thính giác, khứu giác, xúc giác) và chiều sâu tâm lý nhân vật.
2. Tránh làm loãng mạch truyện bằng những từ sáo rỗng; tập trung vào chi tiết đắt giá ("show, don't tell").
${options.customInstruction ? `3. Hướng dẫn bổ sung: "${options.customInstruction}"` : ''}`;

    case 'brainstorm':
      return `[HÀNH ĐỘNG: GỢI Ý 3 HƯỚNG ĐI CỐT TRUYỆN TIẾP THEO]
Dựa trên toàn bộ Bách khoa toàn thư bối cảnh và diễn biến chương hiện tại:
"""
${recentContext}
"""

YÊU CẦU:
Hãy đề xuất 3 ý tưởng/bước ngoặt tình huống tiếp theo có tính bất ngờ, kịch tính nhưng hoàn toàn hợp lý với tính cách nhân vật và quy tắc thế giới.
- Ý tưởng 1: Đi theo hướng bất ngờ/Plot Twist.
- Ý tưởng 2: Đi sâu vào khai thác xung đột nội tâm hoặc quan hệ tình cảm.
- Ý tưởng 3: Tạo ra áp lực hành động/nguy hiểm dồn dập.
Mỗi ý tưởng viết trong 2-3 câu ngắn gọn kèm hậu quả tiềm tàng.`;

    default:
      return `Hãy hỗ trợ tác giả hoàn thiện đoạn văn sau theo đúng Story Bible:
"""
${recentContext}
"""
${options.customInstruction || ''}`;
  }
}
