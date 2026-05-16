import { Router } from "express";
import { db, reports, emails } from "@workspace/db";
import { desc, eq } from "drizzle-orm";
import ExcelJS from "exceljs";

const router = Router();

router.get("/reports", async (req, res) => {
  try {
    const rows = await db.select().from(reports).orderBy(desc(reports.createdAt));
    res.json(
      rows.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
        downloadUrl: "/api/emails/export.xlsx",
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
        downloadUrl: "/api/emails/export.xlsx",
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

router.get("/emails/export.xlsx", async (req, res) => {
  try {
    const rows = await db
      .select()
      .from(emails)
      .where(eq(emails.isProcessed, true))
      .orderBy(desc(emails.receivedAt));

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "MailMind AI";
    workbook.created = new Date();

    const sheet = workbook.addWorksheet("Email Intelligence Report");

    sheet.columns = [
      { header: "Sender", key: "sender", width: 28 },
      { header: "Sender Email", key: "senderEmail", width: 32 },
      { header: "Subject", key: "subject", width: 45 },
      { header: "Category", key: "category", width: 20 },
      { header: "Urgency", key: "urgency", width: 14 },
      { header: "Sentiment", key: "sentiment", width: 14 },
      { header: "AI Summary", key: "summary", width: 60 },
      { header: "Action Items", key: "actionItems", width: 50 },
      { header: "Department", key: "department", width: 18 },
      { header: "Received Date", key: "receivedAt", width: 22 },
    ];

    const headerRow = sheet.getRow(1);
    headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
    headerRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A5F" } };
    headerRow.alignment = { vertical: "middle", horizontal: "center" };
    headerRow.height = 20;

    const urgencyColors: Record<string, string> = {
      Critical: "FFEF4444",
      High: "FFD97706",
      Medium: "FF3B82F6",
      Low: "FF6B7280",
    };

    for (const email of rows) {
      const row = sheet.addRow({
        sender: email.sender,
        senderEmail: email.senderEmail,
        subject: email.subject,
        category: email.category ?? "",
        urgency: email.urgency ?? "",
        sentiment: email.sentiment ?? "",
        summary: email.summary ?? "",
        actionItems: Array.isArray(email.actionItems) ? email.actionItems.join("; ") : "",
        department: email.department ?? "",
        receivedAt: email.receivedAt.toLocaleString(),
      });

      row.alignment = { wrapText: true, vertical: "top" };

      if (email.urgency && urgencyColors[email.urgency]) {
        const urgencyCell = row.getCell("urgency");
        urgencyCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: urgencyColors[email.urgency] } };
        urgencyCell.font = { color: { argb: "FFFFFFFF" }, bold: true };
        urgencyCell.alignment = { horizontal: "center" };
      }

      const sentimentColors: Record<string, string> = {
        Positive: "FF22C55E",
        Negative: "FFEF4444",
        Neutral: "FF6B7280",
      };
      if (email.sentiment && sentimentColors[email.sentiment]) {
        const sentCell = row.getCell("sentiment");
        sentCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: sentimentColors[email.sentiment] + "33" } };
        sentCell.alignment = { horizontal: "center" };
      }
    }

    sheet.eachRow((row, rowNumber) => {
      if (rowNumber > 1 && rowNumber % 2 === 0) {
        row.eachCell({ includeEmpty: true }, (cell) => {
          if (!cell.fill || (cell.fill as any).fgColor?.argb === "FF000000") {
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
          }
        });
      }
    });

    sheet.autoFilter = { from: "A1", to: "J1" };

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="mailmind-email-intelligence-${new Date().toISOString().split("T")[0]}.xlsx"`);
    res.setHeader("Cache-Control", "no-cache");

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    req.log.error({ err }, "Failed to export emails to Excel");
    res.status(500).json({ error: "Failed to export" });
  }
});

export default router;
