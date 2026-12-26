import axios from "axios";
import { contractFixtures } from "./mock/contractFixtures";

const USE_MOCK = import.meta.env.VITE_USE_MOCK === "true";

// API base URL: VITE_API_BASE_URL overrides the default "/api".
// E.g. set VITE_API_BASE_URL=http://localhost:8000/api for a remote backend.
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "https://arrakis-vanguard.onrender.com/api";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const arrakisId = localStorage.getItem("arrakis_id");
  if (arrakisId) {
    config.headers["X-Arrakis-Id"] = arrakisId;
  }
  return config;
});

const isValidObject = (d) => d !== null && typeof d === "object" && !Array.isArray(d);
const isValidArray = (d) => Array.isArray(d);

const safeRequest = async (fn, fallbackData, validate = isValidObject) => {
  if (USE_MOCK) return { data: fallbackData, fallback: true };
  try {
    const res = await fn();
    if (!validate(res?.data)) {
      return { data: fallbackData, fallback: true };
    }
    return { ...res, fallback: false };
  } catch {
    return { data: fallbackData, fallback: true };
  }
};

export const getGridRisk = async (params) =>
  safeRequest(() => api.get("/grid/risk", { params }), contractFixtures.grid, isValidObject);

export const postRoutePlan = async (data) =>
  safeRequest(() => api.post("/route/plan", data), contractFixtures.route_plan, isValidObject);

export const getWaterForecast = async (params) =>
  safeRequest(
    () => api.get("/water/forecast", { params }),
    contractFixtures.water_forecast,
    (d) => isValidObject(d) && typeof d.days_left === "number"
  );

export const postDeliveriesVerify = async (data) => {
  if (USE_MOCK) {
    const mined = Number(data?.spice_mined) || 0;
    const received = Number(data?.spice_received) || 0;
    const discrepancy_pct = mined > 0 ? Number((((mined - received) / mined) * 100).toFixed(1)) : 0;
    const status = Math.abs(discrepancy_pct) > 10 || !data?.route_ok ? "quarantined" : Math.abs(discrepancy_pct) > 3 ? "flagged" : "verified";
    return {
      data: {
        ...data,
        discrepancy_pct,
        status,
        reasons: Math.abs(discrepancy_pct) > 10 ? ["MISMATCH_EXCEEDS_TOLERANCE"] : [],
      },
      fallback: true,
    };
  }
  try {
    const res = await api.post("/deliveries/verify", data);
    if (!isValidObject(res?.data) || !res.data.manifest_id) {
      throw new Error("Invalid verification response");
    }
    return { ...res, fallback: false };
  } catch {
    const mined = Number(data?.spice_mined) || 0;
    const received = Number(data?.spice_received) || 0;
    const discrepancy_pct = mined > 0 ? Number((((mined - received) / mined) * 100).toFixed(1)) : 0;
    const status = Math.abs(discrepancy_pct) > 10 || !data?.route_ok ? "quarantined" : Math.abs(discrepancy_pct) > 3 ? "flagged" : "verified";
    return {
      data: {
        ...data,
        discrepancy_pct,
        status,
        reasons: Math.abs(discrepancy_pct) > 10 ? ["MISMATCH_EXCEEDS_TOLERANCE"] : [],
      },
      fallback: true,
    };
  }
};

export const getDeliveries = async () =>
  safeRequest(() => api.get("/deliveries"), contractFixtures.deliveries_list, isValidArray);

export default api;
