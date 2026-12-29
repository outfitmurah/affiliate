// Produk sudah dirender Astro; script ini hanya menyaring dan mengatur tampilan.
const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const all = (s: string) => Array.from(document.querySelectorAll<HTMLElement>(s));

const feed = $('#snapFeed');
const slides = all('[data-product]');
const cards = all('[data-card]');
const search = $<HTMLInputElement>('#searchInput');
const clear = $('#btnClearSearch');
const dots = $('#slideDots');

let mode: 'snap' | 'grid' = 'snap';
let category = 'all';
let active = 0;
let visible = slides;
let toastTimer: number | undefined;

let saved: Set<string>;
try { saved = new Set(JSON.parse(localStorage.getItem('saved-products') ?? '[]')); }
catch { saved = new Set(); }

const show = (el: Element, on: boolean, display?: string) => {
  el.classList.toggle('hidden', !on);
  if (display) el.classList.toggle(display, on);
};

function paintBookmarks() {
  all('[data-bookmark]').forEach((b) => b.setAttribute('aria-pressed', String(saved.has(b.dataset.bookmark!))));
}

function toast(message: string) {
  const el = $('#toast');
  $('#toastMessage').textContent = message;
  el.classList.replace('opacity-0', 'opacity-100');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.replace('opacity-100', 'opacity-0'), 1800);
}

// Maksimal 5 titik di sekitar produk aktif, agar tetap rapi untuk ratusan produk.
function renderDots() {
  const start = Math.max(0, Math.min(active - 2, visible.length - 5));
  dots.innerHTML = visible.length < 2 ? '' : visible.slice(start, start + 5).map((_, i) => {
    const n = start + i;
    const style = n === active ? 'h-6 bg-[#0f1110] dark:bg-[#e3e3e3]' : 'h-2 bg-[#cfd5d2] dark:bg-[#4a4d52]';
    return `<button type="button" data-scroll-to="${n}" aria-label="Produk ${n + 1}" class="w-2 rounded-full transition-all cursor-pointer ${style}"></button>`;
  }).join('');
}

function goTo(index: number, behavior: ScrollBehavior = 'smooth') {
  if (!visible.length) return;
  active = Math.max(0, Math.min(visible.length - 1, index));
  visible[active].scrollIntoView({ behavior, block: 'start' });
  renderDots();
}

function filter() {
  const q = search.value.trim().toLowerCase();
  visible = [];
  // Ketik "012" atau "#012": tampilkan persis produk dengan kode itu.
  const code = q.replace(/^#/, '');
  const byCode = /^\d{3,}$/.test(code) && slides.some((s) => s.dataset.code === code);
  slides.forEach((slide, i) => {
    const match = byCode ? slide.dataset.code === code
      : (category === 'all' || slide.dataset.category === category) && (!q || slide.dataset.search!.includes(q));
    show(slide, match, 'flex');
    show(cards[i], match, 'flex');
    if (match) visible.push(slide);
  });
  visible.forEach((slide, i) => {
    const last = i === visible.length - 1;
    show(slide.querySelector('[data-next]')!, !last, 'flex');
    show(slide.querySelector('[data-top]')!, last, 'flex');
  });
  show($('#emptySnap'), !visible.length, 'flex');
  show($('#emptyGrid'), !visible.length);
  show(clear, search.value.length > 0, 'flex');
  active = 0;
  feed.scrollTo({ top: 0, behavior: 'instant' });
  renderDots();
}

function setMode(next: typeof mode) {
  mode = next;
  show(feed, mode === 'snap');
  show($('#gridView'), mode === 'grid');
  show(dots, mode === 'snap', 'flex');
  show($('[data-icon="grid"]'), mode === 'snap');
  show($('[data-icon="snap"]'), mode === 'grid');
}

function reset() {
  search.value = '';
  category = 'all';
  all('[data-select-cat]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.selectCat === 'all')));
  filter();
}

document.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLElement>('button');
  if (!button) return;
  const d = button.dataset;

  if (button.id === 'btnTheme') {
    const dark = document.documentElement.classList.toggle('dark');
    try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch {}
  } else if (button.id === 'btnMenuDrawer') openPanel();
  else if (button.id === 'btnCloseDrawer') closePanel();
  else if (d.query) applyQuery(d.query);
  else if (d.best) {
    closePanel();
    reset();
    setMode('snap');
    goTo(slides.findIndex((s) => s.dataset.slug === d.best), 'instant');
  }
  else if (button.id === 'btnToggleView') {
    setMode(mode === 'snap' ? 'grid' : 'snap');
    if (mode === 'snap') goTo(active, 'instant');
    toast(mode === 'grid' ? 'Tampilan Grid 2 Kolom' : 'Tampilan Snap Feed');
  } else if (button.id === 'btnClearSearch') {
    search.value = '';
    filter();
    search.focus();
  } else if (d.resetSearch !== undefined) reset();
  else if (d.selectCat) {
    category = d.selectCat;
    all('[data-select-cat]').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    closePanel();
    filter();
    toast(`Kategori: ${d.name}`);
  } else if (d.bookmark) {
    const id = d.bookmark;
    if (!saved.delete(id)) saved.add(id);
    try { localStorage.setItem('saved-products', JSON.stringify([...saved])); } catch {}
    paintBookmarks();
    toast(saved.has(id) ? 'Disimpan' : 'Dihapus dari tersimpan');
  } else if (d.readmore !== undefined) {
    const open = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(open));
    button.textContent = open ? 'Show Less' : 'Read More';
    button.closest('[data-product]')!.querySelector('[data-short]')!.classList.toggle('line-clamp-2', !open);
    button.closest('[data-product]')!.querySelectorAll('[data-more]').forEach((el) =>
      show(el, open, el.classList.contains('md') ? undefined : 'flex'));
  } else if (d.photo !== undefined || d.slide !== undefined) {
    const gallery = button.closest('[data-product]')!.querySelector('[data-gallery]')!;
    const width = gallery.clientWidth;
    const index = d.photo !== undefined ? Number(d.photo) : Math.round(gallery.scrollLeft / width) + Number(d.slide);
    gallery.scrollTo({ left: index * width, behavior: 'smooth' });
  } else if (d.open !== undefined) {
    const index = visible.indexOf(slides[cards.indexOf(button.closest<HTMLElement>('[data-card]')!)]);
    setMode('snap');
    goTo(index, 'instant');
  } else if (d.scrollTo) goTo(Number(d.scrollTo));
  else if (d.next !== undefined) goTo(active + 1);
  else if (d.top !== undefined) goTo(0);
});

const panelInput = $<HTMLInputElement>('#panelSearch');

function openPanel() {
  panelInput.value = search.value;
  show($('#categoryDrawer'), true, 'flex');
}

function closePanel() {
  show($('#categoryDrawer'), false, 'flex');
}

// Cari di semua kategori, hasilnya tampil sebagai grid.
function applyQuery(query: string) {
  category = 'all';
  all('[data-select-cat]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.selectCat === 'all')));
  search.value = query;
  closePanel();
  filter();
  // Pencarian kode langsung membuka produknya.
  setMode(visible.length === 1 && visible[0].dataset.code === query.replace(/^#/, '') ? 'snap' : 'grid');
}

// Titik indikator mengikuti foto yang sedang digeser.
all('[data-gallery]').forEach((gallery) => gallery.addEventListener('scroll', () => {
  const index = Math.round(gallery.scrollLeft / (gallery.clientWidth || 1));
  gallery.parentElement!.querySelectorAll('[data-photo]').forEach((dot, i) => dot.setAttribute('aria-current', String(i === index)));
}, { passive: true }));

search.addEventListener('focus', () => {
  search.blur();
  openPanel();
  panelInput.focus();
});
panelInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') applyQuery(panelInput.value.trim());
});

feed.addEventListener('scroll', () => {
  if (mode !== 'snap') return;
  const index = Math.round(feed.scrollTop / (feed.clientHeight || 1));
  if (index !== active && index < visible.length) {
    active = index;
    renderDots();
  }
}, { passive: true });

window.addEventListener('keydown', (e) => {
  if (mode !== 'snap' || !$('#categoryDrawer').classList.contains('hidden')) return;
  const step = e.key === 'ArrowDown' || e.key === 'PageDown' ? 1 : e.key === 'ArrowUp' || e.key === 'PageUp' ? -1 : 0;
  if (step) { e.preventDefault(); goTo(active + step); }
});

filter();
paintBookmarks();
