import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";
import nodemailer from "nodemailer";

const ZAFEW = "https://zafew.com/v1";
const AUTO_MARKUP = 1.16;   // prix automatique = prix normal x 1,16 (frais Zafew)
const LINK_HOURS = 48;      // durée de vie du lien de téléchargement
const MAX_DOWNLOADS = 3;    // nombre max de téléchargements par lien

// CATALOGUE : id du beat -> titre + prix de base en HTG (prix du paiement manuel).
// L'id doit être identique à celui utilisé sur le site ET au nom du fichier ZIP
// envoyé dans le stockage privé.
const BEATS = {
  "beat-001": { title: "Nom du beat 1", priceHTG: 2700 },
  // "beat-002": { title: "Nom du beat 2", priceHTG: 2000 },
};

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const zafewHeaders = (extra = {}) => ({
  Authorization: `Bearer ${process.env.ZAFEW_SECRET_KEY}`,
  "Content-Type": "application/json",
  ...extra,
});

export default async (req) => {
  const path = new URL(req.url).pathname.replace(/^\/api\/?/, "");
  if (req.method === "POST" && path === "create-payment") return createPayment(req);
  if (req.method === "POST" && path === "webhook") return webhook(req);
  if (req.method === "GET" && path === "download") return download(req);
  return json({ error: "not_found" }, 404);
};

export const config = { path: "/api/*" };

// 1) Le client clique « Paiement automatique » : on crée le paiement chez Zafew.
async function createPayment(req) {
  let body;
  try { body = await req.json(); } catch { return json({ error: "bad_request" }, 400); }

  const beat = BEATS[body.beatId];
  const email = String(body.email || "").trim().toLowerCase();
  if (!beat) return json({ error: "beat_inconnu" }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "email_invalide" }, 400);

  // Le prix vient TOUJOURS du serveur, jamais du navigateur.
  const amount = Math.round(beat.priceHTG * AUTO_MARKUP).toFixed(2);
  const referenceId = `fb-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
  const siteUrl = process.env.SITE_URL;

  const r = await fetch(`${ZAFEW}/pay-create`, {
    method: "POST",
    headers: zafewHeaders({ "Idempotency-Key": referenceId }),
    body: JSON.stringify({
      amount,
      referenceId,
      returnUrl: `${siteUrl}/merci.html`,
      cancelUrl: siteUrl,
    }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.payment_url) return json({ error: data.code || "paiement_indisponible" }, 502);

  await getStore({ name: "orders", consistency: "strong" }).setJSON(referenceId, {
    beatId: body.beatId,
    email,
    amount,
    transactionId: data.transaction_id,
    token: null,
    delivered: false,
    createdAt: Date.now(),
  });

  return json({ payment_url: data.payment_url });
}

// 2) Zafew nous prévient que le paiement a réussi : on envoie le lien par email.
async function webhook(req) {
  const raw = await req.text();
  const signature = req.headers.get("x-zafew-signature") || "";
  const expected = crypto
    .createHmac("sha256", process.env.ZAFEW_WEBHOOK_SECRET || "")
    .update(raw)
    .digest("hex");
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return new Response("signature invalide", { status: 400 });
  }

  const event = JSON.parse(raw);
  if (event.event !== "payment.succeeded") return new Response("ok", { status: 200 });

  const ref = event.data?.reference_id;
  const orders = getStore({ name: "orders", consistency: "strong" });
  const order = ref ? await orders.get(ref, { type: "json" }) : null;
  if (!order) return new Response("commande inconnue", { status: 200 });
  if (order.delivered) return new Response("déjà livré", { status: 200 });

  // Double vérification auprès de Zafew (ne jamais se fier au seul webhook).
  const v = await fetch(`${ZAFEW}/payments/${event.data.transaction_id}`, {
    headers: zafewHeaders(),
  });
  const pay = await v.json().catch(() => ({}));
  if (!v.ok || pay.status !== "succeeded" || Number(pay.amount) !== Number(order.amount)) {
    return new Response("vérification échouée", { status: 500 }); // Zafew réessaiera
  }

  // Lien de téléchargement (créé une seule fois, même si le webhook est rejoué).
  if (!order.token) {
    const token = crypto.randomBytes(24).toString("hex");
    await getStore({ name: "downloads", consistency: "strong" }).setJSON(token, {
      beatId: order.beatId,
      expires: Date.now() + LINK_HOURS * 3600 * 1000,
      uses: 0,
    });
    order.token = token;
    await orders.setJSON(ref, order);
  }

  const beat = BEATS[order.beatId];
  const link = `${process.env.SITE_URL}/api/download?token=${order.token}`;
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
  });
  await transporter.sendMail({
    from: `Flankybeat <${process.env.GMAIL_USER}>`,
    to: order.email,
    subject: `Ton beat « ${beat?.title || order.beatId} » est prêt`,
    text:
      `Merci pour ton achat !\n\n` +
      `Télécharge ton beat ici : ${link}\n\n` +
      `Ce lien est valable ${LINK_HOURS} heures et ${MAX_DOWNLOADS} téléchargements maximum. ` +
      `Garde bien les fichiers après le téléchargement.\n\n` +
      `Flankybeat`,
  });

  order.delivered = true;
  await orders.setJSON(ref, order);
  return new Response("ok", { status: 200 });
}

// 3) Le client clique le lien reçu par email : on lui donne le fichier privé.
async function download(req) {
  const token = new URL(req.url).searchParams.get("token") || "";
  if (!/^[a-f0-9]{48}$/.test(token)) return new Response("Lien invalide", { status: 404 });

  const dl = getStore({ name: "downloads", consistency: "strong" });
  const rec = await dl.get(token, { type: "json" });
  if (!rec) return new Response("Lien invalide", { status: 404 });
  if (Date.now() > rec.expires) return new Response("Lien expiré", { status: 410 });
  if (rec.uses >= MAX_DOWNLOADS) return new Response("Limite de téléchargements atteinte", { status: 410 });

  const file = await getStore("beats").get(rec.beatId, { type: "stream" });
  if (!file) return new Response("Fichier introuvable", { status: 404 });

  rec.uses += 1;
  await dl.setJSON(token, rec);

  return new Response(file, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${rec.beatId}.zip"`,
      "Cache-Control": "no-store",
    },
  });
}
