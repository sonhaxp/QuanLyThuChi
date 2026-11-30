export const walletTypeLabels: Record<string, string> = {
  CASH: "Tiền mặt",
  BANK: "Tài khoản ngân hàng",
  EWALLET: "Ví điện tử",
  OTHER: "Khác",
};

export const transactionTypeLabels: Record<string, string> = {
  INCOME: "Thu",
  EXPENSE: "Chi",
  TRANSFER: "Chuyển khoản",
};

export const goalTypeLabels: Record<string, string> = {
  FINANCIAL: "Tài chính",
  TASK_BASED: "Công việc",
  QUANTITY_BASED: "Số lượng",
  TIME_BASED: "Thời gian",
  MANUAL: "Thủ công",
  COMPOSITE: "Tổng hợp",
};

export const goalStatusLabels: Record<string, string> = {
  NOT_STARTED: "Chưa bắt đầu",
  IN_PROGRESS: "Đang thực hiện",
  PAUSED: "Tạm dừng",
  COMPLETED: "Hoàn thành",
  CANCELLED: "Đã hủy",
};

export const goalTaskStatusLabels: Record<string, string> = {
  NOT_STARTED: "Chưa bắt đầu",
  IN_PROGRESS: "Đang thực hiện",
  DONE: "Hoàn thành",
  CANCELLED: "Đã hủy",
};

export const financialMetricLabels: Record<string, string> = {
  REVENUE: "Tổng doanh thu",
  NET_INCOME: "Thu nhập ròng sau chi phí",
  ACCUMULATED_AMOUNT: "Số tiền tích lũy (nhập tay)",
  CUSTOM: "Giá trị tùy chỉnh (nhập tay)",
};

export const recurringFrequencyLabels: Record<string, string> = {
  DAILY: "Hàng ngày",
  WEEKLY: "Hàng tuần",
  MONTHLY: "Hàng tháng",
  YEARLY: "Hàng năm",
};

export const categoryKindLabels: Record<string, string> = {
  INCOME: "Thu",
  EXPENSE: "Chi",
};
