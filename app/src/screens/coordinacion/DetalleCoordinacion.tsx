import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { api, type DetalleAlerta, type VistaAlerta } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { CampoTexto } from '../../components/CampoTexto';
import { ChipEstado } from '../../components/ChipEstado';
import { useConfirmacion } from '../../components/Dialogo';
import { Cargando, ErrorCarga } from '../../components/EstadoCarga';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { historialDe, motivoDe, nivelDe } from '../../copy/alertas';
import { copy, formatear } from '../../copy/es-MX';
import { enlaceParaMarcar, telefonoVisible } from '../../copy/telefono';
import { fechaHora } from '../../copy/fechas';
import type { CoordinacionAreaParams } from '../../navigation/tipos';
import { useCarga } from '../../state/useCarga';
import { useTema } from '../../theme/TemaContext';
import { mensajeDeError } from '../persona/permisos';
import { AvisoServicio, HorarioCobertura, usePerfilCoordinacion } from './AvisoHorario';
import { esInminente, intentosDe, tiempoParaCoordinacion } from './coordinacion';

const c = copy.coordinacion;
const f = copy.familiar;

/**
 * Detalle para Coordinación (docs/04 §3, punto 9; docs/05 escenarios 2 y 9). Registra intentos de contacto (no
 * cierran), «Atendida» o «Descartada» con nota (cierran) y, solo en R4 inminente, «Registré llamada al 911» con el
 * domicilio de emergencia autorizado. Lo que puede hacer lo dice la API (`acciones_permitidas`). Al cerrarse, la
 * alerta ya no es de Coordinación: se muestra el resultado y se vuelve a la lista.
 */
export function DetalleCoordinacion({
  route,
  navigation,
}: NativeStackScreenProps<CoordinacionAreaParams, 'DetalleAlerta'>) {
  const tema = useTema();
  const { alertaId } = route.params;
  const { carga, recargar, actualizar } = useCarga(() => api.alerta(alertaId), [alertaId]);
  const { confirmar, dialogo } = useConfirmacion();
  const [nota, setNota] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [cerrada, setCerrada] = useState<VistaAlerta | null>(null);
  const perfil = usePerfilCoordinacion();

  const registrar = async (tipo: string, listo: string | null = null) => {
    if (tipo === 'llamo_911' && !(await confirmar(c.llamo911Confirmar))) return;
    setOcupado(true);
    setAviso(null);
    try {
      const vista = await api.registrarAccion(alertaId, tipo, nota.trim() || undefined);
      setNota('');
      if (!vista.abierta) {
        setCerrada(vista); // ya no la ve: no se vuelve a pedir
        return;
      }
      setAviso(listo);
      await actualizar();
    } catch (e) {
      setAviso(mensajeDeError(e));
    } finally {
      setOcupado(false);
    }
  };

  if (cerrada) {
    return (
      <Pantalla>
        <Tarjeta acento="primario">
          <ChipEstado estado={cerrada.estado} conExplicacion />
          <Texto tamano="subtitulo" peso="extra" accessibilityLiveRegion="polite">
            {formatear(c.cerrada, {
              nombre: cerrada.persona_nombre_pila,
              estado: cerrada.estado,
              fecha: cerrada.cerrada_en ? fechaHora(cerrada.cerrada_en) : '',
            })}
          </Texto>
          <Texto>{c.cerradaDetalle}</Texto>
          <BotonGrande texto={c.volver} icono="arrow-left" onPress={() => navigation.goBack()} />
        </Tarjeta>
      </Pantalla>
    );
  }
  if (carga.estado === 'cargando')
    return (
      <Pantalla>
        <Cargando />
      </Pantalla>
    );
  if (carga.estado === 'error')
    return (
      <Pantalla>
        <ErrorCarga error={carga.error} reintentar={recargar} />
      </Pantalla>
    );

  const d: DetalleAlerta = carga.datos;
  const inminente = esInminente(d);
  const puede = (tipo: string) => d.acciones_permitidas.includes(tipo);
  const sinNota = nota.trim() === '';
  const nivel = nivelDe(d);
  const tiempo = tiempoParaCoordinacion(d);

  return (
    <Pantalla alActualizar={actualizar}>
      {inminente && (
        <Tarjeta acento="accionBorde" style={{ backgroundColor: tema.colores.accionSuave }}>
          <Texto tamano="titulo" peso="extra" accessibilityRole="header">
            {c.inminenteTitulo}
          </Texto>
          {tiempo && (
            <Texto tamano="subtitulo" peso="extra">
              {tiempo}
            </Texto>
          )}
          <Texto>{formatear(c.inminenteGuia, { nombre: d.persona_nombre_pila })}</Texto>
          {d.domicilio_emergencia && (
            <View style={{ gap: tema.espacios.xs }}>
              <Texto peso="extra">{c.domicilio}</Texto>
              <Texto peso="negrita">{d.domicilio_emergencia}</Texto>
              <Texto tamano="chico">
                {formatear(c.domicilioAyuda, { nombre: d.persona_nombre_pila })}
              </Texto>
            </View>
          )}
        </Tarjeta>
      )}

      <Tarjeta acento="bordeFuerte">
        <Texto tamano="subtitulo" peso="extra" accessibilityRole={inminente ? undefined : 'header'}>
          {d.persona_nombre_pila}
        </Texto>
        <Texto>{formatear(c.idSeudonimo, { id: d.persona_id })}</Texto>
        {nivel && !inminente && <Texto peso="extra">{nivel}</Texto>}
        <Texto>{motivoDe(d)}</Texto>
        <ChipEstado estado={d.estado} conExplicacion inminente={inminente} />
        {!inminente && tiempo && <Texto peso="seminegrita">{tiempo}</Texto>}
        <Texto tamano="chico">
          {formatear(c.pendienteDesde, { fecha: fechaHora(d.inicio_responsable) })}
        </Texto>
        <Texto tamano="chico">{intentosDe(d)}</Texto>
        {d.telefono && (
          <>
            <Texto>{formatear(c.telefono, { telefono: telefonoVisible(d.telefono) })}</Texto>
            <BotonGrande
              texto={formatear(f.llamar, { nombre: d.persona_nombre_pila })}
              etiqueta={formatear(f.llamarEtiqueta, {
                nombre: d.persona_nombre_pila,
                telefono: telefonoVisible(d.telefono),
              })}
              variante="accion"
              icono="phone"
              onPress={() => void Linking.openURL(enlaceParaMarcar(d.telefono ?? ''))}
            />
          </>
        )}
      </Tarjeta>

      <AvisoServicio perfil={perfil} />

      {aviso && (
        <Tarjeta acento="terciario">
          <Texto peso="negrita" accessibilityLiveRegion="polite">
            {aviso}
          </Texto>
        </Tarjeta>
      )}

      <Tarjeta>
        <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
          {c.queHizo}
        </Texto>
        <CampoTexto
          etiqueta={c.nota}
          ayuda={c.notaAyuda}
          valor={nota}
          onCambio={setNota}
          maxLength={500}
          multiline
        />
        {puede('intento_contacto') && (
          <BotonGrande
            texto={c.intento}
            ayuda={c.intentoAyuda}
            variante="secundario"
            icono="phone-missed-outline"
            deshabilitado={ocupado}
            onPress={() => registrar('intento_contacto', c.intentoRegistrado)}
          />
        )}
        {puede('llamo_911') && (
          <BotonGrande
            texto={c.llamo911}
            ayuda={c.llamo911Ayuda}
            variante="accion"
            icono="phone-alert-outline"
            deshabilitado={ocupado}
            onPress={() => registrar('llamo_911', c.llamadaRegistrada)}
          />
        )}
        {puede('llame') && (
          <BotonGrande
            texto={c.atendida}
            ayuda={c.atendidaAyuda}
            icono="check"
            deshabilitado={ocupado || sinNota}
            onPress={() => registrar('llame')}
          />
        )}
        {puede('descarte') && (
          <BotonGrande
            texto={c.descartada}
            ayuda={c.descartadaAyuda}
            variante="secundario"
            icono="close"
            deshabilitado={ocupado || sinNota}
            onPress={() => registrar('descarte')}
          />
        )}
        {sinNota && (puede('llame') || puede('descarte')) && (
          <Texto tamano="chico" color="textoSecundario">
            {c.notaFalta}
          </Texto>
        )}
      </Tarjeta>

      <Tarjeta>
        <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
          {copy.alertas.historial}
        </Texto>
        <View style={{ gap: tema.espacios.xs }}>
          {historialDe(d).map((linea, i) => (
            <Texto key={i} tamano="chico">
              {linea.texto}
            </Texto>
          ))}
        </View>
      </Tarjeta>
      <HorarioCobertura perfil={perfil} />
      {dialogo}
    </Pantalla>
  );
}
