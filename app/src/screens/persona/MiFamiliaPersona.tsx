import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { Linking, View } from 'react-native';

import { ErrorApi, api, type VinculoPersona } from '../../api/client';
import { BotonEscuchar } from '../../components/BotonEscuchar';
import { BotonGrande } from '../../components/BotonGrande';
import { CodigoInvitacion, type Invitado } from '../../components/CodigoInvitacion';
import { CampoTexto } from '../../components/CampoTexto';
import { Chip } from '../../components/Chip';
import { useConfirmacion } from '../../components/Dialogo';
import { Cargando, ErrorCarga } from '../../components/EstadoCarga';
import { FormularioFamiliar } from '../../components/FormularioFamiliar';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { copy, formatear } from '../../copy/es-MX';
import { enlaceParaMarcar, telefonoVisible } from '../../copy/telefono';
import { useSesion } from '../../state/sesion';
import { useCarga } from '../../state/useCarga';
import { useTema } from '../../theme/TemaContext';
import { mensajeDeError } from './permisos';

const t = copy.miFamilia;

type Datos = { vinculos: VinculoPersona[]; comparte: boolean; contactoEsFamiliar: boolean };
const cd = copy.permisos.contacto;

/**
 * Mi familia (docs/04 §3, punto 6; D10, D11): familiares en orden de jerarquía, solicitudes de acceso, contactos
 * que ya activaron su cuenta (Cochi pregunta si pueden ver cómo ha estado) y agregar o pedir que agreguen a
 * alguien. Sin botón «Agregar» si ya tiene familiares: en su lugar «Pedir a {principal}…» (R5).
 */
export function MiFamiliaPersona() {
  const tema = useTema();
  const id = useSesion().usuario?.id ?? '';
  const { carga, recargar, actualizar } = useCarga<Datos>(async () => {
    const [vinculos, resumen] = await Promise.all([api.vinculos(id), api.persona(id)]);
    return {
      vinculos,
      comparte: resumen.permisos_activos.includes('compartir_familiar'),
      contactoEsFamiliar: resumen.contacto_dificil?.tipo === 'familiar',
    };
  }, [id]);
  const { confirmar, dialogo } = useConfirmacion();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  // P21 (modo real): el código de invitación del familiar recién agregado, para compartirlo (una sola vez).
  const [codigo, setCodigo] = useState<Invitado | null>(null);
  const [formulario, setFormulario] = useState(false);
  const [nombre, setNombre] = useState('');
  const [ocultos, setOcultos] = useState<string[]>([]); // «Ahora no»: se vuelve a preguntar otro día

  useFocusEffect(
    useCallback(() => {
      void actualizar();
    }, [actualizar]),
  );

  const ejecutar = async (accion: () => Promise<string | null>) => {
    setOcupado(true);
    setError(null);
    setAviso(null);
    setCodigo(null);
    try {
      const resultado = await accion();
      if (resultado) setAviso(resultado);
      await actualizar();
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setOcupado(false);
    }
  };

  /**
   * #72: al darle acceso a alguien, si todavía no tiene a un familiar como contacto para momentos difíciles, se le
   * pregunta una vez si quiere que sea esa persona. Solo cambia con su «Sí» (regla 5c).
   */
  const darAcceso = (familiarId: string, nombre: string, decision: 'autorizar' | 'aprobar', listo: string | null) =>
    ejecutar(async () => {
      await api.decidirVinculo(id, familiarId, decision);
      if (carga.estado !== 'ok' || carga.datos.contactoEsFamiliar) return listo;
      const quiere = await confirmar({ ...cd.ofrecer, titulo: formatear(cd.ofrecer.titulo, { nombre }) });
      if (!quiere) return listo;
      await api.elegirContactoDificil(id, { tipo: 'familiar', familiar_id: familiarId });
      return formatear(cd.ofrecerListo, { nombre });
    });

  if (carga.estado === 'cargando') return <Pantalla><Cargando /></Pantalla>;
  if (carga.estado === 'error') return <Pantalla><ErrorCarga error={carga.error} reintentar={recargar} /></Pantalla>;

  const { vinculos, comparte } = carga.datos;
  const autorizados = vinculos.filter(v => v.estado === 'autorizado').sort((a, b) => (a.orden ?? 99) - (b.orden ?? 99));
  const activaron = vinculos.filter(v => v.estado === 'aceptado' && !ocultos.includes(v.familiar_id));
  const invitados = vinculos.filter(v => v.estado === 'invitado');
  const solicitudes = vinculos.filter(v => v.estado === 'solicitud_pendiente');
  const principal = autorizados[0]?.nombre_pila;

  const pedir = () =>
    ejecutar(async () => {
      const limpio = nombre.trim();
      if (!principal || !(await confirmar({ ...t.pedirConfirmar, mensaje: formatear(t.pedirConfirmar.mensaje, { principal, nombre: limpio }) }))) {
        return null;
      }
      await api.pedirContacto(id, limpio);
      setNombre('');
      return formatear(t.pedido, { principal, nombre: limpio });
    });

  return (
    <Pantalla alActualizar={actualizar}>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {t.titulo}
      </Texto>
      <Texto>{autorizados.length > 0 ? t.intro : t.sinFamiliares}</Texto>

      {aviso && (
        <Tarjeta acento="terciario">
          <Texto peso="negrita" accessibilityLiveRegion="polite">
            {aviso}
          </Texto>
        </Tarjeta>
      )}
      {codigo && <CodigoInvitacion {...codigo} />}
      {error && (
        <Tarjeta acento="accionBorde">
          <Texto peso="negrita" accessibilityRole="alert">
            {error}
          </Texto>
        </Tarjeta>
      )}

      {autorizados.map(v => (
        <Tarjeta key={v.familiar_id} acento="primario">
          <Texto tamano="subtitulo" peso="extra">
            {formatear(t.familiar, { nombre: v.nombre_pila, parentesco: v.parentesco })}
          </Texto>
          <Chip
            texto={v.orden === 1 ? t.primero : formatear(t.despues, { orden: v.orden ?? '' })}
            icono="format-list-numbered"
            tono="primario"
          />
          {/* P22 (#55): la app no llama sola, abre el marcador; pedir la llamada es una R1 (regla 5c: lo pide ella). */}
          {v.telefono && (
            <BotonGrande
              texto={formatear(t.llamar, { nombre: v.nombre_pila })}
              etiqueta={formatear(t.llamarEtiqueta, { nombre: v.nombre_pila, telefono: telefonoVisible(v.telefono) })}
              variante="accion"
              icono="phone"
              onPress={() => void Linking.openURL(enlaceParaMarcar(v.telefono ?? ''))}
            />
          )}
          <BotonGrande
            texto={formatear(t.pedirLlamada, { nombre: v.nombre_pila })}
            variante="secundario"
            icono="phone-incoming-outline"
            deshabilitado={ocupado}
            onPress={async () => {
              const c = t.confirmarLlamada;
              if (!(await confirmar({ ...c, titulo: formatear(c.titulo, { nombre: v.nombre_pila }) }))) return;
              await ejecutar(async () => {
                try {
                  await api.pedirLlamada(id, v.familiar_id);
                  return formatear(t.llamadaPedida, { nombre: v.nombre_pila });
                } catch (e) {
                  if (e instanceof ErrorApi && e.motivo === 'sin_consentimiento') {
                    return formatear(t.llamadaSinPermiso, { nombre: v.nombre_pila });
                  }
                  throw e;
                }
              });
            }}
          />
        </Tarjeta>
      ))}

      {activaron.map(v => {
        const pregunta = formatear(t.activoCuenta, { nombre: v.nombre_pila });
        return (
          <Tarjeta key={v.familiar_id} acento="accionBorde">
            <Texto tamano="subtitulo" peso="extra">
              {pregunta}
            </Texto>
            <BotonEscuchar texto={pregunta} tema={v.nombre_pila} />
            <BotonGrande
              texto={copy.comun.si}
              icono="check"
              deshabilitado={ocupado}
              onPress={() =>
                darAcceso(v.familiar_id, v.nombre_pila, 'autorizar', formatear(t.autorizado, { nombre: v.nombre_pila }))
              }
            />
            <BotonGrande
              texto={t.ahoraNo}
              variante="secundario"
              deshabilitado={ocupado}
              onPress={() => setOcultos(actuales => [...actuales, v.familiar_id])}
            />
          </Tarjeta>
        );
      })}

      {invitados.map(v => (
        <Tarjeta key={v.familiar_id} acento="borde">
          <Texto peso="negrita">{formatear(t.familiar, { nombre: v.nombre_pila, parentesco: v.parentesco })}</Texto>
          <Chip texto={formatear(t.pendienteActivar, { nombre: v.nombre_pila })} icono="email-outline" />
        </Tarjeta>
      ))}

      {solicitudes.length > 0 && (
        <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
          {t.solicitudes}
        </Texto>
      )}
      {solicitudes.map(v => (
        <Tarjeta key={v.familiar_id} acento="accionBorde">
          <Texto peso="negrita">{formatear(t.pidioVer, { nombre: v.nombre_pila, parentesco: v.parentesco })}</Texto>
          <View style={{ flexDirection: 'row', gap: tema.espacios.s }}>
            <View style={{ flex: 1 }}>
              <BotonGrande
                texto={t.aprobar}
                etiqueta={formatear(t.aprobarEtiqueta, { nombre: v.nombre_pila })}
                icono="check"
                deshabilitado={ocupado}
                onPress={() => darAcceso(v.familiar_id, v.nombre_pila, 'aprobar', null)}
              />
            </View>
            <View style={{ flex: 1 }}>
              <BotonGrande
                texto={t.rechazar}
                etiqueta={formatear(t.rechazarEtiqueta, { nombre: v.nombre_pila })}
                icono="close"
                variante="secundario"
                deshabilitado={ocupado}
                onPress={() =>
                  ejecutar(async () => {
                    await api.decidirVinculo(id, v.familiar_id, 'rechazar');
                    return null;
                  })
                }
              />
            </View>
          </View>
        </Tarjeta>
      ))}

      {principal ? (
        <Tarjeta>
          <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
            {formatear(t.pedir, { principal })}
          </Texto>
          {comparte ? (
            <>
              <CampoTexto etiqueta={t.pedirNombre} ayuda={t.pedirAyuda} valor={nombre} onCambio={setNombre} maxLength={40} />
              <BotonGrande
                texto={formatear(t.pedirBoton, { principal })}
                icono="account-plus-outline"
                deshabilitado={ocupado || nombre.trim() === ''}
                onPress={pedir}
              />
            </>
          ) : (
            <Texto>{t.pedirNecesita}</Texto>
          )}
        </Tarjeta>
      ) : formulario ? (
        <Tarjeta>
          <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
            {t.agregar}
          </Texto>
          <FormularioFamiliar
            ocupado={ocupado}
            onCancelar={() => setFormulario(false)}
            onGuardar={datos =>
              ejecutar(async () => {
                const alta = await api.darDeAltaContacto(id, datos);
                setFormulario(false);
                if (alta.codigo) setCodigo({ nombre: datos.nombre_pila, codigo: alta.codigo, horas: alta.vence_en_horas ?? 72, porCorreo: alta.por_correo ?? false });
                return formatear(alta.codigo ? t.agregadoCodigo : t.agregado, { nombre: datos.nombre_pila });
              })
            }
          />
        </Tarjeta>
      ) : (
        <BotonGrande texto={t.agregar} icono="account-plus-outline" onPress={() => setFormulario(true)} />
      )}
      {dialogo}
    </Pantalla>
  );
}
