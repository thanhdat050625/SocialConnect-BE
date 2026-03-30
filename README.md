# SocialConnect-Server - Hệ thống của ứng dụng Tương tác Mạng xã hội

**SocialConnect-Server** là trung tâm xử lý dữ liệu và logic cho ứng dụng mạng xã hội SocialConnect. Dự án được xây dựng trên nền tảng **NestJS** (Node.js framework) với kiến trúc modular, đảm bảo khả năng mở rộng (scalability) và hiệu năng cao cho các tính năng thời gian thực.

## 🚀 Tính năng chính (Features)

### 🔐 Hệ thống Xác thực & Bảo mật
- **Authentication:** Đăng nhập, đăng ký và thu hồi tài khoản qua mã xác nhận Email.
- **Security:** Sử dụng **Passport JWT** để bảo mật API, mã hóa mật khẩu bằng **Bcrypt**.
- **Rate Limiting:** Tích hợp **Throttler** để chống tấn công brute-force và spam request.

### 👥 Quản lý Người dùng & Mạng xã hội
- **User Profiles:** Xử lý thông tin người dùng, cập nhật ảnh đại diện/bìa.
- **Friendship:** Hệ thống kết bạn, theo dõi và quản lý danh sách bạn bè.
- **Search:** Tìm kiếm người dùng và nội dung bài viết với hiệu suất cao.

### 📮 Bài viết & Tương tác
- **Posts:** Xử lý đăng tải bài viết kèm hình ảnh/video.
- **Interactions:** Hệ thống Like, Comment và Share bài viết thời gian thực.
- **Media Management:** Tích hợp với **Cloudinary** để lưu trữ và quản lý tài nguyên đa phương tiện chuyên nghiệp.

### 💬 Giao tiếp Thời gian thực
- **Real-time Messaging:** Hệ thống chat tức thời (Chat & Conversations) dựa trên **Socket.IO**.
- **Video Calling:** Xử lý tín hiệu (Signaling) hỗ trợ cuộc gọi WebRTC.
- **Notifications:** Gửi thông báo đẩy (Push notifications) ngay khi có tương tác mới.

---

## 🛠 Công nghệ sử dụng (Tech Stack)

| Thành phần | Công nghệ |
| :--- | :--- |
| **Framework** | NestJS (Progressive Node.js framework) |
| **Language** | TypeScript |
| **Database** | MySQL (với TypeORM) |
| **Real-time** | Socket.IO |
| **File Storage** | Cloudinary API |
| **Email Service** | Nodemailer / SendGrid |
| **Validation** | Class-validator & Class-transformer |

---

## ⚙️ Cách cài đặt và chạy project

### Yêu cầu hệ thống
- **Node.js:** Phiên bản 18.x trở lên.
- **npm:** Phiên bản 9.x trở lên.
- **MySQL:** Phiên bản 8.0 trở lên.

### Các bước thực hiện
1. **Clone repository:**
   ```bash
   git clone https://github.com/tad0025/SocialConnect-Server.git
   ```
2. **Cài đặt dependencies:**
   ```bash
   npm install
   ```
3. **Cấu hình biến môi trường:**
   Tạo file `.env` tại thư mục gốc (tham khảo mục bên dưới).
4. **Phát triển (Development):**
   ```bash
   npm run start:dev
   ```
5. **Xây dựng (Production):**
   ```bash
   npm run build
   npm run start:prod
   ```

---

## 🔑 Cấu hình Environment Variables (.env)

Vui lòng tạo file `.env` và cung cấp các thông tin sau:

```env
# Server Port
PORT=3000

# Database Configuration
DB_HOST=localhost
DB_PORT=3306
DB_USERNAME=your_username
DB_PASSWORD=your_password
DB_DATABASE=socialconnect_db

# JWT Configuration
JWT_SECRET=your_super_secret_key
JWT_EXPIRES_IN=3600s

# Cloudinary (Multimedia Storage)
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# Email Service
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password
```

---

## 🤝 Đóng góp (Contributing)

1. Fork dự án.
2. Tạo Brand mới (`git checkout -b feature/CoolFeature`).
3. Commit thay đổi (`git commit -m 'Add some CoolFeature'`).
4. Push lên Brand (`git push origin feature/CoolFeature`).
5. Tạo Pull Request.

---

## ✍️ Credits / Author
*Dự án đang được phát triển bởi:*
- **Trương Hoài Chương**
- **Nguyễn Sư Thành Đạt**
- **Trịnh Đại Nghĩa**
- **Hà Trường Giang**

---
*© 2026 SocialConnect Team. Build with ❤️ for community.*
