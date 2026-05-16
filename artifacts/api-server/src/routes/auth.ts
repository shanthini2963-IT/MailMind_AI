import { Router } from "express";
import type { Request, Response } from "express";

const router = Router();

function getClientId() {
  return process.env.CLIENT_ID || process.env.AZURE_CLIENT_ID || "";
}
function getClientSecret() {
  return process.env.CLIENT_SECRET || process.env.AZURE_CLIENT_SECRET || "";
}
function getTenantId() {
  return process.env.TENANT_ID || process.env.AZURE_TENANT_ID || "";
}
function getRedirectUri(req: Request) {
  const envUri = process.env.REDIRECT_URI;
  if (envUri) return envUri;
  const host = req.get("x-forwarded-host") || req.get("host") || "localhost";
  const proto = req.get("x-forwarded-proto") || req.protocol || "https";
  return `${proto}://${host}/api/auth/callback`;
}

router.get("/auth/login", (req: Request, res: Response) => {
  const tenantId = getTenantId();
  const clientId = getClientId();
  const redirectUri = getRedirectUri(req);
  const scopes = [
    "openid",
    "profile",
    "email",
    "offline_access",
    "https://graph.microsoft.com/Mail.Read",
    "https://graph.microsoft.com/User.Read",
  ].join(" ");

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    redirect_uri: redirectUri,
    response_mode: "query",
    scope: scopes,
  });

  res.redirect(
    `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/authorize?${params}`,
  );
});

router.get("/auth/callback", async (req: Request, res: Response) => {
  const { code, error, error_description } = req.query as Record<string, string>;

  if (error) {
    req.log.error({ error, error_description }, "OAuth error");
    return res.redirect(`/?error=${encodeURIComponent(error_description || error)}`);
  }

  if (!code) {
    return res.redirect("/?error=no_code");
  }

  try {
    const tenantId = getTenantId();
    const clientId = getClientId();
    const clientSecret = getClientSecret();
    const redirectUri = getRedirectUri(req);

    const tokenRes = await fetch(
      `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          grant_type: "authorization_code",
          code,
          redirect_uri: redirectUri,
          scope: "openid profile email https://graph.microsoft.com/Mail.Read https://graph.microsoft.com/User.Read",
        }),
      },
    );

    if (!tokenRes.ok) {
      const err = await tokenRes.text();
      req.log.error({ err }, "Token exchange failed");
      return res.redirect("/?error=token_exchange_failed");
    }

    const tokens = (await tokenRes.json()) as {
      access_token: string;
      refresh_token?: string;
      id_token?: string;
    };

    const profileRes = await fetch("https://graph.microsoft.com/v1.0/me", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });

    const profile = (await profileRes.json()) as {
      id: string;
      displayName: string;
      mail?: string;
      userPrincipalName?: string;
    };

    (req.session as any).user = {
      id: profile.id,
      displayName: profile.displayName,
      email: profile.mail || profile.userPrincipalName || "",
      accessToken: tokens.access_token,
    };

    res.redirect("/dashboard");
  } catch (err) {
    req.log.error({ err }, "Auth callback failed");
    res.redirect("/?error=auth_failed");
  }
});

router.get("/auth/me", (req: Request, res: Response) => {
  const user = (req.session as any).user;
  if (!user) return res.status(401).json({ error: "Not authenticated" });
  res.json({
    id: user.id,
    displayName: user.displayName,
    email: user.email,
  });
});

router.post("/auth/logout", (req: Request, res: Response) => {
  req.session.destroy(() => {});
  res.json({ ok: true });
});

export default router;
