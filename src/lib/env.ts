/**
 * Modo de la app y URL del backend. Vive en un módulo propio (sin imports)
 * para que api.ts y auth.ts puedan usarlo sin depender uno del otro al cargar.
 */
export type AppMode = "mock" | "back";

export const APP_MODE: AppMode = import.meta.env["VITE_APP_MODE"] === "back" ? "back" : "mock";
export const API_URL =
  APP_MODE === "back" ? ((import.meta.env["VITE_API_URL"] as string | undefined) ?? "") : "";
