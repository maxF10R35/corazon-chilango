import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';

import { api } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { CodigoInvitacion, type Invitado } from '../../components/CodigoInvitacion';
import { FormularioFamiliar } from '../../components/FormularioFamiliar';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { ASSISTANT_NAME, copy, formatear } from '../../copy/es-MX';
import type { FamiliarAreaParams } from '../../navigation/tipos';
import { useDemo } from '../../state/demo';
import { usePersonaSeguida } from '../../state/personaSeguida';
import { mensajeDeError } from '../persona/permisos';

const c = copy.contactos;

/**
 * Alta de un contacto por el familiar principal (D10, docs/09 §2): correo y apodos; entra sin acceso. Si viene de
 * una R5, la solicitud queda atendida al agregarlo (`alerta_r5_id`).
 */
export function AltaContactoFamiliar({ route, navigation }: NativeStackScreenProps<FamiliarAreaParams, 'AltaContacto'>) {
  const { persona } = usePersonaSeguida();
  const { modo } = useDemo();
  const { alertaR5Id, nombre } = route.params;
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState<string | null>(null);
  // P21 (modo real): el código de invitación, para compartirlo; se muestra una sola vez.
  const [codigo, setCodigo] = useState<Invitado | null>(null);
  const de = persona.nombre_pila;

  return (
    <Pantalla>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {c.altaTitulo}
      </Texto>
      {alertaR5Id !== undefined && <Texto peso="negrita">{formatear(c.paraSolicitud, { nombre: de })}</Texto>}
      <Texto>{formatear(modo === 'real' ? c.altaIntroCodigo : c.altaIntro, { nombre: de })}</Texto>
      {error && (
        <Tarjeta acento="accionBorde">
          <Texto peso="negrita" accessibilityRole="alert">
            {error}
          </Texto>
        </Tarjeta>
      )}
      {listo ? (
        <>
          <Tarjeta acento="terciario">
            <Texto peso="negrita" accessibilityLiveRegion="polite">
              {listo}
            </Texto>
          </Tarjeta>
          {codigo && <CodigoInvitacion {...codigo} />}
          <BotonGrande texto={copy.comun.volver} icono="arrow-left" onPress={() => navigation.goBack()} />
        </>
      ) : (
        <FormularioFamiliar
          ocupado={ocupado}
          nombreInicial={nombre}
          apodos={{ etiqueta: c.apodos, ayuda: formatear(c.apodosAyuda, { nombre: de, asistente: ASSISTANT_NAME }) }}
          onCancelar={() => navigation.goBack()}
          onGuardar={async datos => {
            setOcupado(true);
            setError(null);
            try {
              const alta = await api.darDeAltaContacto(persona.persona_id, {
                ...datos,
                ...(alertaR5Id !== undefined ? { alerta_r5_id: alertaR5Id } : {}),
              });
              setListo(formatear(alta.codigo ? c.listoCodigo : c.listo, { contacto: datos.nombre_pila, nombre: de }));
              if (alta.codigo) setCodigo({ nombre: datos.nombre_pila, codigo: alta.codigo, horas: alta.vence_en_horas ?? 72, porCorreo: alta.por_correo ?? false });
            } catch (e) {
              setError(mensajeDeError(e));
            } finally {
              setOcupado(false);
            }
          }}
        />
      )}
    </Pantalla>
  );
}
