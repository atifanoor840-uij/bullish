import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { Lock, Mail } from "lucide-react";
import { propApi } from "@/lib/propApi";
import { redirectAfterAuth, safeNext } from "@/lib/checkoutRedirect";
import { AuthError, AuthField, AuthLayout, AuthSubmit } from "@/components/site/auth-layout";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Trader Portal Login — Bullish4ex Prop Firm" },
      {
        name: "description",
        content: "Sign in to the Bullish4ex trader portal to monitor simulated trading challenge metrics, review evaluation objectives, and track performance payouts.",
      },
      { name: "theme-color", content: "#e6eefb" },
      { property: "og:title", content: "Trader Portal Login — Bullish4ex" },
      {
        property: "og:description",
        content: "Sign in to your Bullish4ex trader portal to manage your simulated trading challenges and track evaluation progress.",
      },
      { property: "og:url", content: "https://www.bullish4ex.site/login" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://www.bullish4ex.site/login" }],
  }),
  component: LoginPage,
});

function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [next, setNext] = useState("/dashboard");

  useEffect(() => {
    const n = safeNext(new URLSearchParams(window.location.search).get("next"));
    setNext(n);
    // Already signed in? Continue straight to the target page.
    propApi.auth.me().then(() => redirectAfterAuth(n)).catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setIsLoading(true);

    try {
      await propApi.auth.signin(email.trim().toLowerCase(), password);
      redirectAfterAuth(next);
    } catch (err: any) {
      console.error("Login failed:", err);
      setErrorMsg(err?.message || "Invalid email or password. Please try again.");
      setIsLoading(false);
    }
  };

  const ordering = /[?&](plan|combo)=/.test(next);

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to manage your accounts and payouts." orderingNext={ordering ? next : undefined}>
      <form onSubmit={handleSubmit} className="mt-7 space-y-4">
        <AuthError>{errorMsg}</AuthError>
        <AuthField id="email" label="Email" icon={<Mail />} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Enter your email" />
        <AuthField
          id="password"
          label="Password"
          icon={<Lock />}
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter your password"
          aside={<Link to="/contact" className="text-xs text-primary hover:underline">Forgot password?</Link>}
        />
        <AuthSubmit busy={isLoading}>{isLoading ? "Signing in…" : ordering ? "Sign in and continue" : "Sign in"}</AuthSubmit>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        New here?{" "}
        <Link to="/signup" search={(next !== "/dashboard" ? { next } : {}) as never} className="font-semibold text-primary hover:underline">Create an account</Link>
      </p>
    </AuthLayout>
  );
}
