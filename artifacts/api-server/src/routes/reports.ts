import { Router } from "express";
import { db, reports } from "@workspace/db";
import { desc } from "drizzle-orm";

const router = Router();

router.get("/reports", async (req, res) => {
  try {
    const rows = await db.select().from(reports).orderBy(desc(reports.createdAt));
    res.json(
      rows.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
      })),
    );
  } catch (err) {
    req.log.error({ err }, "Failed to list reports");
    res.status(500).json({ error: "Failed to list reports" });
  }
});

router.post("/reports", async (req, res) => {
  try {
    const { reportName, reportType, dateFrom, dateTo, department } = req.body;
    const [report] = await db
      .insert(reports)
      .values({
        reportName,
        reportType,
        status: "completed",
        downloadUrl: `/api/reports/download/${Date.now()}`,
        dateFrom,
        dateTo,
        department,
      })
      .returning();

    res.status(201).json({
      ...report,
      createdAt: report.createdAt.toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to generate report");
    res.status(500).json({ error: "Failed to generate report" });
  }
});

export default router;
