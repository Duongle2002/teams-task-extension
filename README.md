# 🚀 Teams Task Sender Extension

**Tự động gửi task từ Google Sheets đến Microsoft Teams**

[![Version](https://img.shields.io/badge/version-1.3-blue.svg)](https://github.com/your-repo/teams-task-extension)
[![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-green.svg)](https://chrome.google.com/webstore)
[![License](https://img.shields.io/badge/license-MIT-yellow.svg)](LICENSE)

## 📋 Mô Tả

Teams Task Sender là một Chrome Extension giúp tự động gửi task từ Google Sheets đến Microsoft Teams. Extension này được thiết kế đặc biệt cho việc quản lý thực tập sinh (TTS) và tự động thông báo task mới.

### ✨ Tính Năng Chính

- 🔄 **Tự động kiểm tra task mới** từ Google Sheets
- 📤 **Gửi tin nhắn tự động** đến Microsoft Teams
- 👥 **Quản lý nhiều TTS** với các Google Sheets riêng biệt
- 📊 **Hỗ trợ cả API Key và Sheet công khai**
- 📝 **Ghi log chi tiết** các task đã gửi
- ⚙️ **Cấu hình linh hoạt** (interval, auto-send, logging)
- 🔍 **Tìm kiếm và mở chat** với người dùng trong Teams
- 🛠️ **Debug tools** để kiểm tra kết nối và dữ liệu

## 🚀 Cài Đặt

### Yêu Cầu Hệ Thống
- Google Chrome (phiên bản 88+)
- Tài khoản Microsoft Teams
- Google Sheets (có thể dùng API Key hoặc Sheet công khai)

### Cài Đặt Extension

1. **Tải xuống source code**
   ```bash
   git clone https://github.com/your-repo/teams-task-extension.git
   cd teams-task-extension
   ```

2. **Mở Chrome và vào trang Extensions**
   - Mở Chrome
   - Truy cập `chrome://extensions/`
   - Bật "Developer mode" (góc trên bên phải)

3. **Load extension**
   - Click "Load unpacked"
   - Chọn thư mục `teams-task-extension`
   - Extension sẽ xuất hiện trong danh sách

4. **Cấu hình ban đầu**
   - Click vào icon extension
   - Vào tab "Cài đặt" để cấu hình

## ⚙️ Cấu Hình

### 1. Cài Đặt Chung

| Tùy Chọn | Mô Tả | Giá Trị Mặc Định |
|----------|-------|------------------|
| **Tự động kiểm tra** | Tự động check task mới | ✅ Bật |
| **Tự động gửi** | Tự động gửi task khi tìm thấy | ✅ Bật |
| **Ghi log** | Lưu log task đã gửi | ✅ Bật |
| **Thời gian check** | Interval giữa các lần check | 5 phút |

### 2. Thêm TTS (Thực Tập Sinh)

1. **Vào tab "Quản lý TTS"**
2. **Click "Thêm TTS mới"**
3. **Điền thông tin:**
   - **Tên TTS**: Tên người nhận task
   - **Google Sheets URL**: Link đến Google Sheets
   - **Tên Sheet**: Tên sheet chứa task (mặc định: Sheet1)
   - **Sử dụng Sheet công khai**: Chọn nếu không có API Key

### 3. Cấu Hình Google Sheets

#### Phương Pháp 1: API Key (Khuyến Nghị)
1. **Tạo Google Cloud Project**
2. **Bật Google Sheets API**
3. **Tạo API Key**
4. **Nhập API Key vào extension**

#### Phương Pháp 2: Sheet Công Khai
1. **Chia sẻ Google Sheets**
2. **Đặt quyền "Anyone with the link can view"**
3. **Chọn "Sử dụng Sheet công khai" trong extension**

### 4. Cấu Trúc Google Sheets

Extension hỗ trợ 2 format:

#### Format 1: Cơ Bản
| TASK | DESCRIPTION | STATUS | COMMENT |
|------|-------------|--------|---------|
| Task 1 | Mô tả task 1 | Đang làm | Ghi chú |
| Task 2 | Mô tả task 2 | Hoàn thành | Ghi chú |

#### Format 2: Nâng Cao (Có DISPLAY_NAME)
| TASK | DESCRIPTION | STATUS | COMMENT | DISPLAY_NAME |
|------|-------------|--------|---------|--------------|
| Task 1 | Mô tả task 1 | Đang làm | Ghi chú | Nguyễn Văn A |
| Task 2 | Mô tả task 2 | Hoàn thành | Ghi chú | Trần Thị B |

## 🎯 Cách Sử Dụng

### 1. Khởi Động Extension
1. **Mở Microsoft Teams** trong Chrome
2. **Click icon extension** trên thanh công cụ
3. **Kiểm tra trạng thái** trong tab "Trạng thái"

### 2. Kiểm Tra Thủ Công
1. **Vào tab "Thủ công"**
2. **Click "🔍 Kiểm tra task mới"**
3. **Xem kết quả** trong phần thông báo

### 3. Xem Log Task
1. **Vào tab "Log"**
2. **Xem danh sách** task đã gửi
3. **Xuất log** nếu cần

### 4. Debug và Test
1. **Vào tab "Debug"**
2. **Test kết nối** Google Sheets
3. **Test API Key** nếu sử dụng
4. **In tất cả task** để kiểm tra

## 🔧 Tính Năng Nâng Cao

### 1. Background Monitoring
- Extension chạy nền 24/7
- Tự động check task mới theo interval
- Không cần mở popup để hoạt động

### 2. Sequential Task Sending
- Gửi task tuần tự để tránh xung đột
- Delay 2 giây giữa các task
- Delay 2 giây giữa các TTS khác nhau

### 3. Smart Task Detection
- Sử dụng task name + description làm unique ID
- Phát hiện task mới bất kể vị trí trong sheet
- Không gửi lại task đã gửi

### 4. Robust Text Insertion
- Nhiều phương pháp nhập text vào Teams
- Retry logic với exponential backoff
- Tự động inject content script nếu cần

## 🐛 Xử Lý Sự Cố

### Lỗi Thường Gặp

#### 1. "Không thể kết nối Google Sheets"
**Nguyên nhân:**
- API Key không đúng
- Sheet không được chia sẻ công khai
- URL hoặc tên Sheet sai

**Giải pháp:**
- Kiểm tra lại API Key
- Đảm bảo Sheet được chia sẻ công khai
- Kiểm tra URL và tên Sheet

#### 2. "Không thể gửi tin nhắn Teams"
**Nguyên nhân:**
- Chưa mở Teams
- Content script chưa sẵn sàng
- Selector Teams đã thay đổi

**Giải pháp:**
- Mở Teams trong Chrome
- Refresh trang Teams
- Kiểm tra console để debug

#### 3. "Monitoring không hoạt động"
**Nguyên nhân:**
- Background script bị tắt
- Settings không đúng
- Extension bị disable

**Giải pháp:**
- Restart extension
- Kiểm tra settings
- Re-enable extension

### Debug Tools

1. **Test Google Sheets Connection**
   - Vào tab "Debug"
   - Click "Test Google Sheets"
   - Xem kết quả chi tiết

2. **Test API Key**
   - Nhập API Key
   - Click "Test API Key"
   - Kiểm tra response

3. **Debug Monitoring**
   - Click "Debug Monitoring"
   - Xem trạng thái background script
   - Kiểm tra interval và settings

## 📁 Cấu Trúc Project

```
teams-task-extension/
├── manifest.json          # Cấu hình extension
├── popup.html            # Giao diện popup
├── popup.js              # Logic popup
├── background.js          # Background service worker
├── content.js            # Content script cho Teams
├── README.md             # Tài liệu này
├── TROUBLESHOOTING.md    # Hướng dẫn xử lý sự cố
└── test_msteams.csv      # File test
```

## 🔄 Cập Nhật

### Version 1.3 (Hiện Tại)
- ✅ Sửa lỗi nhận task có chữ
- ✅ Cải thiện logic filter task
- ✅ Tối ưu background monitoring
- ✅ Thêm debug tools

### Version 1.2
- ✅ Hỗ trợ nhiều TTS
- ✅ Sequential task sending
- ✅ Logging system

### Version 1.1
- ✅ Google Sheets integration
- ✅ Auto-send feature
- ✅ User search in Teams

### Version 1.0
- ✅ Basic Teams message sending
- ✅ Manual task input

## 🤝 Đóng Góp

Chúng tôi rất hoan nghênh mọi đóng góp! Hãy:

1. **Fork project**
2. **Tạo feature branch** (`git checkout -b feature/AmazingFeature`)
3. **Commit changes** (`git commit -m 'Add some AmazingFeature'`)
4. **Push to branch** (`git push origin feature/AmazingFeature`)
5. **Tạo Pull Request**

## 📄 License

Dự án này được phân phối dưới giấy phép MIT. Xem file `LICENSE` để biết thêm chi tiết.

## 📞 Hỗ Trợ

Nếu bạn gặp vấn đề hoặc có câu hỏi:

1. **Kiểm tra TROUBLESHOOTING.md** trước
2. **Tạo Issue** trên GitHub
3. **Liên hệ qua email**: support@example.com

## 🙏 Cảm Ơn

Cảm ơn bạn đã sử dụng Teams Task Sender Extension! 

---

**Made with ❤️ for better task management** 