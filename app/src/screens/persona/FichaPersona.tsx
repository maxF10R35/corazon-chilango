import { useState } from 'react';
import { View } from 'react-native';

import { api, type RasgoFicha } from '../../api/client';
import { BotonEscuchar } from '../../components/BotonEscuchar';
import { BotonGrande } from '../../components/BotonGrande';
import { Chip } from '../../components/Chip';
import { useConfirmacion } from '../../components/Dialogo';
import { Cargando, ErrorCarga } from '../../components/EstadoCarga';
import { FormularioRasgo } from '../../components/FormularioRasgo';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { copy, formatear } from '../../copy/es-MX';
import { useSesion } from '../../state/sesion';
import { useCarga } from '../../state/useCarga';
import { useTema } from '../../theme/TemaContext';
import { mensajeDeError } from './permisos';

const t = copy.ficha;

const campo = (r: RasgoFicha) => t.campos[r.campo] ?? r.campo;
const valor = (r: RasgoFicha) => (r.campo === 'trato' ? (t.tratos[r.valor] ?? r.valor) : r.valor);

/**
 * «Así me gusta platicar» (D11, docs/09 §3): lo confirmado, con «Borrar»; lo propuesto o editado por su familia,
 * que Cochi le pregunta en voz alta para que diga Sí o No. Cochi solo usa lo confirmado. Desde P20 (#44), «Agregar
 * algo»: lo que ella escribe queda confirmado (docs/03 caso 17).
 */
export function FichaPersona() {
  const tema = useTema();
  const id = useSesion().usuario?.id ?? '';
  const { carga, recargar, actualizar } = useCarga(() => api.ficha(id), [id]);
  const { confirmar, dialogo } = useConfirmacion();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [agregando, setAgregando] = useState(false);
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

  const rasgos = carga.estado === 'ok' ? carga.datos : [];
  const confirmados = rasgos.filter(r => r.estado === 'confirmado');
  const pendientes = rasgos.filter(r => r.estado === 'propuesto' || r.estado === 'editado');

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
      {carga.estado === 'cargando' && <Cargando />}
      {carga.estado === 'error' && <ErrorCarga error={carga.error} reintentar={recargar} />}
      {carga.estado === 'ok' && confirmados.length === 0 && pendientes.length === 0 && <Texto>{t.vacio}</Texto>}

      {pendientes.map(r => {
        const pregunta = formatear(t.pregunta, { campo: campo(r), valor: valor(r) });
        return (
          <Tarjeta key={r.id} acento="accionBorde">
            <Chip texto={t.porConfirmar} icono="help-circle-outline" tono="accion" />
            <Texto tamano="subtitulo" peso="extra">
              {pregunta}
            </Texto>
            <BotonEscuchar texto={pregunta} tema={campo(r)} />
            <View style={{ flexDirection: 'row', gap: tema.espacios.s }}>
              <View style={{ flex: 1 }}>
                <BotonGrande
                  texto={copy.comun.si}
                  icono="check"
                  deshabilitado={ocupado}
                  onPress={() => ejecutar(() => api.decidirRasgo(id, r.id, 'confirmar'))}
                />
              </View>
              <View style={{ flex: 1 }}>
                <BotonGrande
                  texto={copy.comun.no}
                  icono="close"
                  variante="secundario"
                  deshabilitado={ocupado}
                  onPress={() => ejecutar(() => api.decidirRasgo(id, r.id, 'rechazar'))}
                />
              </View>
            </View>
          </Tarjeta>
        );
      })}

      {confirmados.map(r => (
        <Tarjeta key={r.id} acento="primario">
          <Texto peso="negrita" color="textoSecundario">
            {campo(r)}
          </Texto>
          <Texto tamano="subtitulo" peso="extra">
            {valor(r)}
          </Texto>
          <BotonGrande
            texto={t.borrar}
            etiqueta={formatear(t.borrarEtiqueta, { campo: campo(r) })}
            variante="secundario"
            icono="delete-outline"
            deshabilitado={ocupado}
            onPress={async () => {
              if (await confirmar(t.confirmarBorrar)) await ejecutar(() => api.borrarRasgo(id, r.id));
            }}
          />
        </Tarjeta>
      ))}

      {listo && (
        <Tarjeta acento="terciario">
          <Texto peso="negrita" accessibilityLiveRegion="polite">
            {t.agregado}
          </Texto>
        </Tarjeta>
      )}
      {carga.estado === 'ok' &&
        (agregando ? (
          <Tarjeta acento="primario">
            <FormularioRasgo
              campos={t.campos}
              pregunta={t.agregarPregunta}
              ayuda={t.agregarAyuda}
              guardar={t.guardar}
              ocupado={ocupado}
              onGuardar={(campo, texto) =>
                void ejecutar(async () => {
                  await api.agregarRasgo(id, campo, texto);
                  setAgregando(false);
                }).then(ok => setListo(ok))
              }
              onCancelar={() => setAgregando(false)}
            />
          </Tarjeta>
        ) : (
          <BotonGrande texto={t.agregar} icono="plus" deshabilitado={ocupado} onPress={() => (setListo(false), setAgregando(true))} />
        ))}
      {dialogo}
    </Pantalla>
  );
}
