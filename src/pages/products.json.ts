import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
export const GET: APIRoute = async () => {
  const entries = await getCollection('products');
  const products = entries.map(({ data }) => ({
    id:data.slug,slug:data.slug,category:data.category,categoryName:data.categoryName,
    name:data.title,priceLabel:data.priceLabel,badge:data.badge,shortDesc:data.shortDesc,
    image:data.image,marketplace:data.marketplace,marketplaceUrl:data.marketplaceUrl,isSample:data.isSample,
  })).sort((a,b)=>a.name.localeCompare(b.name,'id'));
  return new Response(JSON.stringify(products),{headers:{'Content-Type':'application/json; charset=utf-8'}});
};
