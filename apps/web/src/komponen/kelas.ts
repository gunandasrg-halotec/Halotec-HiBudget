/** Menggabungkan nama kelas; nilai kosong, null, dan false diabaikan. */
export function gabung(...bagian: Array<string | false | null | undefined>): string {
  return bagian.filter(Boolean).join(' ');
}
