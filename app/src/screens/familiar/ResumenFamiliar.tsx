import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import { Linking, View } from 'react-native';

import { ErrorApi, api, type AlertaVista, type Continuidad, type Evolucion, type LineaBase, type MedicamentosDeHoy, type Pendientes, type Tendencia } from '../../api/client';
import { Avatar } from '../../components/Avatar';
import { BotonGrande } from '../../components/BotonGrande';
import { useConfirmacion } from '../../components/Dialogo';
import { Cargando, ErrorCarga } from '../../components/EstadoCarga';
import { Icono } from '../../components/Icono';
import { Leyenda } from '../../components/Leyenda';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { copy, formatear } from '../../copy/es-MX';
import { diaCorto } from '../../copy/fechas';
import type { FamiliarAreaParams } from '../../navigation/tipos';
import { usePersonaSeguida } from '../../state/personaSeguida';
import { useCarga } from '../../state/useCarga';
import { useTema } from '../../theme/TemaContext';
import { mensajeDeError } from '../persona/permisos';
import { ICONO_SENAL, nombreDeSenal, senalEnFrase } from './senales';

const f = copy.familiar;
export const REFRESCO_MS = 30_000;

type Datos = {
  tendencia: Tendencia;
  continuidad: Continuidad;
  lineaBase: LineaBase;
  evolucion: Evolucion;
  pendientes: number;
  conAlertaAbierta: boolean;
  medicamentos: MedicamentosDeHoy | null;
};

async function cargarResumen(id: string): Promise<Datos> {
  const sinPermiso = (e: unknown) => (e instanceof ErrorApi && e.estado === 403 ? null : Promise.reject(e));
  const [tendencia, continuidad, lineaBase, evolucion, pendientes, { alertas }, medicamentos] = await Promise.all([
    api.tendencia(id),
    api.continuidad(id),
    api.lineaBase(id),
    api.evolucion(id),
    api.pendientes(),
    api.alertas(),
    api.medicamentos(id).catch(sinPermiso), // solo con el permiso `medicamentos`
  ]);
  const deEsta = (a: AlertaVista) => a.persona_id === id;
  return {
    tendencia,
    continuidad,
    lineaBase,
    evolucion,
    pendientes: contarPendientes(pendientes, alertas.filter(deEsta)),
    conAlertaAbierta: alertas.some(a => deEsta(a) && a.abierta && a.regla !== 'R5'),
    medicamentos,
  };
}

function contarPendientes(pendientes: Pendientes, deEsta: AlertaVista[]): number {
  const ids = new Set(deEsta.map(a => a.id));
  return pendientes.alertas.filter(id => ids.has(id)).length;
}

/**
 * C · Resumen (docs/04 §3, punto 8) para el familiar principal. Fila de 7 días con ícono y palabra, sin confianza;
 * el resumen con la confianza; leyenda fija visible sin desplazar. Sin semáforo, puntajes, porcentajes ni gráficas
 * con valores (docs/04 §1 y §2). Se actualiza al entrar y cada 30 s (para ver el reloj de la demo).
 */
export function ResumenFamiliar() {
  const tema = useTema();
  const { persona } = usePersonaSeguida();
  const id = persona.persona_id;
  const navegacion = useNavigation<NativeStackNavigationProp<FamiliarAreaParams>>();
  const { carga, recargar, actualizar } = useCarga(() => cargarResumen(id), [id]);
  const { confirmar, dialogo } = useConfirmacion();
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void actualizar();
      const intervalo = setInterval(() => void actualizar(), REFRESCO_MS);
      return () => clearInterval(intervalo);
    }, [actualizar]),
  );

  const pedirApoyo = async () => {
    const textos = { ...f.apoyoConfirmar, mensaje: formatear(f.apoyoConfirmar.mensaje, { nombre: persona.nombre_pila }) };
    if (!(await confirmar(textos))) return;
    setOcupado(true);
    setAviso(null);
    try {
      await api.apoyoHumano(id);
      setAviso(f.apoyoListo);
      await actualizar();
    } catch (e) {
      setAviso(e instanceof ErrorApi && e.estado === 409 ? formatear(f.apoyoNoSePudo, { nombre: persona.nombre_pila }) : mensajeDeError(e));
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Pantalla cabecera={<Leyenda />}>
      {carga.estado === 'cargando' && <Cargando />}
      {carga.estado === 'error' && <ErrorCarga error={carga.error} reintentar={recargar} />}
      {carga.estado === 'ok' &&
        (() => {
          const d = carga.datos;
          const conPlatica = d.tendencia.dias.filter(dia => dia.mostrar_como !== 'sin_platica');
          const ultima = conPlatica.at(-1);
          return (
            <>
              <Tarjeta acento="primario">
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espacios.m }}>
                  <Avatar nombre={persona.alias} />
                  <View style={{ flex: 1 }}>
                    <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
                      {persona.alias}
                    </Texto>
                    <Texto color="textoSecundario">
                      {ultima ? formatear(f.ultimaPlatica, { fecha: diaCorto(ultima.fecha) }) : f.sinPlaticaSemana}
                    </Texto>
                  </View>
                </View>
                {persona.telefono && (
                  <BotonGrande
                    texto={formatear(f.llamar, { nombre: persona.nombre_pila })}
                    etiqueta={formatear(f.llamarEtiqueta, { nombre: persona.nombre_pila, telefono: persona.telefono })}
                    variante="accion"
                    icono="phone"
                    onPress={() => void Linking.openURL(`tel:${persona.telefono?.replace(/[^\d+]/g, '')}`)}
                  />
                )}
              </Tarjeta>

              <Tarjeta>
                <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
                  {f.semana}
                </Texto>
                {d.tendencia.dias.map(dia => {
                  const senal = dia.mostrar_como === 'sin_platica' ? f.sinPlatica : dia.mostrar_como === 'inconcluso' ? copy.fijos.inconcluso : nombreDeSenal(dia.senal ?? '');
                  const icono = dia.mostrar_como === 'sin_platica' ? 'minus' : ICONO_SENAL[dia.mostrar_como === 'inconcluso' ? 'inconcluso' : (dia.senal ?? '')] ?? 'circle-outline';
                  return (
                    <View
                      key={dia.fecha}
                      accessible
                      accessibilityLabel={formatear(f.dia, { dia: diaCorto(dia.fecha), senal })}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: tema.espacios.s,
                        minHeight: 44,
                        paddingHorizontal: tema.espacios.s,
                        borderRadius: tema.bordes.radioChico,
                        backgroundColor: dia.mostrar_como === 'sin_platica' ? tema.colores.fondo : tema.colores.neutro,
                      }}
                    >
                      <Texto peso="negrita" style={{ width: 72 }}>
                        {diaCorto(dia.fecha)}
                      </Texto>
                      <Icono nombre={icono} tamano={tema.tamanos.subtitulo} color={tema.colores.texto} />
                      <Texto color={dia.mostrar_como === 'sin_platica' ? 'textoSecundario' : 'texto'}>{senal}</Texto>
                    </View>
                  );
                })}
              </Tarjeta>

              <Tarjeta>
                <Texto tamano="subtitulo" peso="extra">
                  {d.tendencia.resumen
                    ? formatear(f.resumen, {
                        senal: senalEnFrase(d.tendencia.resumen.senal),
                        dias: d.tendencia.resumen.dias,
                        de: d.tendencia.resumen.de,
                        confianza: copy.senales.confianzas[d.tendencia.resumen.confianza],
                      })
                    : f.sinResumen}
                </Texto>
                <Texto>{formatear(f.diasConPlatica, { dias: d.continuidad.dias_con_platica, de: d.continuidad.de })}</Texto>
                <Texto>{formatear(f.alertasPendientes, { n: d.pendientes })}</Texto>
                {d.evolucion.de > 0 && (
                  <>
                    <Texto>
                      {formatear(d.evolucion.de === 1 ? f.leAyudoDeUna : f.leAyudo, { ayudo: d.evolucion.ayudo, de: d.evolucion.de })}
                    </Texto>
                    <Texto tamano="chico" color="textoSecundario">
                      {f.leAyudoDetalle}
                    </Texto>
                  </>
                )}
                {d.medicamentos && (
                  <Texto>
                    {formatear(f.tomasHoy, {
                      confirmadas: d.medicamentos.hoy.confirmadas,
                      programadas: d.medicamentos.hoy.programadas,
                    })}
                  </Texto>
                )}
              </Tarjeta>

              <Tarjeta>
                <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
                  {f.habitual}
                </Texto>
                {!d.lineaBase.disponible ? (
                  <Texto color="textoSecundario">{f.habitualPronto}</Texto>
                ) : d.lineaBase.cambios.length === 0 ? (
                  <Texto>{f.habitualSinCambios}</Texto>
                ) : (
                  d.lineaBase.cambios.map(c => {
                    // Del malestar solo se guarda si lo mencionó (sí/no): no es una «señal» (docs/02 §1).
                    const malestar = c.senal === 'malestar_fisico';
                    const mas = malestar ? f.habitualMasMalestar : f.habitualMas;
                    const menos = malestar ? f.habitualMenosMalestar : f.habitualMenos;
                    return (
                      <Texto key={c.senal}>
                        {formatear(c.cambio === 'mas' ? mas : menos, {
                          senal: senalEnFrase(c.senal),
                          esta: c.esta_semana,
                          habitual: c.habitual,
                        })}
                      </Texto>
                    );
                  })
                )}
              </Tarjeta>

              {aviso && (
                <Tarjeta acento="terciario">
                  <Texto peso="negrita" accessibilityLiveRegion="polite">
                    {aviso}
                  </Texto>
                </Tarjeta>
              )}
              <BotonGrande
                texto={f.apoyo}
                variante="secundario"
                icono="account-supervisor-outline"
                deshabilitado={ocupado || !d.conAlertaAbierta}
                onPress={pedirApoyo}
              />
              <Texto tamano="chico" color="textoSecundario">
                {d.conAlertaAbierta ? formatear(f.apoyoAyuda, { nombre: persona.nombre_pila }) : f.apoyoSinAlerta}
              </Texto>
              <BotonGrande
                texto={formatear(copy.fichaFamiliar.abrir, { nombre: persona.nombre_pila })}
                variante="secundario"
                icono="account-heart-outline"
                onPress={() => navegacion.navigate('Ficha')}
              />
            </>
          );
        })()}
      {dialogo}
    </Pantalla>
  );
}
