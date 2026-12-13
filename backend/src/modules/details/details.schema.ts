import { z } from 'zod';

/** Accepts an https link, a /samples/ path, or a small uploaded JPEG (data URL). */
const MAX_UPLOAD_CHARS = 1_500_000;

const imageUrl = z
  .string()
  .trim()
  .max(MAX_UPLOAD_CHARS)
  .refine(
    (v) =>
      v === '' ||
      v.startsWith('https://') ||
      v.startsWith('/samples/') ||
      v.startsWith('data:image/jpeg;base64,'),
    'Image must be an https link or an uploaded picture',
  )
  .refine((v) => !v.startsWith('https://') || v.length <= 500, 'Image link is too long')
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