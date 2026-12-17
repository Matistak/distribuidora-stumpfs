import {
  Link,
  Outlet,
  createRootRouteWithContext,
  redirect,
  useNavigate,
  useRouter,
  useRouterState,
} from "@tanstack/react-router";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  Bot,
  Building2,
  ClipboardList,
  FileSpreadsheet,
  FileText,
  KeyRound,
  LogOut,
  Truck,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CambiarPasswordDialog } from "@/components/auth/CambiarPasswordDialog";
import { APP_MODE } from "@/lib/api";
import {
  AUTH_ACTIVO,
  ROL_LABEL,
  SESION_KEY,
  logout,
  sesionQueryOptions,
  type Usuario,
} from "@/lib/auth";
import { UploadStateProvider } from "@/lib/upload-state";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export type RouterContext = {
  queryClient: QueryClient;
  /** Usuario de la sesión (null en modo mock o en /login). */
  usuario?: Usuario | null;
};

export const Route = createRootRouteWithContext<RouterContext>()({
  /**
   * Guard global: en modo back toda pantalla salvo /login exige sesión. Si no
   * hay sesión válida se redirige al login conservando el destino.
   */
  beforeLoad: async ({ context, location }): Promise<{ usuario: Usuario | null }> => {
    if (!AUTH_ACTIVO || location.pathname === "/login") return { usuario: null };
    const sesion = await context.queryClient.ensureQueryData(sesionQueryOptions());
    if (!sesion) throw redirect({ to: "/login", search: { redirect: location.href } });
    return { usuario: sesion.user };
  },
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootComponent() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  // El login se muestra solo, sin menú lateral.
  if (pathname === "/login") return <Outlet />;

  return (
    <UploadStateProvider>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset>
          <div className="flex min-h-svh flex-col">
            <div className="flex h-14 items-center gap-3 border-b border-border bg-card px-4 md:hidden">
              <SidebarTrigger />
              <span className="text-sm font-semibold">Distribuidora Stumpfs</span>
            </div>
            <div className="hidden h-14 items-center border-b border-border bg-card px-4 md:flex">
              <SidebarTrigger />
            </div>
            <Outlet />
          </div>
        </SidebarInset>
      </SidebarProvider>
    </UploadStateProvider>
  );
}

function AppSidebar() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const sesion = useQuery({ ...sesionQueryOptions(), enabled: AUTH_ACTIVO });
  const usuario = sesion.data?.user ?? null;
  // Sin login (modo mock) se ve todo; con login, carga, chat y usuarios son solo de admin.
  const esAdmin = !AUTH_ACTIVO || usuario?.rol === "admin";

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <div className="flex items-center gap-3 px-2 py-4 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <div className="min-w-0 group-data-[collapsible=icon]:hidden">
            <p className="truncate font-display text-base font-bold text-sidebar-primary">
              Stumpfs SA
            </p>
            <p className="truncate text-[10px] font-bold uppercase tracking-[0.16em] text-sidebar-foreground/60">
              Distribuidora
            </p>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-[10px] font-bold uppercase tracking-[0.16em] text-sidebar-foreground/50">
            Menú principal
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarNavItem
                to="/"
                label="Tablero Comercial"
                icon={BarChart3}
                active={pathname === "/"}
              />
              <SidebarNavItem
                to="/ventas"
                label="Ventas"
                icon={ClipboardList}
                active={pathname.startsWith("/ventas")}
              />
              <SidebarNavItem
                to="/facturas"
                label="Facturas"
                icon={FileText}
                active={pathname.startsWith("/facturas")}
              />
              <SidebarNavItem
                to="/clientes"
                label="Clientes"
                icon={Building2}
                active={pathname.startsWith("/clientes")}
              />
              <SidebarNavItem
                to="/vendedores"
                label="Vendedores"
                icon={UserRound}
                active={pathname.startsWith("/vendedores")}
              />
              {APP_MODE === "back" && esAdmin && (
                <SidebarNavItem
                  to="/chat"
                  label="Asistente IA"
                  icon={Bot}
                  active={pathname.startsWith("/chat")}
                />
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {esAdmin && (
          <SidebarGroup className="mt-auto">
            <SidebarGroupLabel className="text-[10px] font-bold uppercase tracking-[0.16em] text-sidebar-foreground/50">
              Administración
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarNavItem
                  to="/carga"
                  label="Cargar Excel"
                  icon={FileSpreadsheet}
                  active={pathname.startsWith("/carga")}
                />
                {AUTH_ACTIVO && (
                  <SidebarNavItem
                    to="/usuarios"
                    label="Usuarios"
                    icon={Users}
                    active={pathname.startsWith("/usuarios")}
                  />
                )}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      {AUTH_ACTIVO && usuario ? (
        <UsuarioMenu usuario={usuario} />
      ) : (
        <div className="mt-auto border-t border-sidebar-border p-4 group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-2">
          <div className="flex items-center gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sidebar-primary text-[11px] font-bold text-sidebar-primary-foreground">
              PS
            </span>
            <div className="min-w-0 text-xs group-data-[collapsible=icon]:hidden">
              <p className="truncate font-semibold text-sidebar-foreground">Pedro Stumpfs</p>
              <p className="truncate text-sidebar-foreground/60">Director General</p>
            </div>
          </div>
        </div>
      )}
    </Sidebar>
  );
}

function SidebarNavItem({
  to,
  label,
  icon: Icon,
  active,
}: {
  to:
    "/" | "/carga" | "/ventas" | "/facturas" | "/clientes" | "/vendedores" | "/chat" | "/usuarios";
  label: string;
  icon: LucideIcon;
  active: boolean;
}) {
  const { setOpenMobile } = useSidebar();

  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={active} tooltip={label}>
        <Link to={to} onClick={() => setOpenMobile(false)}>
          <Icon />
          <span>{label}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  const letras =
    partes.length > 1 ? partes[0]![0]! + partes[partes.length - 1]![0]! : nombre.slice(0, 2);
  return letras.toUpperCase();
}

function UsuarioMenu({ usuario }: { usuario: Usuario }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [cambiandoPassword, setCambiandoPassword] = useState(false);

  const salir = async () => {
    await logout();
    queryClient.clear();
    queryClient.setQueryData(SESION_KEY, null);
    await navigate({ to: "/login" });
  };

  return (
    <div className="mt-auto border-t border-sidebar-border p-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex w-full items-center gap-3 rounded-md p-2 text-left hover:bg-sidebar-accent group-data-[collapsible=icon]:justify-center"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sidebar-primary text-[11px] font-bold text-sidebar-primary-foreground">
              {iniciales(usuario.nombre)}
            </span>
            <div className="min-w-0 text-xs group-data-[collapsible=icon]:hidden">
              <p className="truncate font-semibold text-sidebar-foreground">{usuario.nombre}</p>
              <p className="truncate text-sidebar-foreground/60">{ROL_LABEL[usuario.rol]}</p>
            </div>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" className="w-56">
          <DropdownMenuLabel className="font-normal">
            <p className="text-sm font-semibold">{usuario.nombre}</p>
            <p className="text-xs text-muted-foreground">{usuario.usuario}</p>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setCambiandoPassword(true)}>
            <KeyRound className="size-4" />
            Cambiar contraseña
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void salir()}>
            <LogOut className="size-4" />
            Cerrar sesión
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <CambiarPasswordDialog open={cambiandoPassword} onOpenChange={setCambiandoPassword} />
    </div>
  );
}
