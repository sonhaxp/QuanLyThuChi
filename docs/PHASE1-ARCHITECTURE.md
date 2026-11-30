# Phase 1 — Phân tích nghiệp vụ & Kiến trúc hệ thống
## Ứng dụng Quản lý Thu Chi Cá Nhân + Quản lý Mục tiêu (QUANLYTHUCHI)

> Trạng thái: dự án mới (thư mục trống tại thời điểm khảo sát). Stack được chọn để nhất quán với dự án tham khảo
> `E:\SONNNT\QUANLINHAU\partymanager-netlify` (Next.js + Prisma + Netlify), có bổ sung lớp xác thực người dùng và
> kiểu dữ liệu Decimal cho tiền tệ (dự án tham khảo dùng `Float`, không phù hợp cho nghiệp vụ tài chính thực tế).

---

## 1. Phân tích nghiệp vụ

### 1.1 Các vai trò & luồng chính
- **Người dùng** đăng ký/đăng nhập bằng email + mật khẩu (JWT lưu trong HTTP-only cookie). Mọi dữ liệu (ví, danh mục,
  giao dịch, mục tiêu...) thuộc sở hữu của một `User` và được lọc theo `userId` ở tầng backend (không tin dữ liệu
  user gửi từ frontend).
- **Giao dịch thu/chi/chuyển khoản** là trung tâm nghiệp vụ: ảnh hưởng số dư ví, được phân loại theo danh mục, có thể
  gắn (allocate) vào một hoặc nhiều mục tiêu.
- **Mục tiêu** là lớp nghiệp vụ mở rộng, tách biệt hoàn toàn khỏi giao dịch gốc. Mục tiêu không tạo ra giao dịch tài
  chính mới — nó chỉ *tham chiếu* tới các giao dịch đã có thông qua bảng phân bổ (`GoalAllocation`), tránh trùng lặp
  dữ liệu và đảm bảo báo cáo tổng thể không bị cộng trùng.
- **Tiến độ mục tiêu** được tính bởi một "calculator" riêng theo từng phương pháp (Strategy pattern), không hard-code
  một công thức chung.

### 1.2 Nguyên tắc nghiệp vụ bắt buộc
1. Chuyển tiền giữa 2 ví (`TRANSFER`) không được tính vào tổng thu/tổng chi của báo cáo tổng hợp.
2. Một giao dịch có thể phân bổ (allocate) cho **nhiều** mục tiêu, nhưng tổng số tiền phân bổ ≤ số tiền giao dịch.
3. Một phân bổ có cờ `countsTowardProgress`: phân bổ có thể "thuộc về" mục tiêu (hiển thị trong lịch sử/chi phí của
   mục tiêu) nhưng không nhất thiết đóng góp dương vào giá trị tiến độ tài chính (ví dụ: tiền xăng là chi phí của
   mục tiêu Grab nhưng không cộng vào doanh thu dùng để tính % tiến độ).
4. Sửa/xóa giao dịch phải cập nhật lại số dư ví và tiến độ của mọi mục tiêu có liên quan (tính lại theo nhu cầu,
   không lưu giá trị đã tính sẵn làm nguồn sự thật — "actual value" luôn được suy ra từ dữ liệu gốc).
5. % tiến độ hiển thị giới hạn 0–100%, nhưng giá trị thực tế (actual value) vẫn lưu/hiển thị đúng kể cả khi vượt mục
   tiêu (ví dụ 134%).
6. Số tiền dùng kiểu `Decimal` (Prisma `Decimal` ánh xạ PostgreSQL `numeric`), không dùng `Float`/`Double` để tránh
   sai số khi cộng trừ tiền.
7. Các thao tác ghi (tạo/sửa/xóa giao dịch, chuyển khoản, cập nhật mục tiêu) chạy trong `prisma.$transaction` để đảm
   bảo tính nhất quán số dư.
8. Idempotency: mỗi request tạo giao dịch có thể kèm `clientRequestId` (unique theo user) để chống tạo trùng khi
   submit nhiều lần do double-click / retry mạng.

---

## 2. Sơ đồ kiến trúc hệ thống

```
┌──────────────────────────────────────────────────────────────────────┐
│                     Next.js 14 App Router (TypeScript)                │
│                                                                        │
│  app/(auth)/...            → trang đăng nhập/đăng ký                  │
│  app/(dashboard)/...       → UI: dashboard, giao dịch, ví, danh mục,   │
│                               mục tiêu, báo cáo (Server + Client Comp) │
│  app/api/**/route.ts       → Route Handlers = "BFF API" (REST JSON)   │
│                                                                        │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │ Presentation layer (React Client Components, Tailwind, Recharts)│  │
│  └───────────────────────────┬────────────────────────────────────┘  │
│                               │ fetch("/api/...")                     │
│  ┌───────────────────────────▼────────────────────────────────────┐  │
│  │ API layer (route.ts): auth guard, input validation (zod),       │  │
│  │ request→DTO mapping, HTTP status/error shaping                  │  │
│  └───────────────────────────┬────────────────────────────────────┘  │
│                               │                                       │
│  ┌───────────────────────────▼────────────────────────────────────┐  │
│  │ Service / Domain layer (lib/services/*)                          │  │
│  │  - WalletService, TransactionService, CategoryService            │  │
│  │  - GoalService + GoalProgressEngine (strategy per GoalType)      │  │
│  │  - ReportService, RecurringTransactionService                    │  │
│  │  Business rules, Decimal math, transactional consistency         │  │
│  └───────────────────────────┬────────────────────────────────────┘  │
│                               │                                       │
│  ┌───────────────────────────▼────────────────────────────────────┐  │
│  │ Data access layer: Prisma Client (lib/prisma.ts)                 │  │
│  └───────────────────────────┬────────────────────────────────────┘  │
└──────────────────────────────┼────────────────────────────────────────┘
                                │
                     ┌──────────▼──────────┐
                     │ PostgreSQL (Netlify  │
                     │ DB / Neon) — Prisma  │
                     │ schema.prisma        │
                     └──────────────────────┘

Netlify Functions (netlify/functions/*): scheduled job xử lý giao dịch định kỳ
(recurring transactions) chạy hàng ngày, tương tự cơ chế weekly-report của dự án tham khảo.
```

**Nguyên tắc tách lớp**: route handlers *không* chứa business logic trực tiếp — chỉ gọi service. Service không phụ
thuộc Next.js (có thể unit test độc lập, gọi trực tiếp Prisma test DB). Điều này giúp dễ viết unit test cho nghiệp vụ
tính tiến độ/mục tiêu mà không cần khởi động HTTP server.

---

## 3. Database ERD (mức logic)

```
User 1───* Wallet
User 1───* Category (self FK parentId: danh mục cha/con)
User 1───* Goal (self FK parentGoalId: mục tiêu tổng hợp Composite)
User 1───* Transaction
User 1───* RecurringRule
User 1───* AuditLog

Wallet 1───* Transaction (walletId = ví nguồn; toWalletId = ví đích khi TRANSFER)
Category 1───* Transaction
Transaction 1───* TransactionSplit        (chi tiết khi 1 giao dịch có nhiều danh mục con)
Transaction 1───* GoalAllocation ───* Goal  (N-N qua bảng phân bổ, có allocatedAmount + countsTowardProgress)

Goal 1───* GoalTask          (self FK parentTaskId cho sub-task)
Goal 1───* GoalBudget ───1 Category
Goal 1───* GoalProgressSnapshot
Goal 1───* GoalStatusHistory
Goal 1───* Goal (parentGoalId, cho mục tiêu Composite — có weight riêng từng con)

RecurringRule 1───* Transaction (transaction sinh ra từ rule, qua recurringRuleId)
```

### Bảng chi tiết (ánh xạ 1-1 với `prisma/schema.prisma`)

| Entity | Vai trò |
|---|---|
| `User` | Tài khoản người dùng, email+passwordHash (bcrypt) |
| `Wallet` | Ví/tài khoản: tiền mặt, ngân hàng, ví điện tử; `initialBalance` + giao dịch ⇒ số dư hiện tại (tính động) |
| `Category` | Danh mục thu/chi, cây cha-con, `kind` = INCOME/EXPENSE |
| `Transaction` | Giao dịch thu/chi/chuyển khoản, số tiền `Decimal`, ví nguồn/đích, danh mục, ngày, ghi chú, ảnh, `clientRequestId` chống trùng |
| `TransactionSplit` | (tùy chọn) chia 1 giao dịch thành nhiều danh mục con, tổng = `Transaction.amount` |
| `Goal` | Mục tiêu tùy ý; `type` vừa là loại mục tiêu vừa là phương pháp tính tiến độ (Financial/TaskBased/QuantityBased/TimeBased/Manual/Composite) |
| `GoalTask` | Đầu việc của mục tiêu TaskBased, có `weight`, `deadline`, cây cha-con |
| `GoalBudget` | Ngân sách theo danh mục cho mục tiêu Financial |
| `GoalAllocation` | Liên kết N-N Transaction↔Goal, `allocatedAmount` ≤ `Transaction.amount`, `countsTowardProgress` |
| `GoalProgressSnapshot` | Lịch sử tiến độ theo thời gian (phục vụ biểu đồ "tiến độ theo thời gian") |
| `GoalStatusHistory` | Lịch sử đổi trạng thái mục tiêu |
| `RecurringRule` | Quy tắc giao dịch định kỳ (tần suất, ví, danh mục, số tiền) |
| `AuditLog` | Nhật ký thay đổi dữ liệu quan trọng (giao dịch, mục tiêu, ví) |

---

## 4. Danh sách Entity & quan hệ (tóm tắt quan hệ khóa ngoại)

- `Wallet.userId → User.id`
- `Category.userId → User.id`; `Category.parentId → Category.id` (nullable, self)
- `Transaction.userId → User.id`; `walletId → Wallet.id`; `toWalletId → Wallet.id` (nullable); `categoryId → Category.id` (nullable khi TRANSFER); `recurringRuleId → RecurringRule.id` (nullable)
- `TransactionSplit.transactionId → Transaction.id`; `categoryId → Category.id`
- `Goal.userId → User.id`; `parentGoalId → Goal.id` (nullable, self, cho Composite)
- `GoalTask.goalId → Goal.id`; `parentTaskId → GoalTask.id` (nullable, self)
- `GoalBudget.goalId → Goal.id`; `categoryId → Category.id`
- `GoalAllocation.transactionId → Transaction.id`; `goalId → Goal.id`
- `GoalProgressSnapshot.goalId → Goal.id`
- `GoalStatusHistory.goalId → Goal.id`
- `RecurringRule.userId → User.id`; `walletId`, `toWalletId`, `categoryId` tương tự Transaction
- `AuditLog.userId → User.id`

---

## 5. Danh sách API / Service cần xây dựng

### Auth
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`

### Wallets
- `GET/POST /api/wallets`, `GET/PATCH/DELETE /api/wallets/:id`
- `POST /api/wallets/:id/transfer` → chuyển tiền giữa 2 ví (tạo 1 `Transaction` TRANSFER)

### Categories
- `GET/POST /api/categories`, `PATCH/DELETE /api/categories/:id` (chặn xóa nếu còn giao dịch tham chiếu)

### Transactions
- `GET /api/transactions` (filter: thời gian, danh mục, ví, loại, mục tiêu; phân trang)
- `POST /api/transactions`, `PATCH/DELETE /api/transactions/:id`
- `POST /api/transactions/import` (CSV)
- `POST /api/transactions/:id/allocations` → gắn/gỡ mục tiêu

### Goals
- `GET/POST /api/goals`, `GET/PATCH/DELETE /api/goals/:id`
- `GET /api/goals/:id/summary` → tiến độ + số liệu tổng hợp (gọi `GoalProgressEngine`)
- `POST/PATCH/DELETE /api/goals/:id/tasks[/:taskId]`
- `POST/PATCH/DELETE /api/goals/:id/budgets[/:budgetId]`
- `PATCH /api/goals/:id/manual-progress` (cho Manual/QuantityBased/TimeBased cập nhật thủ công)

### Recurring
- `GET/POST /api/recurring`, `PATCH/DELETE /api/recurring/:id`
- Netlify scheduled function `netlify/functions/process-recurring.ts` (chạy hàng ngày) sinh giao dịch tới hạn

### Reports
- `GET /api/reports/overview?from&to` → tổng thu/chi/ròng, so sánh kỳ trước, biểu đồ xu hướng, cơ cấu danh mục
- `GET /api/reports/goals` → tỷ lệ hoàn thành, mục tiêu chậm tiến độ...

### Service layer (không expose HTTP trực tiếp)
- `lib/services/wallet.service.ts`, `transaction.service.ts`, `category.service.ts`
- `lib/services/goal.service.ts` + `lib/services/goal-progress/*.ts` (1 file / phương pháp tính tiến độ + `index.ts` factory)
- `lib/services/report.service.ts`, `recurring.service.ts`
- `lib/money.ts` (helpers Decimal), `lib/auth.ts` (JWT, hash mật khẩu, lấy user từ cookie)

---

## 6. Danh sách màn hình UI

1. `/login`, `/register` — xác thực
2. `/` Dashboard — tổng quan tài chính, biểu đồ, tóm tắt mục tiêu, giao dịch gần đây
3. `/transactions` — danh sách + bộ lọc + phân trang; modal thêm nhanh thu/chi/chuyển khoản
4. `/wallets` — danh sách ví, số dư, lịch sử theo ví, chuyển khoản
5. `/categories` — quản lý danh mục cha/con, icon, màu
6. `/goals` — danh sách mục tiêu (card: loại, tiến độ, hạn)
7. `/goals/new` — tạo mục tiêu (form động theo `type` đã chọn)
8. `/goals/[id]` — chi tiết mục tiêu: thông tin chung, tài chính (nếu có), checklist việc, biểu đồ tiến độ, lịch sử
9. `/reports` — báo cáo tài chính & báo cáo mục tiêu theo kỳ tùy chọn
10. Layout chung: Sidebar (desktop) / Bottom nav (mobile), Dark/Light mode toggle

---

## 7. Công thức tính toán nghiệp vụ

### 7.1 Số dư ví
```
currentBalance(wallet) = initialBalance
  + Σ amount (Transaction.type = INCOME, walletId = wallet)
  + Σ amount (Transaction.type = TRANSFER, toWalletId = wallet)
  − Σ amount (Transaction.type = EXPENSE, walletId = wallet)
  − Σ amount (Transaction.type = TRANSFER, walletId = wallet)
```
Chuyển khoản không cộng vào tổng thu/chi báo cáo (chỉ ảnh hưởng số dư 2 ví liên quan).

### 7.2 Báo cáo tổng hợp theo kỳ [from, to]
```
totalIncome  = Σ amount (type = INCOME,  occurredAt ∈ [from,to])
totalExpense = Σ amount (type = EXPENSE, occurredAt ∈ [from,to])
netIncome    = totalIncome − totalExpense
```

### 7.3 Mục tiêu Financial
```
revenue     = Σ allocatedAmount (GoalAllocation.goal = G, transaction.type = INCOME,  countsTowardProgress = true)
cost        = Σ allocatedAmount (GoalAllocation.goal = G, transaction.type = EXPENSE, countsTowardProgress = true)
netIncome   = revenue − cost
actualValue = tùy financialMetric đã chọn: REVENUE | NET_INCOME | ACCUMULATED_AMOUNT (nhập thủ công) | CUSTOM
progressPct = targetValue > 0 ? clamp(actualValue / targetValue × 100, 0, 100) : (actualValue > 0 ? 100 : 0)
  // actualValue gốc (không clamp) luôn được trả kèm để hiển thị "vượt mục tiêu"
costRatio   = revenue > 0 ? cost / revenue × 100 : 0
profitRatio = revenue > 0 ? netIncome / revenue × 100 : 0
budgetUsed(category) = Σ allocatedAmount (EXPENSE, category) ; cảnh báo khi > GoalBudget.budgetAmount
```

### 7.4 Mục tiêu công việc (TaskBased)
```
activeTasks = tasks lọc bỏ status = CANCELLED
progressPct = Σ weight (task.status = DONE, task ∈ activeTasks)
              / Σ weight (task ∈ activeTasks) × 100
  // mẫu số = 0 (chưa có task hoặc tất cả bị hủy) ⇒ progressPct = 0
```

### 7.5 Mục tiêu số lượng (QuantityBased)
```
progressPct = clamp(currentValue / targetValue × 100, 0, 100), targetValue = 0 ⇒ progressPct = currentValue > 0 ? 100 : 0
remaining   = max(targetValue − currentValue, 0)
```

### 7.6 Mục tiêu thời gian (TimeBased)
```
elapsedCalendarPct = (today − startDate) / (endDateExpected − startDate) × 100   // thời gian lịch đã trôi qua
completionPct      = completedCount / targetCount × 100                          // số buổi thực tế đã hoàn thành
// Hai chỉ số hiển thị riêng biệt — không trộn lẫn (yêu cầu nghiệp vụ §3.3D)
```

### 7.7 Mục tiêu thủ công (Manual)
```
progressPct = clamp(manualProgressValue, 0, 100)  // actualValue = manualProgressValue gốc, không clamp khi lưu
```

### 7.8 Mục tiêu tổng hợp (Composite)
```
progressPct = Σ (childGoal.progressPct(clamped 0..100) × childGoal.weight) / Σ childGoal.weight
  // weight = 0 toàn bộ ⇒ progressPct = 0; con không tính nếu trạng thái = CANCELLED
```

### 7.9 Trạng thái "Quá hạn" (OVERDUE)
```
isOverdue = status ∉ {COMPLETED, CANCELLED} AND endDateExpected < today AND progressPct < 100
```
(tính động khi đọc, không lưu cứng trạng thái để tránh lệch dữ liệu).

---

## 8. Kế hoạch triển khai theo Phase

| Phase | Nội dung | Kết quả bàn giao |
|---|---|---|
| 1 | Discovery & Architecture | Tài liệu này + `prisma/schema.prisma` khởi tạo |
| 2 | Core Finance | Auth, Wallet, Category, Transaction (CRUD + transfer + filter/phân trang), Dashboard cơ bản, số dư nhất quán |
| 3 | Goal Management | CRUD Goal mọi loại, GoalTask, GoalBudget, GoalAllocation, `GoalProgressEngine` (6 strategy), trang chi tiết mục tiêu |
| 4 | Reporting & UX | Biểu đồ (Recharts), báo cáo nâng cao, bộ lọc nâng cao, lịch sử, dark mode, responsive hoàn thiện, import CSV, giao dịch định kỳ |
| 5 | Testing & Hardening | Unit test (Vitest) cho toàn bộ công thức & nghiệp vụ liên kết giao dịch–mục tiêu, kiểm tra bảo mật truy cập chéo user, chống submit trùng |

Triển khai sẽ đi tuần tự Phase 2 → 3 → 4 → 5, ưu tiên chạy được end-to-end (không dừng ở thiết kế/prototype).

---

## 9. Giả định đã ghi nhận
- Không có yêu cầu rõ về cổng thanh toán / đồng bộ ngân hàng thật ⇒ nhập liệu thủ công + import CSV.
- "Đóng ví nhưng bảo toàn lịch sử" ⇒ dùng cờ `isArchived`, không xóa cứng ví.
- Ảnh đính kèm (hóa đơn, ảnh mục tiêu) lưu dưới dạng URL (ứng dụng không tự host object storage ở Phase 2-3); có thể
  tích hợp Netlify Blobs ở Phase 4 nếu cần.
- 1 người dùng = 1 tenant dữ liệu (không có tính năng chia sẻ ví/mục tiêu nhiều người dùng trong phạm vi lần triển khai này).
