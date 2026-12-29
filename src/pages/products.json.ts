import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
export const GET: APIRoute = async () => {
  const entries = await getCollection('products');
  const products = entries.map((entry) => ({
    id: entry.slug, code: entry.data.code ?? null, slug: entry.slug, category: entry.data.category, categoryName: entry.data.categoryName,
    name: entry.data.title, priceLabel: entry.data.priceLabel, badge: entry.data.badge, shortDesc: entry.data.shortDesc,
    image: entry.data.image, marketplace: entry.data.marketplace, marketplaceUrl: entry.data.marketplaceUrl, isSample: entry.data.isSample,
  })).sort((a,b)=>a.name.localeCompare(b.name,'id'));
  return new Response(JSON.stringify(products),{headers:{'Content-Type':'application/json; charset=utf-8'}});
};
