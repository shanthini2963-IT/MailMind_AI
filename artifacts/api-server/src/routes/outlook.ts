import { Router } from "express";
import { ClientSecretCredential } from "@azure/identity";
import { Client } from "@microsoft/microsoft-graph-client";
import { TokenCredentialAuthenticationProvider } from "@microsoft/microsoft-graph-client/authProviders/azureTokenCredentials/index.js";
import { db, emails } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

function getGraphClient() {
  const tenantId = process.env.AZURE_TENANT_ID;
  const clientId = process.env.AZURE_CLIENT_ID;
  const clientSecret = process.env.AZURE_CLIENT_SECRET;

  if (!tenantId || !clientId || !clientSecret) {
    throw new Error("Missing Azure credentials: AZURE_TENANT_ID, AZURE_CLIENT_ID, AZURE_CLIENT_SECRET");
  }

  const credential = new ClientSecretCredential(tenantId, clientId, clientSecret);
  const authProvider = new TokenCredentialAuthenticationProvider(credential, {
    scopes: ["https://graph.microsoft.com/.default"],
  });

  return Client.initWithMiddleware({ authProvider });
}

router.post("/outlook/sync", async (req, res) => {
  try {
    const { userEmail, limit = 50 } = req.body as { userEmail?: string; limit?: number };

    if (!userEmail) {
      return res.status(400).json({ error: "userEmail is required" });
    }

    const client = getGraphClient();

    const response = await client
      .api(`/users/${userEmail}/messages`)
      .select("id,subject,from,receivedDateTime,body,toRecipients,importance")
      .top(Math.min(limit, 100))
      .orderby("receivedDateTime desc")
      .get();

    const messages: any[] = response.value ?? [];

    let imported = 0;
    let skipped = 0;

    for (const msg of messages) {
      const outlookId: string = msg.id;
      const senderName: string = msg.from?.emailAddress?.name ?? "Unknown";
      const senderEmail: string = msg.from?.emailAddress?.address ?? "";
      const subject: string = msg.subject ?? "(no subject)";
      const bodyContent: string = msg.body?.content ?? "";
      const bodyText = bodyContent.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
      const receivedAt = new Date(msg.receivedDateTime);

      const existing = await db
        .select({ id: emails.id })
        .from(emails)
        .where(eq(emails.outlookId, outlookId))
        .limit(1);

      if (existing.length > 0) {
        skipped++;
        continue;
      }

      await db.insert(emails).values({
        outlookId,
        sender: senderName,
        senderEmail,
        subject,
        body: bodyText.slice(0, 8000),
        receivedAt,
        isProcessed: false,
        department: null,
        category: null,
        urgency: null,
        sentiment: null,
        summary: null,
        actionItems: null,
      });

      imported++;
    }

    res.json({ imported, skipped, total: messages.length });
  } catch (err: any) {
    req.log.error({ err }, "Outlook sync failed");
    const message = err?.message ?? "Outlook sync failed";
    if (message.includes("Missing Azure")) {
      return res.status(500).json({ error: message });
    }
    if (err?.statusCode === 403 || err?.code === "Authorization_RequestDenied") {
      return res.status(403).json({
        error: "Permission denied. Ensure the Azure app has Mail.Read application permission granted by an admin.",
        details: message,
      });
    }
    res.status(500).json({ error: message });
  }
});

router.get("/outlook/status", async (_req, res) => {
  const configured =
    !!process.env.AZURE_TENANT_ID &&
    !!process.env.AZURE_CLIENT_ID &&
    !!process.env.AZURE_CLIENT_SECRET;
  res.json({ configured });
});

export default router;
