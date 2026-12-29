/**
 * The one HTML template behind every customer email, in the website's light blue theme.
 * Tables and inline styles only: Outlook and Gmail ignore most other CSS.
 */
import { env } from "./env";

export type EmailOptions = {
  /** Primary button under the message. */
  cta?: { label: string; url: string };
  /** Label/value rows shown in a summary box (e.g. order details). */
  details?: [string, string][];
  /** Short line under the button, in place of the plain link. May contain HTML. */
  ctaNote?: string;
  /** Extra table rows (HTML) between the button and the footer. */
  after?: string;
  /** Colour of the strip on top of the card. */
  tone?: "info" | "success" | "warning" | "error";
};

export const FONT = "Archivo,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
export const C = { page: "#e6eefb", card: "#ffffff", box: "#f2f6ff", line: "#d3dff3", ink: "#0a1633", text: "#4a5878", navy: "#0b1b3f", brand: "#0057ff" };
const STRIP = { info: C.brand, success: "#047857", warning: "#b45309", error: "#d0213f" };

/** Inbox preview: the first line of the message, without tags. */
const preview = (message: string) => message.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 140);

/** `title`, `message` and `details` may contain HTML; new lines in `message` become line breaks. */
export function emailHtml(title: string, message: string, opts: EmailOptions = {}) {
  const site = (env.appUrl || "https://www.bullish4ex.site").replace(/\/$/, "");
  const siteLabel = site.replace(/^https?:\/\/(www\.)?/, "");
  const table = `role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"`;

  const details = opts.details?.length
    ? `<tr><td style="padding:8px 36px 12px">
        <table ${table} bgcolor="${C.box}" style="background:${C.box};border-radius:16px">
          ${opts.details
            .map(([k, v], i) => {
              const cell = `padding:14px 18px;${i ? `border-top:1px solid ${C.line};` : ""}`;
              return `<tr><td style="${cell}color:${C.text};font:14px/1.4 ${FONT}">${k}</td>
              <td align="right" style="${cell}color:${C.ink};font:600 14px/1.4 ${FONT}">${v}</td></tr>`;
            })
            .join("")}
        </table></td></tr>`
    : "";

  // With a note the button is full width, so the offer reads as one clear step.
  const wide = !!opts.ctaNote;
  const cta = opts.cta
    ? `<tr><td style="padding:18px 36px 6px">
        <table role="presentation"${wide ? ` width="100%"` : ""} cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="${wide ? C.brand : C.navy}" style="background:${wide ? C.brand : C.navy};border-radius:999px">
          <a href="${opts.cta.url}" style="display:${wide ? "block" : "inline-block"};padding:15px 30px;color:#ffffff;text-decoration:none;font:600 15px/1 ${FONT};border-radius:999px">${opts.cta.label}</a>
        </td></tr></table>
      </td></tr>
      ${opts.ctaNote
        ? `<tr><td align="center" style="padding:10px 36px 0;color:${C.text};font:13px/1.6 ${FONT}">${opts.ctaNote}</td></tr>`
        : `<tr><td style="padding:12px 36px 0;color:${C.text};font:12px/1.6 ${FONT}">If the button doesn't work, open this link:<br><a href="${opts.cta.url}" style="color:${C.brand};word-break:break-all">${opts.cta.url}</a></td></tr>`}`
    : "";

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"><title>${title}</title></head>
<body bgcolor="${C.page}" style="margin:0;padding:0;background:${C.page}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${preview(message)}</div>
<table ${table} bgcolor="${C.page}" style="background:${C.page}">
  <tr><td align="center" style="padding:36px 14px">
    <table ${table} style="max-width:580px">
      <tr><td align="center" style="padding:0 0 24px">
        <a href="${site}" style="text-decoration:none;color:${C.ink};font:800 21px/1 ${FONT};letter-spacing:.02em"><img src="${site}/email-logo-light.png" width="20" height="30" alt="" style="vertical-align:middle;border:0;margin-right:9px">BULLISH<span style="color:${C.brand}">4</span>EX</a>
      </td></tr>
      <tr><td bgcolor="${C.card}" style="background:${C.card};border-radius:24px;overflow:hidden">
        <table ${table}>
          <tr><td bgcolor="${STRIP[opts.tone ?? "info"]}" style="height:5px;background:${STRIP[opts.tone ?? "info"]};border-radius:24px 24px 0 0;line-height:5px;font-size:0">&nbsp;</td></tr>
          <tr><td style="padding:34px 36px 10px;color:${C.ink};font:800 27px/1.15 ${FONT};letter-spacing:-.025em">${title}</td></tr>
          <tr><td style="padding:4px 36px 14px;color:${C.text};font:15px/1.65 ${FONT}">${message.replace(/\n/g, "<br>\n")}</td></tr>
          ${details}
          ${cta}
          ${opts.after ?? ""}
          <tr><td style="padding:30px 36px 0"><div style="border-top:1px solid ${C.line};line-height:1px;font-size:0">&nbsp;</div></td></tr>
          <tr><td style="padding:14px 36px 32px;color:${C.text};font:13px/1.6 ${FONT}">Need help? Just reply to this email or contact <a href="mailto:support@bullish4ex.site" style="color:${C.brand};text-decoration:none">support@bullish4ex.site</a>.</td></tr>
        </table>
      </td></tr>
      <tr><td align="center" style="padding:22px 8px 0;color:${C.text};font:12px/1.6 ${FONT}">© ${new Date().getFullYear()} Bullish 4ex · <a href="${site}" style="color:${C.text}">${siteLabel}</a></td></tr>
    </table>
  </td></tr>
</table></body></html>`;
}
