/** Challenge pickers shared by the landing pricing section and the dashboard buy page. */
import type { ReactNode } from "react";
import { Check, ChevronsDown, Gift, Hourglass, Layers, TrendingUp, Zap } from "lucide-react";
import { computeCheckoutTotal, type Offer, type PricingPlan } from "@/lib/propApi";
import { bogoBadge, bogoFor, comboItems, comboPriceOf } from "@/lib/offers";
import { price, sizeLabel } from "@/lib/portal";
import { isPopularSize, type PlanType } from "@/lib/site-data";
import { cn } from "@/lib/utils";

export type Model = PricingPlan["model"];
export type Program = "standard" | "flex" | "bundle";

export const PLAN_TYPE: Record<Model, PlanType> = { "One Step": "1-Step", "Two Step": "2-Step", Instant: "Instant", Flex: "Flex" };
export const DEFAULT_SIZE = 50000;

const STANDARD_MODELS: { id: Model; icon: ReactNode }[] = [
  { id: "One Step", icon: <TrendingUp className="h-4 w-4" /> },
  { id: "Two Step", icon: <ChevronsDown className="h-4 w-4" /> },
  { id: "Instant", icon: <Zap className="h-4 w-4" /> },
];

/** Which model is being sold: Flex for "Pay After Pass", else the picked standard model (or the first one on sale). */
export function activeModel(plans: PricingPlan[], program: Program, picked: Model): Model {
  if (program === "flex") return "Flex";
  const onSale = STANDARD_MODELS.filter((m) => plans.some((p) => p.model === m.id));
  return onSale.some((m) => m.id === picked) ? picked : (onSale[0]?.id ?? picked);
}

export const plansOf = (plans: PricingPlan[], model: Model) => plans.filter((p) => p.model === model).sort((a, b) => a.size - b.size);

/** The plan of this size, else the default size, else the smallest. */
export const pickSize = (sizes: PricingPlan[], size: number) =>
  sizes.find((p) => p.size === size) ?? sizes.find((p) => p.size === DEFAULT_SIZE) ?? sizes[0];

/** Coupons never apply to the Flex initial price. */
export const discountFor = (p: PricingPlan, percent = 0) => (p.model === "Flex" ? 0 : percent);

export const optionCls = (on: boolean) =>
  cn(
    "rounded-xl border transition focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none",
    on ? "border-primary bg-gold text-primary-foreground shadow-gold" : "border-white/10 bg-background hover:border-white/25",
  );

const Tag = ({ children }: { children: ReactNode }) => (
  <span className="rounded-md bg-emerald-700 px-1.5 text-[10px] leading-5 font-bold whitespace-nowrap text-white">{children}</span>
);

const Radio = ({ on }: { on: boolean }) => (
  <span className={cn("flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-2", on ? "border-white" : "border-white/30")}>
    {on && <span className="h-2 w-2 rounded-full bg-white" />}
  </span>
);

const Unavailable = ({ children }: { children: ReactNode }) => (
  <p className="rounded-xl border border-dashed border-white/15 px-4 py-8 text-center text-sm text-muted-foreground">{children}</p>
);

export function PickerSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-3 text-[15px] font-semibold">{title}</h3>
      {children}
    </section>
  );
}

export function Row({ label, value, cls = "" }: { label: ReactNode; value: ReactNode; cls?: string }) {
  return (
    <div className={cn("flex items-start justify-between gap-4 text-sm", cls)}>
      <span className={cls ? "" : "text-muted-foreground"}>{label}</span>
      <span className="text-right font-medium tabular-nums">{value}</span>
    </div>
  );
}

export function ProgramTabs({ value, onChange, plans, combos }: { value: Program; onChange: (p: Program) => void; plans: PricingPlan[]; combos: Offer[] }) {
  const flexFrom = Math.min(...plans.filter((p) => p.model === "Flex").map((p) => p.price));
  const bundleFrom = Math.min(...combos.map(comboPriceOf));
  const programs: { id: Program; title: string; sub: string; icon: ReactNode; badge?: string }[] = [
    { id: "standard", title: "Standard", sub: "1-Step, 2-Step or Instant", icon: <Layers className="h-5 w-5" /> },
    { id: "flex", title: "Pay After Pass", sub: Number.isFinite(flexFrom) ? `Start for ${price(flexFrom)}, pay the rest if you pass` : "Not available right now", icon: <Hourglass className="h-5 w-5" />, badge: "New" },
    { id: "bundle", title: "Bundle", sub: Number.isFinite(bundleFrom) ? `Multiple accounts from ${price(bundleFrom)}` : "Not available right now", icon: <Gift className="h-5 w-5" />, badge: "Offer" },
  ];
  return (
    <div className="grid gap-2 sm:grid-cols-3 sm:gap-3">
      {programs.map((p) => {
        const on = p.id === value;
        return (
          <button key={p.id} type="button" aria-pressed={on} onClick={() => onChange(p.id)} className={cn(optionCls(on), "flex items-center gap-3 p-4 text-left sm:flex-col sm:items-start")}>
            <span className={cn("shrink-0", !on && "text-primary")}>{p.icon}</span>
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-2 font-display text-[15px] font-semibold">{p.title}{p.badge && <Tag>{p.badge}</Tag>}</span>
              <span className={cn("mt-1 block text-xs leading-snug", on ? "text-white/80" : "text-muted-foreground")}>{p.sub}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function TypeTabs({ value, onChange, plans }: { value: Model; onChange: (m: Model) => void; plans: PricingPlan[] }) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-3">
      {STANDARD_MODELS.filter((m) => plans.some((p) => p.model === m.id)).map((m) => (
        <button key={m.id} type="button" aria-pressed={m.id === value} onClick={() => onChange(m.id)} className={cn(optionCls(m.id === value), "flex items-center justify-center gap-2 px-2 py-3.5 text-sm font-semibold")}>
          {m.icon}{PLAN_TYPE[m.id]}
        </button>
      ))}
    </div>
  );
}

/** Size cards with today's price. `totalOf` is what the trader pays, `fullOf` the undiscounted price. */
export function SizeGrid({ sizes, selected, onSelect, offers, totalOf, fullOf }: {
  sizes: PricingPlan[]; selected: PricingPlan | undefined; onSelect: (size: number) => void; offers: Offer[];
  totalOf: (p: PricingPlan) => number; fullOf: (p: PricingPlan) => number;
}) {
  if (!sizes.length) return <Unavailable>This program is not available right now. Please pick another one.</Unavailable>;
  return (
    <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-3">
      {sizes.map((p) => {
        const on = p.id === selected?.id;
        const now = totalOf(p);
        const full = fullOf(p);
        const offer = bogoFor(offers, p.model, p.size)[0];
        return (
          <button key={p.id} type="button" aria-pressed={on} onClick={() => onSelect(p.size)} className={cn(optionCls(on), "flex items-center gap-3 p-3 text-left sm:p-4")}>
            <span className="hidden sm:block"><Radio on={on} /></span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <span className="font-display text-lg leading-6 font-semibold">{sizeLabel(p.size)}</span>
                {offer ? <Tag>{bogoBadge(offer)}</Tag> : isPopularSize(p.size) && <Tag>Popular</Tag>}
              </span>
              <span className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 text-sm">
                <span className={cn("font-semibold", !on && "text-profit")}>{price(now)}</span>
                {full - now > 1 && <span className={cn("text-xs line-through", on ? "text-white/70" : "text-muted-foreground")}>{price(full)}</span>}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Live combo offers. Shows the one-by-one cost at today's prices when every account is also sold alone. */
export function BundleGrid({ combos, selected, onSelect, plans, discountPercent }: {
  combos: Offer[]; selected: Offer | undefined; onSelect: (id: string) => void; plans: PricingPlan[]; discountPercent: number;
}) {
  if (!combos.length) return <Unavailable>No bundle offer is live right now. Choose Standard or Pay After Pass instead.</Unavailable>;
  const separately = (o: Offer) => {
    const each = comboItems(o).map((i) => plans.find((p) => p.model === i.model && p.size === i.size));
    if (each.some((p) => !p)) return 0;
    return each.reduce((sum, p) => sum + computeCheckoutTotal({ catalogPrice: p!.price, discountPercent: discountFor(p!, discountPercent) }), 0);
  };
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {combos.map((o) => {
        const on = o.id === selected?.id;
        const full = separately(o);
        const cost = comboPriceOf(o);
        return (
          <button key={o.id} type="button" aria-pressed={on} onClick={() => onSelect(o.id)} className={cn(optionCls(on), "p-4 text-left")}>
            <span className="flex items-center gap-3"><Radio on={on} /><span className="font-display font-semibold">{o.name}</span></span>
            <span className="mt-3 block space-y-1.5">
              {comboItems(o).map((i, n) => (
                <span key={n} className="flex items-center gap-2 text-sm"><Check className="h-4 w-4 shrink-0" />{sizeLabel(i.size)} {i.model} account</span>
              ))}
            </span>
            <span className="mt-4 flex flex-wrap items-baseline gap-x-2">
              <span className="font-display text-2xl font-bold">{price(cost)}</span>
              {full > cost && <span className={cn("text-xs", on ? "text-white/80" : "text-muted-foreground")}>{price(full)} if bought separately</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
