import { useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Modal, Pressable, ScrollView, Vibration, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';

import { ErrorApi, api, type BannerAviso as Aviso, type MotivoVoz, type RespuestaTurno } from '../../api/client';
import { AvisoSinVoz } from '../../components/AvisoSinVoz';
import { BannerAviso } from '../../components/BannerAviso';
import { BotonCrisis } from '../../components/BotonCrisis';
import { BotonEscuchar } from '../../components/BotonEscuchar';
import { BotonGrande } from '../../components/BotonGrande';
import { CampoTexto } from '../../components/CampoTexto';
import { Chip } from '../../components/Chip';
import { useConfirmacion } from '../../components/Dialogo';
import { Cargando } from '../../components/EstadoCarga';
import { Icono } from '../../components/Icono';
import { InterruptorGrande } from '../../components/InterruptorGrande';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { APP_NAME, ASSISTANT_NAME, copy, formatear } from '../../copy/es-MX';
import { useSesion } from '../../state/sesion';
import { useTema } from '../../theme/TemaContext';
import { pedirMicrofono, permisoDelMicrofono, type Grabacion } from '../../voz/grabacion';
import { useGrabadora } from '../../voz/grabadora';
import { callar, consultarVozDelServidor, hablar, useEstadoDeVoz, useVozDelServidor } from '../../voz/voz';
import { mensajeDeError } from './permisos';

const t = copy.conversacion;
const m = copy.conversacion.microfono;
const estados = copy.platicar.estados;

type Burbuja = { de: 'cochi' | 'persona'; texto: string };

/**
 * Plática con Cochi (docs/04 §3, punto 5; D6, D9). Las burbujas viven solo en el estado de esta pantalla: no se
 * guardan en el teléfono y se borran al salir. Si la persona sale sin «Terminar plática», se cierra en segundo
 * plano para que la sesión se guarde con las mismas reglas. En crisis no hay «Terminar plática» y aparece el botón
 * de crisis; los textos de crisis son los del guion que manda la API.
 *
 * Plática por voz (P15): «Toque y hable» abre el micrófono y lo cierra al tocar de nuevo, tras ⚙ 4.5 s de silencio o
 * a los ⚙ 60 s. La grabación va a la API y se suelta; la burbuja de la persona muestra lo que se entendió. Sin
 * micrófono, sin permiso o sin servicio de voz, la persona escribe o toca una frase, como antes.
 */
export function ConversacionPersona() {
  const tema = useTema();
  const sesion = useSesion();
  const navegacion = useNavigation();
  const lista = useRef<ComponentRef<typeof ScrollView>>(null);

  const sesionId = useRef<string | null>(null);
  const terminadaRef = useRef(false);
  const enCrisisRef = useRef(false);
  const estadoVoz = useEstadoDeVoz();
  const silencioRef = useRef(sesion.silencio);
  silencioRef.current = sesion.silencio;
  const { mostrarBanner, marcarCrisis } = sesion;

  const [iniciando, setIniciando] = useState(true);
  const [burbujas, setBurbujas] = useState<Burbuja[]>([]);
  const [frases, setFrases] = useState<string[]>([]);
  const [verFrases, setVerFrases] = useState(true);
  const [sinConsentimiento, setSinConsentimiento] = useState(false);
  const [conIA, setConIA] = useState(false); // P18: en esta plática hay IA (Cochi o la señal)
  const [verPorQue, setVerPorQue] = useState(false);
  const [esperando, setEsperando] = useState(false);
  const [enCrisis, setEnCrisis] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [texto, setTexto] = useState('');
  const [escribiendo, setEscribiendo] = useState(false);
  const [pensando, setPensando] = useState(false);
  const [terminada, setTerminada] = useState(false);
  const [error, setError] = useState<{ mensaje: string; sesionPerdida: boolean } | null>(null);
  const { confirmar, dialogo } = useConfirmacion();
  const grabadora = useGrabadora(grabacion => void enviarVoz(grabacion));
  const vozDelServidor = useVozDelServidor();
  // Con el servicio de voz apagado no se ofrece el micrófono (null: todavía no se sabe; se ofrece).
  const conMicrofono = grabadora.disponible && vozDelServidor?.vozATexto !== false;
  const abriendoMicrofono = useRef(false);
  const ocupado = pensando || grabadora.grabando;

  const deCochi = useCallback((dicho: string) => {
    setBurbujas(actuales => [...actuales, { de: 'cochi', texto: dicho }]);
    if (!silencioRef.current) hablar(dicho);
  }, []);

  const iniciar = useCallback(async () => {
    setIniciando(true);
    setError(null);
    setBurbujas([]);
    terminadaRef.current = false;
    setTerminada(false);
    try {
      const inicio = await api.iniciarPlatica();
      sesionId.current = inicio.sesion_id;
      setFrases(inicio.frases_sugeridas);
      setSinConsentimiento(!inicio.consentimiento);
      setConIA(Boolean(inicio.ia_cochi || inicio.ia_clasificador));
      setVerPorQue(false);
      setEsperando(inicio.esperando_confirmacion);
      deCochi(inicio.saludo);
    } catch (e) {
      setError({ mensaje: mensajeDeError(e), sesionPerdida: true });
    } finally {
      setIniciando(false);
    }
  }, [deCochi]);

  useEffect(() => {
    void consultarVozDelServidor(); // por si el servicio de voz se prendió o se apagó desde la última plática
    void iniciar();
    return () => {
      callar();
      const id = sesionId.current;
      if (id && !terminadaRef.current) {
        terminadaRef.current = true;
        api
          .terminarPlatica(id)
          .then(cierre => cierre.banner && mostrarBanner(cierre.banner))
          .catch(() => undefined); // si ya no existe, la API la purga sola
      }
    };
  }, [iniciar, mostrarBanner]);

  const recibirAviso = (nuevo: Aviso | null) => {
    if (!nuevo) return;
    setAviso(nuevo);
    mostrarBanner(nuevo); // también queda arriba en Platicar
  };

  const recibirTurno = (respuesta: RespuestaTurno) => {
    deCochi(respuesta.respuesta);
    setEsperando(respuesta.esperando_confirmacion);
    recibirAviso(respuesta.banner);
    if (respuesta.modo_crisis && !enCrisisRef.current) {
      enCrisisRef.current = true;
      Vibration.vibrate(200); // D8: vibración suave una sola vez, cuando aparece el botón de crisis
      setEnCrisis(true);
      marcarCrisis();
    }
  };

  const fallaDelTurno = (e: unknown) => {
    const sesionPerdida = e instanceof ErrorApi && e.estado === 404;
    setError({ mensaje: sesionPerdida ? t.terminada : mensajeDeError(e), sesionPerdida });
  };

  const enviar = async (dicho: string) => {
    const limpio = dicho.trim();
    const id = sesionId.current;
    if (!limpio || !id || ocupado) return;
    setTexto('');
    setError(null);
    setVerFrases(false); // así lo último que dijo Cochi queda a la vista
    setBurbujas(actuales => [...actuales, { de: 'persona', texto: limpio }]);
    setPensando(true);
    try {
      recibirTurno(await api.turno(id, limpio));
    } catch (e) {
      fallaDelTurno(e);
    } finally {
      setPensando(false);
    }
  };

  const avisoDeVoz = (mensaje: string) => {
    setVerFrases(false); // si no, el aviso queda arriba de las frases, fuera de la vista
    setError({ mensaje, sesionPerdida: false });
  };

  const enviarVoz = async (grabacion: Grabacion | null) => {
    const id = sesionId.current;
    if (!id) return;
    if (!grabacion) return avisoDeVoz(m.errores.noCapto);
    setError(null);
    setVerFrases(false);
    setPensando(true);
    try {
      const respuesta = await api.turnoVoz(id, grabacion);
      setBurbujas(actuales => [...actuales, { de: 'persona', texto: respuesta.transcripcion }]);
      recibirTurno(respuesta);
    } catch (e) {
      const motivo = e instanceof ErrorApi ? e.motivo : undefined;
      if (motivo && motivo in m.errores) avisoDeVoz(m.errores[motivo as MotivoVoz]);
      else fallaDelTurno(e);
    } finally {
      setPensando(false);
    }
  };

  /** Antes de la primera vez, la app explica para qué es el micrófono (docs/04 §4) y luego lo pide al sistema. */
  const tocarMicrofono = async () => {
    if (grabadora.grabando) return grabadora.terminar();
    if (pensando || abriendoMicrofono.current) return;
    abriendoMicrofono.current = true;
    setError(null);
    try {
      const permiso = await permisoDelMicrofono();
      if (permiso === 'negado') return avisoDeVoz(m.sinPermiso);
      if (permiso === 'preguntar') {
        if (!(await confirmar({ titulo: m.permisoTitulo, mensaje: m.antes, confirmar: m.usar, cancelar: m.ahoraNo }))) return;
        if (!(await pedirMicrofono())) return avisoDeVoz(m.sinPermiso);
      }
      callar(); // que la voz de Cochi no quede en la grabación
      await grabadora.empezar();
    } catch {
      avisoDeVoz(m.noAbrio);
    } finally {
      abriendoMicrofono.current = false;
    }
  };

  const terminar = async () => {
    const id = sesionId.current;
    if (!id) return;
    setPensando(true);
    try {
      const cierre = await api.terminarPlatica(id);
      terminadaRef.current = true;
      setTerminada(true);
      deCochi(cierre.cierre);
      recibirAviso(cierre.banner);
    } catch (e) {
      setError({ mensaje: mensajeDeError(e), sesionPerdida: e instanceof ErrorApi && e.estado === 404 });
    } finally {
      setPensando(false);
    }
  };

  const estadoSinMicrofono = pensando ? estados.pensando : escribiendo ? estados.escribiendo : estados.lista;
  const ultimaDeCochi = [...burbujas].reverse().find(b => b.de === 'cochi');
  const puedeEscribir = !terminada && !iniciando && !(error?.sesionPerdida ?? false);

  return (
    // P20 (#43): como en WhatsApp, la caja de texto sube pegada al teclado y la plática se encoge sobre ella.
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: tema.colores.fondo }}>
      {(sinConsentimiento || aviso || conIA) && (
        // Fijos arriba (docs/04 §3, punto 5): la plática se desplaza sola hasta el final y se perderían de vista.
        <View style={{ padding: tema.espacios.s, gap: tema.espacios.s, backgroundColor: tema.colores.superficie }}>
          {sinConsentimiento && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espacios.s, paddingHorizontal: tema.espacios.s }}>
              <Icono nombre="information-outline" tamano={tema.tamanos.subtitulo} color={tema.colores.texto} />
              <Texto peso="negrita" style={{ flexShrink: 1 }}>
                {t.sinGuardar}
              </Texto>
            </View>
          )}
          {aviso && <BannerAviso aviso={aviso} />}
          {conIA && (
            <AvisoIA abierto={verPorQue} onAlternar={() => setVerPorQue(v => !v)} />
          )}
        </View>
      )}
      <ScrollView
        ref={lista}
        onContentSizeChange={() => lista.current?.scrollToEnd({ animated: false })}
        onLayout={() => lista.current?.scrollToEnd({ animated: false })} // la última burbuja, a la vista con el teclado
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: tema.espacios.m, gap: tema.espacios.m }}
      >
        {estadoVoz === 'sin_voz' ? (
          <AvisoSinVoz />
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: tema.espacios.s }}>
            <Texto peso="negrita" importantForAccessibility="no" accessibilityElementsHidden>
              {formatear(t.vozDeCochi, { asistente: ASSISTANT_NAME })}
            </Texto>
            <InterruptorGrande
              etiqueta={formatear(t.vozDeCochi, { asistente: ASSISTANT_NAME })}
              activo={!sesion.silencio}
              onCambio={() => {
                if (!sesion.silencio) callar();
                sesion.alternarSilencio();
              }}
            />
          </View>
        )}

        {iniciando && <Cargando />}
        {burbujas.map((b, i) => (
          <Globo key={i} burbuja={b} />
        ))}
        {ultimaDeCochi && (
          <BotonEscuchar
            texto={ultimaDeCochi.texto}
            tema={formatear(t.ultimoDeCochi, { asistente: ASSISTANT_NAME })}
          />
        )}
        {error && (
          <Tarjeta acento="accionBorde">
            <Texto peso="negrita" accessibilityRole="alert">
              {error.mensaje}
            </Texto>
            {error.sesionPerdida && <BotonGrande texto={t.otraPlatica} icono="refresh" onPress={iniciar} />}
          </Tarjeta>
        )}

        {puedeEscribir && !enCrisis && frases.length > 0 && (
          <View style={{ gap: tema.espacios.s }}>
            <BotonGrande
              texto={verFrases ? t.ocultarFrases : t.verFrases}
              variante="secundario"
              icono={verFrases ? 'chevron-up' : 'chevron-down'}
              onPress={() => setVerFrases(v => !v)}
            />
            {verFrases && (
              <>
                <Texto peso="negrita">{t.frases}</Texto>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tema.espacios.s }}>
                  {frases.map(frase => (
                    <FraseSugerida key={frase} frase={frase} deshabilitada={ocupado} onPress={() => enviar(frase)} />
                  ))}
                </View>
              </>
            )}
          </View>
        )}
      </ScrollView>

      <View
        style={{
          padding: tema.espacios.m,
          gap: tema.espacios.s,
          backgroundColor: tema.colores.superficie,
          borderTopWidth: tema.bordes.grueso,
          borderTopColor: tema.colores.bordeFuerte,
        }}
      >
        {terminada ? (
          <BotonGrande texto={t.volver} icono="home-heart" onPress={() => navegacion.goBack()} />
        ) : (
          puedeEscribir && (
            <>
              {esperando && (
                <View style={{ flexDirection: 'row', gap: tema.espacios.s }}>
                  <View style={{ flex: 1 }}>
                    <BotonGrande texto={copy.comun.si} icono="check" deshabilitado={ocupado} onPress={() => enviar(copy.comun.si)} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <BotonGrande
                      texto={copy.comun.no}
                      icono="close"
                      variante="secundario"
                      deshabilitado={ocupado}
                      onPress={() => enviar(copy.comun.no)}
                    />
                  </View>
                </View>
              )}
              <View accessibilityLiveRegion="polite">
                {conMicrofono ? (
                  // El botón también dice el estado (Toque y hable · Escuchando · Pensando): una fila menos abajo.
                  <BotonGrande
                    texto={grabadora.grabando ? m.escuchando : pensando ? estados.pensando : m.hablar}
                    etiqueta={
                      grabadora.grabando
                        ? m.escuchandoEtiqueta
                        : pensando
                          ? estados.pensando
                          : formatear(m.hablarEtiqueta, { asistente: ASSISTANT_NAME })
                    }
                    icono={grabadora.grabando ? 'stop-circle-outline' : pensando ? 'dots-horizontal' : 'microphone'}
                    variante={grabadora.grabando ? 'secundario' : 'principal'}
                    deshabilitado={pensando}
                    onPress={() => void tocarMicrofono()}
                  />
                ) : (
                  <Chip
                    texto={estadoSinMicrofono}
                    icono={pensando ? 'dots-horizontal' : escribiendo ? 'pencil' : 'ear-hearing'}
                    tono="primario"
                  />
                )}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: tema.espacios.s }}>
                <View style={{ flex: 1 }}>
                  <CampoTexto
                    etiqueta={t.escribir}
                    placeholder={t.ejemplo}
                    valor={texto}
                    onCambio={setTexto}
                    maxLength={1000}
                    returnKeyType="send"
                    submitBehavior="submit"
                    onSubmitEditing={() => enviar(texto)}
                    onFocus={() => setEscribiendo(true)}
                    onBlur={() => setEscribiendo(false)}
                  />
                </View>
                <Pressable
                  onPress={() => enviar(texto)}
                  disabled={ocupado || texto.trim() === ''}
                  accessibilityRole="button"
                  accessibilityLabel={t.enviar}
                  accessibilityState={{ disabled: ocupado || texto.trim() === '' }}
                  style={{
                    width: tema.tactil,
                    height: tema.tactil,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: tema.bordes.radio,
                    borderWidth: tema.bordes.grueso,
                    borderColor: tema.colores.bordeFuerte,
                    backgroundColor: tema.colores.primario,
                    opacity: ocupado || texto.trim() === '' ? 0.55 : 1,
                  }}
                >
                  <Icono nombre="send" tamano={tema.tamanos.subtitulo} color={tema.colores.sobrePrimario} />
                </Pressable>
              </View>
              {!enCrisis && (
                <BotonGrande
                  texto={t.terminar}
                  variante="secundario"
                  icono="stop-circle-outline"
                  deshabilitado={ocupado}
                  onPress={terminar}
                />
              )}
            </>
          )
        )}
        {enCrisis && <BotonCrisis />}
      </View>
      {dialogo}
    </KeyboardAvoidingView>
  );
}

/** Burbuja grande: Cochi a la izquierda, la persona a la derecha; el lector anuncia quién habla. */
function Globo({ burbuja }: { burbuja: Burbuja }) {
  const tema = useTema();
  const esCochi = burbuja.de === 'cochi';
  const etiqueta = esCochi
    ? formatear(t.burbujaCochi, { asistente: ASSISTANT_NAME, texto: burbuja.texto })
    : formatear(t.burbujaPersona, { texto: burbuja.texto });
  return (
    <View
      accessible
      accessibilityLabel={etiqueta}
      style={{
        alignSelf: esCochi ? 'flex-start' : 'flex-end',
        maxWidth: '88%',
        padding: tema.espacios.m,
        borderWidth: tema.bordes.grueso,
        borderColor: esCochi ? tema.colores.primario : tema.colores.bordeFuerte,
        borderRadius: tema.bordes.radio,
        backgroundColor: esCochi ? tema.colores.primarioSuave : tema.colores.superficie,
      }}
    >
      <Texto>{burbuja.texto}</Texto>
    </View>
  );
}

function FraseSugerida({ frase, deshabilitada, onPress }: { frase: string; deshabilitada: boolean; onPress: () => void }) {
  const tema = useTema();
  return (
    <Pressable
      onPress={onPress}
      disabled={deshabilitada}
      accessibilityRole="button"
      accessibilityLabel={frase}
      style={{
        minHeight: tema.tactil,
        maxWidth: '100%',
        justifyContent: 'center',
        paddingHorizontal: tema.espacios.m,
        paddingVertical: tema.espacios.xs,
        borderWidth: tema.bordes.delgado,
        borderColor: tema.colores.primario,
        borderRadius: tema.bordes.radio,
        backgroundColor: tema.colores.superficie,
        opacity: deshabilitada ? 0.55 : 1,
      }}
    >
      <Texto tamano="chico" peso="seminegrita" style={{ flexShrink: 1 }}>
        {frase}
      </Texto>
    </Pressable>
  );
}

/**
 * P18: en esta plática hay inteligencia artificial (decisión del equipo, 26/11). Ícono y texto, fijo arriba; al
 * tocarlo, «Qué pasa con lo que platica» se abre en una ventana encima, para no quitarle espacio a la plática.
 */
function AvisoIA({ abierto, onAlternar }: { abierto: boolean; onAlternar: () => void }) {
  const tema = useTema();
  const explicacion = formatear(copy.permisos.voz.texto, { app: APP_NAME });
  return (
    <>
      <Pressable
        onPress={onAlternar}
        accessibilityRole="button"
        accessibilityLabel={formatear(t.avisoIAEtiqueta, { asistente: ASSISTANT_NAME })}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: tema.espacios.s,
          paddingHorizontal: tema.espacios.s,
          minHeight: tema.tactil,
        }}
      >
        <Icono nombre="robot-outline" tamano={tema.tamanos.subtitulo} color={tema.colores.primario} />
        <Texto peso="negrita" style={{ flexShrink: 1 }}>
          {formatear(t.avisoIA, { asistente: ASSISTANT_NAME })}
        </Texto>
        <Icono nombre="information-outline" tamano={tema.tamanos.subtitulo} color={tema.colores.texto} />
      </Pressable>
      <Modal visible={abierto} transparent animationType="none" onRequestClose={onAlternar}>
        <View style={{ flex: 1, justifyContent: 'center', padding: tema.espacios.l, backgroundColor: 'rgba(0,0,0,0.55)' }}>
          <View
            accessibilityViewIsModal
            style={{
              maxHeight: '90%',
              backgroundColor: tema.colores.superficie,
              borderColor: tema.colores.bordeFuerte,
              borderWidth: tema.bordes.grueso,
              borderRadius: tema.bordes.radio,
              boxShadow: tema.sombra,
            }}
          >
            <ScrollView contentContainerStyle={{ padding: tema.espacios.l, gap: tema.espacios.m }}>
              <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
                {copy.permisos.voz.titulo}
              </Texto>
              <Texto>{explicacion}</Texto>
              <BotonEscuchar texto={explicacion} tema={copy.permisos.voz.titulo} />
              <BotonGrande texto={t.avisoIACerrar} icono="close" onPress={onAlternar} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}
