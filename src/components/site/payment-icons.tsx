import type { ReactNode } from "react";

/** Simple inline SVG marks for the payment methods we accept (no external requests). */
const Coin = ({ bg, children }: { bg: string; children: ReactNode }) => (
  <svg viewBox="0 0 32 32" className="h-7 w-7 shrink-0" aria-hidden>
    <circle cx="16" cy="16" r="16" fill={bg} />
    {children}
  </svg>
);

const BTC = () => (
  <Coin bg="#F7931A">
    <text x="16" y="22.5" textAnchor="middle" fontSize="18" fontWeight="800" fill="#fff" fontFamily="Arial, sans-serif" transform="rotate(14 16 16)">₿</text>
  </Coin>
);

const USDT = () => (
  <Coin bg="#26A17B">
    <path d="M8.5 9h15v3.6h-5.6v2.2c3.9.2 6.8 1 6.8 1.9s-2.9 1.7-6.8 1.9V25h-3.8v-6.4c-3.9-.2-6.8-1-6.8-1.9s2.9-1.7 6.8-1.9v-2.2H8.5z" fill="#fff" />
    <ellipse cx="16" cy="16.7" rx="6.2" ry="1.1" fill="#26A17B" />
  </Coin>
);

const LTC = () => (
  <Coin bg="#345D9D">
    <path d="M13.2 8h3.4l-1.9 7.3 2.6-1-.6 2.3-2.6 1-1.1 4.2h8.3l-.8 3.2H8.9l1.5-5.8-2 .8.6-2.2 2-.8z" fill="#fff" />
  </Coin>
);

const TRON = () => (
  <Coin bg="#EB0029">
    <path d="M8 9l17 3.2-8 12L8 9zm2.6 1.9l5.6 10.4.5-6.6-6.1-3.8zm7.7 4.2l-.5 6.4 4.8-7.2-4.3.8zm-5.9-3.6l5.5 3.4 3.6-.7-9.1-2.7z" fill="#fff" />
  </Coin>
);

const USDC = () => (
  <Coin bg="#2775CA">
    <circle cx="16" cy="16" r="9.5" fill="none" stroke="#fff" strokeWidth="1.6" />
    <text x="16" y="21" textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff" fontFamily="Arial, sans-serif">$</text>
  </Coin>
);

const Card = ({ children, bg = "#fff" }: { children: ReactNode; bg?: string }) => (
  <svg viewBox="0 0 48 30" className="h-7 w-auto shrink-0" aria-hidden>
    <rect width="48" height="30" rx="5" fill={bg} />
    {children}
  </svg>
);

const ApplePay = () => (
  <Card>
    <path d="M13.3 10.6c.5-.6.8-1.4.7-2.2-.7 0-1.6.5-2.1 1.1-.5.5-.9 1.3-.8 2.1.8.1 1.6-.4 2.2-1zm.7 1.2c-1.2-.1-2.2.7-2.8.7-.6 0-1.4-.6-2.4-.6-1.2 0-2.3.7-3 1.8-1.3 2.2-.3 5.5.9 7.3.6.9 1.3 1.8 2.3 1.8.9 0 1.2-.6 2.3-.6s1.4.6 2.3.6c1 0 1.6-.9 2.2-1.8.7-1 1-2 1-2.1 0 0-1.9-.7-1.9-2.9 0-1.8 1.5-2.7 1.6-2.8-.9-1.3-2.2-1.4-2.5-1.4z" fill="#000" />
    <text x="31" y="20" textAnchor="middle" fontSize="11" fontWeight="600" fill="#000" fontFamily="-apple-system, Arial, sans-serif">Pay</text>
  </Card>
);

const GooglePay = () => (
  <Card>
    <g transform="translate(5 8) scale(0.58)">
      <path d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z" fill="#4285F4" />
      <path d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9h-4v3.1A12 12 0 0 0 12 24z" fill="#34A853" />
      <path d="M5.4 14.4a7.2 7.2 0 0 1 0-4.7V6.6h-4a12 12 0 0 0 0 10.8z" fill="#FBBC05" />
      <path d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.6l4 3.1C6.3 6.9 8.9 4.8 12 4.8z" fill="#EA4335" />
    </g>
    <text x="32" y="20" textAnchor="middle" fontSize="11" fontWeight="600" fill="#5f6368" fontFamily="Arial, sans-serif">Pay</text>
  </Card>
);

const Mastercard = () => (
  <Card>
    <circle cx="19.5" cy="15" r="8" fill="#EB001B" />
    <circle cx="28.5" cy="15" r="8" fill="#F79E1B" />
    <path d="M24 8.4a8 8 0 0 1 0 13.2 8 8 0 0 1 0-13.2z" fill="#FF5F00" />
  </Card>
);

const Visa = () => (
  <Card>
    <text x="24" y="20.5" textAnchor="middle" fontSize="14" fontWeight="900" fontStyle="italic" fill="#1A1F71" fontFamily="Arial, sans-serif" letterSpacing="0.5">VISA</text>
  </Card>
);

export const paymentMethods: { name: string; Icon: () => ReactNode; card?: true }[] = [
  { name: "Bitcoin", Icon: BTC },
  { name: "USDT", Icon: USDT },
  { name: "Litecoin", Icon: LTC },
  { name: "TRON", Icon: TRON },
  { name: "USDC", Icon: USDC },
  { name: "Apple Pay", Icon: ApplePay, card: true },
  { name: "Google Pay", Icon: GooglePay, card: true },
  { name: "Mastercard", Icon: Mastercard, card: true },
  { name: "Visa", Icon: Visa, card: true },
];

/** Row of accepted-payment logos on white chips (used under the pricing CTA). `card={false}` leaves out the card logos. */
export function PaymentIcons({ className = "", card = true }: { className?: string; card?: boolean }) {
  return (
    <div className={`flex flex-wrap items-center justify-center gap-1.5 ${className}`}>
      {paymentMethods.filter((m) => card || !m.card).map(({ name, Icon }) => (
        <span key={name} title={name} className="flex h-8 items-center justify-center rounded-md bg-white px-1.5 shadow-sm [&_svg]:h-6">
          <Icon />
          <span className="sr-only">{name}</span>
        </span>
      ))}
    </div>
  );
}
