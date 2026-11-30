import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';

import { api, type DetalleAlerta } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { CampoTexto } from '../../components/CampoTexto';
import { ChipEstado } from '../../components/ChipEstado';
import { useConfirmacion } from '../../components/Dialogo';
import { Cargando, ErrorCarga } from '../../components/EstadoCarga';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { esInminente, historialDe, motivoDe, nivelDe, responsableDe, seAvisoDe, tiempoDe } from '../../copy/alertas';
import { copy, formatear } from '../../copy/es-MX';
import { enlaceParaMarcar, telefonoVisible } from '../../copy/telefono';
import type { FamiliarAreaParams } from '../../navigation/tipos';
import { usePersonaSeguida } from '../../state/personaSeguida';
import { useSesion } from '../../state/sesion';
import { useCarga } from '../../state/useCarga';
import { useTema } from '../../theme/TemaContext';
import { mensajeDeError } from '../persona/permisos';

const a = copy.alertas;
const f = copy.familiar;
/** Las acciones del familiar en esta pantalla (P08); «intento de contacto» y «911» son de Coordinación (P09). */
const ACCIONES = ['llame', 'visite', 'descarte'] as const;

/**
 * Detalle de una alerta (docs/04 §3, puntos 7 y 8d). Al entrar se abre (Notificada → En revisión) si le toca a
 * quien la ve. Las acciones son las que permite la API; si marcó «No puedo atender», solo lectura.
 */
export function DetalleAlertaFamiliar({ route, navigation }: NativeStackScreenProps<FamiliarAreaParams, 'DetalleAlerta'>) {
  const tema = useTema();
  const { alertaId } = route.params;
  const { persona } = usePersonaSeguida();
  const yo = useSesion().usuario?.id;
  const { carga, recargar, actualizar } = useCarga(() => api.alerta(alertaId), [alertaId]);
  const { confirmar, dialogo } = useConfirmacion();
  const [nota, setNota] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const abierta = useRef(false);

  // Abrir el detalle es «la reviso» (docs/01 §4): solo una vez y solo si la API lo permite.
  useEffect(() => {
    if (carga.estado !== 'ok' || abierta.current || !carga.datos.acciones_permitidas.includes('abrir')) return;
    abierta.current = true;
    void api
      .abrirAlerta(alertaId)
      .then(() => actualizar())
      .catch(() => undefined);
  }, [carga, alertaId, actualizar]);

  const registrar = async (tipo: string) => {
    if (carga.estado !== 'ok') return;
    const d = carga.datos;
    // #69: «No puedo atender» sin tenerla asignada no la pasa; «Descarté» la cierra para todos.
    const laTengo = d.responsable?.tipo === 'familiar' && d.responsable.id === yo;
    if (tipo === 'no_puedo_atender' && !(await confirmar(laTengo ? a.noPuedoConfirmar : a.noPuedoSinTenerla))) return;
    if (tipo === 'descarte') {
      const mensaje = d.acciones_permitidas.includes('no_puedo_atender')
        ? `${a.descarteConfirmar.mensaje} ${a.descarteSiNoPuede}`
        : a.descarteConfirmar.mensaje;
      if (!(await confirmar({ ...a.descarteConfirmar, mensaje }))) return;
    }
    setOcupado(true);
    setAviso(null);
    try {
      await api.registrarAccion(alertaId, tipo, nota.trim() || undefined);
      setNota('');
      setAviso(a.registrado);
      await actualizar();
    } catch (e) {
      setAviso(mensajeDeError(e));
    } finally {
      setOcupado(false);
    }
  };

  if (carga.estado === 'cargando') return <Pantalla><Cargando /></Pantalla>;
  if (carga.estado === 'error') return <Pantalla><ErrorCarga error={carga.error} reintentar={recargar} /></Pantalla>;

  const d: DetalleAlerta = carga.datos;
  // R5 (D10) es una solicitud administrativa: se atiende agregando el contacto, o se descarta con motivo.
  const esR5 = d.regla === 'R5';
  const permitidas = ACCIONES.filter(t => d.acciones_permitidas.includes(t) && (!esR5 || t === 'descarte'));
  const puedeAgregar = esR5 && d.abierta && persona.principal && d.acciones_permitidas.includes('llame');
  const puedePasarla = d.acciones_permitidas.includes('no_puedo_atender');
  const marcoNoPuedo = d.acciones.some(acc => acc.tipo === 'no_puedo_atender' && acc.actor_id === yo);
  const nivel = nivelDe(d);
  const tiempo = tiempoDe(d);
  const seAviso = seAvisoDe(d);
  const telefono = d.telefono ?? persona.telefono;

  return (
    <Pantalla alActualizar={actualizar}>
      {d.regla === 'R4' && d.abierta && (
        <Tarjeta acento="accionBorde" style={{ backgroundColor: tema.colores.accionSuave }}>
          <Texto tamano="titulo" peso="extra" accessibilityRole="header">
            {a.r4Titulo}
          </Texto>
          <Texto>{formatear(a.r4Guia, { nombre: d.persona_nombre_pila })}</Texto>
          {persona.aviso && <Texto tamano="chico">{a.r4TrasRevocar}</Texto>}
          {telefono && (
            <BotonGrande
              texto={formatear(f.llamar, { nombre: d.persona_nombre_pila })}
              etiqueta={formatear(f.llamarEtiqueta, { nombre: d.persona_nombre_pila, telefono: telefonoVisible(telefono) })}
              variante="accion"
              icono="phone"
              onPress={() => void Linking.openURL(enlaceParaMarcar(telefono))}
            />
          )}
        </Tarjeta>
      )}

      <Tarjeta acento={d.abierta ? 'bordeFuerte' : 'borde'}>
        <Texto tamano="subtitulo" peso="extra" accessibilityRole={d.regla === 'R4' && d.abierta ? undefined : 'header'}>
          {motivoDe(d)}
        </Texto>
        {nivel && <Texto peso="negrita">{nivel}</Texto>}
        <ChipEstado estado={d.estado} conExplicacion inminente={esInminente(d)} />
        <Texto>{responsableDe(d)}</Texto>
        {tiempo && <Texto peso="seminegrita">{tiempo}</Texto>}
        {seAviso && <Texto color="textoSecundario">{seAviso}</Texto>}
      </Tarjeta>

      {aviso && (
        <Tarjeta acento="terciario">
          <Texto peso="negrita" accessibilityLiveRegion="polite">
            {aviso}
          </Texto>
        </Tarjeta>
      )}

      {puedeAgregar && (
        <BotonGrande
          texto={a.agregarContacto}
          ayuda={formatear(a.agregarContactoAyuda, { nombre: d.contacto_solicitado ?? '' })}
          icono="account-plus-outline"
          onPress={() => navigation.navigate('AltaContacto', { alertaR5Id: d.id, nombre: d.contacto_solicitado ?? undefined })}
        />
      )}

      {permitidas.length > 0 ? (
        <Tarjeta>
          <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
            {a.queHizo}
          </Texto>
          <CampoTexto etiqueta={a.nota} ayuda={a.notaAyuda} valor={nota} onCambio={setNota} maxLength={500} multiline />
          {permitidas.map(tipo => (
            <BotonGrande
              key={tipo}
              texto={a.tiposAccion[tipo]}
              variante={tipo === 'descarte' ? 'secundario' : 'principal'}
              deshabilitado={ocupado || (tipo === 'descarte' && nota.trim() === '')}
              onPress={() => registrar(tipo)}
            />
          ))}
          {nota.trim() === '' && permitidas.includes('descarte') && (
            <Texto tamano="chico" color="textoSecundario">
              {a.notaFalta}
            </Texto>
          )}
          {puedePasarla && (
            <BotonGrande
              texto={a.tiposAccion.no_puedo_atender}
              variante="secundario"
              icono="account-arrow-right-outline"
              deshabilitado={ocupado}
              onPress={() => registrar('no_puedo_atender')}
            />
          )}
        </Tarjeta>
      ) : (
        <Tarjeta acento="borde">
          <Texto peso="negrita">{!d.abierta ? a.cerradaLectura : marcoNoPuedo ? a.soloLectura : responsableDe(d)}</Texto>
        </Tarjeta>
      )}

      <Tarjeta>
        <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
          {a.historial}
        </Texto>
        <View style={{ gap: tema.espacios.xs }}>
          {historialDe(d).map((linea, i) => (
            <Texto key={i} tamano="chico">
              {linea.texto}
            </Texto>
          ))}
        </View>
      </Tarjeta>
      {dialogo}
    </Pantalla>
  );
}
