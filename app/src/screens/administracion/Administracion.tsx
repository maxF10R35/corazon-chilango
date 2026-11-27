import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { api, type Interruptor, type ResumenAdmin } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { useConfirmacion } from '../../components/Dialogo';
import { Cargando, ErrorCarga } from '../../components/EstadoCarga';
import { Icono, type NombreIcono } from '../../components/Icono';
import { InterruptorGrande } from '../../components/InterruptorGrande';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { ASSISTANT_NAME, copy, formatear } from '../../copy/es-MX';
import { diaCorto, fechaHora } from '../../copy/fechas';
import type { RaizParams } from '../../navigation/tipos';
import { useCarga } from '../../state/useCarga';
import { useTema } from '../../theme/TemaContext';
import { AJUSTES_GRABACION } from '../../voz/silencio';
import { mensajeDeError } from '../persona/permisos';
import { dolares, plazo } from './formato';

const t = copy.administracion;
const INTERRUPTORES: Interruptor[] = ['cochi_ia', 'clasificador_ia'];
const conAsistente = (texto: string) => formatear(texto, { asistente: ASSISTANT_NAME });
const nombreDe = (clave: Interruptor) => conAsistente(t.interruptores[clave]);

type Tono = 'bien' | 'mal' | 'neutro';
const ASPECTO: Record<Tono, { icono: NombreIcono; color: 'terciario' | 'accionBorde' | 'textoSecundario' }> = {
  bien: { icono: 'check-circle-outline', color: 'terciario' },
  mal: { icono: 'alert-circle-outline', color: 'accionBorde' },
  neutro: { icono: 'information-outline', color: 'textoSecundario' },
};

/** Una línea con ícono y texto (el estado nunca va solo en color, CLAUDE.md regla 9). */
function Fila({ titulo, valor, tono = 'neutro' }: { titulo?: string; valor: string; tono?: Tono }) {
  const tema = useTema();
  const { icono, color } = ASPECTO[tono];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: tema.espacios.s }}>
      <Icono nombre={icono} tamano={tema.tamanos.base} color={tema.colores[color]} />
      <View style={{ flex: 1 }}>
        {titulo && <Texto peso="negrita">{titulo}</Texto>}
        <Texto color={titulo ? 'textoSecundario' : 'texto'}>{valor}</Texto>
      </View>
    </View>
  );
}

function Seccion({ titulo, nota, children }: { titulo: string; nota?: string; children: ReactNode }) {
  return (
    <Tarjeta acento="borde">
      <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
        {titulo}
      </Texto>
      {nota && <Texto color="textoSecundario">{nota}</Texto>}
      {children}
    </Tarjeta>
  );
}

/**
 * P18 (docs/04 §3, punto 11): para el equipo técnico. Estado de los servicios, los dos interruptores de IA (para
 * todos, desde la siguiente plática), usuarios, uso de la IA, señales de seguridad y parámetros. Solo cifras: nunca
 * texto de pláticas ni datos de una persona.
 */
export function Administracion({ navigation }: NativeStackScreenProps<RaizParams, 'Administracion'>) {
  const tema = useTema();
  const { carga, recargar, actualizar } = useCarga(() => api.admin.resumen(), []);
  const { confirmar, dialogo } = useConfirmacion();
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [prueba, setPrueba] = useState<string | null>(null);

  const salir = async () => {
    await api.admin.salir().catch(() => undefined);
    navigation.popToTop();
  };

  const cambiar = async (clave: Interruptor, valor: boolean) => {
    const textos = valor ? t.interruptores.prender : t.interruptores.apagar;
    const si = await confirmar({
      titulo: formatear(textos.titulo, { nombre: nombreDe(clave) }),
      mensaje: textos.mensaje,
      confirmar: textos.confirmar,
      cancelar: textos.cancelar,
    });
    if (!si) return;
    setOcupado(true);
    setAviso(null);
    try {
      await api.admin.cambiarInterruptor(clave, valor);
      await actualizar();
    } catch (e) {
      setAviso(mensajeDeError(e));
    } finally {
      setOcupado(false);
    }
  };

  const probar = async () => {
    setOcupado(true);
    setPrueba(t.servicios.probando);
    try {
      const r = await api.admin.probarIa();
      setPrueba(
        r.ok
          ? formatear(t.servicios.pruebaOk, { segundos: r.segundos ?? 0, modelo: r.modelo })
          : formatear(t.servicios.pruebaFallo, { motivo: t.motivos[r.motivo ?? 'error'] ?? r.motivo ?? '' }),
      );
      await actualizar();
    } catch (e) {
      setPrueba(mensajeDeError(e));
    } finally {
      setOcupado(false);
    }
  };

  if (carga.estado === 'error' && carga.error.estado === 401) {
    return (
      <Pantalla>
        <Tarjeta acento="accionBorde">
          <Texto peso="negrita" accessibilityRole="alert">
            {t.sesionTerminada}
          </Texto>
        </Tarjeta>
        <BotonGrande texto={t.entrar.boton} icono="login" onPress={() => navigation.replace('EntrarAdministracion')} />
      </Pantalla>
    );
  }

  return (
    <Pantalla>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {t.titulo}
      </Texto>
      <Texto color="textoSecundario">{t.nota}</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tema.espacios.s }}>
        <BotonGrande texto={t.actualizar} variante="secundario" icono="refresh" deshabilitado={ocupado} onPress={recargar} />
        <BotonGrande texto={t.salir} variante="secundario" icono="logout" onPress={() => void salir()} />
      </View>
      {carga.estado === 'cargando' && <Cargando />}
      {carga.estado === 'error' && <ErrorCarga error={carga.error} reintentar={recargar} />}
      {carga.estado === 'ok' && (
        <Contenido datos={carga.datos} ocupado={ocupado} aviso={aviso} prueba={prueba} onCambiar={cambiar} onProbar={probar} />
      )}
      {dialogo}
    </Pantalla>
  );
}

function Contenido({
  datos,
  ocupado,
  aviso,
  prueba,
  onCambiar,
  onProbar,
}: {
  datos: ResumenAdmin;
  ocupado: boolean;
  aviso: string | null;
  prueba: string | null;
  onCambiar: (clave: Interruptor, valor: boolean) => void;
  onProbar: () => void;
}) {
  const tema = useTema();
  const { servicios, interruptores, usuarios, uso, parametros: p } = datos;
  const s = t.servicios;
  const { voz, ia } = servicios;
  const ultimoDia = [...uso.dias].reverse();

  return (
    <>
      <Seccion titulo={s.titulo}>
        <Fila titulo={s.api} valor={formatear(s.apiOk, { modo: servicios.api.modo })} tono="bien" />
        <Fila
          titulo={s.vozATexto}
          valor={!voz.voz_a_texto ? s.noDisponible : voz.dispositivo === 'cuda' ? s.enGpu : s.enProcesador}
          tono={voz.voz_a_texto ? 'bien' : 'mal'}
        />
        <Fila
          titulo={conAsistente(s.vozDeCochi)}
          valor={voz.voz_de_cochi ? formatear(s.voces, { voces: voz.voces.join(', ') }) : s.noDisponible}
          tono={voz.voz_de_cochi ? 'bien' : 'mal'}
        />
        <Fila
          titulo={s.claude}
          valor={ia.clave_configurada ? s.conClave : conAsistente(s.sinClave)}
          tono={ia.clave_configurada ? 'bien' : 'mal'}
        />
        <Fila valor={formatear(s.modelos, { cochi: ia.modelo_cochi, clasificador: ia.modelo_clasificador })} />
        <Fila valor={ia.ultima_respuesta ? formatear(s.ultimaRespuesta, { fecha: fechaHora(ia.ultima_respuesta) }) : s.sinRespuesta} />
        {ia.ultimo_error && (
          <Fila
            valor={formatear(s.ultimoError, {
              motivo: t.motivos[ia.ultimo_error.motivo] ?? ia.ultimo_error.motivo,
              fecha: fechaHora(ia.ultimo_error.fecha),
            })}
            tono="mal"
          />
        )}
        {ia.tope_alcanzado && <Fila valor={conAsistente(s.topeAlcanzado)} tono="mal" />}
        <BotonGrande texto={s.probar} ayuda={s.probarAyuda} variante="secundario" icono="lan-check" deshabilitado={ocupado} onPress={onProbar} />
        {prueba && (
          <Texto peso="negrita" accessibilityLiveRegion="polite">
            {prueba}
          </Texto>
        )}
      </Seccion>

      <Seccion titulo={t.interruptores.titulo} nota={t.interruptores.intro}>
        {INTERRUPTORES.map(clave => {
          const activo = interruptores.vigentes[clave];
          return (
            <View key={clave} style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espacios.s }}>
              <View style={{ flex: 1 }}>
                <Texto peso="negrita">{nombreDe(clave)}</Texto>
                <Texto color="textoSecundario">{activo ? t.interruptores.prendido : t.interruptores.apagado}</Texto>
              </View>
              <InterruptorGrande etiqueta={nombreDe(clave)} activo={activo} deshabilitado={ocupado} onCambio={nuevo => onCambiar(clave, nuevo)} />
            </View>
          );
        })}
        {aviso && (
          <Texto peso="negrita" accessibilityRole="alert">
            {aviso}
          </Texto>
        )}
        <Texto peso="negrita">{t.interruptores.historial}</Texto>
        {interruptores.historial.length === 0 ? (
          <Texto color="textoSecundario">{t.interruptores.sinCambios}</Texto>
        ) : (
          interruptores.historial.slice(0, 5).map((h, i) => (
            <Texto key={i} color="textoSecundario">
              {formatear(t.interruptores.cambio, {
                fecha: fechaHora(h.fecha),
                nombre: nombreDe(h.clave),
                estado: h.valor ? t.interruptores.prendido : t.interruptores.apagado,
              })}
            </Texto>
          ))
        )}
      </Seccion>

      <Seccion titulo={t.usuarios.titulo}>
        {(Object.keys(usuarios) as (keyof typeof usuarios)[]).map(clave => (
          <Texto key={clave}>{formatear(t.usuarios.fila, { nombre: t.usuarios[clave], n: usuarios[clave] })}</Texto>
        ))}
      </Seccion>

      <Seccion titulo={t.uso.titulo}>
        <Fila
          valor={formatear(t.uso.gasto, { gasto: dolares(uso.gasto_total_usd), tope: dolares(uso.tope_usd) })}
          tono={uso.gasto_total_usd >= uso.tope_usd ? 'mal' : 'neutro'}
        />
        {ultimoDia.map(d => (
          <Texto key={d.dia}>
            {formatear(t.uso.dia, { dia: diaCorto(d.dia), ia: d.turnos_ia, guion: d.turnos_guion, usd: dolares(d.usd) }) +
              (d.segundos_promedio !== null ? formatear(t.uso.tiempo, { segundos: d.segundos_promedio }) : '')}
          </Texto>
        ))}
        <Texto peso="negrita">{t.uso.modelos}</Texto>
        {Object.keys(uso.modelos).length === 0 ? (
          <Texto color="textoSecundario">{t.uso.sinLlamadas}</Texto>
        ) : (
          Object.entries(uso.modelos).map(([modelo, m]) => (
            <Texto key={modelo}>
              {formatear(t.uso.modelo, {
                modelo,
                llamadas: m.llamadas,
                usd: dolares(m.usd),
                promedio: m.segundos_promedio ?? 0,
                maximo: m.segundos_maximo,
              })}
            </Texto>
          ))
        )}
        <Texto peso="negrita">{t.uso.respaldos}</Texto>
        {Object.keys(uso.respaldos).length === 0 ? (
          <Texto color="textoSecundario">{t.uso.sinRespaldos}</Texto>
        ) : (
          Object.entries(uso.respaldos).map(([motivo, n]) => (
            <Texto key={motivo}>{formatear(t.uso.respaldo, { motivo: conAsistente(t.respaldos[motivo] ?? motivo), n })}</Texto>
          ))
        )}
      </Seccion>

      <Seccion titulo={t.seguridad.titulo} nota={t.seguridad.nota}>
        {(Object.keys(uso.seguridad) as (keyof typeof uso.seguridad)[]).map(clave => (
          <Texto key={clave}>{formatear(t.usuarios.fila, { nombre: conAsistente(t.seguridad[clave]), n: uso.seguridad[clave] })}</Texto>
        ))}
      </Seccion>

      <Seccion titulo={t.parametros.titulo} nota={t.parametros.nota}>
        {[
          formatear(t.parametros.r2, { minimo: p.r2_minimo, ventana: p.r2_ventana_dias }),
          formatear(t.parametros.r3, { dias: p.r3_dias_sin_platica }),
          formatear(t.parametros.pausa, { dias: p.pausa_maxima_dias }),
          formatear(t.parametros.plazos, {
            plazos: Object.entries(p.tolerancia_horas)
              .map(([nivel, horas]) => formatear(t.parametros.plazoNivel, { nivel, plazo: plazo(horas) }))
              .join(' · '),
          }),
          formatear(t.parametros.r5, { horas: p.r5_tolerancia_horas }),
          formatear(t.parametros.coordinacion911, { minutos: p.coordinacion_llama_911_tras_min }),
          formatear(t.parametros.lineaVida, { n: p.max_menciones_linea_vida }),
          formatear(t.parametros.inactiva, { minutos: p.platica_inactiva_min }),
          formatear(t.parametros.vigencia, { dias: p.consentimiento_vigencia_dias }),
          formatear(t.parametros.lineaBase, { dias: p.linea_base_dias }),
          formatear(t.parametros.version, { version: p.version_clasificador }),
          formatear(t.parametros.modelos, { cochi: p.ia_modelo_cochi, clasificador: p.ia_modelo_clasificador }),
          formatear(t.parametros.esperas, { cochi: p.ia_espera_cochi_s, clasificador: p.ia_espera_clasificador_s }),
          formatear(t.parametros.historial, { asistente: ASSISTANT_NAME, n: p.ia_historial_turnos }),
          formatear(t.parametros.tope, { tope: dolares(p.ia_tope_usd) }),
          formatear(t.parametros.grabacion, {
            silencio: AJUSTES_GRABACION.silencioMs / 1000,
            maximo: AJUSTES_GRABACION.maximoMs / 1000,
          }),
        ].map(linea => (
          <Texto key={linea}>{linea}</Texto>
        ))}
      </Seccion>
    </>
  );
}
