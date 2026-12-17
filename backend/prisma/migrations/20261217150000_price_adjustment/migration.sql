-- Price adjustment on the quotation: PERCENT or AMOUNT, positive raises the price and negative lowers it.
ALTER TABLE "Project" ADD COLUMN "priceAdjustmentMode" TEXT,
ADD COLUMN "priceAdjustmentValue" DECIMAL(16,2);
