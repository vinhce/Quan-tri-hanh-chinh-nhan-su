# Sổ Tay Demo Trực Tiếp — Lạc Việt HRM v2.4

Tài liệu cầm tay để chạy demo mạch lạc trong **8–10 phút** theo đúng luồng **Vào → Làm việc → Thăng tiến/Điều chuyển → Nghỉ việc & Quyết toán**, bám sát dữ liệu mẫu và mã nguồn hiện tại của repo.

---

## 1. Chuẩn bị trong 60 giây (Pre-flight)

### Khởi chạy hệ thống
- **Chạy dev trọn bộ (tự kiểm tra mock, giữ nguyên dữ liệu runtime & bật AI nhận diện `:8002` nếu có `.venv`):**
  ```powershell
  npm run dev
  ```
- **Hoặc chạy bản production mượt nhất khi thuyết trình:**
  ```powershell
  npm run build && npm run start
  ```
- **Chủ động reset dữ liệu demo giữa các lượt trình bày:**
  ```powershell
  npm run reset:demo
  ```

### Kiểm tra môi trường (`.env`)
Đối chiếu theo `.env.example` (chỉ cần điền key thật nếu demo AI Gemini trực tuyến):
- `HRM_SESSION_SECRET` — chuỗi bí mật ký cookie phiên HRM
- `GEMINI_API_KEY` — API key cho Copilot khi `COPILOT_ENGINE=gemini` hoặc `hybrid`
- `COPILOT_ENGINE` — `gemini` (mặc định) | `hybrid` (tự fallback local nếu Gemini lỗi) | `local` (chạy offline hoàn toàn qua `COPILOT_LOCAL_BASE_URL=http://127.0.0.1:8001/v1`)

### Mở sẵn 2 tab trình duyệt
1. `http://localhost:3000/login` — Cổng đăng nhập & chọn nhanh 6 vai trò
2. `http://localhost:3000/careers` — Cổng tuyển dụng công khai cho ứng viên

---

## 2. Bảng 6 tài khoản Demo 1-Click tại `/login`

Trên màn hình `/login` có mục **Trải nghiệm nhanh theo vai trò** (bấm 1 click để vào ngay, hoặc đổi nhanh ở thanh bên trong `/app`):

| Nút chọn | Role (`role_code`) | Họ tên & Mã NV | Email đăng nhập | Phòng ban | Điểm nhấn khi Demo |
|---|---|---|---|---|---|
| **Admin** | `SUPER_ADMIN` | Nguyễn Văn An (`NV-2024-001`) | `an.nguyen@lacviethrm.vn` | Ban Điều hành | Phân quyền RBAC, Tham số hệ thống, Nhật ký bảo mật, Xem việc theo nhân viên |
| **Giám đốc** | `DIRECTOR` | Trần Quốc Việt (`NV-2024-000`) | `viet.tran@hrm-enterprise.vn` | Ban Điều hành | Duyệt Cấp 3 (nghỉ dài ngày > 3 ngày), Tổng quan quỹ lương & KPI |
| **HR Manager** | `HR_MANAGER` | Trần Thị Bích Ngọc (`NV-2024-002`) | `ngoc.tran@lacviethrm.vn` | Phòng Nhân sự & Hành chính | Tuyển dụng ATS, Pre-boarding, Bảng lương, Thăng tiến/Điều chuyển, Offboarding |
| **Trưởng phòng** | `DEPT_MANAGER` | Lê Hoàng Nam (`NV-2024-003`) | `nam.le@lacviethrm.vn` | Khối Công nghệ | Duyệt đơn Cấp 1, nghiệm thu đầu việc phòng ban, bàn giao nhân sự |
| **Nhân viên** | `EMPLOYEE` | Phạm Minh Tuấn (`NV-2024-004`) | `tuan.pham@lacviethrm.vn` | Khối Công nghệ | Tự phục vụ: Việc hôm nay (`wi-001`, `wi-002`, `wi-003`), Chấm công, Đơn từ, Phiếu lương |
| **Ứng viên** | `CANDIDATE` | Hoàng Vũ Minh (`UV-2026-001`) | `minh.hoang@gmail.com` | Cổng Ứng viên | Vào `/candidate` xem tiến độ phỏng vấn; thử vào `/app` sẽ bị chặn `403` |

---

## 3. Bản đồ URL & Deep-link nhanh

- **Cổng ngoài:** `/` (Trang chủ) · `/careers` (Việc làm) · `/candidate` (Cổng Ứng viên) · `/preboarding` (Nộp hồ sơ nhận việc) · `/login` · `/register` · `/eye-poc` (PoC nhận diện mắt/khẩu trang)
- **Phân hệ nội bộ (`/app?nav=...`):**
  - `dashboard` — Tổng quan điều hành & *Việc cần làm hôm nay* (mọi role nội bộ)
  - `core-hr` — Hồ sơ & Sơ đồ tổ chức (`SUPER_ADMIN`, `DIRECTOR`, `HR_MANAGER`, `DEPT_MANAGER`)
  - `contracts` — Hợp đồng & Phụ lục (`SUPER_ADMIN`, `DIRECTOR`, `HR_MANAGER`)
  - `ats` — Tuyển dụng & Kanban ATS (`SUPER_ADMIN`, `DIRECTOR`, `HR_MANAGER`, `DEPT_MANAGER`)
  - `onboarding` — Hội nhập & Tài sản (mọi role nội bộ)
  - `offboarding` — Nghỉ việc, Bàn giao 3 bên & Tất toán (mọi role nội bộ)
  - `attendance` — Chấm công khuôn mặt/vân tay & Ca làm (mọi role nội bộ)
  - `leaves` — Đơn từ & Phê duyệt đa cấp (mọi role nội bộ)
  - `payroll` — Bảng lương & Thuế TNCN (`SUPER_ADMIN`, `DIRECTOR`, `HR_MANAGER`)
  - `payslip` — Phiếu lương cá nhân (mọi role nội bộ)
  - `kpi` — Đánh giá & Quyết định Thăng tiến/Điều chuyển (`SUPER_ADMIN`, `DIRECTOR`, `HR_MANAGER`, `DEPT_MANAGER`)
  - `rbac` · `audit-logs` (`SUPER_ADMIN`) · `settings` (`SUPER_ADMIN`, `HR_MANAGER`)

---

## 4. Kịch bản Demo chuẩn 8–10 phút (7 cảnh)

### Cảnh 1 — Tuyển dụng & Chặn 403 Cổng Ứng viên (1,5 phút)
1. Mở `/careers` → cho thấy tin tuyển dụng công khai và luồng nộp CV.
2. Tại `/login`, bấm **Ứng viên** → tự chuyển `/candidate` (theo dõi lịch phỏng vấn, xác nhận lịch).
3. Gõ thẳng `/app` trên thanh địa chỉ → **Hệ thống chặn `403 — Không có quyền truy cập`**.
4. Chuyển sang **HR Manager** → mở `/app?nav=ats` → kéo thử thẻ ứng viên sang *Phỏng vấn* khi chưa có lịch → **bị chặn Gate bắt buộc đặt lịch trước**.

### Cảnh 2 — Pre-boarding, Onboarding & Thử việc → Chính thức (1,5 phút)
1. Mở `/app?nav=onboarding` (hoặc `/preboarding`): trình bày chuỗi **4 tác vụ tự động** (IT cấp email/SSO · Admin cấp tài sản · Manager gán Mentor · HR tạo HĐ thử việc).
2. Nhấn mạnh quy tắc **Thử việc → Chính thức** (ví dụ `emp-011` `NV-2026-011` đang `PROBATION`): khi đánh giá PASS sẽ chuyển `OFFICIAL` (100% lương, 12 phép), tự gán bậc lương `S1..S4` và `next_review_date` (+6 tháng). Các nhân sự `ACTIVE` hiện hữu (`27/28`) đã có sẵn bậc lương và ngày review.

### Cảnh 3 — Dashboard *Việc cần làm hôm nay* theo RBAC (1 phút)
1. Đăng nhập **Admin (`SUPER_ADMIN`)** tại `/app?nav=dashboard`:
   - Mặc định ô chọn nhân viên (`#today-work-employee-select`) **không đổ việc cá nhân của người khác**.
   - Chọn **Phạm Minh Tuấn (`NV-2024-004`)** → xem danh sách việc đang mở kèm nhãn **Chỉ xem** (Admin không có nút sửa trạng thái việc cá nhân).
2. Chuyển sang **Nhân viên (`NV-2024-004`)** hoặc **Trưởng phòng (`NV-2024-003`)** → nút **"Bắt đầu làm" / "Đánh dấu xong"** xuất hiện đúng phạm vi quyền.

### Cảnh 4 — Chấm công Sinh trắc học / Same-WiFi & Đơn từ 3 cấp (1,5 phút)
1. Mở `/app?nav=attendance`: trình bày chấm công khuôn mặt (chống giả mạo qua service `:8002` nếu đang bật), vân tay WebAuthn (Windows Hello), kiểm tra **Same-WiFi Gate** (chặn 4G/WiFi ngoài) và quy tắc **khóa chấm công đêm `22:00–06:00`**.
2. Mở `/app?nav=leaves`: tạo nhanh đơn nghỉ phép năm > 3 ngày → cho thấy lộ trình duyệt **3 cấp (`DEPT_MANAGER` → `HR_MANAGER` → `DIRECTOR`)** và tự trừ quỹ phép khi hoàn tất.

### Cảnh 5 — Đánh giá, Điều chuyển 3 mức & Bảng lương 2026 (2 phút)
1. Dưới quyền **HR Manager**, mở `/app?nav=kpi` → bấm **Ban hành Quyết định**:
   - Nhập lương mới vào ô `#dec-new-salary` (vd gõ `26500000`) → tự định dạng dấu `.` (`26.500.000`).
   - Giải thích **chính sách bàn giao 3 mức**:
     - **Đổi phòng ban (`DEPARTMENT_TRANSFER`):** *chặn cứng* nếu nhân sự còn đầu việc `!= DONE` chưa đủ 3 xác nhận bàn giao (không chặn Clearance nghỉ việc).
     - **Đổi vị trí/vai trò cùng phòng:** *cảnh báo mềm* (vàng) nhắc bàn giao nội bộ nhưng vẫn cho ban hành.
     - **Thăng chức (`PROMOTION`):** không bắt buộc bàn giao.
2. Mở `/app?nav=payroll` & `/app?nav=payslip`: chỉ ra tách lương giữa kỳ (`mid_month_split`), BHXH `10,5%` (trần `46.800.000 đ`) và **Thuế TNCN kỳ 2026** (giảm trừ `15,5 triệu` / `6,2 triệu`, **5 bậc** theo NQ `110/2025/UBTVQH15`) so với kỳ `<= 2025` (`11 triệu` / `4,4 triệu`, 7 bậc).

### Cảnh 6 — Nghỉ việc, Bàn giao việc dở & Clearance Hard Gate (1 phút)
1. Mở `/app?nav=offboarding`: khi tạo/duyệt đơn thôi việc, hệ thống **tự quét các `WorkItem != DONE`** của nhân sự đó sang danh sách bàn giao 3 bên (*Người giao → Người nhận → Quản lý duyệt*, chống sinh trùng).
2. Chỉ ra **Clearance Hard Gate**: bắt buộc đủ bàn giao công việc, chuyển giao kế nhiệm (nếu là Quản lý), thu hồi tài sản và xác nhận liên phòng ban (IT/Kế toán/HR) trước khi mở **Quyết toán cuối** và khóa đăng nhập.

### Cảnh 7 — AI HR Copilot & Bảo mật Hệ thống (1,5 phút)
Mở widget **Trợ lý AI** (góc dưới phải) và thử lần lượt 4 câu sau:
1. **Tạo nháp đơn tự động:** `Tôi muốn xin nghỉ phép 2 ngày từ 01/12 đến 02/12 để giải quyết việc gia đình` → trả card Preview để người dùng tự bấm gửi.
2. **Tra cứu chính sách 2026:** `Mức giảm trừ gia cảnh và biểu thuế TNCN năm 2026 tính thế nào?`
3. **Kiểm chứng chặn RBAC (đang ở role Nhân viên):** `Xem phiếu lương tháng 11 của Nguyễn Văn An` → bị từ chối truy cập chéo.
4. Chuyển lại **Admin (`SUPER_ADMIN`)** → mở `/app?nav=rbac` và `/app?nav=audit-logs` để chốt phần bảo mật & truy vết bất biến.

---

## 5. Lệnh kiểm chứng kỹ thuật (dành cho phần Hỏi–Đáp kỹ thuật)

| Mục tiêu | Lệnh chạy | Kết quả chuẩn |
|---|---|---|
| Kiểm tra kiểu TypeScript | `npm run typecheck` | Exit `0` (0 lỗi) |
| Kiểm tra ESLint (`next/core-web-vitals`) | `npm run lint` | Exit `0` (0 lỗi) |
| Unit test Bậc lương & Bàn giao 3 mức | `node scripts/test-phase1-salary-handover.mjs` | `PASSED=12, FAILED=0` |
| Toàn bộ 5 bộ test nghiệp vụ & API | `npm test` | `13/13` · `20/20` · `46/46` · `30/30` · `37/37` |
| Bộ test AI Copilot Router & RBAC | `node scripts/test-copilot-router.mjs` | `PASSED=180, FAILED=0` |

---

## 6. Cứu hộ nhanh sự cố khi đang Demo (10 giây)

- **AI Copilot báo lỗi mạng / hết quota Gemini:** đổi `COPILOT_ENGINE=hybrid` hoặc `local` trong `.env` và khởi động lại `npm run dev`.
- **Máy trình chiếu không có camera hoặc chưa chạy Python `:8002`:** chuyển sang chấm công web/vân tay ngay trên tab Chấm công, toàn bộ luồng công/lương vẫn chạy bình thường.
- **Dữ liệu bị sửa quá tay sau lượt demo trước:** chạy `npm run reset:demo` rồi `F5` trình duyệt (hoặc chọn tab ẩn danh).
- **Cổng `3000` đang mở sẵn từ trước:** `npm run dev` sẽ tự nhận diện server đang chạy tại `:3000`, bật bổ sung `:8002` nếu cần và thoát êm mà không gây xung đột cổng.
