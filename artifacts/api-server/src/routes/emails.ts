import { Router } from "express";
import { db, emails } from "@workspace/db";
import { eq, ilike, and, or, desc, sql, count } from "drizzle-orm";
import { ai } from "@workspace/integrations-gemini-ai";
import { logger } from "../lib/logger";

const router = Router();

router.get("/emails", async (req, res) => {
  try {
    const {
      category,
      urgency,
      sentiment,
      department,
      search,
      page = "1",
      limit = "20",
    } = req.query as Record<string, string>;

    const pageNum = parseInt(page) || 1;
    const limitNum = parseInt(limit) || 20;
    const offset = (pageNum - 1) * limitNum;

    const conditions = [];
    if (category) conditions.push(eq(emails.category, category));
    if (urgency) conditions.push(eq(emails.urgency, urgency));
    if (sentiment) conditions.push(eq(emails.sentiment, sentiment));
    if (department) conditions.push(eq(emails.department, department));
    if (search) {
      conditions.push(
        or(
          ilike(emails.subject, `%${search}%`),
          ilike(emails.sender, `%${search}%`),
          ilike(emails.body, `%${search}%`),
        ),
      );
    }

    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const [rows, [{ total }]] = await Promise.all([
      db
        .select()
        .from(emails)
        .where(where)
        .orderBy(desc(emails.receivedAt))
        .limit(limitNum)
        .offset(offset),
      db.select({ total: count() }).from(emails).where(where),
    ]);

    res.json({
      emails: rows.map((e) => ({
        ...e,
        receivedAt: e.receivedAt.toISOString(),
      })),
      total: Number(total),
      page: pageNum,
      limit: limitNum,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to list emails");
    res.status(500).json({ error: "Failed to list emails" });
  }
});

router.post("/emails", async (req, res) => {
  try {
    const { sender, senderEmail, subject, body, department, receivedAt } = req.body;
    const [email] = await db
      .insert(emails)
      .values({
        sender,
        senderEmail,
        subject,
        body,
        department,
        receivedAt: new Date(receivedAt),
        isProcessed: false,
      })
      .returning();
    res.status(201).json({
      ...email,
      receivedAt: email.receivedAt.toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to create email");
    res.status(500).json({ error: "Failed to create email" });
  }
});

router.get("/emails/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [email] = await db.select().from(emails).where(eq(emails.id, id));
    if (!email) return res.status(404).json({ error: "Email not found" });
    res.json({ ...email, receivedAt: email.receivedAt.toISOString() });
  } catch (err) {
    req.log.error({ err }, "Failed to get email");
    res.status(500).json({ error: "Failed to get email" });
  }
});

async function processEmailWithAI(emailRecord: {
  subject: string;
  body: string | null;
  sender: string;
}) {
  const prompt = `You are an enterprise email intelligence system. Analyze the following email and respond with ONLY valid JSON.

Email:
Subject: ${emailRecord.subject}
From: ${emailRecord.sender}
Body: ${emailRecord.body ?? "(no body)"}

Respond with this exact JSON structure (no markdown, no code blocks, just raw JSON):
{
  "category": "one of: Finance, HR, Meeting, Support, Escalation, Approval Request, Follow-up, Task Assignment, Complaint, General Information",
  "urgency": "one of: Low, Medium, High, Critical",
  "sentiment": "one of: Positive, Neutral, Negative",
  "summary": "a concise 1-2 sentence summary for executives",
  "actionItems": ["list", "of", "specific", "action", "items", "detected"]
}`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    config: { maxOutputTokens: 8192 },
  });

  const text = response.text ?? "";
  const cleaned = text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
  return JSON.parse(cleaned);
}

router.post("/emails/:id/process", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [email] = await db.select().from(emails).where(eq(emails.id, id));
    if (!email) return res.status(404).json({ error: "Email not found" });

    const analysis = await processEmailWithAI(email);

    const [updated] = await db
      .update(emails)
      .set({
        category: analysis.category,
        urgency: analysis.urgency,
        sentiment: analysis.sentiment,
        summary: analysis.summary,
        actionItems: analysis.actionItems,
        isProcessed: true,
      })
      .where(eq(emails.id, id))
      .returning();

    res.json({ ...updated, receivedAt: updated.receivedAt.toISOString() });
  } catch (err) {
    req.log.error({ err }, "Failed to process email");
    res.status(500).json({ error: "Failed to process email" });
  }
});

router.post("/emails/:id/draft-reply", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [email] = await db.select().from(emails).where(eq(emails.id, id));
    if (!email) return res.status(404).json({ error: "Email not found" });

    const prompt = `You are a senior executive assistant at an enterprise company. Draft a professional, concise reply to the following email. The reply should:
- Be appropriate for enterprise communications
- Address any action items or questions raised
- Be polished but not overly formal
- Be 3-5 sentences unless the email requires more detail
- Do NOT include subject line or any headers — only the body text of the reply

Original email:
Subject: ${email.subject}
From: ${email.sender} <${email.senderEmail}>
Body: ${email.body ?? "(no body)"}
${email.summary ? `\nAI Summary: ${email.summary}` : ""}
${email.actionItems?.length ? `\nAction Items Detected: ${email.actionItems.join(", ")}` : ""}

Write only the reply body text:`;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: { maxOutputTokens: 1024 },
    });

    res.json({ draft: response.text?.trim() ?? "" });
  } catch (err) {
    req.log.error({ err }, "Failed to generate draft reply");
    res.status(500).json({ error: "Failed to generate draft reply" });
  }
});

router.post("/emails/batch-process", async (req, res) => {
  try {
    const { ids } = req.body as { ids: number[] };
    let processed = 0;
    let failed = 0;

    for (const id of ids) {
      try {
        const [email] = await db.select().from(emails).where(eq(emails.id, id));
        if (!email) { failed++; continue; }

        const analysis = await processEmailWithAI(email);
        await db
          .update(emails)
          .set({
            category: analysis.category,
            urgency: analysis.urgency,
            sentiment: analysis.sentiment,
            summary: analysis.summary,
            actionItems: analysis.actionItems,
            isProcessed: true,
          })
          .where(eq(emails.id, id));
        processed++;
      } catch (e) {
        logger.warn({ err: e, id }, "Failed to process email in batch");
        failed++;
      }
    }

    res.json({ processed, failed });
  } catch (err) {
    req.log.error({ err }, "Batch process failed");
    res.status(500).json({ error: "Batch process failed" });
  }
});

export default router;
