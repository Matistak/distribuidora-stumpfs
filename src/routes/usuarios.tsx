import { useState, type FormEvent } from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Loader2, Pencil, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Toaster } from "@/components/ui/sonner";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { mensajeError } from "@/lib/api";
import {
  AUTH_ACTIVO,
  PASSWORD_MIN,
  ROL_LABEL,
  crearUsuario,
  editarUsuario,
  listarUsuarios,
  type Rol,
  type UsuarioAdmin,
} from "@/lib/auth";

export const Route = createFileRoute("/usuarios")({
  beforeLoad: ({ context }) => {
    if (!AUTH_ACTIVO || context.usuario?.rol !== "admin") throw redirect({ to: "/" });
  },
  component: UsuariosPage,
});

const USUARIOS_KEY = ["usuarios"] as const;

function UsuariosPage() {
  const { usuario: yo } = Route.useRouteContext();
  const query = useQuery({ queryKey: USUARIOS_KEY, queryFn: listarUsuarios });
  const [creando, setCreando] = useState(false);
  const [editando, setEditando] = useState<UsuarioAdmin | null>(null);
  const [reseteando, setReseteando] = useState<UsuarioAdmin | null>(null);

  return (
    <div className="min-h-screen bg-background">
      <Toaster />
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-[1600px] items-center gap-3 px-4 py-5 lg:px-8">
          <span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
            <Users className="size-5" />
          </span>
          <div className="flex-1">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              Administración
            </p>
            <h1 className="text-xl font-bold tracking-tight">Usuarios</h1>
            <p className="text-sm text-muted-foreground">
              Quién puede entrar al sistema y con qué permisos.
            </p>
          </div>
          <Button onClick={() => setCreando(true)}>
            <UserPlus className="size-4" />
            Nuevo usuario
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] px-4 py-5 lg:px-8">
        <section className="rounded-xl border border-border bg-card shadow-card">
          {query.isPending ? (
            <div className="flex items-center gap-3 p-6 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Cargando usuarios…
            </div>
          ) : query.isError ? (
            <p className="p-6 text-sm text-destructive">
              {mensajeError(query.error, "No se pudieron cargar los usuarios.")}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Usuario</TableHead>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Rol</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="font-medium">
                      {u.usuario}
                      {u.id === yo?.id && (
                        <span className="ml-2 text-xs text-muted-foreground">(vos)</span>
                      )}
                    </TableCell>
                    <TableCell>{u.nombre}</TableCell>
                    <TableCell>{ROL_LABEL[u.rol]}</TableCell>
                    <TableCell>
                      {!u.activo ? (
                        <Badge variant="secondary">Inactivo</Badge>
                      ) : u.bloqueado ? (
                        <Badge variant="destructive">Bloqueado</Badge>
                      ) : (
                        <Badge variant="outline">Activo</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" size="sm" onClick={() => setEditando(u)}>
                          <Pencil className="size-3.5" />
                          Editar
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setReseteando(u)}>
                          <KeyRound className="size-3.5" />
                          Contraseña
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </section>
      </main>

      <CrearUsuarioDialog open={creando} onOpenChange={setCreando} />
      {editando && (
        <EditarUsuarioDialog
          usuario={editando}
          esUnoMismo={editando.id === yo?.id}
          onClose={() => setEditando(null)}
        />
      )}
      {reseteando && (
        <ResetPasswordDialog usuario={reseteando} onClose={() => setReseteando(null)} />
      )}
    </div>
  );
}

function RolSelect({
  value,
  onChange,
  disabled,
}: {
  value: Rol;
  onChange: (rol: Rol) => void;
  disabled?: boolean;
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as Rol)} disabled={disabled ?? false}>
      <SelectTrigger>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="vendedor">{ROL_LABEL.vendedor} — solo consulta</SelectItem>
        <SelectItem value="admin">{ROL_LABEL.admin} — carga, chat y usuarios</SelectItem>
      </SelectContent>
    </Select>
  );
}

function ErrorTexto({ error }: { error: string | null }) {
  return error ? (
    <p role="alert" className="text-sm text-destructive">
      {error}
    </p>
  ) : null;
}

function CrearUsuarioDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [usuario, setUsuario] = useState("");
  const [nombre, setNombre] = useState("");
  const [rol, setRol] = useState<Rol>("vendedor");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setUsuario("");
    setNombre("");
    setRol("vendedor");
    setPassword("");
    setError(null);
  };

  const mutation = useMutation({
    mutationFn: () => crearUsuario({ usuario, nombre, rol, password }),
    onSuccess: async (creado) => {
      await queryClient.invalidateQueries({ queryKey: USUARIOS_KEY });
      toast.success(`Usuario "${creado.usuario}" creado`);
      reset();
      onOpenChange(false);
    },
    onError: (err) => setError(mensajeError(err, "No se pudo crear el usuario.")),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < PASSWORD_MIN) {
      setError(`La contraseña debe tener al menos ${PASSWORD_MIN} caracteres`);
      return;
    }
    mutation.mutate();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(abierto) => {
        if (!abierto) reset();
        onOpenChange(abierto);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nuevo usuario</DialogTitle>
          <DialogDescription>
            Pasale la contraseña inicial a la persona por un canal seguro; después puede cambiarla
            desde su menú.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="nu-usuario">Usuario</Label>
            <Input
              id="nu-usuario"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              value={usuario}
              onChange={(e) => setUsuario(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              3 a 32 caracteres: letras, números, punto, guion o guion bajo.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="nu-nombre">Nombre</Label>
            <Input id="nu-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Rol</Label>
            <RolSelect value={rol} onChange={setRol} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="nu-password">Contraseña inicial</Label>
            <Input
              id="nu-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">Mínimo {PASSWORD_MIN} caracteres.</p>
          </div>
          <ErrorTexto error={error} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={mutation.isPending || !usuario || !nombre || !password}>
              {mutation.isPending && <Loader2 className="size-4 animate-spin" />}
              Crear
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditarUsuarioDialog({
  usuario,
  esUnoMismo,
  onClose,
}: {
  usuario: UsuarioAdmin;
  esUnoMismo: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [nombre, setNombre] = useState(usuario.nombre);
  const [rol, setRol] = useState<Rol>(usuario.rol);
  const [activo, setActivo] = useState(usuario.activo);
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => editarUsuario(usuario.id, { nombre, rol, activo }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: USUARIOS_KEY });
      toast.success("Usuario actualizado");
      onClose();
    },
    onError: (err) => setError(mensajeError(err, "No se pudo actualizar el usuario.")),
  });

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Editar {usuario.usuario}</DialogTitle>
          <DialogDescription>
            Desactivar un usuario cierra sus sesiones abiertas y le impide entrar.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            mutation.mutate();
          }}
          className="space-y-4"
          noValidate
        >
          <div className="space-y-2">
            <Label htmlFor="ed-nombre">Nombre</Label>
            <Input id="ed-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Rol</Label>
            <RolSelect value={rol} onChange={setRol} disabled={esUnoMismo} />
          </div>
          <div className="flex items-center justify-between rounded-lg border border-border p-3">
            <div>
              <Label htmlFor="ed-activo">Activo</Label>
              <p className="text-xs text-muted-foreground">Puede iniciar sesión.</p>
            </div>
            <Switch
              id="ed-activo"
              checked={activo}
              onCheckedChange={setActivo}
              disabled={esUnoMismo}
            />
          </div>
          {esUnoMismo && (
            <p className="text-xs text-muted-foreground">
              No podés cambiar tu propio rol ni desactivarte.
            </p>
          )}
          <ErrorTexto error={error} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={mutation.isPending || !nombre.trim()}>
              {mutation.isPending && <Loader2 className="size-4 animate-spin" />}
              Guardar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ResetPasswordDialog({ usuario, onClose }: { usuario: UsuarioAdmin; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => editarUsuario(usuario.id, { password }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: USUARIOS_KEY });
      toast.success(`Contraseña de "${usuario.usuario}" actualizada`);
      onClose();
    },
    onError: (err) => setError(mensajeError(err, "No se pudo cambiar la contraseña.")),
  });

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nueva contraseña para {usuario.usuario}</DialogTitle>
          <DialogDescription>
            Cierra sus sesiones abiertas y desbloquea la cuenta si estaba bloqueada.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            if (password.length < PASSWORD_MIN) {
              setError(`La contraseña debe tener al menos ${PASSWORD_MIN} caracteres`);
              return;
            }
            mutation.mutate();
          }}
          className="space-y-4"
          noValidate
        >
          <div className="space-y-2">
            <Label htmlFor="rp-password">Contraseña nueva</Label>
            <Input
              id="rp-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">Mínimo {PASSWORD_MIN} caracteres.</p>
          </div>
          <ErrorTexto error={error} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={mutation.isPending || !password}>
              {mutation.isPending && <Loader2 className="size-4 animate-spin" />}
              Guardar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
