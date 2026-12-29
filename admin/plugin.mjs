// Upload produk lokal. Hanya aktif di `npm run dev`, tidak ikut ke hasil build.
import { readFile, writeFile, readdir, mkdir, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';

const root = fileURLToPath(new URL('..', import.meta.url));
const productDir = join(root, 'src/content/products');
const imageDir = join(root, 'public/images');
const MAX_BODY = 30 * 1024 * 1024;

const text = (v, max = 2000) => String(v ?? '').trim().slice(0, max);
const rupiah = (n) => new Intl.NumberFormat('id-ID').format(n);
const fail = (message) => { throw Object.assign(new Error(message), { status: 400 }); };

async function loadProducts() {
  const files = (await readdir(productDir, { recursive: true })).filter((f) => f.endsWith('.md'));
  return Promise.all(files.map(async (name) => {
    const file = join(productDir, name);
    const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(await readFile(file, 'utf8'));
    const data = yaml.load(m?.[1] ?? '') ?? {};
    return { file, data, body: (m?.[2] ?? '').trim(), slug: data.slug ?? name.split(/[\\/]/).pop().slice(0, -3) };
  }));
}

const toList = (products) => products
  .map(({ data, body, slug }) => ({
    ...data, slug, fullDesc: data.fullDesc ?? '',
    images: data.images ?? [data.image ?? '/images/product-placeholder.svg'],
  }))
  .sort((a, b) => (a.order ?? 1000) - (b.order ?? 1000) || a.title.localeCompare(b.title, 'id'));

// Kode produk 001, 002, ... Nomor terakhir dicatat agar kode yang sudah dihapus tidak dipakai lagi.
const codeFile = join(root, 'src/data/product-code.json');
async function lastCode(products) {
  const saved = await readFile(codeFile, 'utf8').then((s) => JSON.parse(s).last, () => 0);
  return Math.max(saved, 0, ...products.map((p) => Number(p.data.code) || 0));
}
const formatCode = (n) => String(n).padStart(3, '0');
const saveLastCode = (last) => writeFile(codeFile, JSON.stringify({ last }) + '\n');

// Beri kode ke produk asli yang belum punya, urut dari upload paling lama.
// Hanya menambah satu baris "code:" di file, data lain tidak diubah.
async function assignCodes() {
  const products = await loadProducts();
  const waiting = products.filter((p) => !p.data.isSample && !p.data.code)
    .sort((a, b) => (b.data.order ?? 1000) - (a.data.order ?? 1000));
  let last = await lastCode(products);
  for (const p of waiting) {
    const source = await readFile(p.file, 'utf8');
    await writeFile(p.file, source.replace(/^---(\r?\n)/, (_, eol) => `---${eol}code: "${formatCode(++last)}"${eol}`));
  }
  await saveLastCode(last);
  return { assigned: waiting.length };
}

async function save(input) {
  const categories = JSON.parse(await readFile(join(root, 'src/data/categories.json'), 'utf8'));
  const category = categories.find((c) => c.id === input.category) ?? fail('Kategori tidak dikenal');
  const title = text(input.title, 100) || fail('Nama produk wajib diisi');
  const shortDesc = text(input.shortDesc, 500) || fail('Deskripsi singkat wajib diisi');
  const fullDesc = text(input.fullDesc, 10000);
  const url = text(input.marketplaceUrl);
  if (!/^https?:\/\/\S+$/.test(url) || !URL.canParse(url)) fail('Link affiliate harus diawali https://');
  const min = Number(input.priceMin), max = Number(input.priceMax || 0);
  if (!(min > 0)) fail('Harga wajib diisi');
  if (max && max < min) fail('Harga maksimum lebih kecil dari minimum');

  const products = await loadProducts();
  const old = input.slug ? products.find((p) => p.slug === input.slug) ?? fail('Produk tidak ditemukan') : null;
  const oldImages = old ? old.data.images ?? [old.data.image ?? '/images/product-placeholder.svg'] : [];

  // Slug (URL) tidak berubah saat edit, supaya link lama tetap hidup.
  let slug = old?.slug;
  if (!slug) {
    const base = title.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'produk';
    const taken = new Set(products.map((p) => p.slug));
    slug = base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  }

  const stamp = Date.now().toString(36);
  const uploads = [];
  const paths = (Array.isArray(input.images) ? input.images : []).slice(0, 8).map((value, i) => {
    if (oldImages.includes(value)) return value;
    const m = /^data:image\/(webp|jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(value) ?? fail('Format foto tidak didukung');
    const path = `/images/${slug}-${stamp}-${i + 1}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
    uploads.push({ path, buffer: Buffer.from(m[2], 'base64') });
    return path;
  });
  if (!paths.length) fail('Minimal 1 foto');

  const last = await lastCode(products);
  const code = old?.data.code ?? formatCode(last + 1);

  const fields = {
    ...old?.data, code,
    title, slug, category: category.id, categoryName: category.name,
    priceLabel: `Rp ${rupiah(min)}${max > min ? ` - ${rupiah(max)}` : ''}`,
    badge: text(input.badge, 20) || 'Baru', shortDesc,
    fullDesc, weight: text(input.weight, 30) || undefined,
    bestSeller: Number(input.bestSeller) || undefined,
    shopLabel: text(input.shopLabel, 40) || 'Official Store',
    image: paths[0], images: paths,
    marketplace: text(input.marketplace, 30) || 'Shopee', marketplaceUrl: url,
    order: old ? old.data.order : -Math.floor(Date.now() / 1000), isSample: false,
  };
  // Harga yang tidak diubah tetap ditulis seperti aslinya.
  const before = (old?.data.priceLabel?.match(/\d[\d.]*/g) ?? []).map((n) => Number(n.replaceAll('.', '')));
  if (before[0] === min && (before[1] ?? 0) === max) fields.priceLabel = old.data.priceLabel;

  // Isi halaman detail: deskripsi lengkap (atau artikel lama) lalu foto tambahan.
  const MARK = '<!-- foto-tambahan -->';
  const article = fullDesc || (old && !old.data.fullDesc ? old.body.split(MARK)[0].trim() : '');
  const gallery = paths.slice(1).map((path, i) => `![Foto ${i + 2}](${path})`).join('\n\n');
  const body = gallery ? `${article}\n\n${MARK}\n\n${gallery}` : article;

  const front = Object.entries(fields).filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join('\n');
  const target = join(productDir, category.id, `${old ? old.file.split(/[\\/]/).pop().slice(0, -3) : slug}.md`);

  const written = [];
  try {
    for (const { path, buffer } of uploads) {
      const file = join(root, 'public', path);
      await writeFile(file, buffer, { flag: 'wx' });
      written.push(file);
    }
    await mkdir(join(productDir, category.id), { recursive: true });
    await writeFile(target, `---\n${front}\n---\n\n${body}\n`, { flag: old?.file === target ? 'w' : 'wx' });
  } catch (error) {
    await Promise.all(written.map((f) => unlink(f).catch(() => {})));
    throw error;
  }
  await saveLastCode(Math.max(last, Number(code)));
  if (old && old.file !== target) await unlink(old.file);

  // Hapus foto lama yang sudah tidak dipakai produk mana pun.
  const inUse = new Set([...paths, ...products.filter((p) => p !== old).flatMap((p) => [p.data.image, ...(p.data.images ?? [])])]);
  for (const path of oldImages) {
    if (/^\/images\/[\w-]+\.(webp|jpg|png)$/.test(path) && !inUse.has(path)) await unlink(join(root, 'public', path)).catch(() => {});
  }
  return { slug, url: `/products/${slug}/` };
}

export default function localAdmin() {
  return {
    name: 'local-admin',
    hooks: {
      'astro:server:setup': ({ server }) => {
        server.middlewares.use(async (req, res, next) => {
          const path = req.url.split('?')[0].replace(/\/$/, '');
          if (!['/admin', '/admin/new', '/admin/api'].includes(path)) return next();
          const send = (status, type, body) => { res.writeHead(status, { 'Content-Type': `${type}; charset=utf-8` }); res.end(body); };
          const json = (status, data) => send(status, 'application/json', JSON.stringify(data));
          // Hanya boleh diakses dari komputer ini.
          if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host ?? '')) return send(403, 'text/plain', 'Hanya localhost');
          try {
            if (path !== '/admin/api') return send(200, 'text/html', await readFile(join(root, 'admin/index.html')));
            if (req.method === 'GET') return json(200, { categories: JSON.parse(await readFile(join(root, 'src/data/categories.json'), 'utf8')), products: toList(await loadProducts()) });
            const origin = req.headers.origin;
            if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json') || (origin && new URL(origin).host !== req.headers.host))
              return json(403, { error: 'Permintaan ditolak' });
            const chunks = []; let size = 0;
            for await (const chunk of req) {
              if ((size += chunk.length) > MAX_BODY) return json(413, { error: 'Foto terlalu besar' });
              chunks.push(chunk);
            }
            const input = JSON.parse(Buffer.concat(chunks).toString());
            json(200, await (input.action === 'assign-codes' ? assignCodes() : save(input)));
          } catch (error) {
            json(error.status ?? 500, { error: error.message });
          }
        });
      },
    },
  };
}
