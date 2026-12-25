-- Contraintes de validation que Prisma ne sait pas exprimer.
ALTER TABLE "Product"
  ADD CONSTRAINT "Product_price_positive" CHECK ("price" > 0),
  ADD CONSTRAINT "Product_salePrice_valid" CHECK ("salePrice" IS NULL OR ("salePrice" > 0 AND "salePrice" < "price")),
  ADD CONSTRAINT "Product_effectivePrice_valid" CHECK ("effectivePrice" = COALESCE("salePrice", "price")),
  ADD CONSTRAINT "Product_stock_nonnegative" CHECK ("stock" >= 0);
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_stock_nonnegative" CHECK ("stock" >= 0);
ALTER TABLE "CartItem" ADD CONSTRAINT "CartItem_quantity_positive" CHECK ("quantity" > 0);
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_quantity_positive" CHECK ("quantity" > 0);
ALTER TABLE "Order" ADD CONSTRAINT "Order_total_consistent" CHECK ("total" = "subtotal" + "shippingFee" AND "shippingFee" >= 0);
ALTER TABLE "Review" ADD CONSTRAINT "Review_rating_range" CHECK ("rating" BETWEEN 1 AND 5);
ALTER TABLE "Cart" ADD CONSTRAINT "Cart_has_owner" CHECK (("userId" IS NULL) <> ("tokenHash" IS NULL));
ALTER TABLE "StoreSettings" ADD CONSTRAINT "StoreSettings_singleton" CHECK ("id" = 1);
