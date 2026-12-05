// Mock users. Each has a role and a starting set of widgets (the role "template").
// After that, every user customizes their own dashboard independently.

export interface AppUser {
  id: string;
  name: string;
  role: string;
  initials: string;
  defaultWidgets: string[];
}

export const USERS: AppUser[] = [
  {
    id: 'u-alex',
    name: 'Alex Morgan',
    role: 'Relationship Manager',
    initials: 'AM',
    defaultWidgets: [
      'customer-count',
      'active-accounts',
      'total-aum',
      'customers-by-segment',
      'accounts-by-type',
      'aum-by-account-type',
      'top-customers',
      'recent-accounts',
    ],
  },
  {
    id: 'u-sam',
    name: 'Sam Patel',
    role: 'Portfolio Analyst',
    initials: 'SP',
    defaultWidgets: [
      'total-aum',
      'unrealized-pnl',
      'concentration-risk',
      'asset-allocation',
      'exposure-by-sector',
      'top-holdings',
      'price-movers',
    ],
  },
  {
    id: 'u-jordan',
    name: 'Jordan Lee',
    role: 'Head of Wealth',
    initials: 'JL',
    defaultWidgets: ['total-aum', 'customer-count', 'unrealized-pnl', 'concentration-risk', 'aum-trend', 'aum-by-strategy'],
  },
];

export const getUser = (id: string) => USERS.find((u) => u.id === id) ?? USERS[0];
