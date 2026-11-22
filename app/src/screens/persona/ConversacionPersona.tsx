import { Pantalla } from '../../components/Pantalla';
import { Provisional } from '../../components/Provisional';
import { ASSISTANT_NAME, copy, formatear } from '../../copy/es-MX';

/** Plática con Cochi (provisional): se completa en el paso C de P07. */
export function ConversacionPersona() {
  const c = copy.provisional.conversacion;
  return (
    <Pantalla>
      <Provisional
        titulo={formatear(c.titulo, { asistente: ASSISTANT_NAME })}
        descripcion={formatear(c.descripcion, { asistente: ASSISTANT_NAME })}
        fase={7}
      />
    </Pantalla>
  );
}
