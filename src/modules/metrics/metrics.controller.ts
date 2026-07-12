import { Unauthorized } from "@/libs/errors";
import { getUserDailyPresign } from "@/libs/metrics";
import type { Request, Response } from "express";

export const MetricsController = {
  async presignUserToday(req: Request, res: Response) {
    // Batasi ke identitas pemanggil sendiri. Jangan izinkan userId/ip arbitrer
    // dari query untuk mencegah pengintaian metrik pengguna lain.
    const key = (req as any).user?.id as string | undefined;
    if (!key) throw Unauthorized();

    const result = await getUserDailyPresign(key);
    res.json({ data: result });
  },
};
