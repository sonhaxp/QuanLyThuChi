import { prisma } from "../prisma";

const DEFAULT_INCOME_CATEGORIES = ["Lương", "Thưởng", "Kinh doanh", "Chạy Grab", "Thu nhập khác"];
const DEFAULT_EXPENSE_CATEGORIES = [
  "Ăn uống",
  "Đi lại",
  "Xăng xe",
  "Bảo dưỡng",
  "Mua sắm",
  "Nhà cửa",
  "Giải trí",
  "Y tế",
  "Khác",
];

/**
 * Tạo dữ liệu khởi tạo (ví tiền mặt mặc định + danh mục thu/chi phổ biến) khi người dùng đăng ký,
 * giúp trải nghiệm nhập giao dịch đầu tiên nhanh chóng (§4 yêu cầu UI/UX).
 */
export async function seedDefaultDataForUser(userId: string) {
  await prisma.wallet.create({
    data: { userId, name: "Tiền mặt", type: "CASH", initialBalance: 0 },
  });
  await prisma.category.createMany({
    data: [
      ...DEFAULT_INCOME_CATEGORIES.map((name) => ({ userId, name, kind: "INCOME" as const })),
      ...DEFAULT_EXPENSE_CATEGORIES.map((name) => ({ userId, name, kind: "EXPENSE" as const })),
    ],
  });
}
