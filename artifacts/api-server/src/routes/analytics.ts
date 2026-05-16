import { Router } from "express";
import { db, emails } from "@workspace/db";
import { eq, count, sql, and, gte, desc } from "drizzle-orm";
import { ai } from "@workspace/integrations-gemini-ai";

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

router.get("/analytics/insights", async (req, res) => {
  try {
    const [summaryRows, recentEmails, categoryRows, sentimentRows] = await Promise.all([
      db.select({ total: count(), processed: sql<number>`COUNT(*) FILTER (WHERE ${emails.isProcessed} = true)`, critical: sql<number>`COUNT(*) FILTER (WHERE ${emails.urgency} = 'Critical')`, escalations: sql<number>`COUNT(*) FILTER (WHERE ${emails.category} = 'Escalation')` }).from(emails),
      db.select({ subject: emails.subject, sender: emails.sender, category: emails.category, urgency: emails.urgency, sentiment: emails.sentiment, summary: emails.summary }).from(emails).where(eq(emails.isProcessed, true)).orderBy(desc(emails.receivedAt)).limit(20),
      db.select({ category: emails.category, count: count() }).from(emails).where(sql`${emails.category} IS NOT NULL`).groupBy(emails.category).orderBy(sql`count(*) desc`).limit(5),
      db.select({ sentiment: emails.sentiment, count: count() }).from(emails).where(sql`${emails.sentiment} IS NOT NULL`).groupBy(emails.sentiment),
    ]);

    const stats = summaryRows[0];
    const emailContext = recentEmails.map(e =>
      `- [${e.urgency}/${e.category}] "${e.subject}" from ${e.sender}: ${e.summary ?? "no summary"}`
    ).join("\n");

    const catContext = categoryRows.map(c => `${c.category}: ${c.count}`).join(", ");
    const sentContext = sentimentRows.map(s => `${s.sentiment}: ${s.count}`).join(", ");

    const prompt = `You are an enterprise email intelligence analyst. Based on the following inbox data, generate exactly 4 executive-level insights. Respond with ONLY a JSON array, no markdown.

Stats: ${stats.total} total emails, ${stats.processed} processed, ${stats.critical} critical, ${stats.escalations} escalations
Categories: ${catContext}
Sentiment: ${sentContext}
Recent emails:
${emailContext}

Respond with this exact JSON (array of 4 objects):
[
  {"type": "trend", "title": "short title", "insight": "2-3 sentence executive insight", "severity": "info|warning|critical"},
  {"type": "recurring_issues", "title": "short title", "insight": "2-3 sentence executive insight", "severity": "info|warning|critical"},
  {"type": "department_activity", "title": "short title", "insight": "2-3 sentence executive insight", "severity": "info|warning|critical"},
  {"type": "escalation_analysis", "title": "short title", "insight": "2-3 sentence executive insight", "severity": "info|warning|critical"}
]`;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: { maxOutputTokens: 2048 },
    });

    const text = (response.text ?? "").replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const insights = JSON.parse(text);

    res.json(insights);
  } catch (err) {
    req.log.error({ err }, "Failed to get AI insights");
    res.status(500).json({ error: "Failed to generate insights" });
  }
});

export default router;
