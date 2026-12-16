import axios from "axios";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
});
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("scanme_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  const access = sessionStorage.getItem("scanme_couple_access");
  if (access) config.headers["X-Couple-Access"] = access;
  return config;
});
export function errorText(error) {
  const response = error.response;
  if (!response) return error.request ? "Koneksi terputus. Periksa internet lalu coba lagi." : (error.message || "Terjadi kesalahan.");
  if (response.status === 401) return "Sesi berakhir. Silakan masuk kembali.";
  if (response.status === 403) return "Anda tidak memiliki akses untuk tindakan ini.";
  if (response.status >= 500) return "Layanan sedang bermasalah. Coba lagi sebentar lagi.";
  const errors = response.data?.errors;
  if (errors) return Object.values(errors).flat()[0] || "Periksa kembali data yang diisi.";
  return response.data?.message || "Tindakan belum berhasil. Coba lagi.";
}
