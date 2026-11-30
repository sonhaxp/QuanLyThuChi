CREATE TYPE "TransactionRuleAction" AS ENUM ('CATEGORY', 'TRANSFER');

CREATE TABLE "transaction_rules" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "pattern" TEXT NOT NULL,
  "action" "TransactionRuleAction" NOT NULL,
  "categoryId" TEXT,
  "toWalletId" TEXT,
  "priority" INTEGER NOT NULL DEFAULT 100,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "transaction_rules_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "transaction_rules_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "transaction_rules_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "transaction_rules_toWalletId_fkey" FOREIGN KEY ("toWalletId") REFERENCES "wallets"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "transaction_rules_action_check" CHECK (
    ("action" = 'CATEGORY' AND "categoryId" IS NOT NULL AND "toWalletId" IS NULL)
    OR ("action" = 'TRANSFER' AND "categoryId" IS NULL AND "toWalletId" IS NOT NULL)
  )
);
CREATE INDEX "transaction_rules_userId_enabled_priority_idx" ON "transaction_rules"("userId", "enabled", "priority");
