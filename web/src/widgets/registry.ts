// Widget catalog. Each definition is the front-end twin of a backend endpoint pair:
//   load()    -> GET /api/widgets/{id}/data
//   details() -> GET /api/widgets/{id}/details?category=…
// When the Spring Boot API exists, only src/api/widgetApi.ts changes; these definitions move server side.
import { buildAumHistory, db } from '../data/mockData';
import type { Account, Customer, Holding, Instrument, Portfolio } from '../data/types';
import type { ColumnSpec, DetailSet, Entity, Row, WidgetDefinition } from './types';

// ---------- indexes and derived values ----------
const customerById = new Map(db.customers.map((c) => [c.customerId, c]));
const accountById = new Map(db.accounts.map((a) => [a.accountId, a]));
const portfolioById = new Map(db.portfolios.map((p) => [p.portfolioId, p]));
const instrumentById = new Map(db.instruments.map((i) => [i.instrumentId, i]));

const sumBy = <T,>(items: T[], key: (t: T) => string, val: (t: T) => number) => {
  const m = new Map<string, number>();
  for (const t of items) m.set(key(t), (m.get(key(t)) ?? 0) + val(t));
  return m;
};

const portfolioValue = sumBy(db.holdings, (h) => h.portfolioId, (h) => h.marketValue);
const portfolioPositions = sumBy(db.holdings, (h) => h.portfolioId, () => 1);
const accountAum = sumBy(db.portfolios, (p) => p.accountId, (p) => portfolioValue.get(p.portfolioId) ?? 0);
const customerAum = sumBy(db.accounts, (a) => a.customerId, (a) => accountAum.get(a.accountId) ?? 0);
const customerAccounts = sumBy(db.accounts, (a) => a.customerId, () => 1);
const instrumentValue = sumBy(db.holdings, (h) => h.instrumentId, (h) => h.marketValue);
const instrumentHolders = sumBy(db.holdings, (h) => h.instrumentId, () => 1);

const customerOfAccount = (accountId: string) => customerById.get(accountById.get(accountId)?.customerId ?? '');
const customerOfPortfolio = (portfolioId: string) => customerOfAccount(portfolioById.get(portfolioId)?.accountId ?? '');
const totalAum = db.holdings.reduce((s, h) => s + h.marketValue, 0);

/** Converts a Map into chart items, keeping a fixed category order so colors follow the category. */
const toItems = (m: Map<string, number>, order?: readonly string[]) => {
  const labels = order ?? [...m.keys()].sort((a, b) => (m.get(b) ?? 0) - (m.get(a) ?? 0));
  return labels.filter((l) => m.has(l)).map((label) => ({ label, value: Math.round(m.get(label) ?? 0) }));
};

const SEGMENTS = ['Retail', 'Affluent', 'HNW', 'UHNW'] as const;
const RISK = ['Conservative', 'Moderate', 'Balanced', 'Growth', 'Aggressive'] as const;
const ACCOUNT_TYPES = ['Individual', 'Joint', 'Pension', 'Corporate', 'Trust'] as const;
const ASSET_CLASSES = ['Equity', 'Fixed Income', 'Fund / ETF', 'Alternatives', 'Cash'] as const;
const STRATEGIES = ['Income', 'Balanced', 'Growth', 'ESG', 'Index Tracker'] as const;

// ---------- detail row builders, one per table ----------
const customerCols: ColumnSpec[] = [
  { key: 'customerId', header: 'Customer ID' },
  { key: 'name', header: 'Name' },
  { key: 'segment', header: 'Segment' },
  { key: 'riskProfile', header: 'Risk profile' },
  { key: 'country', header: 'Country' },
  { key: 'relationshipManager', header: 'Relationship manager' },
  { key: 'accounts', header: 'Accounts', format: 'number' },
  { key: 'aum', header: 'AUM', format: 'currency' },
];
const customerRow = (c: Customer): Row => ({
  ...c,
  accounts: customerAccounts.get(c.customerId) ?? 0,
  aum: Math.round(customerAum.get(c.customerId) ?? 0),
});

const accountCols: ColumnSpec[] = [
  { key: 'accountId', header: 'Account ID' },
  { key: 'customer', header: 'Customer' },
  { key: 'accountType', header: 'Type' },
  { key: 'currency', header: 'Currency' },
  { key: 'status', header: 'Status' },
  { key: 'openedDate', header: 'Opened' },
  { key: 'aum', header: 'AUM', format: 'currency' },
];
const accountRow = (a: Account): Row => ({
  ...a,
  customer: customerById.get(a.customerId)?.name ?? a.customerId,
  aum: Math.round(accountAum.get(a.accountId) ?? 0),
});

const portfolioCols: ColumnSpec[] = [
  { key: 'portfolioId', header: 'Portfolio ID' },
  { key: 'name', header: 'Name' },
  { key: 'customer', header: 'Customer' },
  { key: 'strategy', header: 'Strategy' },
  { key: 'benchmark', header: 'Benchmark' },
  { key: 'positions', header: 'Positions', format: 'number' },
  { key: 'marketValue', header: 'Market value', format: 'currency' },
];
const portfolioRow = (p: Portfolio): Row => ({
  ...p,
  customer: customerOfPortfolio(p.portfolioId)?.name ?? '',
  positions: portfolioPositions.get(p.portfolioId) ?? 0,
  marketValue: Math.round(portfolioValue.get(p.portfolioId) ?? 0),
});

const holdingCols: ColumnSpec[] = [
  { key: 'holdingId', header: 'Holding ID' },
  { key: 'portfolio', header: 'Portfolio' },
  { key: 'customer', header: 'Customer' },
  { key: 'ticker', header: 'Ticker' },
  { key: 'instrument', header: 'Instrument' },
  { key: 'assetClass', header: 'Asset class' },
  { key: 'quantity', header: 'Quantity', format: 'number' },
  { key: 'marketValue', header: 'Market value', format: 'currency' },
  { key: 'unrealizedPnl', header: 'Unrealized P&L', format: 'signedCurrency' },
];
const holdingRow = (h: Holding): Row => {
  const ins = instrumentById.get(h.instrumentId);
  return {
    holdingId: h.holdingId,
    portfolio: portfolioById.get(h.portfolioId)?.name ?? h.portfolioId,
    customer: customerOfPortfolio(h.portfolioId)?.name ?? '',
    ticker: ins?.ticker ?? '',
    instrument: ins?.name ?? '',
    assetClass: ins?.assetClass ?? '',
    quantity: h.quantity,
    marketValue: h.marketValue,
    unrealizedPnl: h.unrealizedPnl,
  };
};

const instrumentCols: ColumnSpec[] = [
  { key: 'ticker', header: 'Ticker' },
  { key: 'name', header: 'Name' },
  { key: 'assetClass', header: 'Asset class' },
  { key: 'sector', header: 'Sector' },
  { key: 'currency', header: 'Currency' },
  { key: 'price', header: 'Price', format: 'number' },
  { key: 'dayChangePct', header: 'Day change', format: 'signedPercent' },
  { key: 'holders', header: 'Positions held', format: 'number' },
  { key: 'exposure', header: 'Total exposure', format: 'currency' },
];
const instrumentRow = (i: Instrument): Row => ({
  ...i,
  holders: instrumentHolders.get(i.instrumentId) ?? 0,
  exposure: Math.round(instrumentValue.get(i.instrumentId) ?? 0),
});

const byDesc = (key: string) => (a: Row, b: Row) => Number(b[key]) - Number(a[key]);
const detail = (title: string, columns: ColumnSpec[], rows: Row[], category?: string): DetailSet => ({
  title: category ? `${title} · ${category}` : title,
  columns,
  rows,
});

// Concentration rule: a portfolio is flagged when one position is more than 50% of its value.
const CONCENTRATION_LIMIT = 0.5;
const concentrated = db.portfolios.filter((p) => {
  const value = portfolioValue.get(p.portfolioId) ?? 0;
  if (!value) return false;
  return db.holdings.some((h) => h.portfolioId === p.portfolioId && h.marketValue / value > CONCENTRATION_LIMIT);
});

// ---------- the catalog ----------
const KPI = { w: 3, h: 4, minW: 2, minH: 3 };
const CHART = { w: 4, h: 8, minW: 3, minH: 6 };
const WIDE = { w: 6, h: 8, minW: 4, minH: 6 };

export const widgetDefinitions: WidgetDefinition[] = [
  // Customer
  {
    id: 'customer-count',
    title: 'Total customers',
    description: 'Number of customers, with how many are high or ultra-high net worth.',
    entity: 'Customer',
    visual: 'kpi',
    size: KPI,
    load: () => ({
      kind: 'kpi',
      value: db.customers.length,
      format: 'number',
      caption: `${db.customers.filter((c) => c.segment === 'HNW' || c.segment === 'UHNW').length} HNW / UHNW`,
    }),
    details: () =>
      detail('All customers', customerCols, db.customers.map(customerRow).sort(byDesc('aum'))),
  },
  {
    id: 'customers-by-segment',
    title: 'Customers by segment',
    description: 'Share of customers in each wealth segment.',
    entity: 'Customer',
    visual: 'donut',
    size: CHART,
    load: () => ({
      kind: 'category',
      format: 'number',
      items: toItems(sumBy(db.customers, (c) => c.segment, () => 1), SEGMENTS),
    }),
    details: (cat) =>
      detail(
        'Customers',
        customerCols,
        db.customers.filter((c) => !cat || c.segment === cat).map(customerRow).sort(byDesc('aum')),
        cat,
      ),
  },
  {
    id: 'customers-by-risk',
    title: 'Customers by risk profile',
    description: 'How many customers sit in each risk profile, from conservative to aggressive.',
    entity: 'Customer',
    visual: 'bar',
    size: CHART,
    load: () => ({
      kind: 'category',
      format: 'number',
      items: toItems(sumBy(db.customers, (c) => c.riskProfile, () => 1), RISK),
    }),
    details: (cat) =>
      detail(
        'Customers',
        customerCols,
        db.customers.filter((c) => !cat || c.riskProfile === cat).map(customerRow).sort(byDesc('aum')),
        cat,
      ),
  },
  {
    id: 'top-customers',
    title: 'Top 10 customers by AUM',
    description: 'Largest customers by assets under management across all their accounts.',
    entity: 'Customer',
    visual: 'table',
    size: WIDE,
    load: () => ({
      kind: 'table',
      columns: [
        { key: 'name', header: 'Customer' },
        { key: 'segment', header: 'Segment' },
        { key: 'accounts', header: 'Accounts', format: 'number' },
        { key: 'aum', header: 'AUM', format: 'currency' },
      ],
      rows: db.customers.map(customerRow).sort(byDesc('aum')).slice(0, 10),
    }),
    details: () => detail('Customers by AUM', customerCols, db.customers.map(customerRow).sort(byDesc('aum'))),
  },

  // Account
  {
    id: 'active-accounts',
    title: 'Active accounts',
    description: 'Accounts currently active, with dormant and closed counts.',
    entity: 'Account',
    visual: 'kpi',
    size: KPI,
    load: () => {
      const count = (s: string) => db.accounts.filter((a) => a.status === s).length;
      return {
        kind: 'kpi',
        value: count('Active'),
        format: 'number',
        caption: `${count('Dormant')} dormant · ${count('Closed')} closed`,
      };
    },
    details: () => detail('All accounts', accountCols, db.accounts.map(accountRow).sort(byDesc('aum'))),
  },
  {
    id: 'accounts-by-type',
    title: 'Accounts by type',
    description: 'Number of accounts of each type.',
    entity: 'Account',
    visual: 'bar',
    size: CHART,
    load: () => ({
      kind: 'category',
      format: 'number',
      items: toItems(sumBy(db.accounts, (a) => a.accountType, () => 1), ACCOUNT_TYPES),
    }),
    details: (cat) =>
      detail(
        'Accounts',
        accountCols,
        db.accounts.filter((a) => !cat || a.accountType === cat).map(accountRow).sort(byDesc('aum')),
        cat,
      ),
  },
  {
    id: 'aum-by-account-type',
    title: 'AUM by account type',
    description: 'How assets under management split across account types.',
    entity: 'Account',
    visual: 'donut',
    size: CHART,
    load: () => ({
      kind: 'category',
      format: 'currency',
      items: toItems(sumBy(db.accounts, (a) => a.accountType, (a) => accountAum.get(a.accountId) ?? 0), ACCOUNT_TYPES),
    }),
    details: (cat) =>
      detail(
        'Accounts',
        accountCols,
        db.accounts.filter((a) => !cat || a.accountType === cat).map(accountRow).sort(byDesc('aum')),
        cat,
      ),
  },
  {
    id: 'recent-accounts',
    title: 'Recently opened accounts',
    description: 'The 10 most recently opened accounts.',
    entity: 'Account',
    visual: 'table',
    size: WIDE,
    load: () => ({
      kind: 'table',
      columns: [
        { key: 'accountId', header: 'Account' },
        { key: 'customer', header: 'Customer' },
        { key: 'accountType', header: 'Type' },
        { key: 'status', header: 'Status' },
        { key: 'openedDate', header: 'Opened' },
      ],
      rows: db.accounts
        .map(accountRow)
        .sort((a, b) => String(b.openedDate).localeCompare(String(a.openedDate)))
        .slice(0, 10),
    }),
    details: () =>
      detail(
        'Accounts by opening date',
        accountCols,
        db.accounts.map(accountRow).sort((a, b) => String(b.openedDate).localeCompare(String(a.openedDate))),
      ),
  },

  // Portfolio
  {
    id: 'total-aum',
    title: 'Total AUM',
    description: 'Total market value of all holdings across every portfolio.',
    entity: 'Portfolio',
    visual: 'kpi',
    size: KPI,
    load: () => ({
      kind: 'kpi',
      value: totalAum,
      format: 'currency',
      caption: `${db.portfolios.length} portfolios`,
    }),
    details: () => detail('Portfolios by value', portfolioCols, db.portfolios.map(portfolioRow).sort(byDesc('marketValue'))),
  },
  {
    id: 'aum-trend',
    title: 'AUM trend, last 12 months',
    description: 'Total assets under management at each month end.',
    entity: 'Portfolio',
    visual: 'line',
    size: WIDE,
    load: () => ({ kind: 'series', format: 'currency', points: buildAumHistory(totalAum) }),
    details: () => detail('Portfolios by value', portfolioCols, db.portfolios.map(portfolioRow).sort(byDesc('marketValue'))),
  },
  {
    id: 'aum-by-strategy',
    title: 'AUM by strategy',
    description: 'Portfolio market value grouped by investment strategy.',
    entity: 'Portfolio',
    visual: 'bar',
    size: CHART,
    load: () => ({
      kind: 'category',
      format: 'currency',
      items: toItems(sumBy(db.portfolios, (p) => p.strategy, (p) => portfolioValue.get(p.portfolioId) ?? 0), STRATEGIES),
    }),
    details: (cat) =>
      detail(
        'Portfolios',
        portfolioCols,
        db.portfolios.filter((p) => !cat || p.strategy === cat).map(portfolioRow).sort(byDesc('marketValue')),
        cat,
      ),
  },

  // Holdings
  {
    id: 'unrealized-pnl',
    title: 'Unrealized P&L',
    description: 'Gain or loss on all open positions versus their average cost.',
    entity: 'Holdings',
    visual: 'kpi',
    size: KPI,
    load: () => {
      const pnl = db.holdings.reduce((s, h) => s + h.unrealizedPnl, 0);
      const cost = db.holdings.reduce((s, h) => s + h.quantity * h.avgCost, 0);
      return {
        kind: 'kpi',
        value: pnl,
        format: 'signedCurrency',
        caption: `${pnl >= 0 ? '+' : '−'}${Math.abs((pnl / cost) * 100).toFixed(1)}% on cost`,
        status: pnl >= 0 ? 'good' : 'critical',
        statusLabel: pnl >= 0 ? 'Gain' : 'Loss',
      };
    },
    details: () => detail('Holdings by P&L', holdingCols, db.holdings.map(holdingRow).sort(byDesc('unrealizedPnl'))),
  },
  {
    id: 'concentration-risk',
    title: 'Concentration alerts',
    description: `Portfolios where a single position is more than ${CONCENTRATION_LIMIT * 100}% of the portfolio.`,
    entity: 'Holdings',
    visual: 'kpi',
    size: KPI,
    load: () => {
      const n = concentrated.length;
      // Color rule: 0 = good, 1–10 = warning, more than 10 = critical.
      const status = n === 0 ? 'good' : n <= 10 ? 'warning' : 'critical';
      return {
        kind: 'kpi',
        value: n,
        format: 'number',
        caption: `portfolios over ${CONCENTRATION_LIMIT * 100}% in one position`,
        status,
        statusLabel: status === 'good' ? 'Within limits' : status === 'warning' ? 'Review' : 'Action needed',
      };
    },
    details: () =>
      detail('Concentrated portfolios', portfolioCols, concentrated.map(portfolioRow).sort(byDesc('marketValue'))),
  },
  {
    id: 'asset-allocation',
    title: 'Asset allocation',
    description: 'Market value of all holdings by asset class.',
    entity: 'Holdings',
    visual: 'donut',
    size: CHART,
    load: () => ({
      kind: 'category',
      format: 'currency',
      items: toItems(
        sumBy(db.holdings, (h) => instrumentById.get(h.instrumentId)?.assetClass ?? 'Other', (h) => h.marketValue),
        ASSET_CLASSES,
      ),
    }),
    details: (cat) =>
      detail(
        'Holdings',
        holdingCols,
        db.holdings
          .filter((h) => !cat || instrumentById.get(h.instrumentId)?.assetClass === cat)
          .map(holdingRow)
          .sort(byDesc('marketValue')),
        cat,
      ),
  },
  {
    id: 'top-holdings',
    title: 'Top 10 holdings',
    description: 'Instruments with the largest total market value across all portfolios.',
    entity: 'Holdings',
    visual: 'table',
    size: WIDE,
    load: () => ({
      kind: 'table',
      columns: [
        { key: 'ticker', header: 'Ticker' },
        { key: 'name', header: 'Instrument' },
        { key: 'holders', header: 'Positions', format: 'number' },
        { key: 'exposure', header: 'Market value', format: 'currency' },
      ],
      rows: db.instruments.map(instrumentRow).sort(byDesc('exposure')).slice(0, 10),
    }),
    details: () => detail('Holdings by market value', holdingCols, db.holdings.map(holdingRow).sort(byDesc('marketValue'))),
  },

  // Instrument
  {
    id: 'exposure-by-sector',
    title: 'Exposure by sector',
    description: 'Total market value held in each instrument sector.',
    entity: 'Instrument',
    visual: 'hbar',
    size: WIDE,
    load: () => ({
      kind: 'category',
      format: 'currency',
      items: toItems(sumBy(db.holdings, (h) => instrumentById.get(h.instrumentId)?.sector ?? 'Other', (h) => h.marketValue)),
    }),
    details: (cat) =>
      detail(
        'Instruments',
        instrumentCols,
        db.instruments.filter((i) => !cat || i.sector === cat).map(instrumentRow).sort(byDesc('exposure')),
        cat,
      ),
  },
  {
    id: 'price-movers',
    title: 'Biggest price movers today',
    description: 'Instruments with the largest price change today, up or down.',
    entity: 'Instrument',
    visual: 'table',
    size: WIDE,
    load: () => ({
      kind: 'table',
      columns: [
        { key: 'ticker', header: 'Ticker' },
        { key: 'name', header: 'Instrument' },
        { key: 'price', header: 'Price', format: 'number' },
        { key: 'dayChangePct', header: 'Day change', format: 'signedPercent' },
      ],
      rows: db.instruments
        .map(instrumentRow)
        .sort((a, b) => Math.abs(Number(b.dayChangePct)) - Math.abs(Number(a.dayChangePct)))
        .slice(0, 10),
    }),
    details: () =>
      detail(
        'All instruments',
        instrumentCols,
        db.instruments.map(instrumentRow).sort((a, b) => Math.abs(Number(b.dayChangePct)) - Math.abs(Number(a.dayChangePct))),
      ),
  },
  {
    id: 'instrument-master',
    title: 'Instrument list',
    description: 'Every instrument with price, sector and how much is held.',
    entity: 'Instrument',
    visual: 'table',
    size: { w: 12, h: 9, minW: 6, minH: 6 },
    load: () => ({
      kind: 'table',
      columns: instrumentCols,
      rows: db.instruments.map(instrumentRow).sort(byDesc('exposure')),
    }),
    details: () => detail('All instruments', instrumentCols, db.instruments.map(instrumentRow).sort(byDesc('exposure'))),
  },
];

export const ENTITIES: Entity[] = ['Customer', 'Account', 'Portfolio', 'Holdings', 'Instrument'];

const byId = new Map(widgetDefinitions.map((w) => [w.id, w]));
export const getWidget = (id: string) => byId.get(id);
