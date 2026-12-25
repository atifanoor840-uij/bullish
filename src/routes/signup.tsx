import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { Lock, Mail, User } from "lucide-react";
import { propApi } from "@/lib/propApi";
import { trackPixel } from "@/lib/metaPixel";
import { redirectAfterAuth, safeNext as toSafeNext } from "@/lib/checkoutRedirect";
import { CountrySelect } from "@/components/site/country-select";
import { AuthError, AuthField, AuthLayout, AuthSubmit } from "@/components/site/auth-layout";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Register Trader Account — Bullish4ex Prop Firm Evaluation" },
      {
        name: "description",
        content: "Create your Bullish4ex account and start your simulated trading challenge. Build your trading skills with virtual funds.",
      },
      { name: "theme-color", content: "#e6eefb" },
      { property: "og:title", content: "Create Your Trader Account — Bullish4ex Evaluation" },
      {
        property: "og:description",
        content: "Join Bullish4ex today. Complete your trading evaluation on simulated accounts for educational purposes.",
      },
      { property: "og:url", content: "https://www.bullish4ex.site/signup" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://www.bullish4ex.site/signup" }],
  }),
  component: SignupPage,
});

const DEFAULT_COUNTRY = "United States";

function SignupPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [country, setCountry] = useState(DEFAULT_COUNTRY);
  const [agreed, setAgreed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [refCode, setRefCode] = useState<string | undefined>();
  const [collabCode, setCollabCode] = useState<string | undefined>();
  const [next, setNext] = useState("/dashboard");

  useEffect(() => {
    trackPixel("PageView");
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      // Only allow internal dashboard paths (e.g. the plan picked on the pricing page)
      const safeNext = toSafeNext(params.get("next"));
      setNext(safeNext);
      // Already signed in? Skip signup and continue straight to the target page.
      propApi.auth.me().then(() => redirectAfterAuth(safeNext)).catch(() => {});
      const ref = params.get("ref");
      const collab = params.get("collab");
      // Preselect the visitor's own country, unless they already picked one.
      propApi.public.geo().then(({ country: code }) => {
        const name = /^[A-Z]{2}$/.test(code) && new Intl.DisplayNames(["en"], { type: "region", fallback: "none" }).of(code);
        if (name) setCountry((prev) => (prev === DEFAULT_COUNTRY ? name : prev));
      }).catch(() => {});
      if (ref) setRefCode(ref);
      if (collab) setCollabCode(collab);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreed) return;
    setErrorMsg("");
    setIsLoading(true);

    try {
      const signupPayload: {
        name: string;
        email: string;
        password: string;
        country?: string;
        referralCode?: string;
        collaboratorCode?: string;
      } = {
        name: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        country,
      };
      if (refCode) signupPayload.referralCode = refCode;
      if (collabCode) signupPayload.collaboratorCode = collabCode;

      await propApi.auth.signup(signupPayload);

      // Meta Pixel: Track successful registration and lead
      trackPixel("CompleteRegistration", {
        content_name: "Trader Signup",
        status: "success",
        currency: "USD",
        value: 0,
      });
      trackPixel("Lead", {
        content_name: "New Trader Lead",
        currency: "USD",
      });

      // Auto login right after signup and open the target page
      try {
        await propApi.auth.signin(email.trim().toLowerCase(), password);
        redirectAfterAuth(next);
      } catch {
        window.location.href = `/login?next=${encodeURIComponent(next)}`;
      }
    } catch (err: any) {
      console.error("Signup failed:", err);
      setErrorMsg(err?.message || "Failed to create account. Please check your details.");
      setIsLoading(false);
    }
  };

  const ordering = /[?&](plan|combo)=/.test(next);

  return (
    <AuthLayout title="Create your account" subtitle="It takes less than a minute." orderingNext={ordering ? next : undefined}>
      <form onSubmit={handleSubmit} className="mt-7 space-y-4">
        <AuthError action={/already exists/i.test(errorMsg) && <Link to="/login" search={(next !== "/dashboard" ? { next } : {}) as never} className="font-semibold underline">Sign in instead</Link>}>{errorMsg}</AuthError>
        <AuthField id="name" label="Full name" icon={<User />} autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Enter your full name" />
        <AuthField id="email" label="Email" icon={<Mail />} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Enter your email" />
        <div>
          <p className="mb-1.5 text-[13px] font-medium">Country</p>
          <CountrySelect value={country} onChange={setCountry} />
        </div>
        <AuthField id="password" label="Password" icon={<Lock />} type="password" autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" />
        <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-muted-foreground">
          <input type="checkbox" required checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--primary)]" />
          <span>I agree to the <a href="/rules" target="_blank" rel="noreferrer" className="text-primary hover:underline">Terms and Risk Disclosure</a> and understand that trading is simulated.</span>
        </label>
        <AuthSubmit busy={isLoading}>{isLoading ? "Creating account…" : ordering ? "Create account and continue" : "Create account"}</AuthSubmit>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link to="/login" search={(next !== "/dashboard" ? { next } : {}) as never} className="font-semibold text-primary hover:underline">Sign in</Link>
      </p>
    </AuthLayout>
  );
}
