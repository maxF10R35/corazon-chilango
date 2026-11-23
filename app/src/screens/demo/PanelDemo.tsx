import { useState } from 'react';
import { View } from 'react-native';

import { api, type AdelantoDemo, type Rol, type UsuarioDemo } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { Chip } from '../../components/Chip';
import { useConfirmacion } from '../../components/Dialogo';
import { Cargando, ErrorCarga } from '../../components/EstadoCarga';
import { EstadoServidor } from '../../components/EstadoServidor';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { copy, formatear } from '../../copy/es-MX';
import { fechaConDia } from '../../copy/fechas';
import { useDemo } from '../../state/demo';
import { useSesion } from '../../state/sesion';
import { useCarga } from '../../state/useCarga';
import { ProveedorTema, useTema } from '../../theme/TemaContext';
import { mensajeDeError } from '../persona/permisos';
import { BitacoraDemo } from './BitacoraDemo';
import { EnlacesDemo } from './EnlacesDemo';

const p = copy.panel;
const ADELANTOS = [1, 24, 72] as const;
const GRUPOS: Exclude<Rol, 'demo'>[] = ['persona_mayor', 'familiar', 'coordinacion'];

function cambios({ eventos_aplicados: n }: AdelantoDemo): string {
  return n === 0 ? p.sinCambios : n === 1 ? p.unCambio : formatear(p.variosCambios, { n });
}

/**
 * Panel de demo (P09, docs/04 §3). Se abre encima de cualquier pantalla y firma sus llamadas como DEMO. El reloj
 * solo avanza aquí; al cambiar de usuario o reiniciar, la navegación se arma de nuevo para la persona elegida.
 * Lo usa quien presenta la demo, no la persona mayor: va siempre en la escala general.
 */
export function PanelDemo() {
  const { altoContraste } = useSesion();
  return (
    <ProveedorTema altoContraste={altoContraste} escala="general">
      <ContenidoPanel />
    </ProveedorTema>
  );
}

function ContenidoPanel() {
  const tema = useTema();
  const demo = useDemo();
  const { usuario, entrar, salir } = useSesion();
  const usuarios = useCarga(api.usuarios);
  const { confirmar, dialogo } = useConfirmacion();
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  /** Sube después de mover el reloj o reiniciar: la bitácora y los enlaces se vuelven a consultar. */
  const [version, setVersion] = useState(0);

  const ejecutar = async (accion: () => Promise<string | null>) => {
    setOcupado(true);
    setAviso(null);
    try {
      setAviso(await accion());
      setVersion(v => v + 1);
    } catch (e) {
      setAviso(mensajeDeError(e));
    } finally {
      setOcupado(false);
    }
  };

  const reiniciar = async () => {
    if (!(await confirmar(p.reiniciarConfirmar))) return;
    await ejecutar(async () => {
      const reloj = await demo.reiniciar();
      if (usuario) {
        // La misma persona, con todo recién cargado; si ya no existe (un contacto nuevo), a la entrada.
        const sigue = (await api.usuarios()).find(u => u.id === usuario.id);
        if (sigue) entrar(sigue);
        else salir();
        return null;
      }
      usuarios.recargar();
      return formatear(p.reiniciado, { hora: fechaConDia(reloj) });
    });
  };

  return (
    <Pantalla>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {copy.navegacion.panel}
      </Texto>
      <Texto color="textoSecundario">{p.intro}</Texto>

      {aviso && (
        <Tarjeta acento="terciario">
          <Texto peso="negrita" accessibilityLiveRegion="polite">
            {aviso}
          </Texto>
        </Tarjeta>
      )}

      <Tarjeta acento="primario">
        <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
          {p.reloj}
        </Texto>
        <Texto peso="negrita">
          {demo.ahora ? formatear(p.ahora, { hora: fechaConDia(demo.ahora) }) : copy.comun.cargando}
        </Texto>
        <Texto tamano="chico" color="textoSecundario">
          {p.relojAyuda}
        </Texto>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tema.espacios.s }}>
          {ADELANTOS.map(horas => (
            <View key={horas} style={{ flexGrow: 1, flexBasis: 96 }}>
              <BotonGrande
                texto={p.adelantar[horas]}
                etiqueta={formatear(p.adelantarEtiqueta, { cuanto: p.adelantar[horas] })}
                variante="secundario"
                deshabilitado={ocupado}
                onPress={() => ejecutar(async () => cambios(await demo.adelantar(horas)))}
              />
            </View>
          ))}
        </View>
        <BotonGrande
          texto={p.proximo}
          ayuda={p.proximoAyuda}
          icono="clock-fast"
          deshabilitado={ocupado}
          onPress={() =>
            ejecutar(async () => {
              const resultado = await demo.irAlProximoVencimiento();
              return resultado ? cambios(resultado) : p.sinVencimientos;
            })
          }
        />
      </Tarjeta>

      <Tarjeta>
        <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
          {p.usuarios}
        </Texto>
        <Texto tamano="chico" color="textoSecundario">
          {p.usuariosAyuda}
        </Texto>
        {usuarios.carga.estado === 'cargando' && <Cargando />}
        {usuarios.carga.estado === 'error' && (
          <ErrorCarga error={usuarios.carga.error} reintentar={usuarios.recargar} />
        )}
        {usuarios.carga.estado === 'ok' &&
          GRUPOS.map(rol => {
            const delGrupo = (usuarios.carga.estado === 'ok' ? usuarios.carga.datos : []).filter(
              (u: UsuarioDemo) => u.rol === rol,
            );
            if (delGrupo.length === 0) return null;
            return (
              <View key={rol} style={{ gap: tema.espacios.s }}>
                <Texto peso="extra">{p.grupos[rol]}</Texto>
                {delGrupo.map(u => {
                  const enUso = u.id === usuario?.id;
                  return (
                    <View key={u.id} style={{ gap: tema.espacios.xs }}>
                      {enUso && (
                        <Chip texto={p.enUso} icono="account-check-outline" tono="primario" />
                      )}
                      <BotonGrande
                        texto={u.etiqueta}
                        etiqueta={formatear(p.cambiarA, { etiqueta: u.etiqueta })}
                        variante="secundario"
                        icono="account-switch-outline"
                        deshabilitado={enUso || ocupado}
                        onPress={() => entrar(u)}
                      />
                    </View>
                  );
                })}
              </View>
            );
          })}
        {usuario && (
          <BotonGrande
            texto={p.irEntrada}
            variante="secundario"
            icono="logout"
            deshabilitado={ocupado}
            onPress={salir}
          />
        )}
      </Tarjeta>

      <BitacoraDemo version={version} />
      <EnlacesDemo version={version} />

      <Tarjeta>
        <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
          {p.ficha.titulo}
        </Texto>
        <BotonGrande
          texto={p.ficha.generar}
          variante="secundario"
          icono="account-heart-outline"
          deshabilitado
          onPress={() => undefined}
        />
        <Texto tamano="chico" color="textoSecundario">
          {p.ficha.pendiente}
        </Texto>
      </Tarjeta>

      <Tarjeta acento="accionBorde">
        <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
          {p.reiniciar}
        </Texto>
        <Texto>{p.reiniciarAyuda}</Texto>
        <BotonGrande
          texto={p.reiniciar}
          variante="accion"
          icono="restore"
          deshabilitado={ocupado}
          onPress={reiniciar}
        />
      </Tarjeta>

      <EstadoServidor />
      {dialogo}
    </Pantalla>
  );
}
