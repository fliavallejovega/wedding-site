/**
 * Quick Resend smoke test. Run: npm run email:test
 * Requires RESEND_API_KEY in .env.local
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Resend } from "resend";

function loadEnvLocal() {
  const path = resolve(process.cwd(), ".env.local");
  const raw = readFileSync(path, "utf8");
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = value;
  }
}

loadEnvLocal();

const apiKey = process.env.RESEND_API_KEY;
if (!apiKey || apiKey === "re_xxxxxxxxx") {
  console.error(
    "Configura RESEND_API_KEY en .env.local (reemplaza re_xxxxxxxxx con tu API key real)."
  );
  process.exit(1);
}

const resend = new Resend(apiKey);
const to = process.argv[2] ?? "fliavallejovega@gmail.com";

const { data, error } = await resend.emails.send({
  from: process.env.RESEND_FROM_EMAIL ?? "onboarding@resend.dev",
  to,
  subject: "Hello World",
  html: "<p>Congrats on sending your <strong>first email</strong>!</p>",
});

if (error) {
  console.error("Error:", error.message);
  process.exit(1);
}

console.log("Email enviado:", data?.id);
