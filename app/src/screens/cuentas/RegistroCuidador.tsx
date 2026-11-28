import { useState } from 'react';

import { api } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { CampoClave } from '../../components/CampoClave';
import { CampoTexto } from '../../components/CampoTexto';
import { Chip } from '../../components/Chip';
import { errorDeTelefono, soloDigitos } from '../../components/FormularioFamiliar';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { TextoAviso } from '../../components/TextoAviso';
import { Texto } from '../../components/Texto';
import { copy, formatear } from '../../copy/es-MX';
import { useSesion } from '../../state/sesion';
import { mensajeDeCuenta } from './errores';
import { erroresDePin } from './RegistroPersona';

const t = copy.cuentas;
const CORREO = /^[^\s@]+@ejemplo\.com$/i;
type Paso = 'usted' | 'persona' | 'aviso';

/** Motivos de la API que se corrigen en el paso de la persona (los demás, en el del cuidador). */
const DE_LA_PERSONA = new Set(['pin_formato', 'pin_facil', 'telefono_en_uso']);

/**
 * Modo real (P21, docs/04 §3 punto 1c): un familiar o cuidador crea su cuenta y la de la persona mayor, con su PIN de
 * 8 dígitos. No ve nada de ella hasta que entre en su teléfono, acepte el aviso y lo autorice (reglas 2 y 5c).
 */
export function RegistroCuidador() {
  const { entrarReal } = useSesion();
  const [paso, setPaso] = useState<Paso>('usted');
  const [usted, setUsted] = useState({ nombre: '', telefono: '', correo: '', contrasena: '', repetida: '', parentesco: '' });
  const [persona, setPersona] = useState({ nombre: '', telefono: '', pin: '', repetido: '' });
  const [intento, setIntento] = useState<Paso | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const revisarUsted = () => ({
    nombre: usted.nombre.trim() ? undefined : t.errores.nombre,
    telefono: errorDeTelefono(usted.telefono),
    correo: CORREO.test(usted.correo.trim()) ? undefined : t.errores.correo,
    contrasena: usted.contrasena.length >= 8 ? undefined : t.errores.contrasena_corta,
    repetida: usted.contrasena === usted.repetida ? undefined : t.pin.clavesNoCoinciden,
    parentesco: usted.parentesco.trim() ? undefined : t.errores.parentesco,
  });
  const revisarPersona = () => ({
    nombre: persona.nombre.trim() ? undefined : t.errores.nombre,
    telefono: errorDeTelefono(persona.telefono),
    ...erroresDePin(persona.pin, persona.repetido),
  });
  const eU: Partial<ReturnType<typeof revisarUsted>> = intento === 'usted' ? revisarUsted() : {};
  const eP: Partial<ReturnType<typeof revisarPersona>> = intento === 'persona' ? revisarPersona() : {};
  const avanzar = (actual: Paso, revisar: () => object, siguiente: Paso) => {
    setIntento(actual);
    if (Object.values(revisar()).some(Boolean)) return;
    setIntento(null);
    setError(null);
    setPaso(siguiente);
  };

  const registrar = async () => {
    setOcupado(true);
    setError(null);
    try {
      const { version } = await api.cuentas.aviso();
      const sesion = await api.cuentas.registrarCuidador({
        nombre: usted.nombre.trim(),
        telefono: usted.telefono,
        correo: usted.correo.trim(),
        contrasena: usted.contrasena,
        parentesco: usted.parentesco.trim(),
        persona: { nombre: persona.nombre.trim(), telefono: persona.telefono, pin: persona.pin },
        aviso_version: version,
      });
      await entrarReal(sesion, true);
    } catch (e) {
      setError(mensajeDeCuenta(e));
      const motivo = (e as { motivo?: string }).motivo ?? '';
      setPaso(DE_LA_PERSONA.has(motivo) ? 'persona' : 'usted');
      setOcupado(false);
    }
  };

  const avisoDeError = error && (
    <Tarjeta acento="accionBorde">
      <Texto peso="negrita" accessibilityRole="alert">
        {error}
      </Texto>
    </Tarjeta>
  );
  const nombrePersona = persona.nombre.trim() || t.campos.nombrePersona;

  if (paso === 'aviso') {
    return (
      <Pantalla>
        <Chip texto={t.registroCuidador.pasoAviso} icono="shield-check-outline" tono="primario" />
        <TextoAviso />
        <BotonGrande texto={t.registroCuidador.crear} icono="check" deshabilitado={ocupado} onPress={() => void registrar()} />
        <BotonGrande texto={copy.comun.volver} variante="secundario" icono="arrow-left" onPress={() => setPaso('persona')} />
      </Pantalla>
    );
  }
  if (paso === 'persona') {
    return (
      <Pantalla>
        <Chip texto={t.registroCuidador.pasoPersona} icono="account-outline" tono="primario" />
        <Texto tamano="titulo" peso="extra" accessibilityRole="header">
          {t.registroCuidador.titulo}
        </Texto>
        {avisoDeError}
        <CampoTexto
          etiqueta={t.campos.nombrePersona}
          error={eP.nombre}
          valor={persona.nombre}
          onCambio={v => setPersona({ ...persona, nombre: v })}
          autoCapitalize="words"
        />
        <CampoTexto
          etiqueta={t.campos.telefonoPersona}
          error={eP.telefono}
          placeholder={copy.configuracion.familiarTelefonoEjemplo}
          valor={persona.telefono}
          onCambio={v => setPersona({ ...persona, telefono: soloDigitos(v) })}
          keyboardType="number-pad"
          maxLength={10}
        />
        <CampoClave
          pin
          etiqueta={formatear(t.pin.crearPara, { nombre: nombrePersona })}
          ayuda={formatear(t.pin.ayudaPara, { nombre: nombrePersona })}
          error={eP.pin}
          valor={persona.pin}
          onCambio={v => setPersona({ ...persona, pin: v })}
        />
        <CampoClave pin etiqueta={t.pin.repetir} error={eP.repetido} valor={persona.repetido} onCambio={v => setPersona({ ...persona, repetido: v })} />
        <BotonGrande texto={t.registroCuidador.continuar} icono="arrow-right" onPress={() => avanzar('persona', revisarPersona, 'aviso')} />
        <BotonGrande texto={copy.comun.volver} variante="secundario" icono="arrow-left" onPress={() => setPaso('usted')} />
      </Pantalla>
    );
  }
  return (
    <Pantalla>
      <Chip texto={t.registroCuidador.pasoUsted} icono="account-heart-outline" tono="primario" />
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {t.registroCuidador.titulo}
      </Texto>
      <Texto>{t.registroCuidador.intro}</Texto>
      {avisoDeError}
      <CampoTexto etiqueta={t.campos.nombre} error={eU.nombre} valor={usted.nombre} onCambio={v => setUsted({ ...usted, nombre: v })} autoCapitalize="words" />
      <CampoTexto
        etiqueta={t.campos.telefono}
        error={eU.telefono}
        placeholder={copy.configuracion.familiarTelefonoEjemplo}
        valor={usted.telefono}
        onCambio={v => setUsted({ ...usted, telefono: soloDigitos(v) })}
        keyboardType="number-pad"
        maxLength={10}
      />
      <CampoTexto
        etiqueta={t.campos.correo}
        error={eU.correo}
        placeholder={copy.configuracion.familiarCorreoEjemplo}
        valor={usted.correo}
        onCambio={v => setUsted({ ...usted, correo: v })}
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <CampoClave etiqueta={t.campos.contrasena} error={eU.contrasena} valor={usted.contrasena} onCambio={v => setUsted({ ...usted, contrasena: v })} />
      <CampoClave etiqueta={t.campos.contrasenaRepetir} error={eU.repetida} valor={usted.repetida} onCambio={v => setUsted({ ...usted, repetida: v })} />
      <CampoTexto etiqueta={t.campos.parentesco} error={eU.parentesco} valor={usted.parentesco} onCambio={v => setUsted({ ...usted, parentesco: v })} />
      <BotonGrande texto={t.registroCuidador.continuar} icono="arrow-right" onPress={() => avanzar('usted', revisarUsted, 'persona')} />
    </Pantalla>
  );
}
