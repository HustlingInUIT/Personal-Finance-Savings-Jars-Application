# FinTrack — Personal Finance & Savings Jars

FinTrack là ứng dụng web giúp theo dõi thu chi cá nhân, quản lý hạn mức ngân sách và lập các mục tiêu tiết kiệm theo từng “hũ”.

## Công nghệ

- **Frontend:** React 18, Vite, Tailwind CSS 4, React Router, TanStack Query.
- **Backend:** Java 21, Spring Boot, Spring Web MVC, Spring Data JPA.
- **Cơ sở dữ liệu backend:** SQL Server 

## Chạy frontend

Yêu cầu Node.js và npm.

```bash
cd Frontend
npm install
npm run dev
```

Mở địa chỉ Vite hiển thị trong terminal, mặc định là <http://localhost:5173>.

Trên Windows PowerShell, nếu chính sách thực thi chặn `npm.ps1`, dùng lệnh `npm.cmd run dev` thay cho `npm run dev`.

Tạo bản build production:

```bash
cd Frontend
npm run build
```

## Chạy backend

Yêu cầu JDK 21, SQL Server đang chạy và Maven Wrapper có thể tải các dependency cần thiết.

1. Tạo database `personal_finance_db` trên SQL Server.
2. Tạo cấu hình local từ file mẫu `Backend/src/main/resources/application.example.properties` bằng cách sao chép thành `Backend/src/main/resources/application.properties`. File `application.properties` là cấu hình local và đã được ignore bởi Git.
3. Cung cấp các biến môi trường datasource trước khi chạy:
   - `SPRING_DATASOURCE_URL`
   - `SPRING_DATASOURCE_USERNAME`
   - `SPRING_DATASOURCE_PASSWORD`
   Không commit thông tin đăng nhập thật.
4. Chạy backend từ thư mục gốc:

```powershell
cd Backend
.\mvnw.cmd spring-boot:run
```

Backend mặc định lắng nghe tại <http://localhost:8080>. CORS hiện được cấu hình cho frontend chạy tại `http://localhost:5173`.

Có thể chạy kiểm thử backend bằng Maven Wrapper sau khi đã cấu hình database:

```powershell
cd Backend
.\mvnw.cmd test
```
