import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';

import { api, type VinculoPersona } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { Chip } from '../../components/Chip';
import { CampoTexto } from '../../components/CampoTexto';
import { Cargando, ErrorCarga } from '../../components/EstadoCarga';
import { errorDeTelefono, soloDigitos } from '../../components/FormularioFamiliar';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { copy, formatear } from '../../copy/es-MX';
import type { FamiliarAreaParams } from '../../navigation/tipos';
import { usePersonaSeguida } from '../../state/personaSeguida';
import { useCarga } from '../../state/useCarga';
import { mensajeDeError } from '../persona/permisos';

const c = copy.contactos;
const ORDEN_DE_ESTADO: VinculoPersona['estado'][] = ['autorizado', 'aceptado', 'invitado', 'solicitud_pendiente'];

/** Contactos (D10, solo el principal): en orden de jerarquía y su estado, sin teléfonos; «Agregar contacto». */
export function ContactosFamiliar() {
  const { persona } = usePersonaSeguida();
  const navegacion = useNavigation<NativeStackNavigationProp<FamiliarAreaParams>>();
  const { carga, recargar, actualizar } = useCarga(() => api.vinculos(persona.persona_id), [persona.persona_id]);

  useFocusEffect(
    useCallback(() => {
      void actualizar();
    }, [actualizar]),
  );

  // P24 (#74): el principal corrige el teléfono de un contacto que todavía no acepta (si ya tiene cuenta, la API lo
  // dice y lo cambia él en su app).
  const [corrigiendo, setCorrigiendo] = useState<string | null>(null);
  const [telefono, setTelefono] = useState('');
  const [intento, setIntento] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; error: boolean } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const corregir = async (v: VinculoPersona) => {
    setIntento(true);
    if (errorDeTelefono(telefono)) return;
    setOcupado(true);
    setAviso(null);
    try {
      await api.cambiarTelefonoContacto(persona.persona_id, v.familiar_id, telefono);
      setAviso({ texto: formatear(c.telefonoCorregido, { contacto: v.nombre_pila }), error: false });
      setCorrigiendo(null);
    } catch (e) {
      setAviso({ texto: mensajeDeError(e), error: true });
    } finally {
      setOcupado(false);
    }
  };

  const nombre = persona.nombre_pila;
  const ordenados = (carga.estado === 'ok' ? carga.datos : [])
    .filter(v => v.estado !== 'revocado')
    .sort((x, y) => ORDEN_DE_ESTADO.indexOf(x.estado) - ORDEN_DE_ESTADO.indexOf(y.estado) || (x.orden ?? 99) - (y.orden ?? 99));

  return (
    <Pantalla alActualizar={actualizar}>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {formatear(c.titulo, { nombre })}
      </Texto>
      <Texto>{formatear(c.intro, { nombre })}</Texto>
      {carga.estado === 'cargando' && <Cargando />}
      {carga.estado === 'error' && <ErrorCarga error={carga.error} reintentar={recargar} />}
      {aviso && (
        <Tarjeta acento={aviso.error ? 'accionBorde' : 'terciario'}>
          <Texto peso="negrita" accessibilityRole={aviso.error ? 'alert' : undefined} accessibilityLiveRegion="polite">
            {aviso.texto}
          </Texto>
        </Tarjeta>
      )}
      {ordenados.map(v => (
        <Tarjeta key={v.familiar_id} acento={v.estado === 'autorizado' ? 'primario' : 'borde'}>
          <Texto tamano="subtitulo" peso="extra">
            {formatear(c.familiar, { nombre: v.nombre_pila, parentesco: v.parentesco })}
          </Texto>
          {v.estado === 'autorizado' && v.orden !== null && (
            <Chip texto={v.orden === 1 ? c.primero : formatear(c.orden, { orden: v.orden })} icono="format-list-numbered" tono="primario" />
          )}
          <Texto color="textoSecundario">{formatear(c.estados[v.estado] ?? v.estado, { nombre })}</Texto>
          {v.estado === 'invitado' &&
            (corrigiendo === v.familiar_id ? (
              <>
                <CampoTexto
                  etiqueta={formatear(c.telefonoNuevo, { contacto: v.nombre_pila })}
                  placeholder={copy.configuracion.familiarTelefonoEjemplo}
                  error={intento ? errorDeTelefono(telefono) : undefined}
                  valor={telefono}
                  onCambio={t => setTelefono(soloDigitos(t))}
                  keyboardType="number-pad"
                  maxLength={10}
                />
                <BotonGrande ligero texto={c.guardarTelefono} icono="content-save-outline" deshabilitado={ocupado} onPress={() => void corregir(v)} />
                <BotonGrande ligero texto={copy.comun.cancelar} variante="secundario" onPress={() => setCorrigiendo(null)} />
              </>
            ) : (
              <BotonGrande
                ligero
                texto={c.corregirTelefono}
                etiqueta={formatear(c.corregirTelefonoEtiqueta, { contacto: v.nombre_pila })}
                variante="secundario"
                icono="pencil-outline"
                onPress={() => {
                  setCorrigiendo(v.familiar_id);
                  setTelefono('');
                  setIntento(false);
                  setAviso(null);
                }}
              />
            ))}
        </Tarjeta>
      ))}
      <BotonGrande texto={c.agregar} icono="account-plus-outline" onPress={() => navegacion.navigate('AltaContacto', {})} />
    </Pantalla>
  );
}
