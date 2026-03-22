/**
 * Gemini function calling tools for KharchAI assistant.
 * Each function maps to a backend API endpoint via fetchWithAuth.
 */
import { fetchWithAuth } from './api';

// ── Function Declarations (Gemini schema) ──────────────────────────────────

export const functionDeclarations = [
  {
    name: 'list_transactions',
    description:
      'List the user\'s expense transactions. Supports filtering by category name or searching by merchant. Returns most recent first.',
    parameters: {
      type: 'object',
      properties: {
        category: { type: 'string', description: 'Filter by category name, e.g. "Food", "Transport"' },
        search: { type: 'string', description: 'Search merchant name (partial, case-insensitive)' },
        limit: { type: 'integer', description: 'Max results to return (default 20)' },
      },
    },
  },
  {
    name: 'search_transactions',
    description:
      'Advanced search across transactions with multiple filters. Use when the user asks about spending in a date range or amount range.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Merchant name search (partial match)' },
        start_date: { type: 'string', description: 'Start date in YYYY-MM-DD format' },
        end_date: { type: 'string', description: 'End date in YYYY-MM-DD format' },
        min_amount: { type: 'number', description: 'Minimum transaction amount' },
        max_amount: { type: 'number', description: 'Maximum transaction amount' },
      },
    },
  },
  {
    name: 'add_transaction',
    description:
      'Add a new expense transaction. Always confirm details with the user before calling this.',
    parameters: {
      type: 'object',
      properties: {
        merchant: { type: 'string', description: 'Merchant/vendor name' },
        amount: { type: 'number', description: 'Amount in INR' },
        category: { type: 'string', description: 'Category name, e.g. "Food", "Transport", "Shopping"' },
        transaction_date: { type: 'string', description: 'Date in YYYY-MM-DD format (defaults to today)' },
        description: { type: 'string', description: 'Optional description/note' },
        payment_method: { type: 'string', description: 'e.g. "UPI", "Credit Card", "Cash"' },
        bank_name: { type: 'string', description: 'Bank name if applicable' },
      },
      required: ['merchant', 'amount', 'category'],
    },
  },
  {
    name: 'update_transaction',
    description:
      'Update an existing transaction. Only include fields that need to change. Always confirm with the user first.',
    parameters: {
      type: 'object',
      properties: {
        transaction_id: { type: 'integer', description: 'The transaction ID to update' },
        merchant: { type: 'string', description: 'New merchant name' },
        amount: { type: 'number', description: 'New amount' },
        category: { type: 'string', description: 'New category name' },
        transaction_date: { type: 'string', description: 'New date (YYYY-MM-DD)' },
        description: { type: 'string', description: 'New description' },
      },
      required: ['transaction_id'],
    },
  },
  {
    name: 'delete_transaction',
    description:
      'Delete a transaction by ID. ALWAYS ask the user for explicit confirmation before calling this.',
    parameters: {
      type: 'object',
      properties: {
        transaction_id: { type: 'integer', description: 'The transaction ID to delete' },
      },
      required: ['transaction_id'],
    },
  },
  {
    name: 'get_dashboard',
    description:
      'Get the user\'s spending summary: total expenses, daily average, trend vs previous period, category breakdown, and daily spending data.',
    parameters: {
      type: 'object',
      properties: {
        days: { type: 'integer', description: 'Look-back period: 7, 15, or 30 days (default 30)' },
      },
    },
  },
  {
    name: 'get_spending_by_category',
    description:
      'Get spending broken down by category for a time period. Shows amount, transaction count, and percentage per category.',
    parameters: {
      type: 'object',
      properties: {
        days: { type: 'integer', description: 'Look-back period in days (default 30)' },
      },
    },
  },
  {
    name: 'get_categories',
    description: 'List all available expense categories (name and ID).',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'get_ai_insights',
    description:
      'Get AI-generated weekly financial insights: summary, key spending driver, recommendation, and spending trend.',
    parameters: {
      type: 'object',
      properties: {
        force: { type: 'boolean', description: 'Force regeneration of insights (default false)' },
      },
    },
  },
  {
    name: 'get_spending_projections',
    description: 'Get predicted spending projections for 7, 15, and 30 days.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'get_profile',
    description: 'Get the user\'s profile: name, email, plan tier, account creation date, last sync time.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'navigate_to',
    description:
      'Navigate the user to a specific page in the app. Use when the user says things like "show me the dashboard", "go to ledger", "open settings".',
    parameters: {
      type: 'object',
      properties: {
        page: {
          type: 'string',
          description: 'Page to navigate to. One of: "dashboard", "ledger", "report" (AI Report), "profile"',
          enum: ['dashboard', 'ledger', 'report', 'profile'],
        },
      },
      required: ['page'],
    },
  },
  {
    name: 'sync_emails',
    description:
      'Trigger a Gmail sync to automatically import financial transactions from the user\'s email. Only works if the user signed in with Google.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'get_sync_status',
    description: 'Check the status and progress of the current/latest email sync job.',
    parameters: { type: 'object', properties: {} },
  },
];

// ── Friendly status text for UI ────────────────────────────────────────────

const STATUS_MAP = {
  list_transactions: 'Looking up transactions…',
  search_transactions: 'Searching transactions…',
  add_transaction: 'Adding transaction…',
  update_transaction: 'Updating transaction…',
  delete_transaction: 'Deleting transaction…',
  get_dashboard: 'Pulling up your spending overview…',
  get_spending_by_category: 'Analysing spending by category…',
  get_categories: 'Fetching categories…',
  get_ai_insights: 'Generating AI insights…',
  get_spending_projections: 'Fetching spending projections…',
  get_profile: 'Loading your profile…',
  navigate_to: 'Navigating…',
  sync_emails: 'Starting email sync…',
  get_sync_status: 'Checking sync status…',
};

export function getFunctionStatus(name) {
  return STATUS_MAP[name] || 'Working…';
}

// ── Category helper ────────────────────────────────────────────────────────

let _categoryCache = null;

async function getCategoryId(categoryName) {
  if (!_categoryCache) {
    const data = await fetchWithAuth('/categories');
    _categoryCache = data; // array of { id, name, ... }
  }
  const lower = categoryName.toLowerCase();
  const match = _categoryCache.find(c => c.name.toLowerCase() === lower);
  if (match) return match.id;

  // Fuzzy: check if category name is contained in any category
  const fuzzy = _categoryCache.find(c => c.name.toLowerCase().includes(lower) || lower.includes(c.name.toLowerCase()));
  if (fuzzy) return fuzzy.id;

  // Default to first category or create "Other"
  const other = _categoryCache.find(c => c.name.toLowerCase() === 'other');
  return other?.id || _categoryCache[0]?.id || 1;
}

// ── Function executor ──────────────────────────────────────────────────────

export async function executeFunction(name, args = {}, context = {}) {
  switch (name) {
    case 'list_transactions': {
      const params = new URLSearchParams();
      if (args.category) params.set('category', args.category);
      if (args.search) params.set('search', args.search);
      params.set('limit', String(args.limit || 20));
      const qs = params.toString();
      const data = await fetchWithAuth(`/transactions${qs ? '?' + qs : ''}`);
      // Return concise transaction list (strip unnecessary fields)
      const items = (Array.isArray(data) ? data : []).map(t => ({
        id: t.id, merchant: t.merchant, amount: t.amount,
        category: t.category_name, date: t.transaction_date,
        payment_method: t.payment_method, bank_name: t.bank_name,
      }));
      return { transactions: items, count: items.length };
    }

    case 'search_transactions': {
      // Build query params for the transactions endpoint with filters
      const params = new URLSearchParams();
      if (args.query) params.set('search', args.query);
      const data = await fetchWithAuth(`/transactions?${params}`);
      // Client-side filter by date/amount if the API doesn't support those params
      let results = Array.isArray(data) ? data : (data.transactions || data.data || []);
      if (args.start_date) {
        results = results.filter(t => t.transaction_date >= args.start_date);
      }
      if (args.end_date) {
        results = results.filter(t => t.transaction_date <= args.end_date);
      }
      if (args.min_amount) {
        results = results.filter(t => t.amount >= args.min_amount);
      }
      if (args.max_amount) {
        results = results.filter(t => t.amount <= args.max_amount);
      }
      const total = results.reduce((sum, t) => sum + (t.amount || 0), 0);
      return { transactions: results.slice(0, 50), count: results.length, total_amount: total };
    }

    case 'add_transaction': {
      const categoryId = await getCategoryId(args.category);
      const result = await fetchWithAuth('/transactions', {
        method: 'POST',
        body: JSON.stringify({
          merchant: args.merchant,
          amount: args.amount,
          category_id: categoryId,
          transaction_date: args.transaction_date || new Date().toISOString().split('T')[0],
          description: args.description || '',
          payment_method: args.payment_method || '',
          bank_name: args.bank_name || '',
          currency: 'INR',
          source: 'manual',
        }),
      });
      // Return a concise confirmation (full object can be too large for the model)
      return {
        success: true,
        id: result.id,
        merchant: result.merchant,
        amount: result.amount,
        category: result.category_name,
        date: result.transaction_date,
        payment_method: result.payment_method,
      };
    }

    case 'update_transaction': {
      const body = {};
      if (args.merchant) body.merchant = args.merchant;
      if (args.amount) body.amount = args.amount;
      if (args.transaction_date) body.transaction_date = args.transaction_date;
      if (args.description) body.description = args.description;
      if (args.category) {
        body.category_id = await getCategoryId(args.category);
      }
      return await fetchWithAuth(`/transactions/${args.transaction_id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
    }

    case 'delete_transaction': {
      await fetchWithAuth(`/transactions/${args.transaction_id}`, { method: 'DELETE' });
      return { success: true, message: `Transaction ${args.transaction_id} deleted.` };
    }

    case 'get_dashboard': {
      const days = args.days || 30;
      return await fetchWithAuth(`/dashboard?days=${days}`);
    }

    case 'get_spending_by_category': {
      const days = args.days || 30;
      const data = await fetchWithAuth(`/dashboard?days=${days}`);
      return { categories: data.distribution || [], period_days: days, total: data.total_expenses };
    }

    case 'get_categories': {
      const data = await fetchWithAuth('/categories');
      _categoryCache = data;
      return data;
    }

    case 'get_ai_insights': {
      const force = args.force ? '?force=true' : '';
      return await fetchWithAuth(`/intelligence${force}`);
    }

    case 'get_spending_projections': {
      return await fetchWithAuth('/dashboard/projections');
    }

    case 'get_profile': {
      return await fetchWithAuth('/profile');
    }

    case 'navigate_to': {
      const routes = {
        dashboard: '/dashboard',
        ledger: '/ledger',
        intelligence: '/intelligence',
        report: '/intelligence',
        profile: '/profile',
      };
      const path = routes[args.page];
      if (path && context.navigate) {
        context.navigate(path);
        return { success: true, message: `Navigated to ${args.page}` };
      }
      return { error: `Unknown page: ${args.page}` };
    }

    case 'sync_emails': {
      const { startEmailSync } = await import('./emailSync');
      return await startEmailSync();
    }

    case 'get_sync_status': {
      const { getEmailSyncStatus } = await import('./emailSync');
      return await getEmailSyncStatus();
    }

    default:
      return { error: `Unknown function: ${name}` };
  }
}
