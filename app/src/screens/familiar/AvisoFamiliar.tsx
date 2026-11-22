import type { PersonaDeFamiliar } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { CuentaDemo } from '../../components/CuentaDemo';
import { Icono } from '../../components/Icono';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { copy, formatear } from '../../copy/es-MX';
import { fechaLarga } from '../../copy/fechas';
import { useTema } from '../../theme/TemaContext';

/** El texto único que ve un familiar sin acceso (docs/01 §7, docs/03): nada más de la persona. */
export function textoDeAviso(p: PersonaDeFamiliar): string {
  const f = copy.familiar;
  if (p.estado_vinculo === 'solicitud_pendiente') return f.pendiente;
  if (p.estado_vinculo !== 'autorizado') return formatear(f.sinAcceso, { nombre: p.nombre_pila });
  if (p.aviso?.tipo === 'revocacion') {
    return formatear(copy.fijos.revocacion, { nombre: p.nombre_pila, fecha: fechaLarga(p.aviso.fecha) });
  }
  if (p.aviso?.tipo === 'permiso_vencido') {
    return formatear(copy.fijos.permisoVencido, { nombre: p.nombre_pila, fecha: fechaLarga(p.aviso.fecha) });
  }
  return '';
}

/**
 * Solicitud pendiente, contacto sin acceso, revocación o permiso vencido: solo el aviso. Tras revocar, una R4
 * abierta que haya recibido se ve aparte (paso C).
 */
export function AvisoFamiliar({
  persona,
  varias,
  onCambiar,
}: {
  persona: PersonaDeFamiliar;
  varias: boolean;
  onCambiar: () => void;
}) {
  const tema = useTema();
  const pendiente = persona.estado_vinculo === 'solicitud_pendiente';
  return (
    <Pantalla>
      <Tarjeta acento="primario">
        <Icono nombre={pendiente ? 'timer-sand' : 'information-outline'} tamano={tema.tamanos.titulo} color={tema.colores.primario} />
        <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
          {textoDeAviso(persona)}
        </Texto>
        {pendiente && <Texto>{formatear(copy.familiar.pendienteDetalle, { nombre: persona.nombre_pila })}</Texto>}
      </Tarjeta>
      {varias && <BotonGrande texto={copy.familiar.cambiarPersona} variante="secundario" icono="account-switch-outline" onPress={onCambiar} />}
      <CuentaDemo />
    </Pantalla>
  );
}
