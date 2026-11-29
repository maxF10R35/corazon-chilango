import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { CampoClave } from '../../components/CampoClave';
import { CampoTexto } from '../../components/CampoTexto';
import { soloDigitos } from '../../components/FormularioFamiliar';
import { Opcion } from '../../components/Opcion';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { copy } from '../../copy/es-MX';
import type { RaizParams } from '../../navigation/tipos';
import { useSesion } from '../../state/sesion';
import { useTema } from '../../theme/TemaContext';
import { mensajeDeCuenta } from './errores';

const t = copy.cuentas.entrar;

/**
 * Modo real (P21, docs/04 §3 punto 1e): la persona mayor entra con su teléfono y su PIN; familiares y Coordinación,
 * con correo y contraseña. Tras 3 intentos fallidos hay que esperar; el mensaje no dice si la cuenta existe.
 */
export function EntrarCuenta() {
  const tema = useTema();
  const { entrarReal } = useSesion();
  const navegacion = useNavigation<NativeStackNavigationProp<RaizParams>>();
  const [quien, setQuien] = useState<'persona' | 'otro'>('persona');
  const [identificador, setIdentificador] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const persona = quien === 'persona';

  const elegir = (nuevo: 'persona' | 'otro') => {
    setQuien(nuevo);
    setIdentificador('');
    setClave('');
    setError(null);
  };
  const entrar = async () => {
    setOcupado(true);
    setError(null);
    try {
      const sesion = await api.cuentas.entrar(identificador.trim(), clave);
      await entrarReal(sesion, sesion.aviso_aceptado);
    } catch (e) {
      setError(mensajeDeCuenta(e));
      setClave('');
      setOcupado(false);
    }
  };
  const listo = identificador.trim() !== '' && (persona ? clave.length === 8 : clave !== '');

  return (
    <Pantalla>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {t.titulo}
      </Texto>
      <View accessibilityRole="radiogroup" accessibilityLabel={t.quien} style={{ gap: tema.espacios.s }}>
        <Texto peso="negrita">{t.quien}</Texto>
        <Opcion texto={t.persona} elegida={persona} onElegir={() => elegir('persona')} />
        <Opcion texto={t.otro} elegida={!persona} onElegir={() => elegir('otro')} />
      </View>
      {error && (
        <Tarjeta acento="accionBorde">
          <Texto peso="negrita" accessibilityRole="alert">
            {error}
          </Texto>
        </Tarjeta>
      )}
      {persona ? (
        <CampoTexto
          etiqueta={t.telefono}
          placeholder={copy.configuracion.familiarTelefonoEjemplo}
          valor={identificador}
          onCambio={v => setIdentificador(soloDigitos(v))}
          keyboardType="number-pad"
          maxLength={10}
        />
      ) : (
        <CampoTexto etiqueta={t.correo} valor={identificador} onCambio={setIdentificador} keyboardType="email-address" autoCapitalize="none" />
      )}
      <CampoClave pin={persona} etiqueta={persona ? t.pin : t.contrasena} valor={clave} onCambio={setClave} />
      <BotonGrande texto={t.entrar} icono="login" deshabilitado={ocupado || !listo} onPress={() => void entrar()} />
      {persona && (
        <>
          <BotonGrande texto={t.olvidePinBoton} variante="secundario" icono="lock-question" onPress={() => navegacion.navigate('RecuperarPin')} />
          <Texto color="textoSecundario">{t.olvidePin}</Texto>
        </>
      )}
    </Pantalla>
  );
}
