
import axios from "axios";

const api = axios.create({
  baseURL: "/api",
  headers: {
    "Content-Type": "application/json"
  }
});

api.interceptors.request.use(config => {
  try {
    const token = localStorage.getItem("cloudnotes-token");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch (error) {
    console.error("Unable to read the sign-in token:", error);
  }

  return config;
});

api.interceptors.response.use(
  response => response,
  error => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || "";

    const isAuthRequest =
      requestUrl.includes("/auth/login") ||
      requestUrl.includes("/auth/register") ||
      requestUrl.includes("/auth/firebase");

    if (
      status === 401 &&
      !isAuthRequest &&
      typeof window !== "undefined"
    ) {
      try {
        localStorage.removeItem("cloudnotes-token");
        localStorage.removeItem("cloudnotes-user");
      } catch (storageError) {
        console.error("Unable to clear expired sign-in data:", storageError);
      }

      window.dispatchEvent(new Event("cloudnotes:unauthorized"));
    }

    return Promise.reject(error);
  }
);

export const authApi = {
  register: credentials => api.post("/auth/register", credentials),
  login: credentials => api.post("/auth/login", credentials),
  firebaseLogin: idToken => api.post("/auth/firebase", { idToken }),
  me: () => api.get("/auth/me")
};

export const notesApi = {
  getAll: () => api.get("/notes"),
  getById: id => api.get(`/notes/${id}`),
  create: note => api.post("/notes", note),
  update: (id, note) => api.put(`/notes/${id}`, note),
  delete: id => api.delete(`/notes/${id}`)
};

export const todosApi = {
  getAll: () => api.get("/todos"),
  getById: id => api.get(`/todos/${id}`),
  create: todo => api.post("/todos", todo),
  update: (id, todo) => api.put(`/todos/${id}`, todo),
  updateCompletion: (id, completed) =>
    api.patch(`/todos/${id}/completion`, null, {
      params: { completed }
    }),
  delete: id => api.delete(`/todos/${id}`)
};

export default api;
