import { schedule } from "@netlify/functions";
import { processDueRecurringRules } from "../../lib/services/recurring.service";

/**
 * Netlify Scheduled Function — chạy mỗi ngày lúc 00:10 (giờ UTC) để sinh các giao dịch
 * thu/chi/chuyển khoản định kỳ đã đến hạn cho TẤT CẢ người dùng (xem §3.2 "Hỗ trợ giao dịch định kỳ").
 * `processDueRecurringRules` tự "bắt kịp" (catch-up) nếu lịch chạy bị gián đoạn vài ngày,
 * và dùng clientRequestId để đảm bảo không tạo trùng giao dịch khi function chạy lại.
 */
export const handler = schedule("10 0 * * *", async () => {
  try {
    const createdCount = await processDueRecurringRules(new Date());
    return {
      statusCode: 200,
      body: JSON.stringify({ message: "Processed recurring transactions", createdCount }),
    };
  } catch (error) {
    console.error("Error running process-recurring function:", error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: (error as Error).message }),
    };
  }
});
