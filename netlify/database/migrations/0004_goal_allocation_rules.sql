CREATE TABLE "goal_allocation_rules" (
  "id" TEXT NOT NULL,
  "goalId" TEXT NOT NULL,
  "categoryId" TEXT NOT NULL,
  "percentage" DECIMAL(5,2) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "goal_allocation_rules_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "goal_allocation_rules_percentage_check" CHECK ("percentage" > 0 AND "percentage" <= 100),
  CONSTRAINT "goal_allocation_rules_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "goals"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "goal_allocation_rules_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "goal_allocation_rules_goalId_categoryId_key" ON "goal_allocation_rules"("goalId", "categoryId");
CREATE INDEX "goal_allocation_rules_categoryId_idx" ON "goal_allocation_rules"("categoryId");

ALTER TABLE "transactions" ADD COLUMN "manualGoalAllocation" BOOLEAN NOT NULL DEFAULT false;
UPDATE "transactions" SET "manualGoalAllocation" = true
WHERE EXISTS (SELECT 1 FROM "goal_allocations" WHERE "goal_allocations"."transactionId" = "transactions"."id");
