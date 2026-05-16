import { Router } from "express";
import { db, emails } from "@workspace/db";
import { eq } from "drizzle-orm";
import type { Request } from "express";

const router = Router();

async function fetchWithToken(url: string, accessToken: string) {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    const err = await res.text();
    throw Object.assign(new Error(err), { statusCode: res.status });
  }
  return res.json();
}

function getAccessToken(req: Request): string | null {
  const sessionUser = (req.session as any)?.user;
  if (sessionUser?.accessToken) return sessionUser.accessToken;
  return null;
}

async function getClientCredentialsToken(): Promise<string> {
  const tenantId = process.env.TENANT_ID || process.env.AZURE_TENANT_ID;
  const clientId = process.env.CLIENT_ID || process.env.AZURE_CLIENT_ID;
  const clientSecret = process.env.CLIENT_SECRET || process.env.AZURE_CLIENT_SECRET;

  const res = await fetch(
    `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId!,
        client_secret: clientSecret!,
        grant_type: "client_credentials",
        scope: "https://graph.microsoft.com/.default",
      }),
    },
  );
  const data = (await res.json()) as { access_token: string };
  return data.access_token;
}

router.post("/outlook/sync", async (req, res) => {
  try {
    const { userEmail, limit = 50 } = req.body as { userEmail?: string; limit?: number };

    let accessToken = getAccessToken(req);
    let useUserEndpoint = false;

    if (accessToken) {
      useUserEndpoint = true;
    } else {
      if (!userEmail) {
        return res.status(400).json({ error: "userEmail is required when not signed in via OAuth" });
      }
      accessToken = await getClientCredentialsToken();
    }

    const cap = Math.min(limit, 100);
    const baseUrl = useUserEndpoint
      ? "https://graph.microsoft.com/v1.0/me/messages"
      : `https://graph.microsoft.com/v1.0/users/${userEmail}/messages`;

    const fields = "id,subject,from,receivedDateTime,body,importance,isRead";

    const unreadUrl = `${baseUrl}?$select=${fields}&$filter=isRead eq false&$top=${cap}&$orderby=receivedDateTime desc`;
    const unreadData = await fetchWithToken(unreadUrl, accessToken) as { value: any[] };
    let messages: any[] = unreadData.value ?? [];

    if (messages.length < cap) {
      const remaining = cap - messages.length;
      const readUrl = `${baseUrl}?$select=${fields}&$filter=isRead eq true&$top=${remaining}&$orderby=receivedDateTime desc`;
      const readData = await fetchWithToken(readUrl, accessToken) as { value: any[] };
      messages = messages.concat(readData.value ?? []);
    }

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
    if (err?.statusCode === 403 || err?.code === "Authorization_RequestDenied") {
      return res.status(403).json({
        error: "Permission denied. Ensure the Azure app has Mail.Read permission with admin consent.",
        details: message,
      });
    }
    res.status(500).json({ error: message });
  }
});

router.get("/outlook/status", async (req, res) => {
  const sessionUser = (req.session as any)?.user;
  const configured =
    !!(process.env.TENANT_ID || process.env.AZURE_TENANT_ID) &&
    !!(process.env.CLIENT_ID || process.env.AZURE_CLIENT_ID) &&
    !!(process.env.CLIENT_SECRET || process.env.AZURE_CLIENT_SECRET);
  res.json({
    configured,
    loggedIn: !!sessionUser,
    userEmail: sessionUser?.email ?? null,
  });
});

export default router;
