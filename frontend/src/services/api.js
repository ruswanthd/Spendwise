import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";

function getCookie(name) {
  const prefix = `${name}=`;
  const parts = document.cookie.split(";");
  for (let i = 0; i < parts.length; i += 1) {
    const item = parts[i].trim();
    if (item.startsWith(prefix)) {
      return decodeURIComponent(item.substring(prefix.length));
    }
  }
  return null;
}

let memoryCsrfToken = null;

export function setMemoryCsrfToken(token) {
  memoryCsrfToken = token || null;
}

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const method = (config.method || "get").toLowerCase();
  if (["post", "put", "patch", "delete"].includes(method)) {
    const token = getCookie("csrf_token") || memoryCsrfToken;
    if (token) {
      config.headers["X-CSRF-Token"] = token;
    }
  }
  return config;
});

let onUnauthorizedCallback = null;
export function setOnUnauthorized(cb) {
  onUnauthorizedCallback = cb;
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url = error?.config?.url || "";
    if (
      status === 401 &&
      !url.includes("/auth/login") &&
      !url.includes("/auth/register") &&
      !url.includes("/auth/me") &&
      typeof onUnauthorizedCallback === "function"
    ) {
      onUnauthorizedCallback();
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  register: (payload) => api.post("/auth/register", payload),
  login: (payload) => api.post("/auth/login", payload),
  me: () => api.get("/auth/me"),
  logout: () => api.post("/auth/logout"),
};

export const profileAPI = {
  get: () => api.get("/profile"),
  update: (payload) => api.put("/profile", payload),
  changePassword: (payload) => api.put("/profile/change-password", payload),
};

export const categoriesAPI = {
  list: (categoryType) =>
    api.get("/categories", {
      params: categoryType ? { category_type: categoryType } : undefined,
    }),
  create: (payload) => api.post("/categories", payload),
  update: (id, payload) => api.put(`/categories/${id}`, payload),
  remove: (id) => api.delete(`/categories/${id}`),
};

export const transactionsAPI = {
  list: (params) => api.get("/transactions", { params }),
  get: (id) => api.get(`/transactions/${id}`),
  create: (payload) => api.post("/transactions", payload),
  update: (id, payload) => api.put(`/transactions/${id}`, payload),
  remove: (id) => api.delete(`/transactions/${id}`),
};

export const budgetsAPI = {
  list: (params) => api.get("/budgets", { params }),
  create: (payload) => api.post("/budgets", payload),
  update: (id, payload) => api.put(`/budgets/${id}`, payload),
  remove: (id) => api.delete(`/budgets/${id}`),
};

export const dashboardAPI = {
  summary: (params) => api.get("/dashboard/summary", { params }),
  recentTransactions: (limit = 6) =>
    api.get("/dashboard/recent-transactions", { params: { limit } }),
  monthlyOverview: (months = 6) =>
    api.get("/dashboard/monthly-overview", { params: { months } }),
  expenseBreakdown: (params) => api.get("/dashboard/expense-breakdown", { params }),
};

export const analyticsAPI = {
  overview: (params) => api.get("/analytics/overview", { params }),
  monthlyTrends: (params) => api.get("/analytics/monthly-trends", { params }),
  categoryBreakdown: (params) => api.get("/analytics/category-breakdown", { params }),
};

export const reportsAPI = {
  monthly: (params) => api.get("/reports/monthly", { params }),
  yearly: (params) => api.get("/reports/yearly", { params }),
  exportCsv: (params) =>
    api.get("/reports/export-csv", { params, responseType: "blob" }),
};

export const importsAPI = {
  preview: (file) => {
    const formData = new FormData();
    formData.append("file", file);
    return api.post("/imports/preview", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
  commit: (transactions) => api.post("/imports/commit", { transactions }),
};

export default api;
