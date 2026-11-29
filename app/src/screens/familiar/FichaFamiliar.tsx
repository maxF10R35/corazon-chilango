import { useState } from 'react';
import { View } from 'react-native';

import { api, type RasgoFicha } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { CampoTexto } from '../../components/CampoTexto';
import { Chip } from '../../components/Chip';
import { useConfirmacion } from '../../components/Dialogo';
import { Cargando, ErrorCarga } from '../../components/EstadoCarga';
import { FormularioRasgo } from '../../components/FormularioRasgo';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { ASSISTANT_NAME, copy, formatear } from '../../copy/es-MX';
import { usePersonaSeguida } from '../../state/personaSeguida';
import { useCarga } from '../../state/useCarga';
import { useTema } from '../../theme/TemaContext';
import { mensajeDeError } from '../persona/permisos';

const t = copy.fichaFamiliar;

const campo = (r: RasgoFicha) => t.campos[r.campo] ?? r.campo;
const valor = (r: RasgoFicha) => (r.campo === 'trato' ? (copy.ficha.tratos[r.valor] ?? r.valor) : r.valor);

/**
 * Ficha de conversación para el familiar principal (D11, 8c): editar cualquier rasgo (queda esperando que la persona
 * lo confirme) y descartar lo propuesto. Lo confirmado solo la persona lo borra. Cochi solo usa lo confirmado. Desde
 * P20 (#44), «Proponer algo»: queda pendiente hasta que la persona lo confirme (regla 5c, docs/03 caso 18).
 */
export function FichaFamiliar() {
  const tema = useTema();
  const { persona } = usePersonaSeguida();
  const id = persona.persona_id;
  const nombre = persona.nombre_pila;
  const { carga, recargar, actualizar } = useCarga(() => api.ficha(id), [id]);
  const { confirmar, dialogo } = useConfirmacion();
  const [editando, setEditando] = useState<{ id: number; valor: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [proponiendo, setProponiendo] = useState(false);
  const [listo, setListo] = useState(false);

  const ejecutar = async (accion: () => Promise<unknown>) => {
    setOcupado(true);
    setError(null);
    setListo(false);
    try {
      await accion();
      await actualizar();
      return true;
    } catch (e) {
      setError(mensajeDeError(e));
      return false;
    } finally {
      setOcupado(false);
    }
  };

  const visibles = carga.estado === 'ok' ? carga.datos.filter(r => r.estado !== 'rechazado') : [];

  return (
    <Pantalla alActualizar={actualizar}>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {formatear(t.titulo, { nombre })}
      </Texto>
      <Texto peso="negrita">{formatear(t.leyenda, { nombre, asistente: ASSISTANT_NAME })}</Texto>
      {error && (
        <Tarjeta acento="accionBorde">
          <Texto peso="negrita" accessibilityRole="alert">
            {error}
          </Texto>
        </Tarjeta>
      )}
      {carga.estado === 'cargando' && <Cargando />}
      {carga.estado === 'error' && <ErrorCarga error={carga.error} reintentar={recargar} />}
      {carga.estado === 'ok' && visibles.length === 0 && <Texto>{t.vacio}</Texto>}
      {visibles.map(r => {
        const enEdicion = editando?.id === r.id ? editando : null;
        const pendiente = r.estado !== 'confirmado';
        return (
          <Tarjeta key={r.id} acento={pendiente ? 'accionBorde' : 'primario'}>
            <Texto peso="negrita" color="textoSecundario">
              {campo(r)}
            </Texto>
            {enEdicion ? (
              <>
                <CampoTexto
                  etiqueta={campo(r)}
                  ayuda={r.estado === 'confirmado' ? formatear(t.avisoConfirmado, { nombre }) : undefined}
                  valor={enEdicion.valor}
                  onCambio={v => setEditando({ id: r.id, valor: v })}
                  maxLength={200}
                />
                <BotonGrande
                  texto={t.guardar}
                  deshabilitado={ocupado || enEdicion.valor.trim() === ''}
                  onPress={() =>
                    ejecutar(async () => {
                      await api.editarRasgo(id, r.id, enEdicion.valor.trim());
                      setEditando(null);
                    })
                  }
                />
                <BotonGrande texto={copy.comun.cancelar} variante="secundario" onPress={() => setEditando(null)} />
              </>
            ) : (
              <>
                <Texto tamano="subtitulo" peso="extra">
                  {valor(r)}
                </Texto>
                <Chip
                  // Lo que propuso el familiar (P20) espera a la persona, igual que lo editado.
                  texto={formatear(t.estados[r.origen === 'familiar' && pendiente ? 'editado' : r.estado] ?? r.estado, { nombre, asistente: ASSISTANT_NAME })}
                  icono={pendiente ? 'help-circle-outline' : 'check-circle-outline'}
                  tono={pendiente ? 'accion' : 'terciario'}
                />
                <View style={{ flexDirection: 'row', gap: tema.espacios.s }}>
                  <View style={{ flex: 1 }}>
                    <BotonGrande
                      texto={t.editar}
                      etiqueta={formatear(t.editarEtiqueta, { campo: campo(r) })}
                      variante="secundario"
                      icono="pencil-outline"
                      deshabilitado={ocupado}
                      onPress={() => setEditando({ id: r.id, valor: r.valor })}
                    />
                  </View>
                  {pendiente && (
                    <View style={{ flex: 1 }}>
                      <BotonGrande
                        texto={t.descartar}
                        etiqueta={formatear(t.descartarEtiqueta, { campo: campo(r) })}
                        variante="secundario"
                        icono="close"
                        deshabilitado={ocupado}
                        onPress={async () => {
                          const textos = {
                            ...t.confirmarDescartar,
                            mensaje: formatear(t.confirmarDescartar.mensaje, { nombre, asistente: ASSISTANT_NAME }),
                          };
                          if (await confirmar(textos)) await ejecutar(() => api.descartarRasgo(id, r.id));
                        }}
                      />
                    </View>
                  )}
                </View>
              </>
            )}
          </Tarjeta>
        );
      })}

      {listo && (
        <Tarjeta acento="terciario">
          <Texto peso="negrita" accessibilityLiveRegion="polite">
            {formatear(t.propuesto, { nombre })}
          </Texto>
        </Tarjeta>
      )}
      {carga.estado === 'ok' &&
        (proponiendo ? (
          <Tarjeta acento="primario">
            <FormularioRasgo
              campos={t.campos}
              pregunta={t.proponerPregunta}
              ayuda={formatear(t.proponerAyuda, { nombre, asistente: ASSISTANT_NAME })}
              guardar={t.guardar}
              ocupado={ocupado}
              onGuardar={(campoElegido, texto) =>
                void ejecutar(async () => {
                  await api.agregarRasgo(id, campoElegido, texto);
                  setProponiendo(false);
                }).then(ok => setListo(ok))
              }
              onCancelar={() => setProponiendo(false)}
            />
          </Tarjeta>
        ) : (
          <BotonGrande texto={t.proponer} icono="plus" variante="secundario" deshabilitado={ocupado} onPress={() => (setListo(false), setProponiendo(true))} />
        ))}
      {dialogo}
    </Pantalla>
  );
}
