export const API_BASE_URL = '/api';

export interface HealthResponse {
  status: string;
  service: string;
  timestamp: string;
  database: {
    isConnected: boolean;
    state: string;
    host: string | null;
    name: string | null;
  };
}

export async function fetchHealth(): Promise<HealthResponse | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/health`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchTodos(params?: {
  status?: string;
  priority?: string;
  assignedTo?: string;
  archived?: boolean;
  search?: string;
  page?: number;
  limit?: number;
}) {
  try {
    const query = new URLSearchParams();
    if (params?.status && params.status !== 'all') query.set('status', params.status);
    if (params?.priority && params.priority !== 'all') query.set('priority', params.priority);
    if (params?.assignedTo && params.assignedTo !== 'all') {
      query.set('assignedTo', params.assignedTo);
    }
    if (params?.archived) query.set('archived', 'true');
    if (params?.search?.trim()) query.set('search', params.search.trim());
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    const res = await fetch(`${API_BASE_URL}/todos${qs ? `?${qs}` : ''}`, { cache: 'no-store' });
    if (!res.ok) throw new Error('Failed to fetch to-do tasks');
    return await res.json();
  } catch (error) {
    console.error(error);
    return {
      success: false,
      data: [],
      total: 0,
      page: 1,
      limit: params?.limit || 100,
      totalPages: 1,
      assignees: [],
      unassignedCount: 0,
      summary: { total: 0, pending: 0, in_progress: 0, on_hold: 0, completed: 0 },
    };
  }
}

export async function fetchEnquiries(params?: {
  status?: string;
  source?: string;
  assignedTo?: string;
  followUp?: string;
  search?: string;
  page?: number;
  limit?: number;
}) {
  try {
    const query = new URLSearchParams();
    if (params?.status && params.status !== 'all') query.set('status', params.status);
    if (params?.source && params.source !== 'all') query.set('source', params.source);
    if (params?.assignedTo && params.assignedTo !== 'all') {
      query.set('assignedTo', params.assignedTo);
    }
    if (params?.followUp && params.followUp !== 'all') query.set('followUp', params.followUp);
    if (params?.search?.trim()) query.set('search', params.search.trim());
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    const res = await fetch(`${API_BASE_URL}/enquiries${qs ? `?${qs}` : ''}`, { cache: 'no-store' });
    if (!res.ok) throw new Error('Failed to fetch enquiries');
    return await res.json();
  } catch (error) {
    console.error(error);
    return {
      success: false,
      data: [],
      total: 0,
      page: 1,
      limit: params?.limit || 50,
      totalPages: 1,
      assignees: [],
      unassignedCount: 0,
      summary: {
        total: 0,
        enquiry: 0,
        preparing: 0,
        quoted: 0,
        follow_up: 0,
        won: 0,
        lost: 0,
        pipelineAmount: 0,
        wonAmount: 0,
        dueTodayOrOverdue: 0,
      },
    };
  }
}

export async function fetchParties(search?: string) {
  try {
    const qs = search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
    const res = await fetch(`${API_BASE_URL}/parties${qs}`, { cache: 'no-store' });
    if (!res.ok) throw new Error('Failed to fetch parties');
    return await res.json();
  } catch (error) {
    console.error(error);
    return { success: false, count: 0, data: [] };
  }
}

export async function fetchOrders(params?: {
  status?: string;
  assignedTo?: string;
  search?: string;
  page?: number;
  limit?: number;
}) {
  try {
    const query = new URLSearchParams();
    if (params?.status && params.status !== 'all') query.set('status', params.status);
    if (params?.assignedTo && params.assignedTo !== 'all') {
      query.set('assignedTo', params.assignedTo);
    }
    if (params?.search?.trim()) query.set('search', params.search.trim());
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    const res = await fetch(`${API_BASE_URL}/orders${qs ? `?${qs}` : ''}`, { cache: 'no-store' });
    if (!res.ok) throw new Error('Failed to fetch orders');
    return await res.json();
  } catch (error) {
    console.error(error);
    return {
      success: false,
      data: [],
      total: 0,
      page: 1,
      limit: params?.limit || 50,
      totalPages: 1,
      assignees: [],
      unassignedCount: 0,
      summary: {
        total: 0,
        confirmed: 0,
        processing: 0,
        partially_delivered: 0,
        delivered: 0,
        cancelled: 0,
      },
    };
  }
}

export async function fetchStockItems(params?: {
  search?: string;
  brand?: string;
  stockState?: string;
  page?: number;
  limit?: number;
}) {
  try {
    const query = new URLSearchParams();
    if (params?.search?.trim()) query.set('search', params.search.trim());
    if (params?.brand && params.brand !== 'all') query.set('brand', params.brand);
    if (params?.stockState && params.stockState !== 'all') {
      query.set('stockState', params.stockState);
    }
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    const res = await fetch(`${API_BASE_URL}/stock${qs ? `?${qs}` : ''}`, { cache: 'no-store' });
    if (!res.ok) throw new Error('Failed to fetch stock items');
    return await res.json();
  } catch (error) {
    console.error(error);
    return {
      success: false,
      count: 0,
      total: 0,
      page: 1,
      limit: params?.limit || 25,
      totalPages: 1,
      brands: [],
      data: [],
      summary: { totalItems: 0, inStock: 0, lowStock: 0, outOfStock: 0 },
    };
  }
}

export async function fetchStockMovements(params?: {
  type?: string;
  search?: string;
  page?: number;
  limit?: number;
}) {
  try {
    const query = new URLSearchParams();
    if (params?.type && params.type !== 'all') query.set('type', params.type);
    if (params?.search?.trim()) query.set('search', params.search.trim());
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    const res = await fetch(`${API_BASE_URL}/stock/movements${qs ? `?${qs}` : ''}`, {
      cache: 'no-store',
    });
    if (!res.ok) throw new Error('Failed to fetch stock movements');
    return await res.json();
  } catch (error) {
    console.error(error);
    return {
      success: false,
      count: 0,
      total: 0,
      page: 1,
      limit: params?.limit || 25,
      totalPages: 1,
      data: [],
    };
  }
}
