# Penny — Video News AI

Biến **một link bài báo** thành **video tin tức dọc 9:16** (chuẩn TikTok / Reels / Shorts) — có giọng đọc tiếng Việt tự nhiên, phụ đề chạy khớp giọng, và các phân cảnh đồ hoạ tự động. Dán link → AI lo phần còn lại.

Toàn bộ AI (viết kịch bản, lồng giọng, tạo phụ đề) chạy qua **một API key Kyma duy nhất** — không cần đăng ký nhiều dịch vụ rời rạc.

---

## Video này hợp với nội dung gì?

Đây là công cụ **chuyên cho tin tức**, không phải video nào cũng lên hình đẹp. Hãy cân nhắc trước khi làm:

**✅ Rất hợp:**
- Tin công nghệ, AI, kinh doanh, tài chính, khởi nghiệp
- Bài báo có **số liệu, mốc thời gian, danh sách, diễn biến sự việc** (vòng gọi vốn, ra mắt sản phẩm, rò rỉ, thống kê…)
- Nội dung "kể một câu chuyện có cao trào" — mở đầu gây chú ý, có tình tiết, có kết luận

**⚠️ Cân nhắc / chỉnh tay thêm:**
- Bài phân tích dài, nhiều ý trừu tượng, ít dữ kiện cụ thể
- Bài quá ngắn (không đủ chất liệu cho 45–75 giây)

**❌ Không hợp:**
- Nội dung cần hình ảnh/footage thực tế mới truyền tải được (thể thao, sự kiện trực quan)
- Bài mang tính cá nhân, tâm sự, không có cấu trúc tin tức

> Mẹo: đọc lướt bài báo, tự hỏi *"có số liệu và diễn biến rõ ràng không?"*. Có → làm được ngay. Không → chọn bài khác sẽ nhàn hơn nhiều.

---

## Cách hoạt động (6 bước tự động)

1. **Đọc bài viết** — lấy nội dung từ URL
2. **Tạo kịch bản (AI)** — Gemini 2.5 Flash viết lời bình tiếng Việt + chia phân cảnh
3. **Lồng giọng** — ElevenLabs đa ngôn ngữ (qua Kyma)
4. **Căn phụ đề** — Whisper v3 Turbo tách timestamp từng chữ để phụ đề khớp giọng
5. **Dựng phân cảnh** — ghép dữ liệu vào template Remotion
6. **Render video** — xuất MP4 dọc 1080×1920

Tạo nhiều video cùng lúc? Chỉ cần dán nhiều link — hệ thống tự xếp hàng chạy lần lượt.

---

## Cài đặt

### Yêu cầu
- **Node.js** ≥ 18
- **Python** ≥ 3.10
- **ffmpeg** (Remotion cần để xuất video) — macOS: `brew install ffmpeg`
- **Một Kyma API Key** (xem bên dưới)

### Các bước

```bash
# 1. Tải mã nguồn
git clone https://github.com/pennydinh/penny-video-news-ai.git
cd penny-video-news-ai

# 2. Cài thư viện Node (server + Remotion)
npm install
cd remotion-studio && npm install && cd ..

# 3. Cài thư viện Python
pip install -r requirements.txt

# 4. Tạo file cấu hình (tuỳ chọn — chỉnh cổng / tốc độ render)
cp .env.example .env

# 5. Chạy
npm start
```

Mở trình duyệt: **http://localhost:6789** (hoặc cổng bạn đặt trong `.env`).

Lần đầu vào, bấm **⚙ Cài đặt** → dán **Kyma API Key** → (tuỳ chọn) đặt tên kênh, @handle, logo → **Lưu**. Key được lưu **trong trình duyệt của bạn**, không gửi lên server.

---

## Lấy Kyma API Key ở đâu?

Cả 3 AI (viết kịch bản, giọng đọc, phụ đề) đều chạy qua Kyma nên bạn chỉ cần **một key duy nhất**:

1. Đăng ký tại 👉 **[kymaapi.com](https://kymaapi.com?aff=offer)** — tài khoản mới được **tặng $0.5** để test miễn phí
2. Vào phần API Keys, tạo key mới (dạng `sk-kyma-...`)
3. Dán vào phần **⚙ Cài đặt** của app

> Mỗi video tốn rất ít (thường vài cent). $0.5 tặng ban đầu đủ để làm thử nhiều video trước khi quyết định nạp thêm.

---

## Tuỳ chỉnh tốc độ render

Trong `.env`:

```bash
RENDER_CONCURRENCY=3   # số khung render song song. Máy khỏe (nhiều CPU + RAM) để 4-5; máy yếu để 2
```

**Mẹo cho máy RAM thấp:** đóng bớt tab trình duyệt trước khi render — Remotion cần mở Chrome ẩn để dựng hình, thiếu RAM sẽ chậm hoặc treo.

---

## Cấu trúc thư mục

```
api/index.js          # Server Express + pipeline 6 bước
scripts/              # Python: tạo kịch bản, TTS, phụ đề, dựng props
public/index.html     # Giao diện web
remotion-studio/      # Dự án Remotion (template NewsShare + các phân cảnh)
```

---

## Giấy phép

Dùng cho mục đích cá nhân / sáng tạo nội dung. Bạn tự chịu trách nhiệm về bản quyền nội dung nguồn khi làm lại thành video.
