import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { api } from '../api/client';
import { Encabezado } from '../components/Encabezado';
import { Cargando, ErrorCarga } from '../components/EstadoCarga';
import { Pantalla } from '../components/Pantalla';
import { Tarjeta } from '../components/Tarjeta';
import { Texto } from '../components/Texto';
import { CuentaSesion } from '../components/CuentaSesion';
import { TarjetaInvitaciones } from '../components/TarjetaInvitaciones';
import { copy } from '../copy/es-MX';
import { AvisoFamiliar } from '../screens/familiar/AvisoFamiliar';
import { AltaContactoFamiliar } from '../screens/familiar/AltaContactoFamiliar';
import { DetalleAlertaFamiliar } from '../screens/familiar/DetalleAlertaFamiliar';
import { EsperandoFamiliar } from '../screens/familiar/EsperandoFamiliar';
import { EventosFamiliar } from '../screens/familiar/EventosFamiliar';
import { FichaFamiliar } from '../screens/familiar/FichaFamiliar';
import { ProponerMedicamentoFamiliar } from '../screens/familiar/ProponerMedicamentoFamiliar';
import { SeleccionPersona } from '../screens/familiar/SeleccionPersona';
import { PersonaSeguidaContext } from '../state/personaSeguida';
import { useCarga } from '../state/useCarga';
import { useTema } from '../theme/TemaContext';
import { REFRESCO_MS } from '../screens/familiar/PanelFamiliar';
import { PestanasFamiliar } from './Pestanas';
import type { FamiliarAreaParams } from './tipos';

const Area = createNativeStackNavigator<FamiliarAreaParams>();

function ConEncabezado({ children }: { children: ReactNode }) {
  const tema = useTema();
  return (
    <View style={{ flex: 1, backgroundColor: tema.colores.fondo }}>
      <Encabezado conSOS={false} />
      {children}
    </View>
  );
}

/**
 * Área del familiar (P08). Sin acceso (solicitud pendiente, contacto sin autorizar, revocación o permiso vencido):
 * solo el aviso. Con acceso: Alertas y, si es el principal, Panel (con Eventos y Proponer un medicamento) y Contactos.
 */
export function AreaFamiliar() {
  const tema = useTema();
  const { carga, recargar, actualizar } = useCarga(api.familiarPersonas);
  const [elegida, setElegida] = useState<string | null>(null);
  // P22 (#54): su acceso puede cambiar mientras tiene la app abierta (la persona lo autoriza, revoca o vence).
  useEffect(() => {
    const intervalo = setInterval(() => void actualizar(), REFRESCO_MS);
    return () => clearInterval(intervalo);
  }, [actualizar]);

  const personas = carga.estado === 'ok' ? carga.datos : [];
  const persona = personas.find(p => p.persona_id === elegida) ?? (personas.length === 1 ? personas[0] : null);
  const valor = useMemo(
    () =>
      persona
        ? { persona, varias: personas.length > 1, cambiar: () => setElegida(null), actualizarPersonas: actualizar }
        : null,
    [persona, personas.length, actualizar],
  );

  if (carga.estado !== 'ok') {
    return (
      <ConEncabezado>
        <Pantalla>{carga.estado === 'cargando' ? <Cargando /> : <ErrorCarga error={carga.error} reintentar={recargar} />}</Pantalla>
      </ConEncabezado>
    );
  }
  if (personas.length === 0) {
    return (
      <ConEncabezado>
        <Pantalla>
          <TarjetaInvitaciones alResponder={actualizar} />
          <Tarjeta>
            <Texto peso="negrita">{copy.familiar.sinPersonas}</Texto>
          </Tarjeta>
          <CuentaSesion />
        </Pantalla>
      </ConEncabezado>
    );
  }
  if (!persona || !valor) {
    return (
      <ConEncabezado>
        <SeleccionPersona personas={personas} onElegir={setElegida} alResponder={actualizar} />
      </ConEncabezado>
    );
  }
  const conAcceso = persona.estado_vinculo === 'autorizado' && !persona.aviso;
  return (
    <PersonaSeguidaContext.Provider value={valor}>
      <Area.Navigator
        key={`${persona.persona_id}-${conAcceso}`}
        initialRouteName={conAcceso ? 'Pestanas' : 'Aviso'}
        screenOptions={{
          header: ({ navigation, back }) => <Encabezado conSOS={false} alVolver={back ? navigation.goBack : undefined} />,
          contentStyle: { backgroundColor: tema.colores.fondo },
          animation: 'none',
        }}
      >
        {conAcceso ? (
          <Area.Screen name="Pestanas" component={PestanasFamiliar} options={{ headerShown: false }} />
        ) : (
          <Area.Screen name="Aviso" component={persona.esperando ? EsperandoFamiliar : AvisoFamiliar} />
        )}
        <Area.Screen name="DetalleAlerta" component={DetalleAlertaFamiliar} options={{ title: copy.alertas.titulo }} />
        <Area.Screen name="Ficha" component={FichaFamiliar} options={{ title: copy.ficha.titulo }} />
        <Area.Screen name="AltaContacto" component={AltaContactoFamiliar} options={{ title: copy.contactos.altaTitulo }} />
        <Area.Screen name="Eventos" component={EventosFamiliar} options={{ title: copy.eventos.tituloCorto }} />
        <Area.Screen name="ProponerMedicamento" component={ProponerMedicamentoFamiliar} options={{ title: copy.proponerMedicamento.titulo }} />
      </Area.Navigator>
    </PersonaSeguidaContext.Provider>
  );
}
