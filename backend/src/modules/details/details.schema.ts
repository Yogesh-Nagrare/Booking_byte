import { z } from 'zod';

const imageUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === '' || v.startsWith('https://') || v.startsWith('/samples/'), 'Image link must start with https://')
  .transform((v) => v || null);

export const detailsSchema = z
  .object({
    description: z.string().trim().max(2000),
    imageUrl,
    days: z
      .array(z.object({ title: z.string().trim().min(1).max(80), note: z.string().trim().max(300), imageUrl }).strict())
      .max(14),
  })
  .strict();
