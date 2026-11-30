import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { api, type TipoConsentimiento } from '../../api/client';
import { AvisoSinVoz } from '../../components/AvisoSinVoz';
import { BotonEscuchar } from '../../components/BotonEscuchar';
import { BotonGrande } from '../../components/BotonGrande';
import { CodigoInvitacion, type Invitado } from '../../components/CodigoInvitacion';
import { CampoTexto } from '../../components/CampoTexto';
import { Chip } from '../../components/Chip';
import { CuentaSesion } from '../../components/CuentaSesion';
import { useConfirmacion } from '../../components/Dialogo';
import { Cargando, ErrorCarga } from '../../components/EstadoCarga';
import { FormularioFamiliar } from '../../components/FormularioFamiliar';
import { Icono } from '../../components/Icono';
import { Opcion } from '../../components/Opcion';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { ASSISTANT_NAME, copy, formatear } from '../../copy/es-MX';
import type { PersonaMayorAreaParams } from '../../navigation/tipos';
import { useSesion } from '../../state/sesion';
import { useCarga } from '../../state/useCarga';
import { useTema } from '../../theme/TemaContext';
import { callar, hablar } from '../../voz/voz';
import { OpcionesContacto } from './PermisosPersona';
import { cambiarPermiso, cargarDatosPersona, mensajeDeError, type DatosPersona } from './permisos';

type PasoPermiso = Exclude<TipoConsentimiento, 'ubicacion' | 'domicilio_emergencia'>;
type Paso =
  | { tipo: 'bienvenida' }
  | { tipo: 'permiso'; permiso: PasoPermiso }
  | { tipo: 'ubicacion' }
  | { tipo: 'contacto' }
  | { tipo: 'domicilio' }
  | { tipo: 'nombre' }
  | { tipo: 'trato' }
  | { tipo: 'temas' }
  | { tipo: 'familiar' }
  | { tipo: 'fin' };

const t = copy.configuracion;
const p = copy.permisos;

/** Orden de docs/04 §3, punto 3; el alta del primer familiar solo si no tiene ninguno autorizado (caso C). */
function pasosPara(datos: DatosPersona): Paso[] {
  return [
    { tipo: 'bienvenida' },
    { tipo: 'permiso', permiso: 'compartir_familiar' },
    { tipo: 'permiso', permiso: 'medicamentos' },
    { tipo: 'ubicacion' },
    { tipo: 'permiso', permiso: 'escalamiento_coordinacion' },
    { tipo: 'permiso', permiso: 'aviso_en_crisis' },
    { tipo: 'contacto' },
    { tipo: 'domicilio' },
    { tipo: 'nombre' },
    { tipo: 'trato' },
    { tipo: 'temas' },
    ...(datos.autorizados.length === 0 ? [{ tipo: 'familiar' } as const] : []),
    { tipo: 'fin' },
  ];
}

/**
 * Configuración inicial con Cochi (D13, docs/01 §1): Cochi lee cada paso en voz alta y la persona responde con
 * botones grandes. Cada respuesta se guarda al momento; un «No» también queda registrado. Se repite desde Ajustes.
 */
export function ConfiguracionCochi() {
  const id = useSesion().usuario?.id ?? '';
  const { carga, recargar, actualizar } = useCarga(() => cargarDatosPersona(id), [id]);
  if (carga.estado === 'cargando') return <Pantalla><Cargando /></Pantalla>;
  if (carga.estado === 'error') return <Pantalla><ErrorCarga error={carga.error} reintentar={recargar} /></Pantalla>;
  return <Asistente id={id} datos={carga.datos} actualizar={actualizar} />;
}

function Asistente({ id, datos, actualizar }: { id: string; datos: DatosPersona; actualizar: () => Promise<void> }) {
  const tema = useTema();
  const navegacion = useNavigation<NativeStackNavigationProp<PersonaMayorAreaParams>>();
  const { confirmar, dialogo } = useConfirmacion();
  const [pasos] = useState(() => pasosPara(datos)); // fijos aunque los datos se actualicen al guardar
  const [indice, setIndice] = useState(0);
  const [empezado, setEmpezado] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [domicilio, setDomicilio] = useState<string | null>(null);
  const [nombre, setNombre] = useState(datos.resumen.nombre);
  const [temas, setTemas] = useState('');
  const [formulario, setFormulario] = useState(false);
  const [agregado, setAgregado] = useState<string | null>(null);
  // P21 (modo real): el código del familiar recién agregado, para compartirlo; puede agregar a varios.
  const [codigo, setCodigo] = useState<Invitado | null>(null);

  const paso = pasos[indice];
  const preguntas = pasos.length - 2; // sin bienvenida ni fin
  const texto = textoDelPaso(paso, { domicilio, agregado, nombre: datos.resumen.nombre, conCodigo: codigo !== null });

  // Cochi lee cada paso en cuanto aparece (después del primer toque: el navegador lo exige).
  useEffect(() => {
    if (!empezado) return;
    hablar(texto);
  }, [empezado, texto]);
  useEffect(() => () => callar(), []);

  const avanzar = () => {
    setError(null);
    setIndice(i => Math.min(i + 1, pasos.length - 1));
  };

  const guardarY = async (accion: () => Promise<unknown>) => {
    setOcupado(true);
    setError(null);
    try {
      const resultado = await accion();
      await actualizar();
      if (resultado !== false) avanzar();
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setOcupado(false);
    }
  };

  const responderPermiso = (tipo: TipoConsentimiento, si: boolean) =>
    guardarY(() => cambiarPermiso(id, tipo, si, datos.permisos[tipo]?.vigente ?? false, confirmar));

  const terminar = () => {
    callar();
    if (navegacion.canGoBack()) navegacion.goBack();
    else navegacion.reset({ index: 0, routes: [{ name: 'Pestanas' }] });
  };

  const siNo = (alSi: () => void, alNo: () => void) => (
    <>
      <BotonGrande texto={copy.comun.si} icono="check" deshabilitado={ocupado} onPress={alSi} />
      <BotonGrande texto={copy.comun.no} icono="close" variante="secundario" deshabilitado={ocupado} onPress={alNo} />
    </>
  );

  const respuestas = (() => {
    switch (paso.tipo) {
      case 'bienvenida':
        return (
          <>
            <BotonGrande texto={t.empezar} icono="play" onPress={() => { setEmpezado(true); avanzar(); }} />
            <CuentaSesion />
          </>
        );
      case 'permiso':
        return siNo(() => responderPermiso(paso.permiso, true), () => responderPermiso(paso.permiso, false));
      case 'ubicacion':
        return <BotonGrande texto={t.siguiente} icono="arrow-right" onPress={avanzar} />;
      case 'contacto':
        return (
          <>
            <OpcionesContacto
              datos={datos}
              ocupado={ocupado}
              onElegir={eleccion => guardarY(() => api.elegirContactoDificil(id, eleccion))}
            />
            {/* #72: en modo real todavía no autoriza a su familia; Cochi se lo pregunta al autorizarla. */}
            {datos.autorizados.length === 0 && (
              <Texto tamano="chico" color="textoSecundario">
                {p.contacto.despues}
              </Texto>
            )}
          </>
        );
      case 'domicilio':
        if (domicilio === null) {
          return siNo(
            () => setDomicilio(datos.resumen.domicilio_emergencia ?? ''),
            () => responderPermiso('domicilio_emergencia', false),
          );
        }
        return (
          <>
            <CampoTexto
              etiqueta={p.domicilio.etiqueta}
              ayuda={p.domicilio.ayuda}
              placeholder={p.domicilio.ejemplo}
              valor={domicilio}
              onCambio={setDomicilio}
            />
            <BotonGrande
              texto={p.domicilio.guardar}
              deshabilitado={ocupado || domicilio.trim() === ''}
              onPress={() =>
                guardarY(async () => {
                  if (!datos.permisos.domicilio_emergencia?.vigente) {
                    await cambiarPermiso(id, 'domicilio_emergencia', true, false, confirmar);
                  }
                  await api.registrarDomicilio(id, domicilio.trim());
                })
              }
            />
          </>
        );
      case 'nombre':
        return (
          <>
            <CampoTexto etiqueta={t.nombreEtiqueta} valor={nombre} onCambio={setNombre} autoCapitalize="words" />
            <BotonGrande
              texto={t.guardar}
              deshabilitado={ocupado || nombre.trim() === ''}
              onPress={() => guardarY(() => api.responderFormulario(id, 'nombre_preferido', nombre.trim()))}
            />
          </>
        );
      case 'trato':
        return (
          <>
            <Opcion texto={t.tratoUsted} elegida={false} deshabilitada={ocupado}
              onElegir={() => guardarY(() => api.responderFormulario(id, 'trato', 'usted'))} />
            <Opcion texto={t.tratoTu} elegida={false} deshabilitada={ocupado}
              onElegir={() => guardarY(() => api.responderFormulario(id, 'trato', 'tú'))} />
          </>
        );
      case 'temas':
        return (
          <>
            <CampoTexto etiqueta={t.temasEtiqueta} valor={temas} onCambio={setTemas} />
            <BotonGrande
              texto={t.guardar}
              deshabilitado={ocupado || temas.trim() === ''}
              onPress={() => guardarY(() => api.responderFormulario(id, 'temas_que_alegran', temas.trim()))}
            />
            <BotonGrande texto={t.omitir} variante="secundario" onPress={avanzar} />
          </>
        );
      case 'familiar':
        if (agregado !== null) {
          return (
            <>
              {codigo && <CodigoInvitacion {...codigo} />}
              {codigo && (
                <BotonGrande
                  texto={t.otroFamiliar}
                  variante="secundario"
                  icono="account-plus-outline"
                  onPress={() => {
                    setAgregado(null);
                    setCodigo(null);
                    setFormulario(true);
                  }}
                />
              )}
              <BotonGrande texto={t.siguiente} icono="arrow-right" onPress={avanzar} />
            </>
          );
        }
        if (!formulario) return siNo(() => setFormulario(true), avanzar);
        return (
          <FormularioFamiliar
            ocupado={ocupado}
            onCancelar={() => setFormulario(false)}
            onGuardar={async datosFamiliar => {
              setOcupado(true);
              setError(null);
              try {
                const alta = await api.darDeAltaContacto(id, datosFamiliar);
                setAgregado(datosFamiliar.nombre_pila);
                if (alta.codigo) setCodigo({ nombre: datosFamiliar.nombre_pila, codigo: alta.codigo, horas: alta.vence_en_horas ?? 72, porCorreo: alta.por_correo ?? false });
              } catch (e) {
                setError(mensajeDeError(e));
              } finally {
                setOcupado(false);
              }
            }}
          />
        );
      case 'fin':
        return <BotonGrande texto={t.irInicio} icono="home-heart" onPress={terminar} />;
    }
  })();

  return (
    <Pantalla>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espacios.s }}>
        <Icono nombre="robot-happy-outline" tamano={tema.tamanos.titulo} color={tema.colores.primario} />
        <Texto tamano="subtitulo" peso="extra" color="primario" accessibilityRole="header">
          {formatear(t.titulo, { asistente: ASSISTANT_NAME })}
        </Texto>
      </View>
      {paso.tipo !== 'bienvenida' && paso.tipo !== 'fin' && (
        <Chip texto={formatear(t.paso, { actual: indice, total: preguntas })} icono="format-list-numbered" tono="primario" />
      )}
      <Tarjeta acento="primario">
        <TextoDelPaso paso={paso} domicilio={domicilio} agregado={agregado} nombre={datos.resumen.nombre} conCodigo={codigo !== null} />
        <BotonEscuchar texto={texto} tema={formatear(t.titulo, { asistente: ASSISTANT_NAME })} />
        <AvisoSinVoz />
      </Tarjeta>
      {error && (
        <Tarjeta acento="accionBorde">
          <Texto peso="negrita" accessibilityRole="alert">
            {error}
          </Texto>
        </Tarjeta>
      )}
      {ocupado && <Texto accessibilityLiveRegion="polite">{p.guardando}</Texto>}
      {respuestas}
      {dialogo}
    </Pantalla>
  );
}

type Contexto = { domicilio: string | null; agregado: string | null; nombre: string; conCodigo?: boolean };

/** Pregunta (en grande) y explicación de cada paso; lo mismo que Cochi lee en voz alta. */
function partesDelPaso(paso: Paso, c: Contexto): { pregunta: string; explicacion?: string } {
  switch (paso.tipo) {
    case 'bienvenida':
      return { pregunta: formatear(t.bienvenida, { asistente: ASSISTANT_NAME }) };
    case 'permiso':
      return { pregunta: p.tipos[paso.permiso].pregunta, explicacion: p.tipos[paso.permiso].explicacion };
    case 'ubicacion':
      return { pregunta: p.tipos.ubicacion.pregunta, explicacion: p.tipos.ubicacion.explicacion };
    case 'contacto':
      return { pregunta: p.contacto.pregunta, explicacion: p.contacto.explicacion };
    case 'domicilio':
      return c.domicilio === null
        ? { pregunta: p.tipos.domicilio_emergencia.pregunta, explicacion: p.tipos.domicilio_emergencia.explicacion }
        : { pregunta: p.domicilio.etiqueta, explicacion: p.domicilio.ayuda };
    case 'nombre':
      return { pregunta: t.nombrePregunta };
    case 'trato':
      return { pregunta: t.tratoPregunta };
    case 'temas':
      return { pregunta: t.temasPregunta };
    case 'familiar':
      return c.agregado !== null
        ? { pregunta: formatear(c.conCodigo ? t.familiarListoCodigo : t.familiarListo, { nombre: c.agregado }) }
        : { pregunta: t.familiarPregunta };
    case 'fin':
      return { pregunta: formatear(t.fin, { nombre: c.nombre }) };
  }
}

function textoDelPaso(paso: Paso, c: Contexto): string {
  const { pregunta, explicacion } = partesDelPaso(paso, c);
  return explicacion ? `${explicacion} ${pregunta}` : pregunta;
}

function TextoDelPaso({ paso, ...c }: { paso: Paso } & Contexto) {
  const { pregunta, explicacion } = partesDelPaso(paso, c);
  return (
    <>
      {explicacion && <Texto>{explicacion}</Texto>}
      <Texto tamano="subtitulo" peso="extra">
        {pregunta}
      </Texto>
    </>
  );
}
