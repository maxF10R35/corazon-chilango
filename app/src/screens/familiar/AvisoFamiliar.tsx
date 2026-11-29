import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { api, type PersonaDeFamiliar } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { CuentaSesion } from '../../components/CuentaSesion';
import { Icono } from '../../components/Icono';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { TarjetaAlerta } from '../../components/TarjetaAlerta';
import { Texto } from '../../components/Texto';
import { copy, formatear } from '../../copy/es-MX';
import { fechaLarga } from '../../copy/fechas';
import type { FamiliarAreaParams } from '../../navigation/tipos';
import { usePersonaSeguida } from '../../state/personaSeguida';
import { useCarga } from '../../state/useCarga';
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
 * Solicitud pendiente, contacto sin acceso, revocación o permiso vencido: solo el aviso. Excepción de crisis
 * (docs/01 §7): tras revocar o vencer, una R4 que haya recibido se sigue viendo, y solo esa alerta.
 */
export function AvisoFamiliar() {
  const tema = useTema();
  const { persona, varias, cambiar, actualizarPersonas } = usePersonaSeguida();
  const navegacion = useNavigation<NativeStackNavigationProp<FamiliarAreaParams>>();
  const autorizado = persona.estado_vinculo === 'autorizado';
  const { carga, actualizar } = useCarga(
    async () => (autorizado ? (await api.alertas()).alertas.filter(a => a.persona_id === persona.persona_id && a.regla === 'R4') : []),
    [persona.persona_id, autorizado],
  );
  const pendiente = persona.estado_vinculo === 'solicitud_pendiente';
  return (
    <Pantalla alActualizar={() => Promise.all([actualizar(), actualizarPersonas()])}>
      <Tarjeta acento="primario">
        <Icono nombre={pendiente ? 'timer-sand' : 'information-outline'} tamano={tema.tamanos.titulo} color={tema.colores.primario} />
        <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
          {textoDeAviso(persona)}
        </Texto>
        {pendiente && <Texto>{formatear(copy.familiar.pendienteDetalle, { nombre: persona.nombre_pila })}</Texto>}
      </Tarjeta>
      {carga.estado === 'ok' &&
        carga.datos.map(alerta => (
          <TarjetaAlerta key={alerta.id} alerta={alerta} onPress={() => navegacion.navigate('DetalleAlerta', { alertaId: alerta.id })} />
        ))}
      {varias && <BotonGrande texto={copy.familiar.cambiarPersona} variante="secundario" icono="account-switch-outline" onPress={cambiar} />}
      <CuentaSesion />
    </Pantalla>
  );
}
