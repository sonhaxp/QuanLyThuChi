# QuanLyThuChi — Quản lý Thu Chi Cá nhân & Mục tiêu

Ứng dụng web quản lý thu chi cá nhân, tích hợp module **Quản lý Mục tiêu (Goals Management)** linh hoạt,
mở rộng được cho nhiều loại mục tiêu (tài chính, công việc, số lượng, thời gian, thủ công, tổng hợp).

> Xem phân tích nghiệp vụ, kiến trúc, ERD, công thức tính toán và kế hoạch triển khai đầy đủ tại
> [docs/PHASE1-ARCHITECTURE.md](docs/PHASE1-ARCHITECTURE.md).

## Công nghệ sử dụng

- **Frontend**: Next.js 15 (App Router) + React 18 + TypeScript + Tailwind CSS + Recharts + lucide-react.
- **Backend**: Next.js Route Handlers (`app/api/**/route.ts`) gọi xuống Service layer thuần TypeScript.
- **Database**: PostgreSQL qua Prisma ORM (`prisma/schema.prisma`), dùng kiểu `Decimal` cho mọi giá trị tiền tệ.
- **Xác thực**: JWT ký bằng `jsonwebtoken`, lưu trong cookie HTTP-only; mật khẩu băm bằng `bcryptjs`.
- **Giao dịch định kỳ**: Netlify Scheduled Function (`netlify/functions/process-recurring.ts`).
- **Kiểm thử**: Vitest cho toàn bộ công thức nghiệp vụ (số dư ví, báo cáo, 6 phương pháp tính tiến độ mục tiêu).

Stack được lựa chọn nhất quán với dự án tham khảo `partymanager-netlify` (Next.js + Prisma + Netlify),
bổ sung thêm lớp xác thực người dùng và kiểu `Decimal` cho dữ liệu tài chính.

## Cấu trúc thư mục

```
app/
  (auth)/login, register          # Trang đăng nhập/đăng ký (không có sidebar)
  (app)/                          # Mọi trang yêu cầu đăng nhập (layout kiểm tra session + AppShell)
    page.tsx                      # Dashboard
    transactions/ wallets/ categories/ goals/ reports/ recurring/
  api/**/route.ts                 # Route Handlers — chỉ validate input (zod) + gọi service, không chứa business logic
lib/
  services/                       # Business logic thuần TypeScript, không phụ thuộc Next.js
    goal-progress/                # 6 calculator tiến độ mục tiêu (strategy pattern) + factory
    wallet.service.ts, category.service.ts, transaction.service.ts, goal.service.ts,
    report.service.ts, recurring.service.ts, onboarding.service.ts
  validation/                     # Zod schema cho từng domain
  auth.ts, money.ts, errors.ts, http.ts, prisma.ts
  client/                         # Helper dùng ở phía client (fetch wrapper, format, types, labels)
components/                       # React components dùng chung + theo từng module
prisma/schema.prisma              # Toàn bộ data model
prisma/seed.ts                    # Script seed dữ liệu minh họa (đủ 6 loại mục tiêu)
netlify/functions/                # Netlify Scheduled Function xử lý giao dịch định kỳ
tests/                            # Unit test Vitest cho các công thức nghiệp vụ bắt buộc
```

## Chạy ở local

### 1. Cài đặt

```bash
npm install
```

### 2. Cấu hình môi trường

Sao chép `.env.example` thành `.env` và khai báo:

```env
DATABASE_URL="postgresql://user:password@localhost:5432/quanlythuchi?schema=public"
JWT_SECRET="chuỗi-bí-mật-ngẫu-nhiên-đủ-dài"
JWT_EXPIRES_IN_SECONDS=604800
```

Cần một **PostgreSQL** thật (local, Docker, hoặc Neon/Netlify DB) — ứng dụng dùng kiểu `Decimal`/`numeric`
và các tính năng chỉ có trên Postgres, không tương thích SQLite.

> Lưu ý: môi trường phát triển dùng để tạo ra mã nguồn này **không có PostgreSQL khả dụng**, nên các bước
> `db:push`/`db:seed`/chạy ứng dụng thực tế (bước 3-5 dưới đây) chưa được xác minh end-to-end tại đây.
> Toàn bộ nghiệp vụ tính toán đã được xác minh qua 37 unit test (`npm test`), và `npm run build` + `npm run lint`
> đã chạy thành công trên toàn bộ source code. Hãy chạy các bước dưới với một Postgres thật để kiểm tra lại
> luồng end-to-end trước khi đưa vào sử dụng.

### 3. Khởi tạo schema

```bash
npm run db:push
```

### 4. (Tùy chọn) Seed dữ liệu minh họa

```bash
npm run db:seed
```

Tạo tài khoản demo: `demo@quanlythuchi.vn` / mật khẩu `demo12345`, kèm ví, danh mục, giao dịch và đủ 6 loại mục tiêu.

### 5. Chạy dev server

```bash
npm run dev
```

Mở `http://localhost:3000`.

## Kiểm thử & build

```bash
npm test          # Vitest — 37 test cho công thức nghiệp vụ (xem tests/)
npm run lint       # ESLint (eslint-config-next)
npm run build      # Build production (chạy "prisma generate" trước)
```

## Triển khai lên Netlify

1. Đẩy mã nguồn lên GitHub, import vào Netlify (tự nhận `netlify.toml`: build = `npm run build`, publish = `.next`,
   plugin `@netlify/plugin-nextjs`).
2. Bật **Netlify Database** (Neon PostgreSQL) trong tab Database của site — Netlify tự thêm biến `NETLIFY_DATABASE_URL`.
3. Thêm biến môi trường `JWT_SECRET` (chuỗi ngẫu nhiên đủ dài) trong Site configuration → Environment variables.
4. Chạy `npx prisma db push` (hoặc `migrate deploy`) nhắm vào database vừa tạo để khởi tạo schema.
5. Scheduled Function `process-recurring` sẽ tự chạy hàng ngày lúc 00:10 UTC để sinh giao dịch định kỳ đến hạn.

## Nghiệp vụ cốt lõi

Toàn bộ công thức tính toán (số dư ví, báo cáo tổng hợp, 6 phương pháp tính tiến độ mục tiêu, trạng thái quá hạn)
được mô tả chi tiết và có unit test tương ứng tại [docs/PHASE1-ARCHITECTURE.md §7](docs/PHASE1-ARCHITECTURE.md) và
thư mục [tests/](tests/). Các nguyên tắc quan trọng:

- Chuyển khoản giữa 2 ví không tính vào tổng thu/chi báo cáo.
- 1 giao dịch có thể phân bổ cho nhiều mục tiêu; tổng phân bổ không vượt quá số tiền giao dịch.
- Mỗi phân bổ có cờ `countsTowardProgress` để phân biệt "chi phí thuộc về mục tiêu" và "đóng góp dương vào tiến độ".
- Trong chi tiết mục tiêu tài chính, cấu hình quy tắc tự động theo nhiều danh mục thu/chi và tỷ lệ % cho mỗi danh mục.
  Tổng tỷ lệ một danh mục trên tất cả mục tiêu tối đa 100%; phần còn lại không phân bổ. Mục tiêu phải ở trạng thái
  đang thực hiện. Khoản thu cộng vào doanh thu; khoản chi trừ khi dùng chỉ số thu nhập ròng, không làm giảm tổng doanh thu.
  Phân bổ được làm tròn xuống 2 chữ số thập phân. Quy tắc áp dụng khi tạo/sửa giao dịch (kể cả khi gắn danh mục cho
  giao dịch ngân hàng và giao dịch định kỳ), không tự sửa giao dịch cũ khi cấu hình thay đổi. Phân bổ thủ công được ưu tiên.
  Sau khi sửa phân bổ mục tiêu bằng tay (kể cả xóa hết), các lần sửa sau giữ chế độ thủ công.
  Cần áp dụng SQL migration `netlify/database/migrations/0004_goal_allocation_rules.sql` sau migration 0003.
- Tiền dùng kiểu `Decimal` xuyên suốt (DB, service, công thức), không dùng `number`/`float` để tính toán.
- Mọi API đều lấy `userId` từ JWT đã xác thực trên server, không tin dữ liệu user gửi từ client.

## Bank notification API

Người dùng đã đăng nhập có thể tạo và quản lý key tại trang **API keys** (`/api-keys`), hoặc gọi
`POST /api/api-keys` với JSON `{ "name": "Tên thiết bị" }`.
Key chỉ được trả về một lần khi tạo; hệ thống chỉ lưu bản băm. Dùng `GET /api/api-keys` để xem tên/trạng thái
sử dụng hoặc `DELETE /api/api-keys/{id}` để thu hồi key.

Gửi thông báo ngân hàng bằng `POST /api/bank-notification`, với header
`Authorization: Bearer <API_KEY>`, `Content-Type: application/json` và payload là một JSON object.
Payload (tối đa 1 MB) được lưu vào `bank_notification_logs`, gắn với tài khoản sở hữu key;
và tự tạo giao dịch cho thông báo Techcombank có dòng đầu dạng `+ VND 3,000` hoặc `- VND 3,000`.
Giao dịch dùng thời điểm nhận và được gắn vào ví tự tạo **Thông báo ngân hàng**;
quy tắc giao dịch có thể tự gắn danh mục hoặc chuyển sang ví tiền mặt, nếu không khớp thì để trống danh mục.
số dư từ thông báo không được dùng làm số dư ban đầu. Có thể chỉnh sửa giao dịch để gắn danh mục sau.
Mỗi lần gửi hợp lệ tạo một giao dịch mới, kể cả khi nội dung giống nhau. Các log cũ không được xử lý lại.
Các thông báo không nhận diện được hoặc có ví tự tạo đã đóng chỉ được lưu log, kèm lý do.
Không gửi thông tin nhạy cảm không cần thiết trong payload.
Trước khi lưu log hoặc ghi chú giao dịch, hệ thống thay giá trị số dư bằng `***`: các dòng có nhãn
`Số dư:`, `So du:`, `Balance:` và các trường JSON có tên bắt đầu hoặc kết thúc bằng `soDu` hay `balance`.
Những định dạng số dư khác không tự nhận diện được; log và giao dịch đã lưu trước thay đổi này không được sửa.

Đăng nhập và mở **Log ngân hàng** (`/bank-notifications`) để xem JSON và thời gian nhận của các log thuộc tài khoản.
Có thể gọi `GET /api/bank-notification?page=1` bằng cookie đăng nhập để lấy danh sách phân trang, 20 log mỗi trang.
Kết quả POST có `status` (`CREATED` hoặc `SKIPPED`), `transactionId` và `reason`; log không nhận diện được
không tự tạo giao dịch. Trước khi triển khai, áp dụng các SQL migration theo thứ tự, bao gồm
`netlify/database/migrations/0003_bank_notification_transactions.sql` cho database đã có migration 0002.

## Quy tắc giao dịch theo regex

Mở **Quy tắc giao dịch** trong menu hoặc từ trang giao dịch để tạo, sửa, bật/tắt và xóa quy tắc riêng của tài khoản.
Ví dụ: `NAP VI SHOPEEPAY` → danh mục chi mua sắm; `QT LUONG` → danh mục thu lương;
`RUT TIEN TAI ATM` → chuyển đến ví tiền mặt đã chọn. Quy tắc chỉ áp dụng tự động cho thông báo ngân hàng mới
được nhận diện; các giao dịch nhập tay không tự chạy quy tắc khi tạo.

Regex dùng cú pháp RE2, tối đa 256 ký tự, không phân biệt hoa/thường, khớp tên và ghi chú (số dư được che trước khi so khớp).
Không hỗ trợ lookahead, lookbehind hoặc backreference. Nhập biểu thức không có dấu `/` bao quanh.
Quy tắc đang bật được xét theo ưu tiên tăng dần, cùng ưu tiên thì xét quy tắc tạo trước; chỉ quy tắc phù hợp đầu tiên được dùng.
Danh mục chỉ áp dụng cho giao dịch cùng loại thu/chi; chuyển đến tiền mặt chỉ áp dụng cho khoản chi và ví đích phải khác ví nguồn.
Nếu đích không còn khả dụng, giao dịch vẫn được tạo chưa phân loại và lý do hiển thị trong log/API.
Gắn danh mục tự áp dụng các quy tắc phân bổ mục tiêu đang hoạt động.

Với lịch sử, nhấn **Xem trước từ đầu**, xem kết quả từng lượt (tối đa 50 giao dịch chưa phân loại được kiểm tra)
rồi xác nhận áp dụng các giao dịch hiển thị. Giao dịch đã có danh mục hoặc danh mục con được giữ nguyên;
phân bổ mục tiêu thủ công được giữ nguyên. Không chuyển loại giao dịch đã có phân bổ mục tiêu.
Hệ thống kiểm tra lại giao dịch, quy tắc và đích trước khi áp dụng; giao dịch hoặc kết quả đề xuất đã thay đổi sẽ bị bỏ qua.
Chuyển khoản thực sự trừ ví nguồn, cộng ví tiền mặt và không tính vào báo cáo thu/chi: hãy kiểm tra kỹ trước khi xác nhận.
Sau mỗi lượt có thể xem tiếp hoặc xem lại từ đầu. Quy tắc thay đổi không tự sửa lịch sử đã xử lý.

Trên database hiện có, áp dụng các migration theo thứ tự, bao gồm
`netlify/database/migrations/0005_transaction_rules.sql` sau migration 0004.

## Giả định & giới hạn đã biết

- Ảnh đính kèm (hóa đơn, ảnh mục tiêu) lưu dưới dạng URL; chưa tích hợp object storage.
- 1 người dùng = 1 tenant dữ liệu, chưa hỗ trợ chia sẻ ví/mục tiêu nhiều người dùng.
- Import Excel/CSV cho giao dịch chưa được triển khai trong lần giao này (Phase 4 mở rộng).
- `eslint-config-next@15.5.29` hiện chỉ hỗ trợ ESLint 7–9, nên dự án cố định ở ESLint 9 dù ESLint 10 đã phát hành.
# QuanLyThuChi
