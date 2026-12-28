import { defineCollection, z } from 'astro:content';
const products = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(), slug: z.string(), category: z.string(), categoryName: z.string(),
    priceLabel: z.string(), badge: z.string().default('Pilihan'), shortDesc: z.string(),
    image: z.string().default('/images/product-placeholder.svg'),
    marketplace: z.string().default('Shopee'), marketplaceUrl: z.string().url(),
    isSample: z.boolean().default(false),
  }),
});
export const collections = { products };
