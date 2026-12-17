-- US-81 (K-53, K-54): porsi PPN pada invoice penjualan. Hanya menambah kolom; aman atas data yang ada.
-- Baris lama bernilai 0 sampai sinkron atau impor berikutnya untuk bulan yang diterima (SRS-I12).
ALTER TABLE "real_invoice" ADD COLUMN "tax_amount" DECIMAL(18,2) NOT NULL DEFAULT 0;
