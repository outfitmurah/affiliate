import { defineCollection, z } from 'astro:content';
const products = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(), category: z.string(), categoryName: z.string(),
    priceLabel: z.string(), badge: z.string().default('Pilihan'), shortDesc: z.string(),
    image: z.string().default('/images/product-placeholder.svg'),
    marketplace: z.string().default('Shopee'), marketplaceUrl: z.string().url(),
    images: z.array(z.string()).optional(), code: z.string().optional(), isSample: z.boolean().default(false),
    fullDesc: z.string().optional(), calories: z.string().optional(), weight: z.string().optional(),
    shopLabel: z.string().default('Official Store'), bestSeller: z.number().optional(), order: z.number().default(1000),
  }),
});
export const collections = { products };
