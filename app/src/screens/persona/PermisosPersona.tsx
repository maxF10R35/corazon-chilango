import { useState } from 'react';
import { View } from 'react-native';

import { api, type TipoConsentimiento } from '../../api/client';
import { BotonEscuchar } from '../../components/BotonEscuchar';
import { BotonGrande } from '../../components/BotonGrande';
import { CampoTexto } from '../../components/CampoTexto';
import { useConfirmacion } from '../../components/Dialogo';
import { Cargando, ErrorCarga } from '../../components/EstadoCarga';
import { InterruptorGrande } from '../../components/InterruptorGrande';
import { Opcion } from '../../components/Opcion';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { APP_NAME, copy, formatear } from '../../copy/es-MX';
import { useSesion } from '../../state/sesion';
import { useCarga } from '../../state/useCarga';
import { useTema } from '../../theme/TemaContext';
import {
  PERMISOS_EN_ORDEN,
  PERMISO_SIN_USO,
  cambiarPermiso,
  cargarDatosPersona,
  estadoDelPermiso,
  mensajeDeError,
  type DatosPersona,
} from './permisos';

const t = copy.permisos;

/** Ajustes → Permisos (docs/04 §3, punto 3): un interruptor por permiso, con explicación y «Escuchar». */
export function PermisosPersona() {
  const tema = useTema();
  const id = useSesion().usuario?.id ?? '';
  const { carga, recargar, actualizar } = useCarga(() => cargarDatosPersona(id), [id]);
  const { confirmar, dialogo } = useConfirmacion();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [domicilio, setDomicilio] = useState<string | null>(null); // null = sin editar

  const ejecutar = async (accion: () => Promise<unknown>) => {
    setOcupado(true);
    setError(null);
    try {
      await accion();
      await actualizar();
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setOcupado(false);
    }
  };

  const alCambiar = (datos: DatosPersona, tipo: TipoConsentimiento, nuevo: boolean) => {
    if (tipo === 'domicilio_emergencia' && !datos.permisos.domicilio_emergencia?.vigente) {
      setDomicilio(nuevo ? '' : null); // primero el domicilio; el permiso se activa al guardarlo
      return;
    }
    void ejecutar(() => cambiarPermiso(id, tipo, nuevo, datos.permisos[tipo]?.vigente ?? false, confirmar));
  };

  const guardarDomicilio = (datos: DatosPersona, texto: string) =>
    ejecutar(async () => {
      if (!datos.permisos.domicilio_emergencia?.vigente) {
        await cambiarPermiso(id, 'domicilio_emergencia', true, false, confirmar);
      }
      await api.registrarDomicilio(id, texto);
      setDomicilio(null);
    });

  return (
    <Pantalla alActualizar={actualizar}>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {t.titulo}
      </Texto>
      <Texto>{t.intro}</Texto>
      {error && (
        <Tarjeta acento="accionBorde">
          <Texto peso="negrita" accessibilityRole="alert">
            {error}
          </Texto>
        </Tarjeta>
      )}
      {ocupado && <Texto accessibilityLiveRegion="polite">{t.guardando}</Texto>}
      {carga.estado === 'cargando' && <Cargando />}
      {carga.estado === 'error' && <ErrorCarga error={carga.error} reintentar={recargar} />}
      {carga.estado === 'ok' &&
        (() => {
          const datos = carga.datos;
          return (
            <>
              {PERMISOS_EN_ORDEN.map(tipo => {
                const textos = t.tipos[tipo];
                const permiso = datos.permisos[tipo];
                const esDomicilio = tipo === 'domicilio_emergencia';
                return (
                  <Tarjeta key={tipo} acento={permiso?.vigente ? 'primario' : 'bordeFuerte'}>
                    <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
                      {textos.titulo}
                    </Texto>
                    <Texto>{textos.explicacion}</Texto>
                    <Texto peso="negrita" color="textoSecundario">
                      {estadoDelPermiso(permiso)}
                    </Texto>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tema.espacios.s, alignItems: 'center' }}>
                      <InterruptorGrande
                        etiqueta={textos.titulo}
                        activo={!!permiso?.vigente || (esDomicilio && domicilio !== null)}
                        deshabilitado={ocupado || tipo === PERMISO_SIN_USO}
                        onCambio={nuevo => alCambiar(datos, tipo, nuevo)}
                      />
                    </View>
                    <BotonEscuchar texto={`${textos.titulo}. ${textos.explicacion}`} tema={textos.titulo} />
                    {esDomicilio && (
                      <SeccionDomicilio
                        registrado={datos.resumen.domicilio_emergencia}
                        vigente={!!permiso?.vigente}
                        editando={domicilio}
                        ocupado={ocupado}
                        onEditar={setDomicilio}
                        onGuardar={texto => guardarDomicilio(datos, texto)}
                      />
                    )}
                  </Tarjeta>
                );
              })}
              <ContactoDificil
                datos={datos}
                ocupado={ocupado}
                onElegir={eleccion => ejecutar(() => api.elegirContactoDificil(id, eleccion))}
              />
              <Tarjeta acento="borde">
                <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
                  {t.voz.titulo}
                </Texto>
                <Texto>{formatear(t.voz.texto, { app: APP_NAME })}</Texto>
                <BotonEscuchar texto={formatear(t.voz.texto, { app: APP_NAME })} tema={t.voz.titulo} />
              </Tarjeta>
            </>
          );
        })()}
      {dialogo}
    </Pantalla>
  );
}

function SeccionDomicilio({
  registrado,
  vigente,
  editando,
  ocupado,
  onEditar,
  onGuardar,
}: {
  registrado: string | null;
  vigente: boolean;
  editando: string | null;
  ocupado: boolean;
  onEditar: (texto: string | null) => void;
  onGuardar: (texto: string) => void;
}) {
  const d = t.domicilio;
  if (editando !== null) {
    return (
      <>
        <CampoTexto
          etiqueta={d.etiqueta}
          ayuda={d.ayuda}
          placeholder={d.ejemplo}
          valor={editando}
          onCambio={onEditar}
        />
        <BotonGrande
          texto={d.guardar}
          deshabilitado={ocupado || editando.trim() === ''}
          onPress={() => onGuardar(editando.trim())}
        />
        <BotonGrande texto={copy.comun.cancelar} variante="secundario" onPress={() => onEditar(null)} />
      </>
    );
  }
  if (!vigente) return null;
  return (
    <>
      <Texto>{registrado ? formatear(d.registrado, { domicilio: registrado }) : d.falta}</Texto>
      <BotonGrande
        texto={registrado ? d.cambiar : d.escribir}
        variante="secundario"
        icono="home-edit-outline"
        deshabilitado={ocupado}
        onPress={() => onEditar(registrado ?? '')}
      />
    </>
  );
}

type Eleccion = Parameters<typeof api.elegirContactoDificil>[1];

/** El contacto para momentos difíciles: un familiar autorizado, Coordinación (con su aviso) o nadie. */
export function OpcionesContacto({
  datos,
  ocupado,
  onElegir,
}: {
  datos: DatosPersona;
  ocupado: boolean;
  onElegir: (eleccion: Eleccion) => void;
}) {
  const c = t.contacto;
  const actual = datos.resumen.contacto_dificil;
  const conCoordinacion = !!datos.permisos.escalamiento_coordinacion?.vigente;
  return (
    <>
      {datos.autorizados.map(v => (
        <Opcion
          key={v.familiar_id}
          texto={formatear(c.familiar, { nombre: v.nombre_pila, parentesco: v.parentesco })}
          elegida={actual?.tipo === 'familiar' && actual.id === v.familiar_id}
          deshabilitada={ocupado}
          onElegir={() => onElegir({ tipo: 'familiar', familiar_id: v.familiar_id })}
        />
      ))}
      <Opcion
        texto={c.coordinacion}
        elegida={actual?.tipo === 'coordinacion'}
        deshabilitada={ocupado || !conCoordinacion}
        onElegir={() => onElegir({ tipo: 'coordinacion' })}
      />
      {!conCoordinacion && (
        <Texto tamano="chico" color="textoSecundario">
          {c.coordinacionNecesita}
        </Texto>
      )}
      <Opcion
        texto={c.ninguno}
        elegida={actual === null}
        deshabilitada={ocupado}
        onElegir={() => onElegir({ tipo: null })}
      />
    </>
  );
}

function ContactoDificil(props: { datos: DatosPersona; ocupado: boolean; onElegir: (eleccion: Eleccion) => void }) {
  const c = t.contacto;
  return (
    <Tarjeta acento="primario">
      <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
        {c.titulo}
      </Texto>
      <Texto>{c.explicacion}</Texto>
      <BotonEscuchar texto={`${c.titulo}. ${c.explicacion}`} tema={c.titulo} />
      <OpcionesContacto {...props} />
    </Tarjeta>
  );
}
