import { prisma } from "@/libs/prisma";
import { Prisma } from "@prisma/client";

type Filter = { q?: string; isPublished?: boolean };

function toWhere(filter: Filter) {
  const where: any = {};
  if (filter.isPublished !== undefined) where.isPublished = filter.isPublished;
  if (filter.q) {
    where.OR = [
      { title: { contains: filter.q, mode: "insensitive" } },
      { description: { contains: filter.q, mode: "insensitive" } },
      { slug: { contains: filter.q, mode: "insensitive" } },
    ];
  }
  return where;
}

export const AlbumRepo = {
  create(data: Prisma.AlbumCreateInput) {
    return prisma.album.create({ data });
  },
  findById(id: string) {
    return prisma.album.findUnique({
      where: { id },
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        eventDate: true,
        coverPhoto: true,
        isPublished: true,
        createdAt: true,
        updatedAt: true,
        photos: true,
        albumTag: true,
        albumPrivacy: true,
        shareLinks: true,
      },
    });
  },
  // Detail aman untuk konsumsi publik: TANPA accessCode & shareLinks,
  // hanya foto yang sudah processed, plus flag privacy yang aman.
  findPublicById(id: string) {
    return prisma.album.findUnique({
      where: { id },
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        eventDate: true,
        coverPhotoId: true,
        isPublished: true,
        createdAt: true,
        updatedAt: true,
        albumTag: true,
        photos: {
          where: { status: "processed" },
          select: {
            id: true,
            keyThumb: true,
            width: true,
            height: true,
            caption: true,
            isFeatured: true,
            sortOrder: true,
          },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        },
        albumPrivacy: {
          select: {
            isPublic: true,
            allowDownload: true,
            allowShare: true,
            watermarkOn: true,
          },
        },
      },
    });
  },
  findBySlug(slug: string) {
    return prisma.album.findUnique({
      where: { slug },
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        eventDate: true,
        coverPhoto: true,
        isPublished: true,
        createdAt: true,
        updatedAt: true,
        photos: true,
        albumTag: true,
        albumPrivacy: true,
        shareLinks: true,
      },
    });
  },
  async list({
    page,
    limit,
    filter,
  }: {
    page: number;
    limit: number;
    filter: Filter;
  }) {
    const where = toWhere(filter);
    return prisma.album.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        eventDate: true,
        isPublished: true,
        coverPhotoId: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  },
  async count({ filter }: { filter: Filter }) {
    return prisma.album.count({ where: toWhere(filter) });
  },
  update(id: string, data: Prisma.AlbumUpdateInput) {
    return prisma.album.update({ where: { id }, data });
  },
  remove(id: string) {
    return prisma.album.delete({ where: { id } });
  },
};
