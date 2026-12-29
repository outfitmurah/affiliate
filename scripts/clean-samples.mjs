// Hapus semua produk contoh (isSample: true). Produk hasil upload tidak disentuh.
import { readdir, readFile, unlink } from 'node:fs/promises';
const dir = new URL('../src/content/products/', import.meta.url);
let count = 0;
for (const file of await readdir(dir, { recursive: true })) {
  if (!file.endsWith('.md')) continue;
  const url = new URL(file.replaceAll('\\', '/'), dir);
  if (/^isSample:\s*true\s*$/m.test(await readFile(url, 'utf8'))) { await unlink(url); count++; }
}
console.log(`${count} produk contoh dihapus.`);
