import { useState, type FormEvent } from "react";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, LockKeyhole } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AUTH_ACTIVO,
  PASSWORD_MIN,
  SESION_KEY,
  crearAdministradorInicial,
  destinoSeguro,
  login,
  sesionQueryOptions,
  setupRequerido,
  type SesionActual,
  type Usuario,
} from "@/lib/auth";
import { mensajeError } from "@/lib/api";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } =>
    typeof search["redirect"] === "string" ? { redirect: search["redirect"] } : {},
  beforeLoad: async ({ context, search }) => {
    if (!AUTH_ACTIVO) throw redirect({ to: "/" });
    const sesion = await context.queryClient
      .ensureQueryData(sesionQueryOptions())
      .catch(() => null);
    if (sesion) throw redirect({ href: destinoSeguro(search.redirect) });
  },
  component: LoginPage,
});

function LoginPage() {
  const { redirect: destino } = Route.useSearch();
  const router = useRouter();
  const queryClient = useQueryClient();
  const setup = useQuery({ queryKey: ["auth", "setup"], queryFn: setupRequerido, gcTime: 0 });

  const entrar = (user: Usuario) => {
    const sesion: SesionActual = { user, authEnabled: true };
    queryClient.setQueryData(SESION_KEY, sesion);
    router.history.push(destinoSeguro(destino));
  };

  return (
    <div className="flex min-h-svh items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <span className="mx-auto mb-3 grid size-12 place-items-center rounded-xl bg-primary/10 text-primary">
            <LockKeyhole className="size-6" />
          </span>
          <p className="font-display text-lg font-bold text-primary">Stumpfs SA</p>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
            Distribuidora
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-6 shadow-card">
          {setup.isPending ? (
            <div className="flex justify-center py-6">
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : setup.data ? (
            <SetupForm onListo={entrar} />
          ) : (
            <LoginForm onListo={entrar} />
          )}
        </div>
      </div>
    </div>
  );
}

function LoginForm({ onListo }: { onListo: (user: Usuario) => void }) {
  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      onListo(await login(usuario, password));
    } catch (err) {
      setPassword("");
      setError(mensajeError(err, "No se pudo iniciar sesión. Intentá nuevamente."));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div>
        <h1 className="text-lg font-bold tracking-tight">Iniciar sesión</h1>
        <p className="text-sm text-muted-foreground">Ingresá con tu usuario y contraseña.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="usuario">Usuario</Label>
        <Input
          id="usuario"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          autoFocus
          required
          value={usuario}
          onChange={(e) => setUsuario(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Contraseña</Label>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={enviando || !usuario || !password}>
        {enviando && <Loader2 className="size-4 animate-spin" />}
        Ingresar
      </Button>
    </form>
  );
}

function SetupForm({ onListo }: { onListo: (user: Usuario) => void }) {
  const [usuario, setUsuario] = useState("");
  const [nombre, setNombre] = useState("");
  const [password, setPassword] = useState("");
  const [repetida, setRepetida] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < PASSWORD_MIN) {
      setError(`La contraseña debe tener al menos ${PASSWORD_MIN} caracteres`);
      return;
    }
    if (password !== repetida) {
      setError("Las contraseñas no coinciden");
      return;
    }
    setEnviando(true);
    try {
      onListo(await crearAdministradorInicial({ usuario, nombre, password }));
    } catch (err) {
      setError(mensajeError(err, "No se pudo crear el administrador."));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div>
        <h1 className="text-lg font-bold tracking-tight">Crear administrador</h1>
        <p className="text-sm text-muted-foreground">
          Todavía no hay usuarios. Creá la cuenta de administrador para empezar.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="setup-usuario">Usuario</Label>
        <Input
          id="setup-usuario"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          autoFocus
          value={usuario}
          onChange={(e) => setUsuario(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="setup-nombre">Nombre</Label>
        <Input id="setup-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="setup-password">Contraseña</Label>
        <Input
          id="setup-password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">Mínimo {PASSWORD_MIN} caracteres.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="setup-repetida">Repetir contraseña</Label>
        <Input
          id="setup-repetida"
          type="password"
          autoComplete="new-password"
          value={repetida}
          onChange={(e) => setRepetida(e.target.value)}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button
        type="submit"
        className="w-full"
        disabled={enviando || !usuario || !nombre || !password || !repetida}
      >
        {enviando && <Loader2 className="size-4 animate-spin" />}
        Crear y entrar
      </Button>
    </form>
  );
}
