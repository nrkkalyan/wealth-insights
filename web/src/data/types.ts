// Domain model for the 5 tables. Field names mirror what the Spring Boot API will return later.

export type Segment = 'Retail' | 'Affluent' | 'HNW' | 'UHNW';
export type RiskProfile = 'Conservative' | 'Moderate' | 'Balanced' | 'Growth' | 'Aggressive';
export type AccountType = 'Individual' | 'Joint' | 'Pension' | 'Corporate' | 'Trust';
export type AccountStatus = 'Active' | 'Dormant' | 'Closed';
export type Strategy = 'Income' | 'Balanced' | 'Growth' | 'ESG' | 'Index Tracker';
export type AssetClass = 'Equity' | 'Fixed Income' | 'Fund / ETF' | 'Alternatives' | 'Cash';

export interface Customer {
  customerId: string;
  name: string;
  segment: Segment;
  riskProfile: RiskProfile;
  country: string;
  relationshipManager: string;
  onboardedDate: string; // ISO date
}

export interface Account {
  accountId: string;
  customerId: string;
  accountType: AccountType;
  currency: string;
  status: AccountStatus;
  openedDate: string;
}

export interface Portfolio {
  portfolioId: string;
  accountId: string;
  name: string;
  strategy: Strategy;
  benchmark: string;
  inceptionDate: string;
}

export interface Instrument {
  instrumentId: string;
  ticker: string;
  name: string;
  assetClass: AssetClass;
  sector: string;
  currency: string;
  price: number;
  dayChangePct: number;
}

export interface Holding {
  holdingId: string;
  portfolioId: string;
  instrumentId: string;
  quantity: number;
  avgCost: number;
  marketValue: number;
  unrealizedPnl: number;
}

export interface Database {
  customers: Customer[];
  accounts: Account[];
  portfolios: Portfolio[];
  instruments: Instrument[];
  holdings: Holding[];
}
