-- Run on a direct connection. Resolve any duplicated legacy invoice numbers before applying.
CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS ux_transactions_issued_invoice
  ON transactions (tax_invoice_no) WHERE tax_invoice_no IS NOT NULL AND tax_invoice_no <> '';
