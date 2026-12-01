ALTER TABLE "Wallet" ADD CONSTRAINT "Wallet_balance_nonnegative" CHECK ("balance" >= 0);
ALTER TABLE "WalletTransaction" ADD CONSTRAINT "WalletTransaction_amount_nonzero" CHECK ("amount" <> 0);
ALTER TABLE "ProductPrice" ADD CONSTRAINT "ProductPrice_amount_positive" CHECK ("amount" > 0);
ALTER TABLE "Product" ADD CONSTRAINT "Product_credits_nonnegative" CHECK ("credits" >= 0);
ALTER TABLE "Order" ADD CONSTRAINT "Order_amounts_consistent" CHECK (
  "subtotal" > 0 AND "tax" >= 0 AND "discount" >= 0 AND "discount" <= "subtotal"
  AND "total" = "subtotal" - "discount" + "tax"
);
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_amount_positive" CHECK ("amount" > 0);
ALTER TABLE "Refund" ADD CONSTRAINT "Refund_amount_positive" CHECK ("amount" > 0);
ALTER TABLE "XPTransaction" ADD CONSTRAINT "XPTransaction_amount_nonnegative" CHECK ("amount" >= 0);
