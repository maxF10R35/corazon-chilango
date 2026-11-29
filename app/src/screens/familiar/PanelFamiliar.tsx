import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useRef, useState } from 'react';
import { Linking, View } from 'react-native';

import { ErrorApi, api, type AlertaVista, type Evolucion, type LineaBase, type MedicamentosDeHoy, type Pendientes, type Tendencia } from '../../api/client';
import { Avatar } from '../../components/Avatar';
import { BotonGrande } from '../../components/BotonGrande';
import { useConfirmacion } from '../../components/Dialogo';
import { Cargando, ErrorCarga } from '../../components/EstadoCarga';
import { Leyenda } from '../../components/Leyenda';
import { Pantalla } from '../../components/Pantalla';
import { SelectorPeriodo, type Semanas } from '../../components/SelectorPeriodo';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { copy, formatear } from '../../copy/es-MX';
import { enlaceParaMarcar, telefonoVisible } from '../../copy/telefono';
import { diaCorto } from '../../copy/fechas';
import type { FamiliarAreaParams } from '../../navigation/tipos';
import { usePersonaSeguida } from '../../state/personaSeguida';
import { useCarga } from '../../state/useCarga';
import { useTema } from '../../theme/TemaContext';
import { mensajeDeError } from '../persona/permisos';
import { GraficaAyudo, GraficaContinuidad, GraficaHabitual, GraficaSenales } from './GraficasPanel';

const f = copy.familiar;
const p = copy.panelFamiliar;
export const REFRESCO_MS = 15_000; // P22 (#53): antes 30 s

type Datos = {
  tendencia: Tendencia;
  lineaBase: LineaBase;
  evolucion: Evolucion;
  pendientes: number;
  conAlertaAbierta: boolean;
  medicamentos: MedicamentosDeHoy | null;
};

async function cargarPanel(id: string): Promise<Datos> {
  const sinPermiso = (e: unknown) => (e instanceof ErrorApi && e.estado === 403 ? null : Promise.reject(e));
  const [tendencia, lineaBase, evolucion, pendientes, { alertas }, medicamentos] = await Promise.all([
    api.tendencia(id),
    api.lineaBase(id),
    api.evolucion(id),
    api.pendientes(),
    api.alertas(),
    api.medicamentos(id).catch(sinPermiso), // solo con el permiso `medicamentos`
  ]);
  const deEsta = (a: AlertaVista) => a.persona_id === id;
  return {
    tendencia,
    lineaBase,
    evolucion,
    pendientes: contarPendientes(pendientes, alertas.filter(deEsta)),
    conAlertaAbierta: alertas.some(a => deEsta(a) && a.abierta && a.regla !== 'R5'),
    medicamentos,
  };
}

/** Lo que cambia con «2 semanas | 4 semanas»: se pide aparte para no recargar todo el panel. */
async function cargarPeriodo(id: string, semanas: Semanas) {
  const [senales, continuidad] = await Promise.all([api.senalesPeriodo(id, semanas === 2 ? 14 : 28), api.continuidadSemanal(id, semanas)]);
  return { dias: senales.dias, semanas: continuidad.semanas };
}

function contarPendientes(pendientes: Pendientes, deEsta: AlertaVista[]): number {
  const ids = new Set(deEsta.map(a => a.id));
  return pendientes.alertas.filter(id => ids.has(id)).length;
}

/**
 * C · Panel del familiar principal (P19, antes «Resumen»; docs/04 §3 punto 8). Leyenda fija visible sin desplazar;
 * cuatro gráficas que se tocan, cada una con su versión en texto, en un periodo de 2 o 4 semanas; acceso a «Eventos
 * de {nombre}»; alertas pendientes y «Solicitar apoyo humano»; con el permiso `medicamentos`, las tomas de hoy y
 * «Proponer un medicamento». Sin semáforo, puntajes, porcentajes ni escalas (docs/04 §1). Se actualiza al entrar y
 * cada 30 s (para ver el reloj de la demo).
 */
export function PanelFamiliar() {
  const tema = useTema();
  const { persona } = usePersonaSeguida();
  const id = persona.persona_id;
  const navegacion = useNavigation<NativeStackNavigationProp<FamiliarAreaParams>>();
  const [semanas, setSemanas] = useState<Semanas>(2);
  const { carga, recargar, actualizar } = useCarga(() => cargarPanel(id), [id]);
  const periodo = useCarga(() => cargarPeriodo(id, semanas), [id, semanas]);
  // El refresco cada 30 s usa siempre el periodo elegido, sin reiniciarse (ni recargar todo) al cambiarlo.
  const actualizarPeriodo = useRef(periodo.actualizar);
  actualizarPeriodo.current = periodo.actualizar;
  const { confirmar, dialogo } = useConfirmacion();
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useFocusEffect(
    useCallback(() => {
      const todo = () => {
        void actualizar();
        void actualizarPeriodo.current();
      };
      todo();
      const intervalo = setInterval(todo, REFRESCO_MS);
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
    <Pantalla alActualizar={() => Promise.all([actualizar(), periodo.actualizar()])} cabecera={<Leyenda />}>
      {carga.estado === 'cargando' && <Cargando />}
      {carga.estado === 'error' && <ErrorCarga error={carga.error} reintentar={recargar} />}
      {carga.estado === 'ok' &&
        (() => {
          const d = carga.datos;
          const ultima = d.tendencia.dias.filter(dia => dia.mostrar_como !== 'sin_platica').at(-1);
          const propuestos = d.medicamentos?.medicamentos.filter(m => m.estado === 'propuesto') ?? [];
          const activos = d.medicamentos?.medicamentos.filter(m => m.estado === 'activo') ?? [];
          return (
            <>
              <Tarjeta ligera acento="primario">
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
                    ligero
                    texto={formatear(f.llamar, { nombre: persona.nombre_pila })}
                    etiqueta={formatear(f.llamarEtiqueta, { nombre: persona.nombre_pila, telefono: telefonoVisible(persona.telefono) })}
                    variante="accion"
                    icono="phone"
                    onPress={() => void Linking.openURL(enlaceParaMarcar(persona.telefono ?? ''))}
                  />
                )}
              </Tarjeta>

              <SelectorPeriodo semanas={semanas} onCambio={setSemanas} />
              {periodo.carga.estado === 'cargando' && <Cargando />}
              {periodo.carga.estado === 'error' && <ErrorCarga error={periodo.carga.error} reintentar={periodo.recargar} />}
              {periodo.carga.estado === 'ok' && (
                <>
                  <GraficaSenales dias={periodo.carga.datos.dias} resumen={d.tendencia.resumen} />
                  <GraficaContinuidad semanas={periodo.carga.datos.semanas} />
                </>
              )}
              <GraficaHabitual lineaBase={d.lineaBase} />
              <GraficaAyudo evolucion={d.evolucion} />

              <BotonGrande
                ligero
                texto={formatear(p.eventos, { nombre: persona.nombre_pila })}
                ayuda={p.eventosAyuda}
                variante="secundario"
                icono="timeline-text-outline"
                onPress={() => navegacion.navigate('Eventos')}
              />

              <Tarjeta ligera>
                <Texto tamano="subtitulo" peso="extra">
                  {formatear(f.alertasPendientes, { n: d.pendientes })}
                </Texto>
                {aviso && (
                  <Texto peso="negrita" accessibilityLiveRegion="polite">
                    {aviso}
                  </Texto>
                )}
                <BotonGrande
                  ligero
                  texto={f.apoyo}
                  variante="secundario"
                  icono="account-supervisor-outline"
                  deshabilitado={ocupado || !d.conAlertaAbierta}
                  onPress={pedirApoyo}
                />
                <Texto tamano="chico" color="textoSecundario">
                  {d.conAlertaAbierta ? formatear(f.apoyoAyuda, { nombre: persona.nombre_pila }) : f.apoyoSinAlerta}
                </Texto>
              </Tarjeta>

              {d.medicamentos && (
                <Tarjeta ligera>
                  <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
                    {p.medicamentos.titulo}
                  </Texto>
                  <Texto>
                    {formatear(f.tomasHoy, { confirmadas: d.medicamentos.hoy.confirmadas, programadas: d.medicamentos.hoy.programadas })}
                  </Texto>
                  {activos.map(m => (
                    <Texto key={m.id}>{formatear(copy.medicamentos.linea, { hora: m.hora, nombre: m.nombre })}</Texto>
                  ))}
                  {propuestos.map(m => (
                    <Texto key={m.id} color="textoSecundario">
                      {formatear(p.medicamentos.enEspera, { nombre: persona.nombre_pila, medicamento: m.nombre, hora: m.hora })}
                    </Texto>
                  ))}
                  <BotonGrande
                    ligero
                    texto={p.medicamentos.proponer}
                    ayuda={formatear(p.medicamentos.proponerAyuda, { nombre: persona.nombre_pila })}
                    variante="secundario"
                    icono="pill"
                    onPress={() => navegacion.navigate('ProponerMedicamento')}
                  />
                </Tarjeta>
              )}

              <BotonGrande
                ligero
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
