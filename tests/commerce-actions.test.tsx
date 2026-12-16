import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createElement, type ComponentType } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ExpensesPage } from '../src/features/expenses/ExpensesPage';
import { OrdersPage } from '../src/features/orders/OrdersPage';
import { QuotationsPage } from '../src/features/quotations/QuotationsPage';
import { TeamPage } from '../src/features/team/TeamPage';

const {
  useAuthMock,
  listProjectsMock,
  listQuotationsMock,
  listOrdersMock,
  listExpensesMock,
  fetchProjectBudgetSummaryMock,
  listProjectMembersMock,
  listTasksMock,
  listActivityLogsMock,
} = vi.hoisted(() => ({
  useAuthMock: vi.fn(),
  listProjectsMock: vi.fn(),
  listQuotationsMock: vi.fn(),
  listOrdersMock: vi.fn(),
  listExpensesMock: vi.fn(),
  fetchProjectBudgetSummaryMock: vi.fn(),
  listProjectMembersMock: vi.fn(),
  listTasksMock: vi.fn(),
  listActivityLogsMock: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: useAuthMock }));
vi.mock('@/services/firestore/projectsService', () => ({
  listProjectsByBuilder: listProjectsMock,
}));
vi.mock('@/services/firestore/commerceService', () => ({
  convertQuotationToOrder: vi.fn(),
  createQuotation: vi.fn(),
  listQuotations: listQuotationsMock,
  updateQuotationStatus: vi.fn(),
  cancelOrder: vi.fn(),
  listOrders: listOrdersMock,
  placeDirectOrder: vi.fn(),
}));
vi.mock('@/services/firestore/expensesService', () => ({
  createExpense: vi.fn(),
  deleteExpense: vi.fn(),
  fetchProjectBudgetSummary: fetchProjectBudgetSummaryMock,
  listExpenses: listExpensesMock,
}));
vi.mock('@/services/firestore/teamService', () => ({
  createTask: vi.fn(),
  deleteTask: vi.fn(),
  listActivityLogs: listActivityLogsMock,
  listProjectMembers: listProjectMembersMock,
  listTasks: listTasksMock,
  removeProjectMember: vi.fn(),
  updateTask: vi.fn(),
}));
vi.mock('@/components/ui/switch', () => ({ Switch: () => null }));
vi.mock('@/lib/apiClient', () => ({ apiRequest: vi.fn() }));

function renderPage(page: ComponentType) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  function CurrentPath() {
    const { pathname } = useLocation();
    return <span data-testid="current-path">{pathname}</span>;
  }

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        {createElement(page)}
        <CurrentPath />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('builder workspace quick actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthMock.mockReturnValue({
      firebaseUser: { uid: 'owner-a' },
      userProfile: { builderId: null },
      builderProfile: null,
      builderId: 'builder-a',
      loading: false,
    });
    listProjectsMock.mockResolvedValue([{ id: 'project-a', name: 'Project A' }]);
    listQuotationsMock.mockResolvedValue([]);
    listOrdersMock.mockResolvedValue([]);
    listExpensesMock.mockResolvedValue([]);
    fetchProjectBudgetSummaryMock.mockResolvedValue([]);
    listProjectMembersMock.mockResolvedValue([]);
    listTasksMock.mockResolvedValue([]);
    listActivityLogsMock.mockResolvedValue([]);
  });

  it.each([
    {
      Page: QuotationsPage,
      action: 'Create Quotation',
      dialogTitle: 'Create Multi-Product Quotation',
    },
    {
      Page: OrdersPage,
      action: 'Place Direct Order',
      dialogTitle: 'Place Direct Material Order',
    },
    { Page: ExpensesPage, action: 'Log Expense', dialogTitle: 'Log Construction Expense' },
    { Page: TeamPage, action: 'Invite Member', dialogTitle: 'Invite Team Member' },
  ])('$action opens its form using the resolved builder ID', async ({ Page, action, dialogTitle }) => {
    renderPage(Page);

    const button = await screen.findByRole('button', { name: action });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);

    expect(await screen.findByRole('heading', { name: dialogTitle })).toBeInTheDocument();
  });

  it.each([
    { Page: QuotationsPage, action: 'Create Quotation' },
    { Page: OrdersPage, action: 'Place Direct Order' },
    { Page: ExpensesPage, action: 'Log Expense' },
    { Page: TeamPage, action: 'Invite Member' },
  ])('$action sends the user to create a project when none exist', async ({ Page, action }) => {
    listProjectsMock.mockResolvedValue([]);
    renderPage(Page);

    const button = await screen.findByRole('button', { name: action });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);

    expect(screen.getByTestId('current-path')).toHaveTextContent('/projects');
  });
});
