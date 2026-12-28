# Affiliate Blog — Astro SSG

Starter affiliate catalog based on the uploaded **Snack Feed — Snap & Grid** UI.

## Stack
- Astro 5 static site generation (SSG)
- Product articles in Markdown: `src/content/products/<category>/<slug>.md`
- JSON catalog generated from Markdown frontmatter at build time: `/products.json`
- Static detail pages: `/products/<slug>/`
- Homepage = Snack Feed (Snap & Grid), dirender Astro saat build
- Snap feed, 2-column grid, search, category drawer, saved products
- GitHub Actions build check; connect this repository to Vercel for automatic deployment on push

## Add a product
1. Add a Markdown file in the relevant category folder.
2. Copy frontmatter from an existing product and update title, slug, category, price, image, and marketplaceUrl.
3. Add its image under `public/images/` and update the `image` field.
4. Replace `marketplaceUrl` with your own affiliate URL.
5. Push to `main`. Astro rebuilds `/products.json` and the product detail page automatically.

No separate JSON editing is needed: JSON is generated from Markdown during every build.

## Demo data
- 19 categories
- 193 dummy products (10 per category + 3 from the reference UI)
- Sample descriptions, prices, and marketplace search links are placeholders, not verified offers or affiliate links.

## Run locally
```bash
npm install
npm run dev
npm run build
```

## Vercel
Import this repository into Vercel. Framework: Astro; build command: `npm run build`; output directory: `dist`. Vercel automatically rebuilds after each push to `main` when Git integration is connected.
