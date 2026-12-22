import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { Logo } from "@/components/site/primitives";
import { DashboardTablet } from "@/components/site/dashboard-mockup";
import { OrderingNote } from "@/components/site/ordering-note";
import { useHideChatOffer } from "@/hooks/use-hide-chat-offer";

/** Split-screen frame shared by the login and signup pages: form on the left, product preview on the right. */
export function AuthLayout({ title, subtitle, orderingNext, children }: { title: string; subtitle: string; /** Post-auth target holding the picked plan, when there is one. */ orderingNext?: string | undefined; children: ReactNode }) {
  useHideChatOffer();
  return (
    <div className="blue-theme auth-page grid min-h-dvh bg-background lg:grid-cols-[minmax(26rem,2fr)_3fr]">
      <main className="auth-form flex flex-col px-5 py-8 sm:px-8">
        <div className="pt-2 lg:hidden"><Logo /></div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-8">
          <h1 className="text-center font-display text-[1.75rem] leading-tight font-bold text-balance">{title}</h1>
          <p className="mt-2 text-center text-sm text-balance text-muted-foreground">{subtitle}</p>
          {orderingNext && <OrderingNote next={orderingNext} />}
          {children}
        </div>
        <p className="text-center text-xs text-muted-foreground">© {new Date().getFullYear()} Bullish4ex</p>
      </main>

      <aside className="auth-aside relative hidden p-3 pl-0 lg:block">
        <div className="relative h-full overflow-hidden rounded-3xl bg-gold">
          <div className="p-10 xl:p-14">
            <Logo tone="light" />
            <p className="auth-slogan mt-10 max-w-xl font-display text-4xl leading-[1.1] font-bold tracking-tight text-balance text-white xl:text-5xl">{["Clear rules.", "Real progress.", "All in one dashboard."].map((line) => <span key={line} className="block">{line} </span>)}</p>
          </div>
          <div aria-hidden className="pointer-events-none absolute top-[19rem] left-10 select-none xl:top-[21rem] xl:left-14"><DashboardTablet /></div>
        </div>
      </aside>
    </div>
  );
}

const fieldCls =
  "auth-control w-full rounded-xl border border-white/10 bg-white/[0.03] py-3 pl-10 text-sm text-foreground placeholder:text-muted-foreground transition focus:border-primary focus:ring-2 focus:ring-primary/25 focus:outline-none";

/** Labelled input with a leading icon; `type="password"` gets a show/hide button. */
export function AuthField({ id, label, icon, type = "text", aside, ...rest }: InputHTMLAttributes<HTMLInputElement> & { id: string; label: string; icon: ReactNode; aside?: ReactNode }) {
  const [show, setShow] = useState(false);
  const secret = type === "password";
  return (
    <div>
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="text-[13px] font-medium">{label}</label>
        {aside}
      </div>
      <div className="relative mt-1.5">
        <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-muted-foreground [&_svg]:size-4">{icon}</span>
        <input id={id} required type={secret && show ? "text" : type} className={`${fieldCls} ${secret ? "pr-11" : "pr-4"}`} {...rest} />
        {secret && (
          <button type="button" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow(!show)} className="absolute inset-y-0 right-0 flex items-center px-3.5 text-muted-foreground transition hover:text-foreground">
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>
    </div>
  );
}

export function AuthError({ children, action }: { children: string; action?: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="flex items-center gap-2 rounded-xl border border-loss/30 bg-loss/10 p-3 text-xs text-loss">
      <AlertCircle className="h-4 w-4 shrink-0" /><span>{children}{action && <> {action}</>}</span>
    </p>
  );
}

export function AuthSubmit({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <button type="submit" disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gold py-3 text-sm font-semibold text-primary-foreground shadow-gold transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none disabled:opacity-60">
      {busy && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
      {!busy && <ArrowRight className="h-4 w-4" />}
    </button>
  );
}
