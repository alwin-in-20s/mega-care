const BASE = import.meta.env.VITE_API_URL || "/api";

export const getToken = () => localStorage.getItem("token");
export const setToken = (t) =>
  t ? localStorage.setItem("token", t) : localStorage.removeItem("token");

async function request(path, { method = "GET", body } = {}) {
  const headers = { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Request failed (${res.status})`);
  }
  return res.status === 204 ? null : res.json();
}

export const api = {
  login: (username, password) => request("/auth/login", { method: "POST", body: { username, password } }),
  register: (username, password) => request("/auth/register", { method: "POST", body: { username, password } }),
  me: () => request("/me"),
  categories: () => request("/categories"),
  myCategories: () => request("/me/categories"),
  saveCategories: (categories) => request("/me/categories", { method: "PUT", body: { categories } }),
  recommended: (limit = 12) => request(`/recommendations?limit=${limit}`),
  top: (sort = "engagement", category = "All") =>
    request(`/products/top?sort=${sort}&category=${encodeURIComponent(category)}`),
  search: (qs) => request(`/products/search?${qs}`),
  product: (id) => request(`/products/${id}`),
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