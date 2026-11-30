import { useState } from 'react';

import { api } from '../api/client';
import { copy, formatear } from '../copy/es-MX';
import { mensajeDeError } from '../screens/persona/permisos';
import { useCarga } from '../state/useCarga';
import { BotonGrande } from './BotonGrande';
import { useConfirmacion } from './Dialogo';
import { Tarjeta } from './Tarjeta';
import { Texto } from './Texto';

const t = copy.invitaciones;

// Al aceptar, el familiar puede pasar a acompañar a dos personas y la app cambia a «¿A quién quiere ver?»: esta tarjeta
// se desmonta. El aviso de lo que hizo pasa a la tarjeta que se monte en los siguientes segundos (una sola vez).
let avisoPendiente: { texto: string; hasta: number } | null = null;
const VIGENCIA_MS = 3000;

/**
 * P24 (#73, docs/09 §2): otra persona mayor agregó como contacto a este familiar, que ya tenía cuenta. Acepta (queda
 * `aceptado`; ella decide después qué puede ver) o no. Sin invitaciones no se muestra nada.
 */
export function TarjetaInvitaciones({ alResponder }: { alResponder?: () => unknown }) {
  const { carga, actualizar } = useCarga(api.familiarInvitaciones);
  const { confirmar, dialogo } = useConfirmacion();
  const [aviso, setAviso] = useState<string | null>(() => {
    const pendiente = avisoPendiente && avisoPendiente.hasta > Date.now() ? avisoPendiente.texto : null;
    avisoPendiente = null;
    return pendiente;
  });
  const [ocupado, setOcupado] = useState(false);
  const invitaciones = carga.estado === 'ok' ? carga.datos : [];

  const responder = async (personaId: string, nombre: string, acepta: boolean) => {
    if (!acepta) {
      const textos = t.confirmarNo;
      const seguro = await confirmar({
        ...textos,
        titulo: formatear(textos.titulo, { nombre }),
        mensaje: formatear(textos.mensaje, { nombre }),
      });
      if (!seguro) return;
    }
    setOcupado(true);
    try {
      await api.responderInvitacion(personaId, acepta);
      const listo = formatear(acepta ? t.aceptada : t.noAceptada, { nombre });
      setAviso(listo);
      await actualizar();
      avisoPendiente = { texto: listo, hasta: Date.now() + VIGENCIA_MS };
      await alResponder?.();
    } catch (e) {
      setAviso(mensajeDeError(e));
    } finally {
      setOcupado(false);
    }
  };

  if (invitaciones.length === 0 && !aviso) return null;
  return (
    <>
      {aviso && (
        <Tarjeta acento="terciario">
          <Texto peso="negrita" accessibilityLiveRegion="polite">
            {aviso}
          </Texto>
        </Tarjeta>
      )}
      {invitaciones.map(i => (
        <Tarjeta key={i.persona_id} acento="accionBorde">
          <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
            {t.titulo}
          </Texto>
          <Texto>{formatear(t.detalle, { nombre: i.nombre_pila, parentesco: i.parentesco })}</Texto>
          <BotonGrande
            texto={t.aceptar}
            etiqueta={formatear(t.aceptarEtiqueta, { nombre: i.nombre_pila })}
            icono="account-check-outline"
            deshabilitado={ocupado}
            onPress={() => void responder(i.persona_id, i.nombre_pila, true)}
          />
          <BotonGrande
            texto={t.noAceptar}
            etiqueta={formatear(t.noAceptarEtiqueta, { nombre: i.nombre_pila })}
            variante="secundario"
            deshabilitado={ocupado}
            onPress={() => void responder(i.persona_id, i.nombre_pila, false)}
          />
        </Tarjeta>
      ))}
      {dialogo}
    </>
  );
}
