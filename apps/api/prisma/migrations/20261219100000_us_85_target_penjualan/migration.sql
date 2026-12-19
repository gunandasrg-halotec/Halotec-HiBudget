-- US-85 (K-53): Target Penjualan satu nilai per tahun (tanpa PPN), diisi Direktur.
-- Hanya menambah kolom yang boleh kosong pada dokumen anggaran tahunan; data lain tidak berubah.
ALTER TABLE "annual_budget" ADD COLUMN "sales_target" DECIMAL(18,2);
