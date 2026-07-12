import { z } from "@/libs/z";

export const ALLOWED_MIME = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
] as const;

// Batas ukuran upload (harus konsisten dengan presign & storage policy)
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // 20MB

const allowed = ALLOWED_MIME;

export const PresignDto = z
  .object({
    albumId: z.string().min(1).openapi({ example: "alb_123" }),
    fileName: z.string().min(1).openapi({ example: "IMG_0001.jpg" }),
    contentType: z.enum(allowed).openapi({ example: "image/jpeg" }),
    sizeBytes: z
      .number()
      .int()
      .positive()
      .max(MAX_UPLOAD_BYTES)
      .openapi({ example: 5242880 }),
  })
  .openapi("PresignDto");

export const PresignResponse = z
  .object({
    data: z.object({
      keyOriginal: z
        .string()
        .openapi({ example: "albums/alb_123/original/uuid.jpg" }),
      uploadUrl: z.string().url(),
    }),
  })
  .openapi("PresignResponse");

export const ConfirmDto = z.object({
  albumId: z.string().min(1),
  keyOriginal: z.string().min(1),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  // Wajib & divalidasi ulang terhadap batas storage sebelum enqueue.
  mimeType: z.enum(allowed),
  checksum: z.string().optional(),
  sizeBytes: z.number().int().positive().max(MAX_UPLOAD_BYTES),
  caption: z.string().optional(),
});

export const UpdatePhotoDto = z.object({
  caption: z.string().optional(),
  isFeatured: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});
