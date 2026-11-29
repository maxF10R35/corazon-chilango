import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { ErrorApi, api, type MedicamentoVista } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { CampoTexto } from '../../components/CampoTexto';
import { useConfirmacion } from '../../components/Dialogo';
import { Cargando, ErrorCarga } from '../../components/EstadoCarga';
import { Pantalla } from '../../components/Pantalla';
import { SelectorHora } from '../../components/SelectorHora';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { copy, formatear } from '../../copy/es-MX';
import type { PersonaMayorAreaParams } from '../../navigation/tipos';
import { HAY_AVISOS, pedirPermisoDeAvisos, permisoDeAvisos, sincronizarAvisos, type PermisoDeAvisos } from '../../recordatorios/avisos';
import { useSesion } from '../../state/sesion';
import { useCarga } from '../../state/useCarga';
import { useTema } from '../../theme/TemaContext';
import { mensajeDeError } from './permisos';

const t = copy.medicamentos;
const HORA_INICIAL = '08:00';

/** El error del nombre con su motivo («dosis», «vacio», «largo»), o el mensaje general. También para el familiar. */
export function mensajeDeMedicamento(e: unknown): string {
  if (e instanceof ErrorApi && e.motivo && t.errores[e.motivo]) return t.errores[e.motivo];
  return mensajeDeError(e);
}

/**
 * «Mis medicamentos» (P19, docs/04 §3 punto 6). La persona agrega, cambia la hora o quita; lo que propone su familiar
 * principal espera su «Sí» (regla 5c). Solo nombre y hora: nunca la dosis. A la hora de cada uno, un aviso en el
 * teléfono (recordatorios/avisos.ts), si tiene activo «Recordatorios» y dio permiso de avisos.
 */
export function MedicamentosPersona() {
  const tema = useTema();
  const id = useSesion().usuario?.id ?? '';
  const navegacion = useNavigation<NativeStackNavigationProp<PersonaMayorAreaParams>>();
  const { carga, recargar, actualizar } = useCarga(async () => {
    const [meds, resumen] = await Promise.all([api.medicamentos(id), api.persona(id)]);
    return { medicamentos: meds.medicamentos, conRecordatorios: resumen.permisos_activos.includes('medicamentos') };
  }, [id]);
  const { confirmar, dialogo } = useConfirmacion();
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; error: boolean } | null>(null);
  const [nuevo, setNuevo] = useState<{ nombre: string; hora: string } | null>(null);
  const [editando, setEditando] = useState<{ id: number; hora: string } | null>(null);
  const [horaValida, setHoraValida] = useState(true); // P20: no se guarda mientras lo escrito no sea una hora
  const [permiso, setPermiso] = useState<PermisoDeAvisos>('no_aplica');

  // Cada vez que cambia la lista o el permiso, los avisos del teléfono quedan iguales a la lista.
  useEffect(() => {
    if (carga.estado !== 'ok') return;
    void permisoDeAvisos().then(setPermiso);
    void sincronizarAvisos(carga.datos.medicamentos, carga.datos.conRecordatorios).catch(() => undefined);
  }, [carga]);

  const ejecutar = async (accion: () => Promise<string | null>) => {
    setOcupado(true);
    setAviso(null);
    try {
      const listo = await accion();
      await actualizar();
      if (listo) setAviso({ texto: listo, error: false });
    } catch (e) {
      setAviso({ texto: mensajeDeMedicamento(e), error: true });
    } finally {
      setOcupado(false);
    }
  };

  const guardarNuevo = () =>
    ejecutar(async () => {
      if (!nuevo) return null;
      const m = await api.agregarMedicamento(id, nuevo.nombre, nuevo.hora);
      setNuevo(null);
      return formatear(t.agregado, { nombre: m.nombre, hora: m.hora });
    });

  const quitar = (m: MedicamentoVista) =>
    ejecutar(async () => {
      const si = await confirmar({
        titulo: formatear(t.confirmarQuitar.titulo, { nombre: m.nombre }),
        mensaje: t.confirmarQuitar.mensaje,
        confirmar: t.confirmarQuitar.confirmar,
        cancelar: t.confirmarQuitar.cancelar,
      });
      if (si) await api.quitarMedicamento(id, m.id);
      return null;
    });

  const permitirAvisos = async () => {
    setPermiso(await pedirPermisoDeAvisos());
    if (carga.estado === 'ok') await sincronizarAvisos(carga.datos.medicamentos, carga.datos.conRecordatorios).catch(() => undefined);
  };

  if (carga.estado === 'cargando') return <Pantalla><Cargando /></Pantalla>;
  if (carga.estado === 'error') return <Pantalla><ErrorCarga error={carga.error} reintentar={recargar} /></Pantalla>;
  const { medicamentos, conRecordatorios } = carga.datos;
  const activos = medicamentos.filter(m => m.estado === 'activo');
  const propuestos = medicamentos.filter(m => m.estado === 'propuesto');

  return (
    <Pantalla alActualizar={actualizar}>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {t.titulo}
      </Texto>
      <Texto>{t.intro}</Texto>

      {!conRecordatorios && (
        <Tarjeta acento="accionBorde">
          <Texto peso="negrita">{t.sinPermiso}</Texto>
          <BotonGrande texto={t.irAPermisos} variante="secundario" icono="shield-check-outline" onPress={() => navegacion.navigate('Permisos')} />
        </Tarjeta>
      )}
      {conRecordatorios && HAY_AVISOS && activos.length > 0 && permiso === 'pendiente' && (
        <Tarjeta acento="primario">
          <Texto peso="negrita">{t.avisos.explicacion}</Texto>
          <BotonGrande texto={t.avisos.permitir} icono="bell-ring-outline" onPress={() => void permitirAvisos()} />
        </Tarjeta>
      )}
      {conRecordatorios && HAY_AVISOS && permiso === 'negado' && (
        <Tarjeta acento="borde">
          <Texto>{t.avisos.negado}</Texto>
        </Tarjeta>
      )}

      {propuestos.map(m => (
        <Tarjeta key={m.id} acento="primario">
          <Texto peso="negrita">{formatear(t.propuesta, { familiar: m.propuesto_por ?? '', nombre: m.nombre, hora: m.hora })}</Texto>
          <Texto>{t.propuestaPregunta}</Texto>
          <BotonGrande
            texto={t.aceptar}
            etiqueta={formatear(t.aceptarEtiqueta, { nombre: m.nombre })}
            icono="check"
            deshabilitado={ocupado}
            onPress={() => ejecutar(async () => (await api.decidirMedicamento(id, m.id, 'confirmar'), formatear(t.agregado, { nombre: m.nombre, hora: m.hora })))}
          />
          <BotonGrande
            texto={t.rechazar}
            etiqueta={formatear(t.rechazarEtiqueta, { nombre: m.nombre })}
            variante="secundario"
            icono="close"
            deshabilitado={ocupado}
            onPress={() => ejecutar(async () => (await api.decidirMedicamento(id, m.id, 'rechazar'), null))}
          />
        </Tarjeta>
      ))}

      {activos.length === 0 ? (
        <Texto color="textoSecundario">{t.vacio}</Texto>
      ) : (
        activos.map(m => (
          <Tarjeta key={m.id}>
            <Texto tamano="subtitulo" peso="extra">
              {formatear(t.linea, { hora: m.hora, nombre: m.nombre })}
            </Texto>
            {editando?.id === m.id ? (
              <>
                <SelectorHora hora={editando.hora} onCambio={hora => setEditando({ id: m.id, hora })} onValidez={setHoraValida} />
                <BotonGrande
                  texto={t.guardar}
                  icono="content-save-outline"
                  deshabilitado={ocupado || !horaValida}
                  onPress={() => ejecutar(async () => (await api.cambiarHoraMedicamento(id, m.id, editando.hora), setEditando(null), null))}
                />
                <BotonGrande texto={t.cancelar} variante="secundario" onPress={() => setEditando(null)} />
              </>
            ) : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tema.espacios.s }}>
                <BotonGrande
                  texto={t.cambiarHora}
                  etiqueta={formatear(t.cambiarHoraEtiqueta, { nombre: m.nombre })}
                  variante="secundario"
                  icono="clock-edit-outline"
                  deshabilitado={ocupado}
                  onPress={() => (setHoraValida(true), setEditando({ id: m.id, hora: m.hora }))}
                />
                <BotonGrande
                  texto={t.quitar}
                  etiqueta={formatear(t.quitarEtiqueta, { nombre: m.nombre })}
                  variante="secundario"
                  icono="delete-outline"
                  deshabilitado={ocupado}
                  onPress={() => quitar(m)}
                />
              </View>
            )}
          </Tarjeta>
        ))
      )}

      {nuevo ? (
        <Tarjeta acento="primario">
          <CampoTexto
            etiqueta={t.nombre}
            ayuda={t.nombreAyuda}
            valor={nuevo.nombre}
            onCambio={nombre => setNuevo({ ...nuevo, nombre })}
            autoCapitalize="sentences"
          />
          <SelectorHora hora={nuevo.hora} onCambio={hora => setNuevo({ ...nuevo, hora })} onValidez={setHoraValida} />
          <BotonGrande texto={t.guardar} icono="content-save-outline" deshabilitado={ocupado || !horaValida} onPress={guardarNuevo} />
          <BotonGrande texto={t.cancelar} variante="secundario" onPress={() => setNuevo(null)} />
        </Tarjeta>
      ) : (
        <BotonGrande texto={t.agregar} icono="plus" deshabilitado={ocupado} onPress={() => (setHoraValida(true), setNuevo({ nombre: '', hora: HORA_INICIAL }))} />
      )}

      {aviso && (
        <Tarjeta acento={aviso.error ? 'accionBorde' : 'terciario'}>
          <Texto peso="negrita" accessibilityRole={aviso.error ? 'alert' : undefined} accessibilityLiveRegion="polite">
            {aviso.texto}
          </Texto>
        </Tarjeta>
      )}
      {dialogo}
    </Pantalla>
  );
}
