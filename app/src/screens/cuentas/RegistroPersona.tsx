import { useState } from 'react';

import { api } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { CampoClave } from '../../components/CampoClave';
import { CampoTexto } from '../../components/CampoTexto';
import { errorDeTelefono, soloDigitos } from '../../components/FormularioFamiliar';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { TextoAviso } from '../../components/TextoAviso';
import { Texto } from '../../components/Texto';
import { APP_NAME, copy, formatear } from '../../copy/es-MX';
import { useSesion } from '../../state/sesion';
import { mensajeDeCuenta } from './errores';

const t = copy.cuentas;

/** Lo que falta o no coincide en un PIN de 8 dígitos escrito dos veces (vacío si está bien). */
export function erroresDePin(pin: string, repetido: string): { pin?: string; repetido?: string } {
  if (pin.length !== 8) return { pin: t.pin.corto };
  if (pin !== repetido) return { repetido: t.pin.noCoinciden };
  return {};
}

/**
 * Modo real (P21, docs/04 §3 punto 1b): la persona mayor crea su cuenta con su nombre, su teléfono y un PIN de 8
 * dígitos; acepta el aviso y entra. Después sigue la configuración inicial con Cochi, donde agrega a su familia.
 */
export function RegistroPersona() {
  const { entrarReal } = useSesion();
  const [paso, setPaso] = useState<'datos' | 'aviso'>('datos');
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [pin, setPin] = useState('');
  const [repetido, setRepetido] = useState('');
  const [intento, setIntento] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const revisar = () => ({
    nombre: nombre.trim() ? undefined : t.errores.nombre,
    telefono: errorDeTelefono(telefono),
    ...erroresDePin(pin, repetido),
  });
  // Los errores se muestran después del primer «Continuar» y se van quitando mientras se corrige.
  const errores: ReturnType<typeof revisar> = intento ? revisar() : { nombre: undefined, telefono: undefined };
  const continuar = () => {
    setIntento(true);
    if (Object.values(revisar()).some(Boolean)) return;
    setError(null);
    setPaso('aviso');
  };
  const crear = async () => {
    setOcupado(true);
    setError(null);
    try {
      const { version } = await api.cuentas.aviso();
      const sesion = await api.cuentas.registrarPersona({ nombre: nombre.trim(), telefono, pin, aviso_version: version });
      await entrarReal(sesion, true);
    } catch (e) {
      setError(mensajeDeCuenta(e));
      setPaso('datos');
      setOcupado(false);
    }
  };

  if (paso === 'aviso') {
    return (
      <Pantalla>
        <TextoAviso />
        <BotonGrande texto={t.registroPersona.crear} icono="check" deshabilitado={ocupado} onPress={() => void crear()} />
        <BotonGrande texto={copy.comun.volver} variante="secundario" icono="arrow-left" onPress={() => setPaso('datos')} />
      </Pantalla>
    );
  }
  return (
    <Pantalla>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {t.registroPersona.titulo}
      </Texto>
      <Texto>{formatear(t.registroPersona.intro, { app: APP_NAME })}</Texto>
      {error && (
        <Tarjeta acento="accionBorde">
          <Texto peso="negrita" accessibilityRole="alert">
            {error}
          </Texto>
        </Tarjeta>
      )}
      <CampoTexto etiqueta={t.campos.nombre} error={errores.nombre} valor={nombre} onCambio={setNombre} autoCapitalize="words" />
      <CampoTexto
        etiqueta={t.campos.telefono}
        error={errores.telefono}
        placeholder={copy.configuracion.familiarTelefonoEjemplo}
        valor={telefono}
        onCambio={v => setTelefono(soloDigitos(v))}
        keyboardType="number-pad"
        maxLength={10}
      />
      <CampoClave pin etiqueta={t.pin.crear} ayuda={t.pin.ayuda} error={errores.pin} valor={pin} onCambio={setPin} />
      <CampoClave pin etiqueta={t.pin.repetir} error={errores.repetido} valor={repetido} onCambio={setRepetido} />
      <BotonGrande texto={t.registroPersona.continuar} icono="arrow-right" onPress={continuar} />
    </Pantalla>
  );
}
