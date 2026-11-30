CREATE TYPE "BankNotificationStatus" AS ENUM ('CREATED', 'SKIPPED');

ALTER TABLE "wallets" ADD COLUMN "notificationSource" TEXT;
CREATE UNIQUE INDEX "wallets_userId_notificationSource_key" ON "wallets"("userId", "notificationSource");

ALTER TABLE "bank_notification_logs"
  ADD COLUMN "status" "BankNotificationStatus",
  ADD COLUMN "reason" TEXT,
  ADD COLUMN "transactionId" TEXT;

CREATE UNIQUE INDEX "bank_notification_logs_transactionId_key" ON "bank_notification_logs"("transactionId");
ALTER TABLE "bank_notification_logs" ADD CONSTRAINT "bank_notification_logs_transactionId_fkey"
  FOREIGN KEY ("transactionId") REFERENCES "transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
