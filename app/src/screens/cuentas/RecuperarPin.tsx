import { useState } from 'react';

import { api } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { CampoClave } from '../../components/CampoClave';
import { CampoTexto } from '../../components/CampoTexto';
import { errorDeTelefono, soloDigitos } from '../../components/FormularioFamiliar';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { copy } from '../../copy/es-MX';
import { useSesion } from '../../state/sesion';
import { mensajeDeCuenta } from './errores';
import { erroresDePin } from './RegistroPersona';

const t = copy.cuentas;
const r = t.recuperar;

/** «48210937» → «4821 0937» mientras se escribe, como llega en el correo (la API acepta las dos formas). */
export function escribirCodigoCorreo(escrito: string): string {
  const digitos = soloDigitos(escrito).slice(0, 8);
  return digitos.length > 4 ? `${digitos.slice(0, 4)} ${digitos.slice(4)}` : digitos;
}

/**
 * «Olvidé mi PIN» (P23, docs/04 §3 punto 1g, docs/03 caso 27): la persona mayor (o quien la ayude) escribe su
 * teléfono y pide un código; llega al correo del familiar que la ayuda, sin decir a cuál, y el mensaje es el mismo
 * exista o no la cuenta. Con el código (un solo uso, 30 min, 3 intentos) pone su PIN nuevo dos veces y entra. Cochi
 * se lo dice en la siguiente plática.
 */
export function RecuperarPin() {
  const { entrarReal } = useSesion();
  const [telefono, setTelefono] = useState('');
  const [pedido, setPedido] = useState(false);
  const [codigo, setCodigo] = useState('');
  const [pin, setPin] = useState('');
  const [repetido, setRepetido] = useState('');
  const [intento, setIntento] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const errorTelefono = intento && !pedido ? errorDeTelefono(telefono) : undefined;
  const revisarPin = () => ({
    codigo: soloDigitos(codigo).length === 8 ? undefined : r.codigo,
    ...erroresDePin(pin, repetido),
  });
  const errores: Partial<ReturnType<typeof revisarPin>> = intento && pedido ? revisarPin() : {};

  const mandar = async () => {
    setIntento(true);
    if (errorDeTelefono(telefono)) return;
    setOcupado(true);
    setError(null);
    try {
      await api.cuentas.pedirCodigo(telefono);
      setPedido(true);
      setIntento(false);
      setCodigo('');
    } catch (e) {
      setError(mensajeDeCuenta(e));
    } finally {
      setOcupado(false);
    }
  };
  const poner = async () => {
    setIntento(true);
    if (Object.values(revisarPin()).some(Boolean)) return;
    setOcupado(true);
    setError(null);
    try {
      const sesion = await api.cuentas.ponerPinConCodigo(telefono, codigo, pin);
      await entrarReal(sesion, sesion.aviso_aceptado);
    } catch (e) {
      setError(mensajeDeCuenta(e));
      setOcupado(false);
    }
  };

  return (
    <Pantalla>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {r.titulo}
      </Texto>
      {error && (
        <Tarjeta acento="accionBorde">
          <Texto peso="negrita" accessibilityRole="alert">
            {error}
          </Texto>
        </Tarjeta>
      )}
      {!pedido ? (
        <>
          <Texto>{r.intro}</Texto>
          <CampoTexto
            etiqueta={t.entrar.telefono}
            placeholder={copy.configuracion.familiarTelefonoEjemplo}
            error={errorTelefono}
            valor={telefono}
            onCambio={v => setTelefono(soloDigitos(v))}
            keyboardType="number-pad"
            maxLength={10}
          />
          <BotonGrande texto={r.mandar} icono="email-fast-outline" deshabilitado={ocupado} onPress={() => void mandar()} />
        </>
      ) : (
        <>
          <Tarjeta acento="primario">
            <Texto accessibilityRole="alert">{r.enviado}</Texto>
          </Tarjeta>
          <CampoTexto
            etiqueta={r.codigo}
            error={errores.codigo}
            valor={codigo}
            onCambio={v => setCodigo(escribirCodigoCorreo(v))}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            maxLength={9}
          />
          <CampoClave pin etiqueta={r.pinNuevo} ayuda={t.pin.ayuda} error={errores.pin} valor={pin} onCambio={setPin} />
          <CampoClave pin etiqueta={r.repetir} error={errores.repetido} valor={repetido} onCambio={setRepetido} />
          <BotonGrande texto={r.poner} icono="lock-reset" deshabilitado={ocupado} onPress={() => void poner()} />
          <BotonGrande texto={r.otroCodigo} variante="secundario" icono="email-sync-outline" deshabilitado={ocupado} onPress={() => void mandar()} />
        </>
      )}
    </Pantalla>
  );
}
