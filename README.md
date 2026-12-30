# FinTrack — Personal Finance & Savings Jars

FinTrack là ứng dụng web quản lý tài chính cá nhân giúp bạn theo dõi thu chi hàng ngày, kiểm soát hạn mức ngân sách và tự động tích lũy vào các “hũ tiết kiệm”.

Các tính năng chính:
- **Tổng quan & phân tích:** KPI số dư khả dụng, biểu đồ xu hướng 6 tháng, so sánh chi tiêu theo kỳ và báo cáo tổng hợp năm.
- **Quản lý giao dịch:** Tách bảng Chi tiêu / Thu nhập, lọc nâng cao (khoảng ngày, khoảng tiền, sắp xếp), sửa nhanh và hoàn tác khi xóa.
- **Ngân sách:** Đặt hạn mức theo ngày hoặc tháng cho từng danh mục, cảnh báo sớm khi sắp chạm hoặc vượt ngưỡng.
- **Hũ tiết kiệm:** Nạp/rút tiền, tự động trích % khi có thu nhập, xem lịch sử tự trích và gợi ý số tiền cần góp mỗi tháng để kịp hạn.
- **Tài khoản & cá nhân hóa:** Đăng ký/đăng nhập (JWT), đổi mật khẩu/PIN, quản lý danh mục, đặt lại dữ liệu hoặc xóa tài khoản, trung tâm thông báo, dark mode và tùy chỉnh giao diện.

## Công nghệ

- **Frontend:** React 18, Vite 8, Tailwind CSS 4, React Router 7, TanStack Query 5, Lucide Icons.
- **Backend:** Java 21, Spring Boot 4, Spring Web MVC, Spring Data JPA (Hibernate 7), Lombok, JWT.
- **Cơ sở dữ liệu:** Microsoft SQL Server.

## Cách chạy Frontend

Yêu cầu Node.js và npm.

```bash
cd Frontend
npm install --legacy-peer-deps
npm run dev
```

Mở địa chỉ Vite hiển thị trong terminal, mặc định là <http://localhost:5173>.

> Trên Windows PowerShell, nếu bị chặn `npm.ps1`, dùng `npm.cmd` thay cho `npm`.

Build production:

```bash
cd Frontend
npm run build
```

## Cách chạy Backend

Yêu cầu JDK 21 và Microsoft SQL Server đang chạy.

1. Tạo database `personal_finance_db` trên SQL Server.
2. Sao chép `Backend/src/main/resources/application.example.properties` thành `Backend/src/main/resources/application.properties` (file này đã được ignore bởi Git).
3. Cấu hình thông tin kết nối database (qua file `application.properties` hoặc các biến môi trường):
   - `SPRING_DATASOURCE_URL`
   - `SPRING_DATASOURCE_USERNAME`
   - `SPRING_DATASOURCE_PASSWORD`
   - `APP_AUTH_SECRET` *(tùy chọn ở local; nên đặt khi deploy production)*
4. Chạy backend:

```powershell
cd Backend
.\mvnw.cmd spring-boot:run
```

Backend mặc định lắng nghe tại <http://localhost:8080> (CORS cho phép `http://localhost:5173`).
