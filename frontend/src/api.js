import axios from "axios";
import { contractFixtures } from "./mock/contractFixtures";

const USE_MOCK = import.meta.env.VITE_USE_MOCK === "true";

const api = axios.create({
  baseURL: "/api",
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

export const getGridRisk = async (params) => {
  if (USE_MOCK) return { data: contractFixtures.grid };
  return api.get("/grid/risk", { params });
};

export const postRoutePlan = async (data) => {
  if (USE_MOCK) return { data: contractFixtures.route_plan };
  return api.post("/route/plan", data);
};

export const getWaterForecast = async (params) => {
  if (USE_MOCK) return { data: contractFixtures.water_forecast };
  return api.get("/water/forecast", { params });
};

export const postDeliveriesVerify = async (data) => {
  if (USE_MOCK) return { data: contractFixtures.delivery_verify };
  return api.post("/deliveries/verify", data);
};

export const getDeliveries = async () => {
  if (USE_MOCK) return { data: contractFixtures.deliveries_list };
  return api.get("/deliveries");
};

export default api;
