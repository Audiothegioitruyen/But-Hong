# Bút Hồng AI - Trợ Lý Viết Tiểu Thuyết Bằng AI (Story Bible & Hybrid Cloud)

Ứng dụng web chuyên nghiệp hỗ trợ viết truyện, tiểu thuyết tiếng Việt bằng AI kết hợp hệ thống **Bách khoa toàn thư bối cảnh (Story Bible)**. Ứng dụng giải quyết triệt để 4 điểm yếu cốt tử của các mô hình ngôn ngữ lớn khi sáng tác:
1. **Lặp từ & Cụm từ sáo rỗng (Cliché loop):** Loại bỏ các từ mẫu AI thường lặp lại như *"không khỏi"*, *"dường như"*, *"hít một hơi sâu"*, *"khóe môi khẽ cong"*.
2. **Lặp lại tình huống cũ:** Lưu trữ danh sách sự kiện đã giải quyết để AI không đưa nhân vật vào vòng lặp logic.
3. **Quên tình tiết / Mất trí nhớ:** Đính kèm tóm tắt diễn biến đã qua và mục tiêu của hồi/chương hiện tại vào mọi lệnh gọi API.
4. **Nhầm lẫn & Đảo lộn xưng hô:** Ma trận xưng hô (Pronoun Matrix) khóa cứng đại từ từng nhân vật (*hắn - nàng*, *ta - sư muội*, *bản tọa - các ngươi*).

---

## 📁 Cấu Trúc Thư Mục Dự Án (Project Structure)

```
.
├── api/
│   └── generate.ts           # Vercel Serverless Function (xử lý AI phía backend trên Vercel)
├── src/
│   ├── components/
│   │   ├── ConfirmModal.tsx       # Popup xác nhận xóa truyện, chương, nhân vật
│   │   ├── DeploymentGuideModal.tsx # Modal hướng dẫn Deploy lên Vercel chi tiết
│   │   ├── Editor.tsx             # Khung soạn thảo, đếm từ, Auto-save 30s & AI Quick Actions
│   │   ├── ExportModal.tsx        # Xuất truyện ra file Word (.doc) hoặc Text (.txt)
│   │   ├── FirebaseModal.tsx      # Quản lý Firebase Auth (Google Sign In) & Firestore Cloud
│   │   ├── Sidebar.tsx            # Danh sách Truyện, Danh sách Chương & Cloud Status
│   │   ├── StoryContext.tsx       # Bách khoa toàn thư (Story Bible): Nhân vật, Cốt truyện, Xưng hô
│   │   └── Toast.tsx              # Hệ thống thông báo (Cảnh báo/Lỗi nền VÀNG, không dùng đỏ)
│   ├── services/
│   │   ├── aiService.ts           # Gọi API sinh văn bản với Story Bible
│   │   ├── exportStory.ts         # Logic xuất bản file .txt và Microsoft Word
│   │   ├── firebase.ts            # Dịch vụ Hybrid Firestore + LocalStorage an toàn 100%
│   │   └── geminiPrompt.ts        # Prompt Engineering Tiếng Việt chuyên sâu chống lặp & xưng hô
│   ├── types/
│   │   └── story.ts               # Định nghĩa kiểu dữ liệu TypeScript (Story, Chapter, Character,...)
│   ├── App.tsx                    # Component gốc điều phối trạng thái, auto-save 30s
│   ├── index.css                  # Tailwind CSS & Typography tiểu thuyết
│   └── main.tsx                   # Điểm khởi chạy React SPA
├── index.html                     # HTML meta tags & typography Google Fonts (Lora, Be Vietnam Pro)
├── package.json                   # Scripts và Dependencies (Express, @google/genai, Firebase, Tailwind)
├── server.ts                      # Express Backend Server tích hợp Vite và Gemini API
├── vercel.json                    # Cấu hình định tuyến và triển khai trên Vercel
└── tsconfig.json                  # Cấu hình TypeScript
```

---

## 🚀 Hướng Dẫn Triển Khai Lên Vercel (Step-by-Step)

### Bước 1: Khởi tạo và Đẩy mã nguồn lên GitHub
Mở terminal tại thư mục dự án và chạy:
```bash
git init
git add .
git commit -m "feat: But Hong AI Story Writer"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git
git push -u origin main
```

### Bước 2: Import dự án vào Vercel
1. Truy cập [vercel.com](https://vercel.com) và đăng nhập bằng tài khoản GitHub.
2. Bấm nút **Add New...** -> **Project**.
3. Chọn Repository bạn vừa đẩy lên.
4. Framework Preset: Vercel sẽ tự động phát hiện là **Vite**.
5. Build Command: `npm run build`
6. Output Directory: `dist`

### Bước 3: Cấu hình Biến Môi Trường (Environment Variables)
Trong mục **Environment Variables** trên Vercel, thêm biến sau:
- **Key**: `GEMINI_API_KEY`
- **Value**: Khóa API Google AI Studio của bạn (Lấy miễn phí tại [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey))

### Bước 4: Hoàn tất Triển khai
Bấm **Deploy**. Sau khoảng 1 phút, Vercel sẽ cung cấp tên miền dạng `https://your-project.vercel.app` để bạn và độc giả truy cập ngay lập tức!

---

## 🔥 Lưu Trữ Theo Từng Tài Khoản Google (Firebase Auth & Firestore)
Ứng dụng được cấu hình sẵn **Cô lập dữ liệu theo từng người dùng**:
- Mỗi người dùng mở app sẽ đăng nhập bằng **tài khoản Google** của riêng họ.
- Truyện, chương và tùy chọn màu giao diện được lưu riêng tại đường dẫn `users/{uid}/stories/...` và `users/{uid}/preferences/theme` trên Firestore.
- Mọi yêu cầu sinh văn bản AI (`/api/generate`) đều đính kèm và xác thực đúng **Firebase ID Token** của tài khoản Google đang đăng nhập.
- Nếu triển khai lên tên miền mới (như Vercel), hãy thêm tên miền đó vào mục **Authorized Domains** trong Firebase Authentication.
