/**
 * Contoh jawaban tool mekari-halotec (bentuk sama dengan jawaban sungguhan, nilai dan nama
 * karangan). Dipakai uji pemetaan dan uji sinkronisasi dengan server MCP palsu (US-77).
 */
const tx = (
  date: string,
  type: string,
  number: string,
  debit: number,
  credit: number,
  balance: number,
) => ({
  transaction: {
    date,
    transaction_type: type,
    number,
    description: 'contoh',
    debit_raw: debit,
    credit_raw: credit,
    balance_raw: balance,
    tags: null,
  },
});

/** Buku besar November 2026: dua rekening bank (dengan pemindahan antarrekening), pendapatan, biaya. */
export const bukuBesarNov2026 = {
  general_ledger: {
    header: { period: '01/11/2026 - 30/11/2026' },
    report: {
      accounts: [
        {
          subheader: '(1-11200) Bank Contoh A',
          content: [
            tx('02/11/2026', 'Bank Transfer', 'PINDAH.01', 0, 5_000_000, 95_000_000),
            tx('07/11/2026', 'Bank Withdrawal', ' 11160', 0, 1_700_000, 93_300_000),
            tx('20/11/2026', 'Receive Payment', 'NO. INV.001/XI/2026', 100_000_000, 0, 193_300_000),
            tx('30/11/2026', 'Bank Withdrawal', '11207', 0, 7_082_228.799999997, 186_217_771.2),
          ],
        },
        {
          subheader: '(1-11400) Bank Contoh B',
          content: [tx('02/11/2026', 'Bank Transfer', 'PINDAH.01', 5_000_000, 0, 30_000_000)],
        },
        {
          subheader: '(4-10000) Penjualan Contoh',
          content: [
            tx('20/11/2026', 'Sales Invoice', 'NO. INV.001/XI/2026', 0, 90_000_000, 90_000_000),
          ],
        },
        {
          subheader: '(6-56000) Biaya Contoh',
          content: [
            tx('07/11/2026', 'Bank Withdrawal', '11160', 1_700_000, 0, 1_700_000),
            tx('15/11/2026', 'Journal Entry', 'JE.1', 1234.5000001, 0, 1_701_234.5),
          ],
        },
      ],
      grand_total: {},
    },
  },
};

const invoice = (
  no: string,
  tgl: string,
  total: string,
  sisa: string,
  subtotal: string,
  baris: { amount: string; produk: number | null }[],
  pelanggan = 'PT Pelanggan A',
  status = 'approved',
) => ({
  transaction_no: no,
  transaction_date: tgl,
  due_date: '30/12/2026',
  status,
  deleted_at: null,
  original_amount: total,
  remaining: sisa,
  subtotal,
  discount_price: '0.0',
  person: { display_name: pelanggan },
  transaction_lines_attributes: baris.map((b) => ({
    amount: b.amount,
    product: b.produk ? { id: b.produk, name: `Produk ${b.produk}` } : null,
  })),
});

// Total bersama PPN 11%; `subtotal` = nilai tanpa PPN (dasar realisasi, keputusan PO 2026-12-17).
export const invoiceNov2026 = [
  invoice('NO. INV.001/XI/2026', '20/11/2026', '111000000.00', '0.0', '100000000.0', [
    { amount: '100000000.0', produk: 501 },
  ]),
  // dua baris dengan produk berbeda; total 333.333.333,33 (PPN 33.333.333,33), dibayar sebagian
  invoice(
    'NO. INV.002/XI/2026',
    '25/11/2026',
    '333333333.33',
    '100000000.0',
    '300000000.0',
    [
      { amount: '100000000.0', produk: 501 },
      { amount: '200000000.0', produk: 502 },
    ],
    'PT Pelanggan B',
  ),
  invoice('NO. INV.003/XI/2026', '26/11/2026', '5550000.0', '5550000.0', '5000000.0', [
    { amount: '5000000.0', produk: null },
  ]),
  invoice(
    'NO. INV.004/XI/2026',
    '27/11/2026',
    '1000.0',
    '1000.0',
    '1000.0',
    [{ amount: '1000.0', produk: 501 }],
    'X',
    'draft',
  ),
  invoice('NO. INV.005/X/2026', '30/10/2026', '1110.0', '1110.0', '1000.0', [
    { amount: '1000.0', produk: 501 },
  ]),
];

export const produkMekari = [
  {
    id: 501,
    name: 'Produk 501',
    product_categories_string: 'Autogate',
    sell_account: { number: '4-10000' },
  },
  {
    id: 502,
    name: 'Produk 502',
    product_categories_string: 'BPA',
    sell_account: { number: '4-20000' },
  },
  { id: 503, name: 'Produk Arsip', product_categories_string: '', sell_account: null },
];

export const pembayaranNov2026 = [
  {
    status: 'approved',
    deleted_at: null,
    is_draft: false,
    transaction_date: '20/11/2026',
    deposit_to: { name: 'Bank Contoh A', number: '1-11200' },
    records: [
      {
        amount: '111000000.0',
        transaction_type: 'Sales Invoice',
        transaction_no: 'NO. INV.001/XI/2026',
      },
      {
        amount: '233333333.33',
        transaction_type: 'Sales Invoice',
        transaction_no: 'INV.002/XI/2026',
      },
    ],
  },
  {
    status: 'approved',
    deleted_at: null,
    is_draft: true,
    transaction_date: '21/11/2026',
    deposit_to: { name: 'Bank Contoh A' },
    records: [
      { amount: '1.0', transaction_type: 'Sales Invoice', transaction_no: 'INV.009/XI/2026' },
    ],
  },
];

export const asetMekari = [
  { name: 'Laptop Contoh', acquisition_cost: '16835759.0', acquisition_date: '02/11/2026' },
  { name: 'Kursi Contoh', acquisition_cost: '1436000.0', acquisition_date: '20/05/2026' },
];

export const tagihanMekari = [
  {
    transaction_no: 'NO. PI.001/2026',
    due_date: '15/12/2026',
    status: 'approved',
    deleted_at: null,
    original_amount: '22000000.0',
    remaining: '12000000.0',
    person: { display_name: 'PT Pemasok A' },
  },
  {
    transaction_no: 'PI.002/2026',
    due_date: null,
    status: 'approved',
    deleted_at: null,
    original_amount: '1000.0',
    remaining: '0.0',
    person: { display_name: 'PT Pemasok B' },
  },
];
