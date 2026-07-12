import { BadRequest, NotFound } from "@/libs/errors";
import { logger } from "@/libs/logger";
import { imageQueue } from "@/libs/queue";
import { deleteObjectsBulk, presignPut } from "@/libs/s3";
import { rewritePresignForTest } from "@/utils/rewritePresign";
import { randomUUID } from "crypto";
import path from "path";
import z from "zod";
import { AlbumRepo } from "../albums/album.repo";
import { PhotoRepo } from "./photo.repo";
import {
  ALLOWED_MIME,
  ConfirmDto,
  MAX_UPLOAD_BYTES,
  PresignDto,
  UpdatePhotoDto,
} from "./photo.schema";

const ORIGINAL_PREFIX = "albums";

export const PhotoService = {
  async presign(input: z.infer<typeof PresignDto>) {
    const album = await AlbumRepo.findById(input.albumId);
    if (!album) throw NotFound("Album tidak ditemukan");

    // Normalisasi ekstensi dari fileName (opsional: derive dari contentType jika kosong)
    let ext = (path.extname(input.fileName || "") || "").toLowerCase();
    if (!ext) {
      // fallback ringan berdasar contentType
      if (input.contentType === "image/webp") ext = ".webp";
      else if (input.contentType === "image/png") ext = ".png";
      else if (input.contentType === "image/jpeg") ext = ".jpg";
      else ext = ".bin"; // terakhir, biarkan worker re-encode
    }

    const keyOriginal = `${ORIGINAL_PREFIX}/${
      input.albumId
    }/original/${randomUUID()}${ext}`;

    const raw = await presignPut(keyOriginal, {
      contentType: input.contentType,
      // Untuk object "original", biasanya tanpa cache publik.
      // Biarkan kosong (default S3) atau pakai private yang aman:
      // cacheControl: "private, max-age=31536000, immutable",
      contentDisposition: "inline",
    });

    const url =
      process.env.S3_TEST_REWRITE === "true" ? rewritePresignForTest(raw) : raw;

    // JANGAN pernah melog URL presigned (mengandung signature).
    const isSigV4 = url.includes("X-Amz-Algorithm=AWS4-HMAC-SHA256");
    const isGateway = /[?&]sig=/.test(url);
    if (!isSigV4 && !isGateway) {
      throw new Error("Presigned URL invalid (no recognizable signature)");
    }

    return { keyOriginal, uploadUrl: url };
  },

  async confirm(input: z.infer<typeof ConfirmDto>) {
    const album = await AlbumRepo.findById(input.albumId);
    if (!album) throw NotFound("Album tidak ditemukan");

    // Validasi ulang batas storage sebelum enqueue (defense in depth,
    // tidak hanya bergantung pada validasi schema di layer route).
    if (!ALLOWED_MIME.includes(input.mimeType as (typeof ALLOWED_MIME)[number])) {
      throw BadRequest("Tipe file tidak diizinkan");
    }
    if (input.sizeBytes > MAX_UPLOAD_BYTES) {
      throw BadRequest("Ukuran file melebihi batas maksimum (20MB)");
    }

    // Hard policy: path harus sesuai album.
    // Gunakan perbandingan string biasa (hindari RegExp dari input mentah).
    const expectedPrefix = `${ORIGINAL_PREFIX}/${input.albumId}/original/`;
    if (!input.keyOriginal.startsWith(expectedPrefix)) {
      throw BadRequest("invalid_original_key");
    }

    // Idempoten: cek apakah sudah ada photo dengan key yang sama di album ini
    const existing = await PhotoRepo.findByAlbumAndKey(
      input.albumId,
      input.keyOriginal
    );
    if (existing) {
      // pastikan tetap enqueue (jaga case ketika job sebelumnya fail)
      await imageQueue.add(
        "thumbnail",
        {
          photoId: existing.id,
          albumId: input.albumId,
          keyOriginal: input.keyOriginal,
        },
        {
          jobId: `photo:${existing.id}`,
          attempts: 3,
          backoff: { type: "exponential", delay: 2000 },
          removeOnComplete: 1000,
          removeOnFail: 1000,
        }
      );
      return existing;
    }

    try {
      // catat metadata minimal; keyThumb akan diisi worker nanti
      const photo = await PhotoRepo.create({
        albumId: input.albumId,
        keyOriginal: input.keyOriginal,
        keyThumb: null,
        mimeType: input.mimeType ?? null,
        checksum: input.checksum ?? null,
        width: input.width ?? null,
        height: input.height ?? null,
        sizeBytes: input.sizeBytes ?? null,
        caption: input.caption ?? null,
      });
      logger.debug({ photoId: photo.id, albumId: input.albumId }, "photo confirmed");

      // TODO: publish job ke Redis untuk generate thumbnail (worker Go)
      // // queue.add("thumbnail", { photoId: photo.id, keyOriginal: input.keyOriginal });
      await imageQueue.add(
        "thumbnail",
        {
          photoId: photo.id,
          albumId: input.albumId,
          keyOriginal: input.keyOriginal,
        },
        {
          jobId: `photo-${photo.id}`,
          attempts: 3,
          backoff: { type: "exponential", delay: 10_000 },
          removeOnComplete: 1000,
          removeOnFail: 1000,
        }
      );
      return photo;
    } catch (e: any) {
      logger.error({ err: String(e?.message ?? e) }, "confirm() error");
      throw e; // biar error handler kamu tangkap
    }
  },

  async list(albumId: string) {
    return PhotoRepo.listByAlbum(albumId);
  },

  async update(id: string, input: z.infer<typeof UpdatePhotoDto>) {
    const exists = await PhotoRepo.byId(id);
    if (!exists) throw NotFound("Foto tidak ditemukan");
    return PhotoRepo.update(id, input);
  },

  async remove(id: string) {
    const photo = await PhotoRepo.byId(id);
    if (!photo) throw NotFound("Foto tidak ditemukan");

    const keys = [photo.keyOriginal, photo.keyThumb].filter(
      Boolean
    ) as string[];
    await deleteObjectsBulk(keys); // best-effort

    await PhotoRepo.remove(id);
  },
};
