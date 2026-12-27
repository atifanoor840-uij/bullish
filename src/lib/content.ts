/**
 * Text of the program and guide pages. Every rule here must match the rulebook (/rules) and src/server/core.ts.
 * Prices are not written here: the pages show the live CRM prices, so they stay right when a coupon ends.
 */
import type { PlanType } from "./site-data";

export type Section = { h: string; p?: string[]; list?: string[] };
export type ContentLink = { label: string; href: string };
export type ContentPage = {
  path: string;
  label: string;
  title: string;
  description: string;
  h1: string;
  intro: string[];
  sections: Section[];
  cta: ContentLink;
  related: ContentLink[];
  /** Program pages show the live price table of this plan type. */
  plan?: PlanType;
};

const PRICING = { label: "Compare all programs and prices", href: "/pricing" };
const TWO_STEP = { label: "2-Step Challenge", href: "/2-step-challenge" };
const ONE_STEP = { label: "1-Step Challenge", href: "/1-step-challenge" };
const INSTANT = { label: "Instant Account", href: "/instant-account" };
const FLEX = { label: "Pay After Pass", href: "/pay-after-pass" };
const RULES = { label: "Full rulebook", href: "/rules" };
const guide = (slug: string, label: string) => ({ label, href: `/guides/${slug}` });
const DRAWDOWN = guide("static-vs-trailing-drawdown", "Static vs trailing drawdown");
const WINNING_DAYS = guide("winning-days-consistency", "Winning days and consistency rules");
const SIZE = guide("choose-account-size", "How to choose your account size");
const NEWS = guide("news-trading-rules", "News trading rules");
const REWARDS = guide("how-rewards-work", "How rewards work");

const PLATFORMS = "Platforms: MetaTrader 4 and MetaTrader 5";
const DAILY_4 =
  "Maximum daily loss: 4% of your starting balance, resetting at 00:00 UTC. Open losses count";
const STATIC_6 = "Maximum overall loss: 6%, static. The limit does not move as your balance grows";
const NO_OVERNIGHT =
  "Overnight and weekends: close every trade before 00:00 UTC. Weekend holding is available as a paid add-on (+20%)";
const INACTIVITY = "Inactivity: the account closes after 30 consecutive days without a trade";
const PERFORMANCE_RULES: Section = {
  h: "Extra rules at the performance stage",
  p: ["These apply after you pass, so read them before you buy:"],
  list: [
    "Do not open or close trades within 5 minutes before or after high-impact news",
    "The floating loss on any single position must stay within 1% of your starting balance",
    "Hold every trade for at least 3 minutes",
    "Wait at least 10 minutes between opening one trade and the next",
    "5 winning days are needed before each reward request",
  ],
};
const STEP_REWARDS: Section = {
  h: "Rewards and fee refund",
  list: [
    "First request 14 days after you receive your performance account, then every 14 days",
    "Reward share: 70% on the first payout, 80% on the second, 90% on the third, and up to 100% from the fourth",
    "Each 14-day cycle is capped at 6% of your starting balance",
    "Your full fee is refunded with your first successful reward withdrawal",
  ],
};

export const programPages = {
  twoStep: {
    path: "/2-step-challenge",
    label: "2-Step Challenge",
    title: "2-Step Trading Challenge up to $200K, No Time Limit | Bullish4ex",
    description:
      "The Bullish4ex 2-Step simulated challenge: 6% then 5% profit targets, 4% daily drawdown, 6% static maximum drawdown and no time limit. See live prices.",
    h1: "2-Step Challenge: two stages, clear rules, no deadline",
    intro: [
      "The 2-Step is our standard evaluation on a simulated account. You pass two stages, each with its own profit target, under the same risk limits. It suits traders who want a lower entry price than the 1-Step and do not mind proving consistency twice.",
    ],
    plan: "2-Step",
    sections: [
      {
        h: "Challenge rules",
        list: [
          "Stage 1 profit target: 6%",
          "Stage 2 profit target: 5%",
          DAILY_4,
          STATIC_6,
          "Winning days: 3 per stage. A winning day closes at least 0.5% in profit. Reaching the target before completing your winning days fails the account, so plan for steady days",
          "Time limit: none",
          "News trading: allowed during the challenge",
          NO_OVERNIGHT,
          INACTIVITY,
          PLATFORMS,
        ],
      },
      PERFORMANCE_RULES,
      STEP_REWARDS,
      {
        h: "Who should choose the 2-Step",
        p: [
          "Traders starting out, traders testing a strategy at a lower cost, and anyone who prefers a lower target per stage over a single higher one. If you want one stage only, compare the 1-Step. If you want no evaluation at all, compare Instant.",
        ],
      },
    ],
    cta: { label: "Start the 2-Step challenge", href: "/pricing?type=2-step" },
    related: [ONE_STEP, INSTANT, FLEX, WINNING_DAYS, RULES],
  },
  oneStep: {
    path: "/1-step-challenge",
    label: "1-Step Challenge",
    title: "1-Step Trading Challenge: One Stage, 9% Target | Bullish4ex",
    description:
      "The Bullish4ex 1-Step simulated challenge: one stage, 9% profit target, 4% daily drawdown, 6% static maximum drawdown and no time limit. See live prices.",
    h1: "1-Step Challenge: one stage between you and the performance account",
    intro: [
      "The 1-Step removes the second stage. In exchange, the single profit target is higher. It suits traders who already have a tested strategy and would rather prove it once, on a simulated account.",
    ],
    plan: "1-Step",
    sections: [
      {
        h: "Challenge rules",
        list: [
          "Profit target: 9%",
          DAILY_4,
          STATIC_6,
          "Winning days: 3, each closing at least 0.5% in profit. Reaching the target before completing them fails the account",
          "Time limit: none",
          "News trading: allowed during the challenge",
          NO_OVERNIGHT,
          INACTIVITY,
          PLATFORMS,
        ],
      },
      PERFORMANCE_RULES,
      STEP_REWARDS,
      {
        h: "1-Step or 2-Step?",
        p: [
          "The 2-Step asks for 6% then 5% and costs less. The 1-Step asks for 9% once and costs more. If your strategy produces small, steady gains, the 2-Step targets may fit you better. If you want to finish in one stage, choose the 1-Step. Neither has a deadline, so the choice is about your trading style, not speed.",
        ],
      },
    ],
    cta: { label: "Start the 1-Step challenge", href: "/pricing?type=1-step" },
    related: [TWO_STEP, INSTANT, FLEX, SIZE, RULES],
  },
  instant: {
    path: "/instant-account",
    label: "Instant Account",
    title: "Instant Simulated Account, No Evaluation Phase | Bullish4ex",
    description:
      "Skip the evaluation. The Bullish4ex Instant simulated account starts at the performance stage with 3% daily and 6% static maximum drawdown. See live prices.",
    h1: "Instant Account: no evaluation, stricter daily risk",
    intro: [
      "Instant places you directly on a simulated performance account. There is no profit target to pass. In exchange, the daily drawdown limit is tighter, the performance-stage rules apply from day one, and you must complete winning days before requesting a reward.",
    ],
    plan: "Instant",
    sections: [
      {
        h: "Account rules",
        list: [
          "Evaluation phase: none",
          "Maximum daily loss: 3% of your starting balance, resetting at 00:00 UTC. Open losses count",
          STATIC_6,
          "Winning days: 5 before each reward request, each closing at least 0.5% in profit",
          "News: do not open or close trades within 5 minutes before or after high-impact news",
          "Risk per position: the floating loss on any single position must stay within 1% of your starting balance",
          "Trade spacing: at least 10 minutes between opening one trade and the next, and no more than 2 trades layered at once",
          NO_OVERNIGHT,
          INACTIVITY,
          PLATFORMS,
        ],
      },
      {
        h: "Rewards and fees",
        list: [...STEP_REWARDS.list!.slice(0, 3), "Instant fees are not refundable"],
      },
      {
        h: "Who should choose Instant",
        p: [
          "Traders who have already passed evaluations elsewhere, value time over entry price, and can trade inside a 3% daily limit. If 3% feels tight, a challenge program with a 4% daily limit will suit you better and cost less.",
        ],
      },
    ],
    cta: { label: "Get an Instant account", href: "/pricing?type=instant" },
    related: [ONE_STEP, TWO_STEP, FLEX, NEWS, RULES],
  },
  flex: {
    path: "/pay-after-pass",
    label: "Pay After Pass",
    title: "Pay After Pass: Low-Cost Trading Challenge Start | Bullish4ex",
    description:
      "Start the Bullish4ex Pay After Pass simulated challenge for a small fee. Reach the 4% target, then pay the rest to unlock the performance stage. Full amounts per size.",
    h1: "Pay After Pass: a small fee to start, the rest only if you pass",
    intro: [
      "Most challenges ask for the full fee before you have proven anything. Pay After Pass (also called Flex) reverses that. You pay a small starting fee, trade the evaluation on a simulated account, and pay the remaining fee only if you reach the target and choose to move to the performance stage.",
      "If you do not pass, you pay nothing beyond the starting fee.",
    ],
    plan: "Flex",
    sections: [
      {
        h: "The rules",
        list: [
          "Profit target: 4%",
          DAILY_4,
          "Maximum overall loss: 8%, trailing from your highest closed balance and locking at your starting balance once you are 8% in profit",
          "Winning days: none required during the evaluation, 5 at the performance stage before a reward request",
          "Consistency: at the performance stage, no single day may make up more than 20% of your total profit when you request a reward",
          "Overnight and weekend holding: allowed",
          "Time limit: none",
          INACTIVITY,
          PLATFORMS,
        ],
      },
      {
        h: "Rewards and fees",
        list: [
          "First request 14 days after you receive your performance account, then every 14 days",
          "Reward share: 85%",
          "No cap on the amount of each request. The minimum is $100",
          "Pay After Pass fees are not refundable",
        ],
      },
      {
        h: "Who should choose Pay After Pass",
        p: [
          "Traders who want a low cost to test themselves and who understand trailing drawdown. The loss limit rises as you profit, so protecting gains matters more here than in our static programs. If you prefer a fixed limit that never moves, choose the 1-Step or 2-Step.",
        ],
      },
    ],
    cta: { label: "See Pay After Pass accounts", href: "/pricing?type=flex" },
    related: [TWO_STEP, ONE_STEP, DRAWDOWN, WINNING_DAYS, RULES],
  },
} satisfies Record<string, ContentPage>;

export const guides: ContentPage[] = [
  {
    path: "/guides/what-is-a-prop-firm-challenge",
    label: "What is a prop firm challenge?",
    title: "What Is a Prop Firm Challenge? Rules, Costs and Risks",
    description:
      "A plain-English explanation of prop firm evaluations: how challenges work, what drawdown and profit targets mean, what they cost, and the risks before buying.",
    h1: "What is a prop firm challenge?",
    intro: [
      "A prop firm challenge is an evaluation. You pay a fee, receive a simulated trading account of a stated size, and must reach a profit target without breaking risk limits. Pass, and you move to a performance stage where a share of simulated profits may be paid to you as a reward. Fail, and the account closes.",
    ],
    sections: [
      {
        h: "What decides whether a challenge is fair",
        list: [
          "The drawdown rules: how much you may lose in a day and overall, and whether that limit is static or trailing",
          "The target: how much profit is required, and whether winning-day or consistency rules apply",
          "The total cost: the full fee, any amount due after passing, add-on prices, and whether the fee is refunded",
        ],
      },
      {
        h: "Understand what you are buying",
        p: [
          "At many firms, including Bullish4ex, the account is simulated. You are not trading the firm's live capital, and your fee is not a deposit. Rewards are paid under the firm's program rules and are never guaranteed. That model can still be a useful, structured test of discipline, but only if the rules are clear before you pay and the firm follows them.",
        ],
      },
      {
        h: "Five things to check before buying any challenge",
        list: [
          "The exact drawdown calculation",
          "The total cost, including fees due after passing",
          "The reward cycle and any cap",
          "The countries the firm accepts",
          "Whether there is real payout evidence beyond marketing numbers",
        ],
        p: ["If a firm will not state these plainly, that is your answer."],
      },
      {
        h: "Compare programs by their rules",
        p: [
          "Bullish4ex publishes its rules and prices before signup. Choose the program whose rules fit your trading style, not the largest account size.",
        ],
      },
    ],
    cta: PRICING,
    related: [TWO_STEP, ONE_STEP, DRAWDOWN, REWARDS],
  },
  {
    path: "/guides/static-vs-trailing-drawdown",
    label: "Static vs trailing drawdown",
    title: "Static vs Trailing Drawdown Explained, With Examples",
    description:
      "The difference between static and trailing drawdown in prop firm challenges, with worked examples on a $100K account, and which one suits your trading style.",
    h1: "Static vs trailing drawdown, with examples",
    intro: [
      "Drawdown is the loss limit that closes your account. How it is calculated matters as much as the percentage.",
    ],
    sections: [
      {
        h: "Static drawdown",
        p: [
          "Static drawdown is fixed from your starting balance. On a $100K account with a 6% static maximum drawdown, the account fails if it falls to $94,000. Grow the account to $110,000 and the limit stays at $94,000, so your cushion grows with your profit.",
          "The Bullish4ex 1-Step, 2-Step and Instant programs use static drawdown.",
        ],
      },
      {
        h: "Trailing drawdown",
        p: [
          "Trailing drawdown follows your highest closed balance. On a $100K account with an 8% trailing drawdown, you may lose $8,000 from your peak, so the starting limit is $92,000. Grow the account to $105,000 and the limit rises to $97,000. Fall back to $97,000 and the account fails, even though you are only 3% below where you started.",
          "In Bullish4ex Pay After Pass, the trailing limit locks at your starting balance once you are 8% in profit. After that it does not rise any further.",
        ],
      },
      {
        h: "Which is better?",
        p: [
          "Static is more forgiving and suits traders whose balance moves up and down. Trailing suits traders who bank profits steadily and protect them. Neither is a trick if it is stated clearly. Check which one applies before every purchase, including ours.",
        ],
      },
    ],
    cta: PRICING,
    related: [FLEX, TWO_STEP, WINNING_DAYS, SIZE],
  },
  {
    path: "/guides/winning-days-consistency",
    label: "Winning days and consistency rules",
    title: "Winning Days and Consistency Rules in Prop Challenges",
    description:
      "What winning days and consistency rules mean in prop firm challenges, why firms use them, and how they change the way you should trade an evaluation.",
    h1: "Winning days and consistency rules, explained",
    intro: [
      "A winning day is a trading day that closes at or above a stated profit: 0.5% in Bullish4ex programs. Firms require a minimum number of them so that passing reflects repeated discipline, not one lucky trade.",
    ],
    sections: [
      {
        h: "How winning days change your plan",
        p: [
          "In our 1-Step, and in each stage of the 2-Step, you need 3 winning days, and reaching the profit target before completing them fails the account. Spread your target across several days instead of chasing it in one session.",
        ],
      },
      {
        h: "What a consistency rule does",
        p: [
          "A consistency rule limits how much of your total profit may come from a single day. At the Bullish4ex Pay After Pass performance stage, no day may make up more than 20% of your total profit when you request a reward. If one day made most of your profit, you keep trading until your days even out.",
        ],
      },
      {
        h: "Trade these rules deliberately",
        p: [
          "Set a daily profit goal below your target, stop when you reach it, and let winning days build up. Trying to finish in one day works against both rules.",
        ],
      },
    ],
    cta: { label: "See the 2-Step challenge", href: "/2-step-challenge" },
    related: [ONE_STEP, FLEX, REWARDS, PRICING],
  },
  {
    path: "/guides/choose-account-size",
    label: "How to choose your account size",
    title: "How to Choose a Prop Firm Account Size Without Overpaying",
    description:
      "Bigger is not always better. How account size affects drawdown, targets and fees, and how to pick the size that matches your risk per trade.",
    h1: "How to choose your account size",
    intro: [
      "Account size changes three numbers at once: your profit target in dollars, your drawdown in dollars, and your fee.",
    ],
    sections: [
      {
        h: "The percentages stay the same",
        p: [
          "On a $200K 2-Step account, the 6% first-stage target is $12,000 and the 6% maximum drawdown is also $12,000. On a $10K account, both are $600. What changes is the fee, and the trade size you need to make the account move.",
        ],
      },
      {
        h: "Work backwards from your risk",
        p: [
          "If you risk 0.5% per trade and take up to three trades a day, your worst normal day is about 1.5%, inside a 4% daily limit on any size.",
          "If your strategy needs 2% risk per trade, two losing trades reach a 4% daily limit, and the second one breaks a 3% Instant limit. Performance and Instant accounts also limit each open position to a 1% floating loss, so that strategy would have to change there anyway. In that case the rules matter more than the account size.",
        ],
      },
      {
        h: "Start smaller than your ambition",
        p: [
          "A $10K or $25K challenge tests the same discipline as a $200K one for a fraction of the fee. On 1-Step, 2-Step and Instant, the scaling plan adds 25% of the original size after every 4 successful payouts with no rule violations. Buy the size your strategy can survive, not the one that looks best in a screenshot.",
        ],
      },
    ],
    cta: PRICING,
    related: [TWO_STEP, INSTANT, DRAWDOWN, WINNING_DAYS],
  },
  {
    path: "/guides/news-trading-rules",
    label: "News trading rules",
    title: "News Trading in Prop Firm Challenges: The 5-Minute Rule",
    description:
      "Why prop firms restrict trading around major news, how the 5-minute window works at Bullish4ex, and how to plan your trading day around releases.",
    h1: "News trading rules: what the 5-minute window means",
    intro: [
      "Major releases, such as central bank decisions and employment data, can move prices sharply in seconds. Spreads widen, orders slip, and an account can breach its daily limit before a stop loss fills at the expected price. Restrictions keep an evaluation about discipline rather than a bet on one release.",
    ],
    sections: [
      {
        h: "How it works at Bullish4ex",
        list: [
          "1-Step, 2-Step and Pay After Pass evaluations: news trading is allowed",
          "Performance stage: do not open or close trades within 5 minutes before or after high-impact news",
          "Instant accounts: the same 5-minute window applies from day one",
        ],
        p: [
          "The window is about opening and closing trades. Check the rulebook for your program if you plan to hold a position through a release.",
        ],
      },
      {
        h: "Plan your day around releases",
        p: [
          "Know the day's major releases before you trade, finish or protect positions ahead of the window, and never let one release decide your evaluation. Remember that a stop loss or take profit filled inside the window also closes a trade.",
        ],
      },
    ],
    cta: { label: "Read the full rulebook", href: "/rules" },
    related: [INSTANT, TWO_STEP, SIZE, PRICING],
  },
  {
    path: "/guides/how-rewards-work",
    label: "How rewards work",
    title: "How Prop Firm Rewards Work: Cycles, Caps and Eligibility",
    description:
      "Reward cycles, payout caps, winning-day requirements and fee refunds explained, so you know when and how a simulated reward can be requested.",
    h1: "How rewards work: cycles, caps and eligibility",
    intro: [
      "Passing a challenge is not the same as being paid. At the performance stage, rewards follow a cycle and each request is checked against the rules.",
    ],
    sections: [
      {
        h: "When you can request a reward",
        list: [
          "At least 14 days since you received your performance account, then every 14 days",
          "5 winning days, each closing at least 0.5% in profit",
          "Identity verification (KYC) approved and the trader agreement signed",
          "No rule violations and all positions closed",
          "On Pay After Pass, no single day above 20% of your total profit",
        ],
      },
      {
        h: "How much you can request",
        list: [
          "1-Step, 2-Step and Instant: up to 6% of your starting balance per 14-day cycle, with a minimum of 1% of your starting balance or $100, whichever is higher",
          "Pay After Pass: no cap, with a minimum of $100",
        ],
      },
      {
        h: "Your share",
        list: [
          "1-Step, 2-Step and Instant: 70% on the first payout, 80% on the second, 90% on the third, and up to 100% from the fourth",
          "Pay After Pass: 85%",
        ],
      },
      {
        h: "Fee refunds",
        p: [
          "On 1-Step and 2-Step accounts, your evaluation fee is refunded with your first successful reward withdrawal. Instant and Pay After Pass fees are not refundable.",
        ],
      },
      {
        h: "Rewards are never guaranteed",
        p: [
          "Rewards are simulated performance rewards paid under program rules, subject to rule compliance and identity verification. Judge any firm by whether its rules are clear and whether it follows them.",
        ],
      },
    ],
    cta: PRICING,
    related: [ONE_STEP, FLEX, WINNING_DAYS, { label: "Payout certificates", href: "/payouts" }],
  },
];

export const guideBySlug = (slug: string) => guides.find((g) => g.path === `/guides/${slug}`);
