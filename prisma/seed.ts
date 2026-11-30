/**
 * Script seed dữ liệu minh họa — tạo 1 tài khoản demo với ví, danh mục, giao dịch và đủ các loại
 * mục tiêu mô tả trong Phase 1 (Grab/tài chính, tiết kiệm, đám cưới/công việc, đọc sách/số lượng,
 * học tiếng Anh/thời gian, tổng hợp). Chạy bằng: npm run db:seed
 */
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../lib/auth";

const prisma = new PrismaClient();

async function main() {
  const email = "demo@quanlythuchi.vn";
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`Tài khoản demo đã tồn tại (${email}), bỏ qua seed.`);
    return;
  }

  const user = await prisma.user.create({
    data: { email, name: "Người dùng Demo", passwordHash: await hashPassword("demo12345") },
  });

  const [cash, bank] = await Promise.all([
    prisma.wallet.create({ data: { userId: user.id, name: "Tiền mặt", type: "CASH", initialBalance: 2_000_000 } }),
    prisma.wallet.create({ data: { userId: user.id, name: "Vietcombank", type: "BANK", initialBalance: 10_000_000 } }),
  ]);

  const [catLuong, catGrab, catAnUong, catXangXe, catBaoDuong] = await Promise.all([
    prisma.category.create({ data: { userId: user.id, name: "Lương", kind: "INCOME", color: "#10b981" } }),
    prisma.category.create({ data: { userId: user.id, name: "Chạy Grab", kind: "INCOME", color: "#6366f1" } }),
    prisma.category.create({ data: { userId: user.id, name: "Ăn uống", kind: "EXPENSE", color: "#ef4444" } }),
    prisma.category.create({ data: { userId: user.id, name: "Xăng xe", kind: "EXPENSE", color: "#f59e0b" } }),
    prisma.category.create({ data: { userId: user.id, name: "Bảo dưỡng", kind: "EXPENSE", color: "#06b6d4" } }),
  ]);

  // Giao dịch thu chi thông thường.
  await prisma.transaction.create({
    data: {
      userId: user.id,
      type: "INCOME",
      name: "Lương tháng này",
      amount: 15_000_000,
      occurredAt: new Date(),
      walletId: bank.id,
      categoryId: catLuong.id,
    },
  });
  await prisma.transaction.create({
    data: {
      userId: user.id,
      type: "EXPENSE",
      name: "Ăn trưa",
      amount: 50_000,
      occurredAt: new Date(),
      walletId: cash.id,
      categoryId: catAnUong.id,
    },
  });

  // Mục tiêu tài chính: "Chạy Grab kiếm 30 triệu".
  const grabGoal = await prisma.goal.create({
    data: {
      userId: user.id,
      name: "Chạy Grab kiếm 30 triệu",
      type: "FINANCIAL",
      financialMetric: "NET_INCOME",
      targetValue: 30_000_000,
      startDate: new Date(),
      status: "IN_PROGRESS",
    },
  });
  await prisma.goalBudget.createMany({
    data: [
      { goalId: grabGoal.id, categoryId: catXangXe.id, budgetAmount: 2_000_000 },
      { goalId: grabGoal.id, categoryId: catBaoDuong.id, budgetAmount: 500_000 },
    ],
  });
  const grabIncome = await prisma.transaction.create({
    data: {
      userId: user.id,
      type: "INCOME",
      name: "Thu nhập chạy Grab hôm nay",
      amount: 500_000,
      occurredAt: new Date(),
      walletId: cash.id,
      categoryId: catGrab.id,
    },
  });
  const grabFuel = await prisma.transaction.create({
    data: {
      userId: user.id,
      type: "EXPENSE",
      name: "Đổ xăng chạy Grab",
      amount: 70_000,
      occurredAt: new Date(),
      walletId: cash.id,
      categoryId: catXangXe.id,
    },
  });
  await prisma.goalAllocation.createMany({
    data: [
      { transactionId: grabIncome.id, goalId: grabGoal.id, allocatedAmount: 500_000, countsTowardProgress: true },
      // Tiền xăng là chi phí của mục tiêu nhưng không đóng góp dương vào tiến độ tài chính (§3.6).
      { transactionId: grabFuel.id, goalId: grabGoal.id, allocatedAmount: 70_000, countsTowardProgress: true },
    ],
  });

  // Mục tiêu tiết kiệm (Financial, metric ACCUMULATED_AMOUNT).
  await prisma.goal.create({
    data: {
      userId: user.id,
      name: "Tiết kiệm 100 triệu",
      type: "FINANCIAL",
      financialMetric: "ACCUMULATED_AMOUNT",
      customActualValue: 35_000_000,
      targetValue: 100_000_000,
      startDate: new Date(),
      status: "IN_PROGRESS",
    },
  });

  // Mục tiêu công việc: "Chuẩn bị đám cưới".
  const weddingGoal = await prisma.goal.create({
    data: { userId: user.id, name: "Chuẩn bị đám cưới", type: "TASK_BASED", startDate: new Date(), status: "IN_PROGRESS" },
  });
  await prisma.goalTask.createMany({
    data: [
      { goalId: weddingGoal.id, name: "Chọn ngày cưới", status: "DONE", weight: 1 },
      { goalId: weddingGoal.id, name: "Đăng ký học giáo lý hôn nhân", status: "DONE", weight: 2 },
      { goalId: weddingGoal.id, name: "Chuẩn bị phòng cưới", status: "IN_PROGRESS", weight: 3 },
      { goalId: weddingGoal.id, name: "Đặt nhẫn cưới", status: "NOT_STARTED", weight: 2 },
      { goalId: weddingGoal.id, name: "Chuẩn bị lễ ăn hỏi", status: "NOT_STARTED", weight: 2 },
    ],
  });

  // Mục tiêu số lượng: "Đọc 20 cuốn sách".
  await prisma.goal.create({
    data: {
      userId: user.id,
      name: "Đọc 20 cuốn sách",
      type: "QUANTITY_BASED",
      targetValue: 20,
      quantityCurrentValue: 7,
      unit: "cuốn",
      startDate: new Date(),
      status: "IN_PROGRESS",
    },
  });

  // Mục tiêu thời gian: "Học tiếng Anh trong 90 ngày".
  const startedTwentyDaysAgo = new Date();
  startedTwentyDaysAgo.setDate(startedTwentyDaysAgo.getDate() - 20);
  const ninetyDaysLater = new Date(startedTwentyDaysAgo);
  ninetyDaysLater.setDate(ninetyDaysLater.getDate() + 90);
  await prisma.goal.create({
    data: {
      userId: user.id,
      name: "Học tiếng Anh trong 90 ngày",
      type: "TIME_BASED",
      startDate: startedTwentyDaysAgo,
      endDateExpected: ninetyDaysLater,
      timeTargetCount: 90,
      timeCompletedCount: 15,
      status: "IN_PROGRESS",
    },
  });

  // Mục tiêu tổng hợp: "Chuẩn bị cuộc sống sau hôn nhân" chứa mục tiêu đám cưới làm con.
  const compositeGoal = await prisma.goal.create({
    data: { userId: user.id, name: "Chuẩn bị cuộc sống sau hôn nhân", type: "COMPOSITE", startDate: new Date(), status: "IN_PROGRESS" },
  });
  await prisma.goal.update({ where: { id: weddingGoal.id }, data: { parentGoalId: compositeGoal.id, weight: 2 } });
  await prisma.goal.create({
    data: {
      userId: user.id,
      name: "Chuẩn bị đồ dùng gia đình",
      type: "MANUAL",
      manualProgressValue: 40,
      startDate: new Date(),
      status: "IN_PROGRESS",
      parentGoalId: compositeGoal.id,
      weight: 1,
    },
  });

  console.log("✅ Seed dữ liệu demo thành công!");
  console.log(`   Đăng nhập với email: ${email} / mật khẩu: demo12345`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
