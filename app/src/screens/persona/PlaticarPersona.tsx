import { useFocusEffect, useIsFocused, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { api, type ResumenPersona, type TipoConsentimiento } from '../../api/client';
import { BannerAviso } from '../../components/BannerAviso';
import { BotonCrisis } from '../../components/BotonCrisis';
import { BotonGrande } from '../../components/BotonGrande';
import { BotonToqueYHable } from '../../components/BotonToqueYHable';
import { Chip } from '../../components/Chip';
import { useConfirmacion } from '../../components/Dialogo';
import { Cargando, ErrorCarga } from '../../components/EstadoCarga';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { copy, formatear } from '../../copy/es-MX';
import type { PersonaMayorAreaParams } from '../../navigation/tipos';
import { useSesion } from '../../state/sesion';
import { useCarga } from '../../state/useCarga';
import { useTema } from '../../theme/TemaContext';
import { borrarHistorial } from './historial';
import { cambiarPermiso, mensajeDeError } from './permisos';

const t = copy.platicar;
const SIN_CHIP: TipoConsentimiento[] = ['ubicacion'];

type Datos = { resumen: ResumenPersona; r4Abierta: boolean };

/**
 * Pantalla A · Platicar (docs/04 §3, punto 4). Cada elemento tiene su fila en docs/02 §2. El botón de crisis se
 * queda mientras haya una R4 abierta o si hubo crisis en esta sesión de la app (texto de cierre del guion).
 */
export function PlaticarPersona() {
  const tema = useTema();
  const sesion = useSesion();
  const id = sesion.usuario?.id ?? '';
  const navegacion = useNavigation<NativeStackNavigationProp<PersonaMayorAreaParams>>();
  const { carga, recargar, actualizar } = useCarga<Datos>(async () => {
    const [resumen, { alertas }] = await Promise.all([api.persona(id), api.alertas()]);
    return { resumen, r4Abierta: alertas.some(a => a.regla === 'R4' && a.abierta) };
  }, [id]);
  const { confirmar, dialogo } = useConfirmacion();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  // Al volver de la plática: el recordatorio, los permisos y una R4 nueva pueden haber cambiado.
  useFocusEffect(
    useCallback(() => {
      void actualizar();
    }, [actualizar]),
  );

  const ejecutar = async (accion: () => Promise<void>) => {
    setOcupado(true);
    setError(null);
    setAviso(null);
    try {
      await accion();
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setOcupado(false);
    }
  };

  const dejarDeCompartir = () =>
    ejecutar(async () => {
      if (!(await cambiarPermiso(id, 'compartir_familiar', false, true, confirmar))) return;
      await actualizar();
      if (await borrarHistorial(id, confirmar, true)) setAviso(copy.historial.listo);
    });

  const confirmarToma = (medicamentoId: number) =>
    ejecutar(async () => {
      await api.confirmarToma(id, medicamentoId);
      await actualizar();
    });

  // Solo al frente: con la plática encima, esta pantalla sigue montada y no debe dibujar un segundo botón.
  const enfocada = useIsFocused();
  const conCrisis = enfocada && (sesion.huboCrisis || (carga.estado === 'ok' && carga.datos.r4Abierta));

  return (
    <Pantalla pie={conCrisis ? <BotonCrisis /> : undefined}>
      {sesion.banner && <BannerAviso aviso={sesion.banner} onCerrar={() => sesion.mostrarBanner(null)} />}
      {carga.estado === 'cargando' && <Cargando />}
      {carga.estado === 'error' && <ErrorCarga error={carga.error} reintentar={recargar} />}
      {carga.estado === 'ok' && (
        <>
          <Texto tamano="enorme" peso="extra" centrado accessibilityRole="header">
            {formatear(copy.inicio.saludo, { nombre: carga.datos.resumen.nombre })}
          </Texto>
          <Texto tamano="subtitulo" peso="negrita" centrado>
            {t.pregunta}
          </Texto>
          <View style={{ alignItems: 'center' }}>
            <Chip texto={t.estados.lista} icono="ear-hearing" tono="primario" />
          </View>
          <BotonToqueYHable onPress={() => navegacion.navigate('Conversacion')} />
          <PermisosActivos activos={carga.datos.resumen.permisos_activos} />
          <Recordatorio resumen={carga.datos.resumen} ocupado={ocupado} onConfirmar={confirmarToma} />
          {aviso && (
            <Tarjeta acento="terciario">
              <Texto peso="negrita" accessibilityLiveRegion="polite">
                {aviso}
              </Texto>
            </Tarjeta>
          )}
          {error && (
            <Tarjeta acento="accionBorde">
              <Texto peso="negrita" accessibilityRole="alert">
                {error}
              </Texto>
            </Tarjeta>
          )}
          {carga.datos.resumen.permisos_activos.includes('compartir_familiar') && (
            <BotonGrande
              texto={t.dejarDeCompartir}
              variante="secundario"
              icono="account-cancel-outline"
              deshabilitado={ocupado}
              onPress={dejarDeCompartir}
            />
          )}
        </>
      )}
      {dialogo}
      <View style={{ height: tema.espacios.s }} />
    </Pantalla>
  );
}

function PermisosActivos({ activos }: { activos: TipoConsentimiento[] }) {
  const tema = useTema();
  const visibles = activos.filter(a => !SIN_CHIP.includes(a));
  return (
    <Tarjeta>
      <Texto peso="extra" accessibilityRole="header">
        {t.permisosActivos}
      </Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tema.espacios.s }}>
        {visibles.length === 0 ? (
          <Chip texto={t.sinPermisos} icono="shield-off-outline" />
        ) : (
          visibles.map(tipo => <Chip key={tipo} texto={t.chips[tipo]} icono="shield-check-outline" tono="terciario" />)
        )}
      </View>
    </Tarjeta>
  );
}

function Recordatorio({
  resumen,
  ocupado,
  onConfirmar,
}: {
  resumen: ResumenPersona;
  ocupado: boolean;
  onConfirmar: (medicamentoId: number) => void;
}) {
  const tema = useTema();
  const r = resumen.proximo_recordatorio;
  if (!r) return null;
  return (
    <Tarjeta acento="primario">
      <Texto peso="extra" accessibilityRole="header">
        {t.recordatorio}
      </Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: tema.espacios.s }}>
        {!r.es_hoy && <Chip texto={t.manana} icono="calendar-arrow-right" />}
        <Texto tamano="subtitulo" peso="extra">
          {formatear(t.recordatorioLinea, { hora: r.hora, medicamento: r.medicamento })}
        </Texto>
      </View>
      {r.confirmada ? (
        <Chip texto={t.confirmada} icono="check-circle-outline" tono="terciario" />
      ) : (
        r.es_hoy && (
          <BotonGrande
            texto={t.yaMeLaTome}
            etiqueta={formatear(t.yaMeLaTomeEtiqueta, { medicamento: r.medicamento })}
            icono="check"
            deshabilitado={ocupado}
            onPress={() => onConfirmar(r.medicamento_id)}
          />
        )
      )}
    </Tarjeta>
  );
}
