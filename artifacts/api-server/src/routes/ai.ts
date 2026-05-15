import { Router } from "express";
import { db, emails } from "@workspace/db";
import { ai } from "@workspace/integrations-gemini-ai";
import { desc, sql } from "drizzle-orm";

const router = Router();

router.post("/ai/chat", async (req, res) => {
  try {
    const { message, history = [] } = req.body as {
      message: string;
      history?: { role: string; content: string }[];
    };

    // Fetch recent email data for context
    const recentEmails = await db
      .select({
        subject: emails.subject,
        category: emails.category,
        urgency: emails.urgency,
        sentiment: emails.sentiment,
        summary: emails.summary,
        department: emails.department,
      })
      .from(emails)
      .where(sql`${emails.is_processed} = true`)
      .orderBy(desc(emails.receivedAt))
      .limit(20);

    const contextBlock = recentEmails.length > 0
      ? `\n\nHere is recent processed email data for context:\n${JSON.stringify(recentEmails, null, 2)}`
      : "";

    const systemPrompt = `You are MailMind AI, an intelligent email analytics assistant for enterprise teams. You help operations teams, project managers, and executives understand their email communication patterns, identify trends, and surface critical business insights.

You have access to processed email data including categories, urgency levels, sentiment, and summaries. Answer questions clearly and concisely. If asked for specific numbers, use the data provided. If the data is insufficient, say so.${contextBlock}`;

    const chatHistory = history.map((m) => ({
      role: m.role === "assistant" ? "model" : ("user" as "user" | "model"),
      parts: [{ text: m.content }],
    }));

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        { role: "user", parts: [{ text: systemPrompt }] },
        ...chatHistory,
        { role: "user", parts: [{ text: message }] },
      ],
      config: { maxOutputTokens: 8192 },
    });

    res.json({ reply: response.text ?? "I couldn't generate a response. Please try again." });
  } catch (err) {
    req.log.error({ err }, "AI chat failed");
    res.status(500).json({ error: "AI chat failed" });
  }
});

export default router;
