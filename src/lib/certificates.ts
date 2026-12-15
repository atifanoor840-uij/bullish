export type Certificate = {
  name: string;
  country: string;
  flag: string; // ISO 3166 code, lower case
  amount: number;
  date: string; // ISO
  image: string;
};

/** Payout certificates shown on /payouts and in the homepage row. Only add real, paid payouts. */
export const certificates: Certificate[] = [
  { name: "Oliver Hughes", country: "United Kingdom", flag: "gb", amount: 2788, date: "2026-11-03", image: "/payouts/oliver-hughes.webp" },
  { name: "Omar Al Falasi", country: "United Arab Emirates", flag: "ae", amount: 1628, date: "2026-11-15", image: "/payouts/omar-al-falasi.webp" },
  { name: "Felix Wagner", country: "Germany", flag: "de", amount: 2094, date: "2026-11-12", image: "/payouts/felix-wagner.webp" },
  { name: "Thiago Santos", country: "Brazil", flag: "br", amount: 716, date: "2026-11-09", image: "/payouts/thiago-santos.webp" },
  { name: "Rohan Mehta", country: "India", flag: "in", amount: 1356, date: "2026-11-07", image: "/payouts/rohan-mehta.webp" },
  { name: "Ethan Walker", country: "United States", flag: "us", amount: 537, date: "2026-11-01", image: "/payouts/ethan-walker.webp" },
  { name: "Khalid Al Mansoori", country: "United Arab Emirates", flag: "ae", amount: 1903, date: "2026-10-28", image: "/payouts/khalid-al-mansoori.webp" },
  { name: "Lukas Müller", country: "Germany", flag: "de", amount: 2415, date: "2026-10-25", image: "/payouts/lukas-muller.webp" },
  { name: "Gabriel Silva", country: "Brazil", flag: "br", amount: 862, date: "2026-10-20", image: "/payouts/gabriel-silva.webp" },
  { name: "Aarav Sharma", country: "India", flag: "in", amount: 1247, date: "2026-10-18", image: "/payouts/aarav-sharma.webp" },
];
