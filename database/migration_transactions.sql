
-- =====================================================
-- MIGRATION CRUD TRANSAKSI
-- PostgreSQL
-- =====================================================

-- 1. Tambahkan status processing ke ENUM
ALTER TYPE transaction_status
ADD VALUE IF NOT EXISTS 'processing';

-- 2. Tambahkan relasi transaksi ke users
ALTER TABLE transactions
ADD COLUMN IF NOT EXISTS user_id INTEGER;

-- 3. Buat Foreign Key ke users
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_transactions_user'
    ) THEN
        ALTER TABLE transactions
        ADD CONSTRAINT fk_transactions_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT;
    END IF;
END $$;

-- 4. Customer tidak wajib untuk transaksi baru.
-- Data customer lama tetap dipertahankan.
ALTER TABLE transactions
ALTER COLUMN customer_id DROP NOT NULL;

-- 5. Index tanggal dan status
CREATE INDEX IF NOT EXISTS idx_transactions_date_status
ON transactions (created_at, status);

-- 6. Index user
CREATE INDEX IF NOT EXISTS idx_transactions_user
ON transactions (user_id);

-- 7. Index status
CREATE INDEX IF NOT EXISTS idx_transactions_status
ON transactions (status);
