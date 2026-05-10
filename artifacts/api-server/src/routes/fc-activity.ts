import { Router } from "express";
import { db } from "@workspace/db";
import { fcActivityTable } from "@workspace/db";
import { desc } from "drizzle-orm";
import { ListActivityQueryParams } from "@workspace/api-zod";

const router = Router();

router.get("/activity", async (req, res) => {
  const params = ListActivityQueryParams.parse(req.query);
  const limit = params.limit ?? 50;
  const rows = await db.select().from(fcActivityTable)
    .orderBy(desc(fcActivityTable.createdAt))
    .limit(limit);
  res.json(rows.map(r => ({
    id: r.id,
    type: r.type,
    description: r.description,
    createdAt: r.createdAt.toISOString(),
    actorName: r.actorName,
    actorRole: r.actorRole,
    linkedId: r.linkedId ?? null,
    linkedType: r.linkedType ?? null,
  })));
});

export default router;
