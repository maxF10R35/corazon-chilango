import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';

import { api, normalizarServidor, probarServidor } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { CampoTexto } from '../../components/CampoTexto';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { APP_NAME, copy, formatear } from '../../copy/es-MX';
import type { RaizParams } from '../../navigation/tipos';
import { useDemo } from '../../state/demo';
import { guardarServidor } from '../../state/servidor';

const t = copy.entrada.servidor;

type Resultado = { tipo: 'listo' | 'fallo' | 'invalida'; texto: string } | null;

/**
 * P17: en la app instalada, la dirección de la computadora del equipo (docs/INSTALAR_APK.md). Se prueba antes de
 * guardarla; si la IP cambia, se vuelve a escribir sin reinstalar. Solo en el teléfono: la web ya sabe dónde está su API.
 */
export function Servidor({ navigation }: NativeStackScreenProps<RaizParams, 'Servidor'>) {
  const { reconsultar } = useDemo();
  const [texto, setTexto] = useState(api.url);
  const [probando, setProbando] = useState(false);
  const [resultado, setResultado] = useState<Resultado>(null);
  const [actual, setActual] = useState(api.url);

  const probarYGuardar = async () => {
    const url = normalizarServidor(texto);
    if (!url) {
      setResultado({ tipo: 'invalida', texto: t.invalida });
      return;
    }
    setProbando(true);
    setResultado(null);
    const conecta = await probarServidor(url);
    if (conecta) {
      await guardarServidor(url);
      setActual(url);
      setTexto(url);
      void reconsultar(); // ¿la API nueva está en modo demo? (Panel y hora de demo)
      setResultado({ tipo: 'listo', texto: t.listo });
    } else {
      setResultado({ tipo: 'fallo', texto: formatear(t.fallo, { url }) });
    }
    setProbando(false);
  };

  return (
    <Pantalla>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {t.titulo}
      </Texto>
      <Texto>{formatear(t.intro, { app: APP_NAME })}</Texto>
      <Texto color="textoSecundario">{formatear(t.actual, { url: actual })}</Texto>
      <CampoTexto
        etiqueta={t.etiqueta}
        placeholder={t.ejemplo}
        valor={texto}
        onCambio={setTexto}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        onSubmitEditing={() => void probarYGuardar()}
      />
      <BotonGrande
        texto={probando ? t.probando : t.probar}
        icono="lan-check"
        deshabilitado={probando}
        onPress={() => void probarYGuardar()}
      />
      {resultado && (
        <Tarjeta acento={resultado.tipo === 'listo' ? 'terciario' : 'accionBorde'}>
          <Texto peso="negrita" accessibilityRole={resultado.tipo === 'listo' ? undefined : 'alert'} accessibilityLiveRegion="polite">
            {resultado.texto}
          </Texto>
        </Tarjeta>
      )}
      <BotonGrande texto={t.volver} variante="secundario" icono="arrow-left" onPress={() => navigation.goBack()} />
    </Pantalla>
  );
}
