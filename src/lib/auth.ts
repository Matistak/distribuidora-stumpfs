import { queryOptions } from "@tanstack/react-query";
import { NetworkError } from "./api";
import { API_URL, APP_MODE } from "./env";

/**
 * ============================================================
 *  SESIÓN
 * ============================================================
 * La sesión vive en el backend. Hay dos formas de enviarla:
 *
 *  - cookie: la web se sirve desde el mismo dominio que la API. El backend
 *    guarda el token en una cookie HttpOnly que JavaScript no puede leer.
 *  - bearer: la app de escritorio (Tauri) o Vite en desarrollo llaman a la
 *    API desde otro origen. El token se guarda en sessionStorage (se pierde
 *    al cerrar la app) y viaja en el header Authorization.
 *
 * En modo mock no hay backend ni login.
 */

export type Rol = "admin" | "vendedor";

export type Usuario = {
  id: number;
  usuario: string;
  nombre: string;
  rol: Rol;
};

export type SesionActual = {
  user: Usuario;
  authEnabled: boolean;
};

export const AUTH_ACTIVO = APP_MODE === "back";

function calcularModo(): "cookie" | "bearer" {
  if (!API_URL || typeof window === "undefined") return "cookie";
  try {
    return new URL(API_URL, window.location.href).origin === window.location.origin
      ? "cookie"
      : "bearer";
  } catch {
    return "cookie";
  }
}

export const MODO_SESION = calcularModo();

const TOKEN_KEY = "distribuidora.sesion";

function leerToken(): string | null {
  if (MODO_SESION !== "bearer") return null;
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function guardarToken(token: string | null) {
  if (MODO_SESION !== "bearer") return;
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // sessionStorage no disponible: la sesión dura lo que dure la pestaña.
  }
}

/** Headers de autenticación para cualquier llamada a la API. */
export function authHeaders(): Record<string, string> {
  const token = leerToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** Credenciales de fetch: la cookie solo se envía al mismo origen. */
export const CREDENCIALES: RequestCredentials = "same-origin";

// --- Sesión vencida / no autorizada -------------------------------------

let onNoAutorizado: (() => void) | null = null;

/**
 * El backend nunca responde 401: en el servidor, el basic auth de cPanel hace
 * que cualquier 401 vuelva a abrir el diálogo de usuario/contraseña del
 * navegador. "Falta sesión" llega como 403 con `code: "SESION_REQUERIDA"`.
 */
export const SESION_REQUERIDA = "SESION_REQUERIDA";

/** true si una respuesta de error significa "no hay sesión válida". */
export function esSesionRequerida(status: number, body: unknown): boolean {
  return (
    status === 403 &&
    typeof body === "object" &&
    body !== null &&
    (body as { code?: unknown }).code === SESION_REQUERIDA
  );
}

/** Lee el cuerpo JSON de un error sin fallar si no lo es. */
export async function cuerpoError(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

/** main.tsx registra qué hacer cuando la sesión ya no es válida (ir a /login). */
export function registrarNoAutorizado(handler: () => void) {
  onNoAutorizado = handler;
}

/** Llamado por la capa de API cuando la sesión ya no es válida. */
export function sesionNoAutorizada() {
  guardarToken(null);
  onNoAutorizado?.();
}

// --- Llamadas de autenticación ------------------------------------------

/** Error con un mensaje del backend que se puede mostrar al usuario. */
export class AuthError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

/** En estas rutas "sin sesión" es una respuesta esperada, no una sesión vencida. */
const RUTAS_SIN_REDIRECCION = new Set([
  "/api/auth/login",
  "/api/auth/setup",
  "/api/auth/me",
  "/api/auth/logout",
]);

/**
 * Para rutas de auth y usuarios: el backend devuelve mensajes pensados para
 * el usuario en errores 4xx ("Usuario o contraseña incorrectos", etc.).
 */
export async function authRequest<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      credentials: CREDENCIALES,
      headers: {
        Accept: "application/json",
        ...(init?.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...authHeaders(),
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new NetworkError();
  }

  if (!res.ok) {
    const body = await cuerpoError(res);
    if (esSesionRequerida(res.status, body)) {
      if (!RUTAS_SIN_REDIRECCION.has(path)) sesionNoAutorizada();
      throw new AuthError(res.status, "Tu sesión expiró. Volvé a iniciar sesión.");
    }
    let mensaje = "No se pudo completar la solicitud. Intentá nuevamente.";
    if (res.status >= 500) {
      mensaje = "El servidor no pudo completar la solicitud. Intentá nuevamente.";
    } else {
      const error = (body as { error?: unknown } | null)?.error;
      if (typeof error === "string" && error) mensaje = error;
    }
    throw new AuthError(res.status, mensaje);
  }
  return (await res.json()) as T;
}

type RespuestaLogin = { user: Usuario; token?: string; expiresAt: string };

export async function login(usuario: string, password: string): Promise<Usuario> {
  const res = await authRequest<RespuestaLogin>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ usuario, password, modo: MODO_SESION }),
  });
  if (res.token) guardarToken(res.token);
  return res.user;
}

export async function crearAdministradorInicial(datos: {
  usuario: string;
  nombre: string;
  password: string;
}): Promise<Usuario> {
  const res = await authRequest<RespuestaLogin>("/api/auth/setup", {
    method: "POST",
    body: JSON.stringify({ ...datos, modo: MODO_SESION }),
  });
  if (res.token) guardarToken(res.token);
  return res.user;
}

export const setupRequerido = () =>
  authRequest<{ requerido: boolean }>("/api/auth/setup").then((r) => r.requerido);

export async function logout(): Promise<void> {
  try {
    await authRequest("/api/auth/logout", { method: "POST", body: "{}" });
  } catch {
    // Aunque falle (sesión ya vencida, sin red), localmente se cierra igual.
  } finally {
    guardarToken(null);
  }
}

export const cambiarPassword = (actual: string, nueva: string) =>
  authRequest<{ ok: true }>("/api/auth/password", {
    method: "POST",
    body: JSON.stringify({ actual, nueva }),
  });

/** Sesión actual, o null si no hay sesión válida. */
export async function obtenerSesion(): Promise<SesionActual | null> {
  if (MODO_SESION === "bearer" && !leerToken()) return null;
  // Sin sesión, /api/auth/me responde 200 con `user: null`.
  const sesion = await authRequest<{ user: Usuario | null; authEnabled: boolean }>("/api/auth/me");
  if (!sesion.user) {
    guardarToken(null);
    return null;
  }
  return { user: sesion.user, authEnabled: sesion.authEnabled };
}

export const SESION_KEY = ["auth", "sesion"] as const;

export const sesionQueryOptions = () =>
  queryOptions({
    queryKey: SESION_KEY,
    queryFn: obtenerSesion,
    staleTime: Infinity,
    gcTime: Infinity,
  });

/** Destino seguro después del login: solo rutas internas de la app. */
export function destinoSeguro(redirect: unknown): string {
  if (typeof redirect !== "string") return "/";
  if (!redirect.startsWith("/") || redirect.startsWith("//") || redirect.startsWith("/\\")) {
    return "/";
  }
  if (redirect.startsWith("/login")) return "/";
  return redirect;
}

// --- Gestión de usuarios (admin) ----------------------------------------

export type UsuarioAdmin = Usuario & {
  activo: boolean;
  bloqueado: boolean;
  createdAt: string;
};

export const listarUsuarios = () => authRequest<UsuarioAdmin[]>("/api/usuarios");

export const crearUsuario = (datos: {
  usuario: string;
  nombre: string;
  rol: Rol;
  password: string;
}) =>
  authRequest<UsuarioAdmin>("/api/usuarios", {
    method: "POST",
    body: JSON.stringify(datos),
  });

export const editarUsuario = (
  id: number,
  cambios: Partial<{ nombre: string; rol: Rol; activo: boolean; password: string }>,
) =>
  authRequest<UsuarioAdmin>(`/api/usuarios/${id}`, {
    method: "PUT",
    body: JSON.stringify(cambios),
  });

export const PASSWORD_MIN = 10;

export const ROL_LABEL: Record<Rol, string> = {
  admin: "Administrador",
  vendedor: "Vendedor",
};
