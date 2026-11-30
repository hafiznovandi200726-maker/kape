
-- =====================================================
-- SEED TRANSACTIONS
-- Minimal 50 transaksi
-- Membutuhkan users dan master_items yang sudah berisi data
-- =====================================================


DO $$
DECLARE
    i INTEGER;
    v_user_id INTEGER;
    v_item_id INTEGER;
    v_price NUMERIC(12,2);
    v_quantity INTEGER;
    v_total NUMERIC(12,2);
    v_status transaction_status;
    v_date TIMESTAMPTZ;
    v_user_count INTEGER;
    v_item_count INTEGER;
    v_transaction_id INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_user_count FROM users;
    SELECT COUNT(*) INTO v_item_count FROM master_items;

    IF v_user_count = 0 OR v_item_count = 0 THEN
        RAISE EXCEPTION
        'Tabel users dan master_items harus memiliki data terlebih dahulu';
    END IF;

    FOR i IN 1..50 LOOP

        -- Pilih user secara bergantian
        SELECT id INTO v_user_id
        FROM users
        ORDER BY id
        OFFSET ((i - 1) % v_user_count)
        LIMIT 1;

        -- Pilih menu secara bergantian
        SELECT id, price INTO v_item_id, v_price
        FROM master_items
        ORDER BY id
        OFFSET ((i - 1) % v_item_count)
        LIMIT 1;

        -- Jumlah pembelian 1 sampai 5
        v_quantity := (i % 5) + 1;

        -- Total dihitung berdasarkan harga dan jumlah
        v_total := v_price * v_quantity;

        -- Distribusi tanggal Oktober, November, Desember
        IF i <= 10 THEN
            v_date := DATE '2026-10-01'
                       + ((i - 1) * 2) + TIME '10:00';

        ELSIF i <= 20 THEN
            v_date := DATE '2026-11-01'
                       + ((i - 11) * 2) + TIME '12:00';

        ELSE
            v_date := DATE '2026-12-01'
                       + (i - 21) + TIME '15:00';
        END IF;

        -- Status transaksi
        IF i <= 8 THEN
            IF i % 2 = 0 THEN
                v_status := 'processing';
            ELSE
                v_status := 'pending';
            END IF;
        ELSIF i % 3 = 0 THEN
            v_status := 'completed';
        ELSIF i % 3 = 1 THEN
            v_status := 'cancelled';
        ELSE
            v_status := 'pending';
        END IF;

        -- Masukkan transaksi
        INSERT INTO transactions (
            user_id,
            total_amount,
            status,
            created_at
        )
        VALUES (
            v_user_id,
            v_total,
            v_status,
            v_date
        )
        RETURNING id INTO v_transaction_id;

        -- Masukkan detail transaksi
        INSERT INTO transaction_details (
            transaction_id,
            item_id,
            quantity,
            unit_price
        )
        VALUES (
            v_transaction_id,
            v_item_id,
            v_quantity,
            v_price
        );

    END LOOP;

    RAISE NOTICE 'Berhasil membuat 50 transaksi';
END $$;
