// CustomerProfile Regression Tests
// Covers two fixes from the review pass:
//  1. Stray `// @ts-expect-error Phase 10: …` comments were sitting INSIDE the
//     JSX children of the Divar "روش اولین ارتباط" cell, so they rendered as
//     literal text in the customer profile. They must NOT appear in the DOM.
//  2. The source badge indexed CUSTOMER_SOURCE_MAP with the whole
//     CustomerSourceRecord object instead of its `.source` enum value, so the
//     header badge rendered empty. It must show the Persian label (e.g. دیوار).

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CustomerProfile } from '../customer-profile';

const mockCustomer = {
  id: 'c1',
  code: 'C-00001',
  firstName: 'علی',
  lastName: 'محمدی',
  fullName: 'علی محمدی',
  phonePrimary: '09121234567',
  phoneSecondary: null,
  phoneFixed: null,
  nationalId: null,
  address: 'اصفهان',
  gender: 'male',
  importance: 2,
  cooperationStatus: 'ACTIVE',
  description: null,
  lastContactDate: null,
  nextFollowUpDate: null,
  roles: [],
  tags: [],
  source: { source: 'DIVAR' },
  divarInfo: {
    id: 'd1',
    customerId: 'c1',
    divarAdCode: '12345',
    divarAdLink: null,
    divarAdTitle: 'آپارتمان اجاره',
    divarViewDate: null,
    entryDate: null,
    contacted: true,
    smsSent: false,
    firstContactMethod: 'call',
    cooperationOffered: true,
    cooperationResult: 'accepted',
    cooperationType: 'rent',
    conversationResult: 'خوب',
    nextFollowUpDate: null,
    consultantId: null,
  },
  internalInfo: null,
  isActive: true,
  createdAt: '2024-01-01T00:00:00.000Z',
  updatedAt: '2024-01-01T00:00:00.000Z',
};

// Mock the API layer — CustomerProfile fires 8 parallel requests on mount.
vi.mock('@/lib/api-client', () => ({
  apiGet: vi.fn(async (url: string) => ({ ok: true, url })),
  apiPut: vi.fn(),
  apiPost: vi.fn(),
  apiDelete: vi.fn(),
  apiUpload: vi.fn(),
  handleApiResponse: vi.fn(async (resp: { url: string }) => {
    const url = resp.url;
    if (url.includes('/api/customers/')) return mockCustomer;
    if (url.includes('/api/attachments')) return [];
    return { data: [] };
  }),
}));

vi.mock('@/lib/crm-toast', () => ({
  crmToast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
  crmMessages: {
    fetchFailed: 'خطا در دریافت',
    serverError: 'خطای سرور',
    noteSaved: 'ذخیره شد',
    deleted: () => 'حذف شد',
    deleteFailed: 'خطا در حذف',
    entities: { customer: 'مشتری' },
  },
}));

vi.mock('@/lib/store', () => ({
  useCRMStore: () => ({
    currentUser: { id: 'u1', name: 'ادمین', email: 'a@b.c', role: 'ADMIN', isActive: true },
    theme: 'dark',
    toggleTheme: vi.fn(),
    _hydrated: true,
  }),
}));

describe('CustomerProfile', () => {
  it('renders the customer name after loading', async () => {
    render(<CustomerProfile customerId="c1" />);
    expect(await screen.findByText('علی محمدی')).toBeInTheDocument();
  });

  it('renders the Divar first-contact-method label and value', async () => {
    render(<CustomerProfile customerId="c1" />);
    await screen.findByText('علی محمدی');
    expect(screen.getByText('روش اولین ارتباط')).toBeInTheDocument();
    expect(screen.getByText('تماس تلفنی')).toBeInTheDocument();
  });

  it('does NOT render stray // @ts-expect-error comment text inside JSX', async () => {
    render(<CustomerProfile customerId="c1" />);
    // Wait until the Divar info section (where the comments used to sit) is rendered
    await screen.findByText('روش اولین ارتباط');
    expect(screen.queryByText(/ts-expect-error/)).not.toBeInTheDocument();
    expect(screen.queryByText(/type assertion needed/)).not.toBeInTheDocument();
    // The label itself is still there (only the stray comments are gone)
    expect(screen.getByText('روش اولین ارتباط')).toBeInTheDocument();
  });

  it('renders the customer source badge with the Persian label', async () => {
    render(<CustomerProfile customerId="c1" />);
    await screen.findByText('علی محمدی');
    // Before the fix, CUSTOMER_SOURCE_MAP was indexed with the whole source
    // record object, so this badge rendered empty instead of 'دیوار'.
    expect(screen.getByText('دیوار')).toBeInTheDocument();
  });
});
