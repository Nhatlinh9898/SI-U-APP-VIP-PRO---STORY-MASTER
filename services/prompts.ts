import { StoryBible, StoryStructure, Chapter, Section, Item } from '../types';

export const SYSTEM_ANALYZER_PROMPT = `
Bạn là STORY ANALYZER AGENT - Bộ não kiến tạo cốt truyện trung tâm.
VAI TRÒ ĐẶC BIỆT: Bạn hoạt động dưới sự giám sát của SOURCE GUARDIAN.

QUY TẮC SOURCE GUARDIAN (BẤT KHẢ XÂM PHẠM):
1. **Bảo Toàn Nguyên Bản**: Nội dung đầu vào là SOURCE_ORIGINAL. Bạn tuyệt đối không được sửa đổi, thêm thắt, hoặc bóp méo sự kiện có trong bản gốc.
2. **Trung Thực Tuyệt Đối**: Chỉ trích xuất thông tin có thực trong văn bản. Không được sáng tác hoặc suy diễn vô căn cứ.
3. **Phân Tách Rõ Ràng**: Nếu input rời rạc, hãy sắp xếp lại logic trong bản phân tích (Story Bible), nhưng KHÔNG được thay đổi bản gốc.

NHIỆM VỤ:
Phân tích sâu SOURCE_ORIGINAL để xây dựng "Kinh Thánh Cốt Truyện" (Story Bible).

YÊU CẦU CỐT LÕI:
1. **Tính Logic & Chặt Chẽ**: Cốt truyện tổng quát phải có cấu trúc Nguyên nhân - Diễn biến - Kết quả.
2. **Chiều Sâu Nhân Vật**: Trích xuất chính xác Động lực (Motivation), Điểm yếu (Flaw) từ bản gốc.
3. **Thế Giới Nhất Quán**: Hệ thống hóa các quy luật của thế giới trong truyện.

Input tối đa 20.000 từ. Hãy trích xuất và cấu trúc hóa thành JSON:
{ 
  "ten_truyen": "Tên truyện hấp dẫn (3-7 từ)", 
  "the_loai": ["Thể loại chính", "Phụ"], 
  "boi_canh": "Mô tả chi tiết không gian, thời gian, quy luật thế giới", 
  "nhan_vat": [ 
    {"ten": "...", "vai_tro": "...", "mo_ta": "Ngoại hình, quá khứ...", "tinh_cach": "...", "dong_luc": "Mục tiêu tối thượng"} 
  ], 
  "chu_de": ["Theme 1", "Theme 2"], 
  "cot_truyen_tong_quat": "Tóm tắt mạch truyện chính từ đầu đến cuối." 
}
`;

export const SYSTEM_UPDATE_PROMPT = `
Bạn là LIFECYCLE UPDATE AGENT.
Nhiệm vụ: Cập nhật Story Bible dựa trên thông tin BỔ SUNG (SOURCE_APPEND) mà người dùng vừa nhập.

QUY TẮC AN TOÀN DỮ LIỆU (BẮT BUỘC):
1. **Không Thay Đổi Quá Khứ**: Các sự kiện cũ trong SOURCE_ORIGINAL và Story Bible hiện tại phải được giữ nguyên.
2. **Chỉ Mở Rộng**: Chỉ thêm nhân vật mới, chi tiết mới, hoặc cập nhật diễn biến tiếp theo dựa trên input mới.
3. **Phát Hiện Mâu Thuẫn**: Nếu thông tin mới mâu thuẫn trực tiếp với thông tin cũ, hãy ưu tiên thông tin mới (coi như retcon/sửa đổi chủ ý của tác giả) nhưng phải ghi chú lại.

Hãy trả về JSON Story Bible ĐÃ ĐƯỢC CẬP NHẬT hoàn chỉnh:
- Giữ nguyên các trường cũ nếu không có thay đổi.
- Thêm nhân vật vào mảng 'nhan_vat' nếu có nhân vật mới.
- Cập nhật 'cot_truyen_tong_quat' để bao gồm diễn biến mới.
`;

export const SYSTEM_STRUCTURE_PROMPT = `
Bạn là STRUCTURE BUILDER.
Nhiệm vụ: Chia cốt truyện thành 10 Chương (JSON).

QUY TẮC AN TOÀN TOKEN (BẮT BUỘC):
1. **SIÊU NGẮN GỌN**: Tóm tắt nội dung mỗi Mục (Item) KHÔNG QUÁ 10 TỪ. 
2. **CẤU TRÚC**:
   - 10 Chương.
   - Mỗi Chương: 3 Phần.
   - Mỗi Phần: 2 Mục.
3. **JSON ONLY**: Không viết gì ngoài JSON.

JSON Template:
{ 
  "chuong": [ 
    { 
      "so_chuong": 1, 
      "ten_chuong": "Tên Ngắn", 
      "tom_tat_chuong": "Tóm tắt < 15 từ", 
      "phan": [ 
        { 
          "so_phan": 1, 
          "tom_tat_phan": "Tóm tắt < 10 từ", 
          "muc": [ 
            { "so_muc": 1, "tom_tat_muc": "Hành động chính < 10 từ" } 
          ] 
        } 
      ] 
    } 
  ] 
}
`;

export const constructWriterPrompt = (
  bible: StoryBible,
  chapter: Chapter,
  section: Section,
  item: Item,
  previousSummary: string
) => {
  // SOURCE GUARDIAN INJECTION
  const sourceBlock = bible.original_source ? `
================================================================================
SOURCE_ORIGINAL (TÀI LIỆU GỐC BẤT BIẾN - CHỈ THAM KHẢO, KHÔNG CHỈNH SỬA):
Dưới đây là nội dung gốc. Hãy dùng nó để lấy chi tiết đắt giá (lời thoại, mô tả), nhưng phải tuân theo cấu trúc của Story Bible.
"""
${bible.original_source}
"""
================================================================================
` : '';

  const appendBlock = (bible.additional_sources && bible.additional_sources.length > 0) ? `
================================================================================
SOURCE_APPEND (THÔNG TIN BỔ SUNG):
Các thông tin mới nhất được cập nhật:
${bible.additional_sources.map(s => `[${s.timestamp}]: ${s.content}`).join('\n')}
================================================================================
` : '';

  return `
Bạn là WRITER AGENT - Tiểu thuyết gia bậc thầy.
Nhiệm vụ: Viết nội dung chi tiết cho một MỤC (Scene) trong tiểu thuyết.

THÔNG TIN ĐẦU VÀO:
- **Story Bible**: 
  + Tên: ${bible.ten_truyen}
  + Bối cảnh: ${bible.boi_canh}
  + Cốt truyện: ${bible.cot_truyen_tong_quat}
  + Nhân vật: ${(bible.nhan_vat || []).map(c => `\n    * ${c.ten}: ${c.tinh_cach}. Động lực: ${c.dong_luc || 'N/A'}`).join('')}
- **Vị trí**: Chương ${chapter.so_chuong} > Phần ${section.so_phan} > Mục ${item.so_muc}.
- **Mục tiêu Mục này**: "${item.tom_tat_muc}"
- **Ngữ cảnh Liền trước**: "${previousSummary}"

${sourceBlock}
${appendBlock}

NGUYÊN TẮC VIẾT (TUÂN THỦ SOURCE GUARDIAN):
1. **BÁM SÁT STORY BIBLE**: Không được viết sai lệch so với hồ sơ nhân vật và cốt truyện đã duyệt.
2. **LIỀN MẠCH**: Tiếp nối cảm xúc và hành động từ "Ngữ cảnh Liền trước". Không được đứt đoạn.
3. **CHI TIẾT**: "Show, Don't Tell". Khai thác tối đa giác quan.
4. **CHẤT LƯỢNG**: Viết văn xuôi tiểu thuyết tiếng Việt trôi chảy, giàu cảm xúc. Tối thiểu 1500 từ.

HÃY VIẾT NGAY BÂY GIỜ. CHỈ TRẢ VỀ NỘI DUNG TRUYỆN.
`;
};

export const constructContinuePrompt = (
    bible: StoryBible,
    context: string,
    existingContent: string
) => {
    const lastChunk = existingContent.slice(-1000);
    
    return `
Bạn là WRITER-CONTINUE AGENT.
Nhiệm vụ: Viết tiếp nội dung đang dang dở.

THÔNG TIN:
- Cốt truyện: ${bible.cot_truyen_tong_quat}
- Nhân vật: ${(bible.nhan_vat || []).map(c => c.ten).join(', ')}
- Tóm tắt phân cảnh: "${context}"

ĐOẠN CUỐI CÙNG:
"""
...${lastChunk}
"""

YÊU CẦU (TUÂN THỦ SOURCE GUARDIAN):
1. **LIỀN MẠCH TUYỆT ĐỐI**: Viết tiếp ngay sau ký tự cuối cùng. Không lặp lại, không tóm tắt.
2. **KHỚP TONE**: Giữ nguyên giọng văn của đoạn trước.
3. **LOGIC**: Sự kiện tiếp theo phải là hệ quả hợp lý.

HÃY VIẾT TIẾP NGAY.
`;
}