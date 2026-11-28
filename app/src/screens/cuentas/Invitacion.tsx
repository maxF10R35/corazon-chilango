import { useState } from 'react';

import { api } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { CampoClave } from '../../components/CampoClave';
import { CampoTexto } from '../../components/CampoTexto';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { TextoAviso } from '../../components/TextoAviso';
import { Texto } from '../../components/Texto';
import { copy } from '../../copy/es-MX';
import { useSesion } from '../../state/sesion';
import { mensajeDeCuenta } from './errores';

const t = copy.cuentas;

/** «K7M4Q2XP», «k7m4 q2xp» → «K7M4-Q2XP» mientras se escribe (la API acepta cualquiera de las formas). */
export function escribirCodigo(escrito: string): string {
  const limpio = escrito.replace(/[^0-9a-z]/gi, '').toUpperCase().slice(0, 8);
  return limpio.length > 4 ? `${limpio.slice(0, 4)}-${limpio.slice(4)}` : limpio;
}

/**
 * Modo real (P21, docs/04 §3 punto 1d): un familiar agregado escribe su código de invitación, crea su contraseña y
 * acepta el aviso. Entra sin acceso: la persona decide si puede ver cómo ha estado (docs/09 §2).
 */
export function Invitacion() {
  const { entrarReal } = useSesion();
  const [codigo, setCodigo] = useState('');
  const [clave, setClave] = useState('');
  const [repetida, setRepetida] = useState('');
  const [intento, setIntento] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const revisar = () => ({
    codigo: codigo.length === 9 ? undefined : t.campos.codigoAyuda,
    clave: clave.length >= 8 ? undefined : t.errores.contrasena_corta,
    repetida: clave === repetida ? undefined : t.pin.clavesNoCoinciden,
  });
  const errores: Partial<ReturnType<typeof revisar>> = intento ? revisar() : {};
  const entrar = async () => {
    setIntento(true);
    if (Object.values(revisar()).some(Boolean)) return;
    setOcupado(true);
    setError(null);
    try {
      const { version } = await api.cuentas.aviso();
      await entrarReal(await api.cuentas.invitacion(codigo, clave, version), true);
    } catch (e) {
      setError(mensajeDeCuenta(e));
      setOcupado(false);
    }
  };

  return (
    <Pantalla>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {t.invitacion.titulo}
      </Texto>
      <Texto>{t.invitacion.intro}</Texto>
      {error && (
        <Tarjeta acento="accionBorde">
          <Texto peso="negrita" accessibilityRole="alert">
            {error}
          </Texto>
        </Tarjeta>
      )}
      <CampoTexto
        etiqueta={t.campos.codigo}
        ayuda={t.campos.codigoAyuda}
        error={errores.codigo}
        valor={codigo}
        onCambio={v => setCodigo(escribirCodigo(v))}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={9}
      />
      <CampoClave etiqueta={t.campos.contrasena} error={errores.clave} valor={clave} onCambio={setClave} />
      <CampoClave etiqueta={t.campos.contrasenaRepetir} error={errores.repetida} valor={repetida} onCambio={setRepetida} />
      <TextoAviso />
      <BotonGrande texto={t.invitacion.entrar} icono="check" deshabilitado={ocupado} onPress={() => void entrar()} />
    </Pantalla>
  );
}
