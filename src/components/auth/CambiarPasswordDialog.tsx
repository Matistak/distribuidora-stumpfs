import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";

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
import { mensajeError } from "@/lib/api";
import { PASSWORD_MIN, cambiarPassword } from "@/lib/auth";

export function CambiarPasswordDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [repetida, setRepetida] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  const [enviando, setEnviando] = useState(false);

  const cerrar = (abierto: boolean) => {
    if (!abierto) {
      setActual("");
      setNueva("");
      setRepetida("");
      setError(null);
      setListo(false);
    }
    onOpenChange(abierto);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (nueva.length < PASSWORD_MIN) {
      setError(`La contraseña nueva debe tener al menos ${PASSWORD_MIN} caracteres`);
      return;
    }
    if (nueva !== repetida) {
      setError("Las contraseñas nuevas no coinciden");
      return;
    }
    setEnviando(true);
    try {
      await cambiarPassword(actual, nueva);
      setListo(true);
    } catch (err) {
      setError(mensajeError(err, "No se pudo cambiar la contraseña."));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={cerrar}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cambiar contraseña</DialogTitle>
          <DialogDescription>
            Al cambiarla se cierran tus sesiones abiertas en otros dispositivos.
          </DialogDescription>
        </DialogHeader>

        {listo ? (
          <>
            <p className="text-sm">La contraseña se cambió correctamente.</p>
            <DialogFooter>
              <Button onClick={() => cerrar(false)}>Cerrar</Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <div className="space-y-2">
              <Label htmlFor="pw-actual">Contraseña actual</Label>
              <Input
                id="pw-actual"
                type="password"
                autoComplete="current-password"
                value={actual}
                onChange={(e) => setActual(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pw-nueva">Contraseña nueva</Label>
              <Input
                id="pw-nueva"
                type="password"
                autoComplete="new-password"
                value={nueva}
                onChange={(e) => setNueva(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Mínimo {PASSWORD_MIN} caracteres.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="pw-repetida">Repetir contraseña nueva</Label>
              <Input
                id="pw-repetida"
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
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => cerrar(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={enviando || !actual || !nueva || !repetida}>
                {enviando && <Loader2 className="size-4 animate-spin" />}
                Guardar
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
