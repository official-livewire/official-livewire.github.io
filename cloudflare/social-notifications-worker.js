/**
 * LIVE WIRE SOCIAL notification Worker — DRAFT ONLY.
 *
 * Deploy as a separate Cloudflare Worker, never into the existing stream-status Worker.
 * Required Worker secrets/variables:
 *   FIREBASE_API_KEY, FIREBASE_PROJECT_ID, ADMIN_EMAIL,
 *   RESEND_API_KEY, FROM_EMAIL, SITE_ORIGIN
 *
 * Do not commit secrets. Do not deploy until Firebase admin identity/rules are reconciled
 * and the sender domain is verified in Resend.
 */
const json = (value, status = 200, origin = "*") => new Response(JSON.stringify(value), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "authorization, content-type",
    "vary": "Origin"
  }
});

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowedOrigin = env.SITE_ORIGIN || "";
    if (request.method === "OPTIONS") {
      if (origin !== allowedOrigin) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: {
        "access-control-allow-origin": allowedOrigin,
        "access-control-allow-methods": "POST, OPTIONS",
        "access-control-allow-headers": "authorization, content-type",
        "access-control-max-age": "86400",
        "vary": "Origin"
      }});
    }
    if (origin !== allowedOrigin) return json({ error: "Origin not allowed." }, 403, allowedOrigin);
    if (request.method !== "POST") return json({ error: "Method not allowed." }, 405, allowedOrigin);

    try {
      const url = new URL(request.url);
      const auth = request.headers.get("Authorization") || "";
      if (!auth.startsWith("Bearer ")) return json({ error: "Sign-in required." }, 401, allowedOrigin);
      const idToken = auth.slice(7);
      const identity = await verifyFirebaseToken(idToken, env);
      const body = await request.json();

      if (url.pathname === "/notify-registration") {
        if (body.uid !== identity.localId || !identity.email) {
          return json({ error: "Account identity mismatch." }, 403, allowedOrigin);
        }
        const member = await readMember(body.uid, idToken, env);
        const email = field(member, "email");
        const name = field(member, "displayName") || "New member";
        const approved = field(member, "approved") === true;
        if (!email || email.toLowerCase() !== identity.email.toLowerCase() || approved) {
          return json({ error: "Registration record could not be verified." }, 403, allowedOrigin);
        }
        await sendEmail(env, {
          to: env.ADMIN_EMAIL,
          subject: "LIVE WIRE SOCIAL — new membership request",
          html: `<p>A new LIVE WIRE SOCIAL account has registered and is awaiting approval.</p><p><strong>Name:</strong> ${escapeHtml(name)}<br><strong>Email:</strong> ${escapeHtml(email)}</p><p>Sign in to the LIVE WIRE SOCIAL admin dashboard to review the request.</p>`
        });
        return json({ ok: true }, 200, allowedOrigin);
      }

      if (url.pathname === "/notify-approved") {
        if (!identity.emailVerified || identity.email.toLowerCase() !== String(env.ADMIN_EMAIL || "").toLowerCase()) {
          return json({ error: "Administrator permission required." }, 403, allowedOrigin);
        }
        if (typeof body.uid !== "string" || !body.uid || body.uid === identity.localId) {
          return json({ error: "Invalid member account." }, 400, allowedOrigin);
        }
        const member = await readMember(body.uid, idToken, env);
        if (field(member, "approved") !== true) {
          return json({ error: "Membership is not approved." }, 409, allowedOrigin);
        }
        const email = field(member, "email");
        const name = field(member, "displayName") || "there";
        if (!email) return json({ error: "Member email is unavailable." }, 422, allowedOrigin);
        await sendEmail(env, {
          to: email,
          subject: "Your LIVE WIRE SOCIAL membership is approved",
          html: `<p>Hello ${escapeHtml(name)},</p><p>Your LIVE WIRE SOCIAL membership has now been approved. You can sign in and join the members' chat.</p><p><a href="${escapeHtml(env.SITE_ORIGIN)}/social.html">Open LIVE WIRE SOCIAL</a></p><p>LIVE WIRE — MUSIC • LIVE • BROADCASTING</p>`
        });
        return json({ ok: true }, 200, allowedOrigin);
      }

      return json({ error: "Unknown endpoint." }, 404, allowedOrigin);
    } catch (error) {
      // Keep provider and token details out of the public response.
      return json({ error: "Notification could not be sent. Check the Worker configuration and logs." }, 500, allowedOrigin);
    }
  }
};

async function verifyFirebaseToken(idToken, env) {
  const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(env.FIREBASE_API_KEY)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ idToken })
  });
  if (!response.ok) throw new Error("Firebase token verification failed.");
  const data = await response.json();
  const user = data.users && data.users[0];
  if (!user || !user.localId || !user.email) throw new Error("Invalid Firebase identity.");
  return { localId: user.localId, email: user.email, emailVerified: user.emailVerified === true };
}

async function readMember(uid, idToken, env) {
  const project = encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const response = await fetch(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/users/${encodeURIComponent(uid)}`, {
    headers: { authorization: `Bearer ${idToken}` }
  });
  if (!response.ok) throw new Error("Could not verify member record.");
  return response.json();
}

function field(document, key) {
  const value = document && document.fields && document.fields[key];
  if (!value) return undefined;
  if (Object.prototype.hasOwnProperty.call(value, "stringValue")) return value.stringValue;
  if (Object.prototype.hasOwnProperty.call(value, "booleanValue")) return value.booleanValue;
  return undefined;
}

async function sendEmail(env, message) {
  if (!env.RESEND_API_KEY || !env.FROM_EMAIL || !env.ADMIN_EMAIL) throw new Error("Email Worker configuration is incomplete.");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: env.FROM_EMAIL, to: [message.to], subject: message.subject, html: message.html })
  });
  if (!response.ok) throw new Error("Resend rejected the email.");
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}
