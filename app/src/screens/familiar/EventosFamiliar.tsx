import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { api, type EventoPersona, type QuienEvento } from '../../api/client';
import { Cargando, ErrorCarga } from '../../components/EstadoCarga';
import { Icono, type NombreIcono } from '../../components/Icono';
import { Leyenda } from '../../components/Leyenda';
import { Pantalla } from '../../components/Pantalla';
import { SelectorPeriodo, type Semanas } from '../../components/SelectorPeriodo';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { copy, formatear } from '../../copy/es-MX';
import { diaConMes, horaCorta } from '../../copy/fechas';
import { usePersonaSeguida } from '../../state/personaSeguida';
import { useCarga } from '../../state/useCarga';
import { useTema } from '../../theme/TemaContext';
import { ICONO_SENAL, nombreDeSenal } from './senales';

const e = copy.eventos;

type Filtro = 'todo' | 'platica' | 'alerta' | 'permiso' | 'medicamento';
const FILTRO_DE: Record<EventoPersona['tipo'], Exclude<Filtro, 'todo'>> = {
  platica: 'platica',
  sin_platica: 'platica',
  alerta: 'alerta',
  accion: 'alerta',
  permiso: 'permiso',
  contacto: 'permiso',
  medicamento: 'medicamento',
};

function motivoDeRegla(regla: string): string {
  const motivos = copy.alertas.motivos as Record<string, string>;
  return regla === 'R5' ? motivos.R5SinNombre : motivos[regla] ?? regla;
}

function nombreDeQuien(q: QuienEvento, persona: string): string {
  if (q.tipo === 'persona') return persona;
  if (q.tipo === 'coordinacion') return e.coordinacion;
  if (q.tipo === 'sistema') return e.sistema;
  return q.nombre ?? e.alguien;
}

/** La frase de cada evento, siempre desde es-MX.ts. Nunca lleva lo que se platicó (no existe en la API). */
export function textoDeEvento(ev: EventoPersona, persona: string): string {
  switch (ev.tipo) {
    case 'platica':
      if (ev.mostrar_como === 'corregida') return formatear(e.platicaCorregida, { nombre: persona });
      // Sin confianza no se afirma la señal: se muestra como inconclusa (regla 3).
      if (ev.mostrar_como === 'inconcluso' || !ev.confianza) return e.platicaInconclusa;
      return formatear(e.platica, {
        senal: nombreDeSenal(ev.senal ?? '').toLocaleLowerCase('es-MX'),
        confianza: copy.senales.confianzas[ev.confianza],
      });
    case 'sin_platica':
      return e.sinPlatica;
    case 'alerta': {
      const valores = { motivo: motivoDeRegla(ev.regla), estado: ev.a_estado };
      if (ev.quien.tipo === 'sistema') return formatear(e.alerta, valores);
      return formatear(e.alertaQuien, { ...valores, quien: nombreDeQuien(ev.quien, persona) });
    }
    case 'accion':
      return formatear(e.accion, {
        quien: nombreDeQuien(ev.quien, persona),
        accion: e.acciones[ev.accion] ?? ev.accion,
        motivo: motivoDeRegla(ev.regla),
      });
    case 'permiso': {
      const tipos = copy.permisos.tipos as Record<string, { titulo: string }>;
      return formatear(ev.otorgado ? e.permisoOtorgado : e.permisoRetirado, { permiso: tipos[ev.permiso]?.titulo ?? ev.permiso });
    }
    case 'contacto': {
      const quien = nombreDeQuien(ev.quien, persona);
      const nombre = ev.parentesco ? formatear(e.conParentesco, { nombre: quien, parentesco: ev.parentesco }) : quien;
      return formatear(ev.estado === 'autorizado' ? e.contactoAutorizado : e.contactoRevocado, { nombre });
    }
    case 'medicamento':
      return formatear(e.medicamento, { medicamento: ev.medicamento });
  }
}

function iconoDeEvento(ev: EventoPersona): NombreIcono {
  switch (ev.tipo) {
    case 'platica':
      if (ev.mostrar_como === 'corregida') return 'pencil-outline';
      if (ev.mostrar_como === 'inconcluso') return ICONO_SENAL.inconcluso;
      return ICONO_SENAL[ev.senal ?? ''] ?? 'chat-outline';
    case 'sin_platica':
      return 'minus';
    case 'alerta':
      return 'bell-outline';
    case 'accion':
      return 'account-check-outline';
    case 'permiso':
      return ev.otorgado ? 'shield-check-outline' : 'shield-off-outline';
    case 'contacto':
      return ev.estado === 'autorizado' ? 'account-plus-outline' : 'account-remove-outline';
    case 'medicamento':
      return 'pill';
  }
}

function diaDe(ev: EventoPersona): string {
  // La API manda la hora de CDMX (AAAA-MM-DDTHH:MM:SS-06:00): los primeros 10 caracteres son el día local.
  return ev.tipo === 'sin_platica' ? ev.dia : ev.fecha.slice(0, 10);
}

function FiltroOpcion({ texto, elegido, onPress }: { texto: string; elegido: boolean; onPress: () => void }) {
  const tema = useTema();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={formatear(e.filtroEtiqueta, { filtro: texto })}
      accessibilityState={{ checked: elegido }}
      style={{
        minHeight: tema.tactil,
        flexDirection: 'row',
        alignItems: 'center',
        gap: tema.espacios.xs,
        paddingHorizontal: tema.espacios.m,
        borderRadius: tema.bordes.radio,
        borderWidth: tema.bordes.delgado,
        borderColor: elegido ? tema.colores.primario : tema.colores.borde,
        backgroundColor: elegido ? tema.colores.primarioSuave : tema.colores.superficie,
      }}
    >
      {elegido && <Icono nombre="check" tamano={tema.tamanos.base} color={tema.colores.texto} />}
      <Texto peso={elegido ? 'extra' : 'regular'}>{texto}</Texto>
    </Pressable>
  );
}

/**
 * «Eventos de {nombre}» (P19, docs/04 §3 punto 8a): lo que ha pasado día por día, para el familiar principal. Solo
 * fecha, tipo y datos que el principal ya ve (señal del día, estados de alertas, acciones, permisos, contactos y
 * tomas confirmadas); nunca lo que se platicó ni notas. Lleva la leyenda fija porque muestra señales.
 */
export function EventosFamiliar() {
  const tema = useTema();
  const { persona } = usePersonaSeguida();
  const [semanas, setSemanas] = useState<Semanas>(2);
  const [filtro, setFiltro] = useState<Filtro>('todo');
  const { carga, recargar, actualizar } = useCarga(() => api.eventos(persona.persona_id, semanas === 2 ? 14 : 28), [persona.persona_id, semanas]);

  const filtros: Filtro[] = ['todo', 'platica', 'alerta', 'permiso'];
  if (carga.estado === 'ok' && carga.datos.con_medicamentos) filtros.push('medicamento');

  const grupos: { dia: string; eventos: EventoPersona[] }[] = [];
  if (carga.estado === 'ok') {
    for (const ev of carga.datos.eventos) {
      if (filtro !== 'todo' && FILTRO_DE[ev.tipo] !== filtro) continue;
      const dia = diaDe(ev);
      const ultimo = grupos.at(-1);
      if (ultimo?.dia === dia) ultimo.eventos.push(ev);
      else grupos.push({ dia, eventos: [ev] });
    }
  }

  return (
    <Pantalla alActualizar={actualizar} cabecera={<Leyenda />}>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {formatear(e.titulo, { nombre: persona.nombre_pila })}
      </Texto>
      <Texto>{e.intro}</Texto>
      <SelectorPeriodo semanas={semanas} onCambio={setSemanas} />
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tema.espacios.s }}>
        {filtros.map(clave => (
          <FiltroOpcion key={clave} texto={e.filtros[clave]} elegido={filtro === clave} onPress={() => setFiltro(clave)} />
        ))}
      </View>

      {carga.estado === 'cargando' && <Cargando />}
      {carga.estado === 'error' && <ErrorCarga error={carga.error} reintentar={recargar} />}
      {carga.estado === 'ok' && grupos.length === 0 && <Texto color="textoSecundario">{e.vacio}</Texto>}
      {grupos.map(g => (
        <Tarjeta key={g.dia} ligera>
          <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
            {diaConMes(g.dia)}
          </Texto>
          {g.eventos.map((ev, i) => {
            const texto = textoDeEvento(ev, persona.nombre_pila);
            const hora = ev.tipo === 'sin_platica' ? null : horaCorta(ev.fecha);
            const apagado = ev.tipo === 'sin_platica';
            return (
              <View
                key={`${ev.tipo}-${ev.fecha}-${i}`}
                accessible
                accessibilityLabel={hora ? formatear(e.conHora, { hora, texto }) : texto}
                style={{ flexDirection: 'row', alignItems: 'flex-start', gap: tema.espacios.s, minHeight: 40 }}
              >
                <Icono nombre={iconoDeEvento(ev)} tamano={tema.tamanos.subtitulo} color={tema.colores[apagado ? 'textoSecundario' : 'texto']} />
                {hora && (
                  <Texto peso="negrita" style={{ minWidth: 56 }}>
                    {hora}
                  </Texto>
                )}
                <Texto color={apagado ? 'textoSecundario' : 'texto'} style={{ flex: 1 }}>
                  {texto}
                </Texto>
              </View>
            );
          })}
        </Tarjeta>
      ))}
    </Pantalla>
  );
}
