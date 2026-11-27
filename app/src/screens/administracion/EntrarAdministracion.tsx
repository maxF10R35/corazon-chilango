import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';

import { ErrorApi, api } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { CampoTexto } from '../../components/CampoTexto';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { copy, formatear } from '../../copy/es-MX';
import type { RaizParams } from '../../navigation/tipos';
import { mensajeDeError } from '../persona/permisos';
import { espera } from './formato';

const t = copy.administracion.entrar;

/** Lo que se le dice a quien intenta entrar, según lo que respondió la API (P18, docs/03 caso 14). */
export function mensajeAlEntrar(error: unknown): string {
  if (error instanceof ErrorApi) {
    if (error.motivo === 'espera') return formatear(t.espera, { tiempo: espera(error.numeros.espera_s ?? 0) });
    if (error.motivo === 'clave') {
      const n = error.numeros.intentos_restantes ?? 0;
      return n === 1 ? t.incorrectaUno : formatear(t.incorrecta, { n });
    }
    if (error.motivo === 'sin_clave_configurada') return t.sinClave;
  }
  return mensajeDeError(error);
}

/**
 * P18: entrar a Administración con la contraseña (temporal en esta etapa). La sesión vive solo en la memoria de la
 * app; la contraseña no se guarda en ningún lado.
 */
export function EntrarAdministracion({ navigation }: NativeStackScreenProps<RaizParams, 'EntrarAdministracion'>) {
  const [clave, setClave] = useState('');
  const [entrando, setEntrando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const entrar = async () => {
    if (!clave) {
      setMensaje(t.vacia);
      return;
    }
    setEntrando(true);
    setMensaje(null);
    try {
      await api.admin.entrar(clave);
      setClave('');
      navigation.replace('Administracion');
    } catch (e) {
      setMensaje(mensajeAlEntrar(e));
    } finally {
      setEntrando(false);
    }
  };

  return (
    <Pantalla>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {t.titulo}
      </Texto>
      <Texto>{t.intro}</Texto>
      <CampoTexto
        etiqueta={t.etiqueta}
        valor={clave}
        onCambio={setClave}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        onSubmitEditing={() => void entrar()}
      />
      <BotonGrande texto={entrando ? t.entrando : t.boton} icono="login" deshabilitado={entrando} onPress={() => void entrar()} />
      {mensaje && (
        <Tarjeta acento="accionBorde">
          <Texto peso="negrita" accessibilityRole="alert" accessibilityLiveRegion="polite">
            {mensaje}
          </Texto>
        </Tarjeta>
      )}
      <BotonGrande texto={t.volver} variante="secundario" icono="arrow-left" onPress={() => navigation.goBack()} />
    </Pantalla>
  );
}
