import { useState } from 'react';

import { api } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { CampoTexto } from '../../components/CampoTexto';
import { Pantalla } from '../../components/Pantalla';
import { SelectorHora } from '../../components/SelectorHora';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { copy, formatear } from '../../copy/es-MX';
import { usePersonaSeguida } from '../../state/personaSeguida';
import { mensajeDeMedicamento } from '../persona/MedicamentosPersona';

const t = copy.proponerMedicamento;
const m = copy.medicamentos;
const HORA_INICIAL = '08:00';

/**
 * «Proponer un medicamento» (P19): el familiar principal, con el permiso `medicamentos` de la persona, propone un
 * nombre y una hora. Queda como propuesta hasta que la persona lo confirma en «Mis medicamentos» (regla 5c): nada se
 * agrega a sus recordatorios sin su «Sí». Solo nombre y hora, nunca la dosis (la API lo revisa).
 */
export function ProponerMedicamentoFamiliar() {
  const { persona } = usePersonaSeguida();
  const [nombre, setNombre] = useState('');
  const [hora, setHora] = useState(HORA_INICIAL);
  const [horaValida, setHoraValida] = useState(true); // P20: no se envía mientras lo escrito no sea una hora
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; error: boolean } | null>(null);

  const enviar = async () => {
    setOcupado(true);
    setAviso(null);
    try {
      const propuesto = await api.agregarMedicamento(persona.persona_id, nombre, hora);
      setAviso({ texto: formatear(t.listo, { medicamento: propuesto.nombre, hora: propuesto.hora, nombre: persona.nombre_pila }), error: false });
      setNombre('');
      setHora(HORA_INICIAL);
    } catch (e) {
      setAviso({ texto: mensajeDeMedicamento(e), error: true });
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Pantalla>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {t.titulo}
      </Texto>
      <Texto>{formatear(t.intro, { nombre: persona.nombre_pila })}</Texto>
      <Tarjeta ligera>
        <CampoTexto etiqueta={m.nombre} ayuda={m.nombreAyuda} valor={nombre} onCambio={setNombre} autoCapitalize="sentences" />
        <SelectorHora hora={hora} onCambio={setHora} onValidez={setHoraValida} ligero />
        <BotonGrande ligero texto={t.enviar} icono="send-outline" deshabilitado={ocupado || !horaValida} onPress={() => void enviar()} />
      </Tarjeta>
      {aviso && (
        <Tarjeta ligera acento={aviso.error ? 'accionBorde' : 'terciario'}>
          <Texto peso="negrita" accessibilityRole={aviso.error ? 'alert' : undefined} accessibilityLiveRegion="polite">
            {aviso.texto}
          </Texto>
        </Tarjeta>
      )}
    </Pantalla>
  );
}
