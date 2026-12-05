// Deterministic mock database (seeded RNG) so every reload shows the same numbers.
// All names are fictional. Amounts are in USD.
import type {
  Account,
  AccountStatus,
  AccountType,
  AssetClass,
  Customer,
  Database,
  Holding,
  Instrument,
  Portfolio,
  RiskProfile,
  Segment,
  Strategy,
} from './types';

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(20261203);
const between = (min: number, max: number) => min + rand() * (max - min);
const int = (min: number, max: number) => Math.floor(between(min, max + 1));
const pick = <T,>(items: readonly T[]): T => items[Math.floor(rand() * items.length)];
const weighted = <T,>(items: readonly [T, number][]): T => {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [item, w] of items) {
    r -= w;
    if (r <= 0) return item;
  }
  return items[items.length - 1][0];
};
const isoDate = (yearsBackMax: number) => {
  const d = new Date(2026, 11, 3);
  d.setDate(d.getDate() - int(1, Math.round(yearsBackMax * 365)));
  return d.toISOString().slice(0, 10);
};
const pad = (n: number, width = 4) => String(n).padStart(width, '0');

const FIRST = ['Amara', 'Bjorn', 'Chloe', 'Dev', 'Elena', 'Farid', 'Grace', 'Hiro', 'Ines', 'Jonas', 'Kavya', 'Liam', 'Maya', 'Nils', 'Olivia', 'Priya', 'Quinn', 'Rafael', 'Sofia', 'Tariq', 'Uma', 'Viktor', 'Wen', 'Yara', 'Zane'];
const LAST = ['Andersen', 'Bergström', 'Costa', 'Dubois', 'Eriksen', 'Fischer', 'Gupta', 'Haddad', 'Ivanova', 'Jensen', 'Kowalski', 'Lindqvist', 'Moreau', 'Nakamura', 'Okafor', 'Petrov', 'Rossi', 'Schmidt', 'Tanaka', 'Varga'];
const COUNTRIES = ['Sweden', 'Norway', 'Denmark', 'Germany', 'United Kingdom', 'Netherlands', 'Switzerland'];
const RMS = ['Alex Morgan', 'Sam Patel', 'Jordan Lee', 'Robin Berg'];

const SEGMENT_SIZE: Record<Segment, [number, number]> = {
  Retail: [20_000, 150_000],
  Affluent: [150_000, 1_000_000],
  HNW: [1_000_000, 8_000_000],
  UHNW: [8_000_000, 40_000_000],
};

const STRATEGY_MIX: Record<Strategy, Partial<Record<AssetClass, number>>> = {
  Income: { 'Fixed Income': 5, 'Fund / ETF': 2, Equity: 2, Cash: 1 },
  Balanced: { Equity: 4, 'Fixed Income': 3, 'Fund / ETF': 2, Alternatives: 1, Cash: 1 },
  Growth: { Equity: 6, 'Fund / ETF': 2, Alternatives: 1, Cash: 0.5 },
  ESG: { Equity: 4, 'Fund / ETF': 4, 'Fixed Income': 2 },
  'Index Tracker': { 'Fund / ETF': 8, Cash: 0.5 },
};

const BENCHMARK: Record<Strategy, string> = {
  Income: 'Global Agg Bond',
  Balanced: '60/40 Composite',
  Growth: 'MSCI World',
  ESG: 'MSCI World ESG',
  'Index Tracker': 'MSCI ACWI',
};

function buildInstruments(): Instrument[] {
  const equities: [string, string, string][] = [
    ['NWT', 'Northwind Technologies', 'Technology'],
    ['CTS', 'Contoso Systems', 'Technology'],
    ['FBK', 'Fabrikam Semiconductors', 'Technology'],
    ['ADV', 'Adventure Works Health', 'Healthcare'],
    ['LUC', 'Lucerne Pharma', 'Healthcare'],
    ['TLS', 'Tailspin Airlines', 'Industrials'],
    ['MRG', 'Margie Logistics', 'Industrials'],
    ['WWI', 'Wide World Importers', 'Consumer'],
    ['CFE', 'Coho Foods', 'Consumer'],
    ['FTH', 'Fourth Coffee', 'Consumer'],
    ['WGB', 'Woodgrove Bancorp', 'Financials'],
    ['PRS', 'Proseware Insurance', 'Financials'],
    ['LTE', 'Litware Energy', 'Energy'],
    ['BLU', 'Blue Yonder Renewables', 'Energy'],
    ['TRY', 'Trey Utilities', 'Utilities'],
    ['ALP', 'Alpine Ski Real Estate', 'Real Estate'],
  ];
  const bonds: [string, string, string][] = [
    ['UST10', 'US Treasury 10Y', 'Government'],
    ['BUND5', 'German Bund 5Y', 'Government'],
    ['SGB7', 'Swedish Govt 7Y', 'Government'],
    ['WGB28', 'Woodgrove 4.25% 2028', 'Financials'],
    ['NWT31', 'Northwind 3.8% 2031', 'Technology'],
    ['LTE29', 'Litware Green Bond 2029', 'Energy'],
  ];
  const funds: [string, string, string][] = [
    ['GLEQ', 'Global Equity Index Fund', 'Diversified'],
    ['EMEQ', 'Emerging Markets ETF', 'Diversified'],
    ['ESGW', 'World ESG Leaders ETF', 'Diversified'],
    ['CORP', 'Corporate Bond Fund', 'Diversified'],
    ['TECH', 'Technology Sector ETF', 'Technology'],
  ];
  const alts: [string, string, string][] = [
    ['GOLD', 'Physical Gold ETC', 'Commodities'],
    ['PEQ1', 'Private Equity Fund I', 'Private Markets'],
    ['INFR', 'Infrastructure Fund', 'Private Markets'],
  ];
  const cash: [string, string, string][] = [['USDMM', 'USD Money Market', 'Cash']];

  const list: Instrument[] = [];
  const add = (rows: [string, string, string][], assetClass: AssetClass, priceRange: [number, number], vol: number) => {
    for (const [ticker, name, sector] of rows) {
      list.push({
        instrumentId: `INS-${pad(list.length + 1, 3)}`,
        ticker,
        name,
        assetClass,
        sector,
        currency: pick(['USD', 'USD', 'EUR', 'SEK']),
        price: Math.round(between(...priceRange) * 100) / 100,
        dayChangePct: Math.round(between(-vol, vol) * 100) / 100,
      });
    }
  };
  add(equities, 'Equity', [15, 480], 4.5);
  add(bonds, 'Fixed Income', [92, 104], 0.6);
  add(funds, 'Fund / ETF', [40, 220], 2);
  add(alts, 'Alternatives', [60, 180], 1.5);
  add(cash, 'Cash', [1, 1], 0);
  return list;
}

function build(): Database {
  const instruments = buildInstruments();
  const byClass = new Map<AssetClass, Instrument[]>();
  for (const ins of instruments) {
    byClass.set(ins.assetClass, [...(byClass.get(ins.assetClass) ?? []), ins]);
  }

  const customers: Customer[] = [];
  const accounts: Account[] = [];
  const portfolios: Portfolio[] = [];
  const holdings: Holding[] = [];

  for (let c = 1; c <= 60; c++) {
    const segment = weighted<Segment>([['Retail', 40], ['Affluent', 30], ['HNW', 20], ['UHNW', 8]]);
    const riskProfile = weighted<RiskProfile>([['Conservative', 15], ['Moderate', 25], ['Balanced', 30], ['Growth', 20], ['Aggressive', 10]]);
    const customer: Customer = {
      customerId: `CUS-${pad(c)}`,
      name: `${pick(FIRST)} ${pick(LAST)}`,
      segment,
      riskProfile,
      country: pick(COUNTRIES),
      relationshipManager: pick(RMS),
      onboardedDate: isoDate(8),
    };
    customers.push(customer);

    const accountCount = segment === 'Retail' ? int(1, 2) : int(1, 3);
    for (let a = 0; a < accountCount; a++) {
      const status = weighted<AccountStatus>([['Active', 85], ['Dormant', 10], ['Closed', 5]]);
      const accountType = weighted<AccountType>(
        segment === 'UHNW' || segment === 'HNW'
          ? [['Individual', 3], ['Joint', 2], ['Pension', 2], ['Corporate', 2], ['Trust', 2]]
          : [['Individual', 6], ['Joint', 3], ['Pension', 3], ['Corporate', 0.5], ['Trust', 0.2]],
      );
      const account: Account = {
        accountId: `ACC-${pad(accounts.length + 1, 5)}`,
        customerId: customer.customerId,
        accountType,
        currency: pick(['USD', 'USD', 'EUR', 'SEK']),
        status,
        openedDate: isoDate(6),
      };
      accounts.push(account);
      if (status === 'Closed') continue;

      const portfolioCount = int(1, 2);
      for (let p = 0; p < portfolioCount; p++) {
        const strategy = pick<Strategy>(['Income', 'Balanced', 'Growth', 'ESG', 'Index Tracker']);
        const portfolio: Portfolio = {
          portfolioId: `PRT-${pad(portfolios.length + 1, 5)}`,
          accountId: account.accountId,
          name: `${customer.name.split(' ')[1]} ${strategy}`,
          strategy,
          benchmark: BENCHMARK[strategy],
          inceptionDate: account.openedDate,
        };
        portfolios.push(portfolio);

        const portfolioValue = between(...SEGMENT_SIZE[segment]) / accountCount / portfolioCount;
        const mix = Object.entries(STRATEGY_MIX[strategy]) as [AssetClass, number][];
        const positions = int(4, 9);
        const chosen = new Set<string>();
        const weights: number[] = [];
        const picks: Instrument[] = [];
        for (let h = 0; h < positions; h++) {
          const ins = pick(byClass.get(weighted(mix)) ?? instruments);
          if (chosen.has(ins.instrumentId)) continue;
          chosen.add(ins.instrumentId);
          picks.push(ins);
          // Occasionally one position dominates, which feeds the concentration widget.
          weights.push(h === 0 && rand() < 0.08 ? between(4, 7) : between(0.5, 1.5));
        }
        const totalWeight = weights.reduce((s, w) => s + w, 0);
        picks.forEach((ins, idx) => {
          const marketValue = Math.round((portfolioValue * weights[idx]) / totalWeight);
          const quantity = Math.max(1, Math.round(marketValue / ins.price));
          const avgCost = Math.round(ins.price * between(0.7, 1.2) * 100) / 100;
          holdings.push({
            holdingId: `HLD-${pad(holdings.length + 1, 6)}`,
            portfolioId: portfolio.portfolioId,
            instrumentId: ins.instrumentId,
            quantity,
            avgCost,
            marketValue: Math.round(quantity * ins.price),
            unrealizedPnl: Math.round(quantity * (ins.price - avgCost)),
          });
        });
      }
    }
  }

  return { customers, accounts, portfolios, instruments, holdings };
}

export const db: Database = build();

/** Monthly total AUM for the last 12 months, ending at today's real total. */
export function buildAumHistory(currentTotal: number): { label: string; value: number }[] {
  const r = mulberry32(42);
  const points: { label: string; value: number }[] = [];
  let value = currentTotal;
  const months: { label: string; value: number }[] = [];
  for (let m = 0; m < 12; m++) {
    const d = new Date(2026, 11 - m, 1);
    months.push({ label: d.toLocaleString('en-US', { month: 'short', year: '2-digit' }), value: Math.round(value) });
    value = value / (1 + (r() * 0.05 - 0.012));
  }
  points.push(...months.reverse());
  return points;
}
