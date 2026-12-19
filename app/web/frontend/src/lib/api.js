const BASE = import.meta.env.VITE_API_URL || "/api";

export const getToken = () => sessionStorage.getItem("token") || localStorage.getItem("token");
export const clearToken = () => { sessionStorage.removeItem("token"); localStorage.removeItem("token"); };
export const setToken = (t, remember = false) => {
  clearToken();
  if (t) (remember ? localStorage : sessionStorage).setItem("token", t);
};
export function tokenInfo(t = getToken()) {
  try {
    const p = JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return { exp: p.exp * 1000, remember: !!p.rem, admin: !!p.adm, username: p.username };
  } catch { return null; }
}

async function request(path, { method = "GET", body } = {}) {
  const headers = { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 && token && !path.startsWith("/auth/")) {
    clearToken();
    sessionStorage.setItem("notice", "Your session expired. Please sign in again.");
    window.dispatchEvent(new Event("auth:expired"));
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const d = err.detail;
    const msg = Array.isArray(d)
      ? d.map((x) => `${x.loc?.[x.loc.length - 1] ?? ""}: ${String(x.msg).replace(/^Value error, /, "")}`).join(". ")
      : d;
    throw new Error(msg || `Request failed (${res.status})`);
  }
  return res.status === 204 ? null : res.json();
}

export const api = {
  login: (identifier, password, remember = false) =>
    request("/auth/login", { method: "POST", body: { identifier, password, remember } }),
  register: (username, email, password, remember = false) =>
    request("/auth/register", { method: "POST", body: { username, email, password, remember } }),
  me: () => request("/me"),
  categories: () => request("/categories"),
  myCategories: () => request("/me/categories"),
  saveCategories: (categories) => request("/me/categories", { method: "PUT", body: { categories } }),
  myOnboarding: () => request("/me/onboarding"),
  setOnboarding: (status) => request("/me/onboarding", { method: "PUT", body: { status } }),
  adminMe: () => request("/admin/me"),
  adminOverview: () => request("/admin/overview"),
  adminReports: () => request("/admin/reports"),
  adminUsers: () => request("/admin/users"),
  adminUser: (id) => request(`/admin/users/${id}`),
  adminRecsys: () => request("/admin/recsys"),
  adminSimulate: (product_ids) => request("/admin/simulate", { method: "POST", body: { product_ids } }),
  adminLab: (body) => request("/admin/lab", { method: "POST", body }),
  adminProofLatest: () => request("/admin/proof/latest"),
  adminProofRun: () => request("/admin/proof/run", { method: "POST" }),
  adminNewArrivals: () => request("/admin/new-arrivals"),
  recommended: (limit = 12) => request(`/recommendations?limit=${limit}`),
  top: (sort = "engagement", category = "All") =>
    request(`/products/top?sort=${sort}&category=${encodeURIComponent(category)}`),
  search: (qs) => request(`/products/search?${qs}`),
  product: (id) => request(`/products/${id}`),
  productNewArrivals: (id) => request(`/products/${id}/new-arrivals`),
  newArrivals: () => request("/new-arrivals"),
  logImpressions: (view_id, source, items) => {
    const ids = (items || []).filter((p) => p.is_new_arrival).map((p) => p.product_id);
    if (!ids.length) return Promise.resolve();
    return request("/impressions", {
      method: "POST",
      body: { view_id, source, product_ids: ids },
    }).catch(() => {});
  },
  routineForProduct: (id, shuffle = 0) => request(`/routine/product/${id}?shuffle=${shuffle}`),
  routineForCart: (shuffle = 0) => request(`/routine/cart?shuffle=${shuffle}`),
  view: (id) => request(`/views/${id}`, { method: "POST" }),
  myLikes: () => request("/me/likes"),
  like: (id) => request(`/likes/${id}`, { method: "POST" }),
  unlike: (id) => request(`/likes/${id}`, { method: "DELETE" }),
  rate: (id, value) => request(`/ratings/${id}`, { method: "PUT", body: { value } }),
  unrate: (id) => request(`/ratings/${id}`, { method: "DELETE" }),
  cart: () => request("/cart"),
  addToCart: (product_id, quantity = 1) => request("/cart", { method: "POST", body: { product_id, quantity } }),
  setQty: (id, quantity) => request(`/cart/${id}`, { method: "PUT", body: { quantity } }),
  removeFromCart: (id) => request(`/cart/${id}`, { method: "DELETE" }),
  checkout: () => request("/checkout", { method: "POST" }),
  orders: () => request("/orders"),
};

export const inr = (n) =>
  n == null ? "" : new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);