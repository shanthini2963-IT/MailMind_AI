import { Router } from "express";
import { db, emails } from "@workspace/db";
import { eq, count, sql, and, gte } from "drizzle-orm";

const router = Router();

router.get("/analytics/summary", async (req, res) => {
  try {
    const [
      [{ total }],
      [{ processed }],
      [{ urgent }],
      [{ critical }],
      [{ escalations }],
    ] = await Promise.all([
      db.select({ total: count() }).from(emails),
      db.select({ processed: count() }).from(emails).where(eq(emails.isProcessed, true)),
      db.select({ urgent: count() }).from(emails).where(
        sql`${emails.urgency} IN ('High', 'Critical')`
      ),
      db.select({ critical: count() }).from(emails).where(eq(emails.urgency, "Critical")),
      db.select({ escalations: count() }).from(emails).where(
        and(eq(emails.category, "Escalation"), sql`${emails.urgency} IN ('High', 'Critical')`)
      ),
    ]);

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const [{ recent }] = await db
      .select({ recent: count() })
      .from(emails)
      .where(gte(emails.receivedAt, thirtyDaysAgo));

    res.json({
      totalEmails: Number(total),
      processedEmails: Number(processed),
      unresolvedEscalations: Number(escalations),
      urgentEmails: Number(urgent),
      criticalEmails: Number(critical),
      avgDailyVolume: Math.round((Number(recent) / 30) * 10) / 10,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get analytics summary");
    res.status(500).json({ error: "Failed to get analytics summary" });
  }
});

router.get("/analytics/categories", async (req, res) => {
  try {
    const rows = await db
      .select({ category: emails.category, count: count() })
      .from(emails)
      .where(sql`${emails.category} IS NOT NULL`)
      .groupBy(emails.category)
      .orderBy(sql`count(*) desc`);

    res.json(rows.map((r) => ({ category: r.category!, count: Number(r.count) })));
  } catch (err) {
    req.log.error({ err }, "Failed to get category analytics");
    res.status(500).json({ error: "Failed to get category analytics" });
  }
});

router.get("/analytics/urgency-trends", async (req, res) => {
  try {
    const days = parseInt((req.query.days as string) || "30");
    const since = new Date();
    since.setDate(since.getDate() - days);

    const rows = await db
      .select({
        date: sql<string>`DATE(${emails.receivedAt})::text`,
        urgency: emails.urgency,
        count: count(),
      })
      .from(emails)
      .where(and(gte(emails.receivedAt, since), sql`${emails.urgency} IS NOT NULL`))
      .groupBy(sql`DATE(${emails.receivedAt})`, emails.urgency)
      .orderBy(sql`DATE(${emails.receivedAt})`);

    const dateMap: Record<string, { date: string; critical: number; high: number; medium: number; low: number }> = {};
    for (const row of rows) {
      const d = row.date;
      if (!dateMap[d]) dateMap[d] = { date: d, critical: 0, high: 0, medium: 0, low: 0 };
      const level = (row.urgency ?? "").toLowerCase() as "critical" | "high" | "medium" | "low";
      if (level in dateMap[d]) dateMap[d][level] += Number(row.count);
    }

    res.json(Object.values(dateMap));
  } catch (err) {
    req.log.error({ err }, "Failed to get urgency trends");
    res.status(500).json({ error: "Failed to get urgency trends" });
  }
});

router.get("/analytics/sentiment", async (req, res) => {
  try {
    const rows = await db
      .select({ sentiment: emails.sentiment, count: count() })
      .from(emails)
      .where(sql`${emails.sentiment} IS NOT NULL`)
      .groupBy(emails.sentiment);

    res.json(rows.map((r) => ({ sentiment: r.sentiment!, count: Number(r.count) })));
  } catch (err) {
    req.log.error({ err }, "Failed to get sentiment analytics");
    res.status(500).json({ error: "Failed to get sentiment analytics" });
  }
});

router.get("/analytics/departments", async (req, res) => {
  try {
    const rows = await db
      .select({
        department: emails.department,
        total: count(),
        escalations: sql<number>`COUNT(*) FILTER (WHERE ${emails.category} = 'Escalation')`,
        urgent: sql<number>`COUNT(*) FILTER (WHERE ${emails.urgency} IN ('High', 'Critical'))`,
      })
      .from(emails)
      .where(sql`${emails.department} IS NOT NULL`)
      .groupBy(emails.department)
      .orderBy(sql`count(*) desc`);

    const insights: Record<string, string> = {
      Finance: "Finance received more approval requests this week.",
      HR: "HR flagged elevated compliance queries.",
      Engineering: "Engineering escalations trending higher.",
      Sales: "Sales follow-ups spiking this period.",
      Support: "Support ticket volume up from last week.",
    };

    res.json(
      rows.map((r) => ({
        department: r.department!,
        total: Number(r.total),
        escalations: Number(r.escalations),
        urgent: Number(r.urgent),
        insight: insights[r.department!] ?? null,
      })),
    );
  } catch (err) {
    req.log.error({ err }, "Failed to get department analytics");
    res.status(500).json({ error: "Failed to get department analytics" });
  }
});

export default router;
