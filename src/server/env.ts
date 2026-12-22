/**
 * Server-only environment access. In development vite.config.ts copies
 * .env/.env.local into process.env; in production set them on the host.
 */
/* ---- Hardcoded NOWPayments credentials (paste from NOWPayments dashboard → Settings → API keys / IPN) ---- */
const NOWPAYMENTS_API_KEY = "KVGA4YP-Q4VMENB-K3GQW46-6GG3XWG";
const NOWPAYMENTS_IPN_SECRET = "IpxonvBa429Dke0jeAurSyGznWeqccgd";

/* ---- Brevo SMTP defaults (SMTP_* env vars override). The SMTP key itself must be set as the SMTP_PASS secret. ---- */
const SMTP_HOST = "smtp-relay.brevo.com";
const SMTP_PORT = 587;
const SMTP_USER = "c3f79e001@smtp-brevo.com";
const SMTP_FROM = "Bullish 4ex <support@bullish4ex.site>";

/* ---- Upstash Redis (catalog cache, see cache.ts). UPSTASH_REDIS_REST_* env vars override. Server-only: never import this file in the browser. ---- */
const REDIS_URL = "https://ruling-garfish-205825.upstash.io";
const REDIS_TOKEN = "gQAAAAAAAyQBAAIgcDE2ZmM1MTg1MTE2ODc0M2NiYTI5ZjE3ZjQxYjk2YWEzYQ";

const read = (key: string) => (typeof process !== "undefined" ? process.env[key] : undefined)?.trim() || "";

export const env = {
  get supabaseUrl() {
    return read("SUPABASE_URL") || read("NEXT_PUBLIC_SUPABASE_URL");
  },
  get serviceKey() {
    return read("SUPABASE_SERVICE_ROLE_KEY");
  },
  /** Signs the session cookie. Falls back to a key derived from the service role key. */
  get sessionSecret() {
    return read("SESSION_SECRET") || `session:${read("SUPABASE_SERVICE_ROLE_KEY")}`;
  },
  get appUrl() {
    return read("NEXT_PUBLIC_APP_URL") || read("APP_URL");
  },
  /** Meta Events Manager → Test events code (e.g. TEST12345). Set only while testing: events sent with it don't count. */
  get metaTestEventCode() {
    return read("META_TEST_EVENT_CODE");
  },
  /** Optional: overrides the second Meta pixel's Conversions API token (default in meta.ts). */
  get metaCapiToken2() {
    return read("META_CAPI_TOKEN_2");
  },
  get crmPasscode() {
    return read("CRM_ADMIN_PASSCODE");
  },
  get statisticsBase() {
    return read("STATISTICS_API_BASE_URL") || "https://www.showmytrades.com/api/statistics";
  },
  get paddle() {
    return {
      apiKey: read("PADDLE_API_KEY"),
      webhookSecret: read("PADDLE_WEBHOOK_SECRET"),
      sandbox: (read("PADDLE_ENVIRONMENT") || "sandbox") !== "production",
    };
  },
  get whop() {
    return {
      apiKey: read("WHOP_API_KEY"),
      appId: read("NEXT_PUBLIC_WHOP_APP_ID") || read("WHOP_APP_ID") || "app_7buyTjZWrgIEwl",
      productId: read("WHOP_PRODUCT_ID") || "prod_lZuuCJlAqAwo8",
      companyId: read("WHOP_COMPANY_ID") || read("WHOP_BIZ_ID") || "biz_D8AC4pUxTJ5rvh",
      webhookSecret: read("WHOP_WEBHOOK_SECRET"),
      checkoutUrl: read("WHOP_CHECKOUT_URL"),
      variantId: read("WHOP_VARIANT_ID") || read("WHOP_PLAN_ID") || "plan_EE7OocLy4ExcR",
    };
  },
  /** Bullish Academy card checkout. The secret authenticates its payment-success webhook. */
  get bullish() {
    return { webhookSecret: read("BULLISH_WEBHOOK_SECRET") };
  },
  /** NOWPayments (crypto). Hardcoded keys below are used when the env vars are not set. */
  get nowpayments() {
    return {
      apiKey: read("NOWPAYMENTS_API_KEY") || NOWPAYMENTS_API_KEY,
      ipnSecret: read("NOWPAYMENTS_IPN_SECRET") || NOWPAYMENTS_IPN_SECRET,
    };
  },
  get didit() {
    return {
      apiKey: read("DIDIT_API_KEY"),
      workflowId: read("DIDIT_WORKFLOW_ID"),
      webhookSecret: read("DIDIT_WEBHOOK_SECRET"),
      callbackUrl: read("DIDIT_CALLBACK_URL"),
    };
  },
  get resend() {
    return { apiKey: read("RESEND_API_KEY"), from: read("EMAIL_FROM") || "Bullish 4ex <support@bullish4ex.site>" };
  },
  /** SMTP (Brevo by default). Fallback when Resend is not configured or fails. */
  get smtp() {
    return {
      host: read("SMTP_HOST") || read("HOSTINGER_SMTP_HOST") || SMTP_HOST,
      port: Number(read("SMTP_PORT") || read("HOSTINGER_SMTP_PORT") || SMTP_PORT),
      user: read("SMTP_USER") || read("HOSTINGER_SMTP_USER") || SMTP_USER,
      pass: read("SMTP_PASS") || read("HOSTINGER_SMTP_PASS"),
      from: read("SMTP_FROM") || read("HOSTINGER_EMAIL_FROM") || SMTP_FROM,
    };
  },
  /** Upstash Redis (REST) for the catalog cache, see cache.ts. */
  get redis() {
    return { url: read("UPSTASH_REDIS_REST_URL") || REDIS_URL, token: read("UPSTASH_REDIS_REST_TOKEN") || REDIS_TOKEN };
  },
  get emailConfigured() {
    const s = this.smtp;
    return !!(s.user && s.pass) || !!read("RESEND_API_KEY");
  },
};
