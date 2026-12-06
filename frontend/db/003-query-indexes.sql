-- Apply to the existing Neon database on a direct connection, one statement at a time.
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_transactions_date_id ON transactions (date DESC, id DESC);
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_properties_normalized_status_id ON properties (lower(status), id DESC);
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_sale_contracts_buyer_id ON sale_contracts (buyer_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_sale_contracts_buyer_name_normalized ON sale_contracts (lower(trim(buyer_name)));
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_sale_contracts_seller_name_normalized ON sale_contracts (lower(trim(seller_name)));
