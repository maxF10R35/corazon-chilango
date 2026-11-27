import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import type { DiaConSenal, Evolucion, LineaBase, SemanaDePlatica, Tendencia } from '../../api/client';
import { Icono, type NombreIcono } from '../../components/Icono';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { copy, formatear } from '../../copy/es-MX';
import { diaCorto, diaYMes } from '../../copy/fechas';
import { useTema } from '../../theme/TemaContext';
import { ICONO_SENAL, nombreDeSenal } from './senales';

/*
 * Gráficas del panel del familiar (P19, docs/04 §3 punto 8; decisiones del 27/11). Componentes propios, sin librerías.
 * Reglas (docs/04 §1 y §6, guía de visualización):
 *  - solo conteos de días: sin puntajes, porcentajes ni escalas;
 *  - la identidad va con ícono y palabra, nunca solo con color; un solo tono (el primario del tema);
 *  - escala fija de 7 días por semana, para comparar semanas y periodos;
 *  - cada gráfica se toca (filas ≥ 56 dp) y tiene su versión en texto.
 */

const p = copy.panelFamiliar;
const f = copy.familiar;
const DIAS_SEMANA = 7;
const ICONO_MALESTAR: NombreIcono = 'bandage';

function enSemanas<T>(lista: T[]): T[][] {
  const bloques: T[][] = [];
  for (let i = 0; i < lista.length; i += DIAS_SEMANA) bloques.push(lista.slice(i, i + DIAS_SEMANA));
  return bloques;
}

function conMayuscula(texto: string): string {
  return texto.charAt(0).toLocaleUpperCase('es-MX') + texto.slice(1);
}

export function palabraDelDia(dia: DiaConSenal): string {
  if (dia.mostrar_como === 'sin_platica') return f.sinPlatica;
  if (dia.mostrar_como === 'inconcluso') return copy.fijos.inconcluso;
  return nombreDeSenal(dia.senal ?? '');
}

export function iconoDelDia(dia: DiaConSenal): NombreIcono {
  if (dia.mostrar_como === 'sin_platica') return 'minus';
  if (dia.mostrar_como === 'inconcluso') return ICONO_SENAL.inconcluso;
  return ICONO_SENAL[dia.senal ?? ''] ?? 'circle-outline';
}

/** Tarjeta ligera con el título de la gráfica y, si se pide, el botón «Ver en texto». */
function TarjetaGrafica({
  titulo,
  ayuda,
  texto,
  children,
}: {
  titulo: string;
  ayuda?: string;
  texto?: { abierto: boolean; alternar: () => void };
  children: ReactNode;
}) {
  return (
    <Tarjeta ligera>
      <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
        {titulo}
      </Texto>
      {ayuda && (
        <Texto tamano="chico" color="textoSecundario">
          {ayuda}
        </Texto>
      )}
      {children}
      {texto && <BotonVerTexto abierto={texto.abierto} alternar={texto.alternar} titulo={titulo} />}
    </Tarjeta>
  );
}

function BotonVerTexto({ abierto, alternar, titulo }: { abierto: boolean; alternar: () => void; titulo: string }) {
  const tema = useTema();
  const textoBoton = abierto ? p.ocultarTexto : p.verTexto;
  return (
    <Pressable
      onPress={alternar}
      accessibilityRole="button"
      accessibilityLabel={formatear(abierto ? p.ocultarTextoDe : p.verTextoDe, { titulo })}
      accessibilityState={{ expanded: abierto }}
      style={({ pressed }) => ({
        minHeight: tema.tactil,
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: tema.espacios.xs,
        paddingHorizontal: tema.espacios.s,
        borderRadius: tema.bordes.radioChico,
        backgroundColor: pressed ? tema.colores.primarioSuave : 'transparent',
      })}
    >
      <Icono nombre={abierto ? 'chevron-up' : 'text-box-outline'} tamano={tema.tamanos.base} color={tema.colores.primario} />
      <Texto peso="negrita" color="primario" style={{ textDecorationLine: 'underline' }}>
        {textoBoton}
      </Texto>
    </Pressable>
  );
}

/** Fila que se toca (≥ 56 dp), con borde delgado; marcada cuando está abierta o elegida. */
function FilaTocable({
  etiqueta,
  abierta,
  onPress,
  children,
}: {
  etiqueta: string;
  abierta: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  const tema = useTema();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      accessibilityState={{ expanded: abierta }}
      style={({ pressed }) => ({
        minHeight: tema.tactil,
        justifyContent: 'center',
        gap: tema.espacios.xs,
        padding: tema.espacios.s,
        borderRadius: tema.bordes.radioChico,
        borderWidth: abierta ? tema.bordes.delgado : 1,
        borderColor: abierta ? tema.colores.primario : tema.colores.borde,
        backgroundColor: pressed ? tema.colores.primarioSuave : tema.colores.superficie,
      })}
    >
      {children}
    </Pressable>
  );
}

function Rango({ desde, hasta, abierta }: { desde: string; hasta: string; abierta: boolean }) {
  const tema = useTema();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: tema.espacios.s }}>
      <Texto tamano="chico" peso="seminegrita" color="textoSecundario" style={{ flexShrink: 1 }}>
        {formatear(p.rango, { desde: diaYMes(desde), hasta: diaYMes(hasta) })}
      </Texto>
      <Icono nombre={abierta ? 'chevron-up' : 'chevron-down'} tamano={tema.tamanos.base} color={tema.colores.textoSecundario} />
    </View>
  );
}

/** Un día en texto: «mar 17: Tranquilidad», con su ícono. */
function FilaDia({ dia }: { dia: DiaConSenal }) {
  const tema = useTema();
  const sin = dia.mostrar_como === 'sin_platica';
  const palabra = palabraDelDia(dia);
  return (
    <View
      accessible
      accessibilityLabel={formatear(f.dia, { dia: diaCorto(dia.fecha), senal: palabra })}
      style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espacios.s, minHeight: 40, paddingHorizontal: tema.espacios.s }}
    >
      <Texto peso="negrita" style={{ width: 72 }}>
        {diaCorto(dia.fecha)}
      </Texto>
      <Icono nombre={iconoDelDia(dia)} tamano={tema.tamanos.subtitulo} color={tema.colores[sin ? 'textoSecundario' : 'texto']} />
      <Texto color={sin ? 'textoSecundario' : 'texto'} style={{ flexShrink: 1 }}>
        {palabra}
      </Texto>
    </View>
  );
}

/**
 * 1 · Señales por día: una fila por semana (la más reciente arriba) con el ícono de cada día. Al tocarla se abre cada
 * día con su palabra. Debajo, el resumen de esta semana con su confianza (la única con confianza, decisión del 18/11).
 */
export function GraficaSenales({ dias, resumen }: { dias: DiaConSenal[]; resumen: Tendencia['resumen'] }) {
  const tema = useTema();
  const semanas = enSemanas(dias).reverse();
  const [abiertas, setAbiertas] = useState<ReadonlySet<string>>(new Set());
  const todas = semanas.length > 0 && semanas.every(s => abiertas.has(s[0].fecha));
  const alternar = (clave: string) =>
    setAbiertas(antes => {
      const nuevas = new Set(antes);
      if (nuevas.has(clave)) nuevas.delete(clave);
      else nuevas.add(clave);
      return nuevas;
    });
  // Leyenda: solo los íconos que aparecen, en el orden fijo de las señales.
  const vistos = new Map<NombreIcono, string>();
  for (const clave of [...Object.keys(ICONO_SENAL), 'sin_platica']) {
    const dia = dias.find(d =>
      clave === 'sin_platica' ? d.mostrar_como === 'sin_platica' : clave === 'inconcluso' ? d.mostrar_como === 'inconcluso' : d.mostrar_como === 'senal' && d.senal === clave,
    );
    if (dia) vistos.set(iconoDelDia(dia), palabraDelDia(dia));
  }

  return (
    <TarjetaGrafica
      titulo={p.senales.titulo}
      ayuda={p.senales.ayuda}
      texto={{ abierto: todas, alternar: () => setAbiertas(todas ? new Set() : new Set(semanas.map(s => s[0].fecha))) }}
    >
      {semanas.map(semana => {
        const clave = semana[0].fecha;
        const abierta = abiertas.has(clave);
        const desde = semana[0].fecha;
        const hasta = semana[semana.length - 1].fecha;
        return (
          <View key={clave} style={{ gap: tema.espacios.xs }}>
            <FilaTocable
              etiqueta={formatear(p.senales.semanaEtiqueta, { desde: diaYMes(desde), hasta: diaYMes(hasta) })}
              abierta={abierta}
              onPress={() => alternar(clave)}
            >
              <Rango desde={desde} hasta={hasta} abierta={abierta} />
              <View style={{ flexDirection: 'row', gap: 2 }}>
                {semana.map(dia => {
                  const sin = dia.mostrar_como === 'sin_platica';
                  return (
                    <View
                      key={dia.fecha}
                      style={{
                        flex: 1,
                        alignItems: 'center',
                        paddingVertical: tema.espacios.xs,
                        borderRadius: 4,
                        backgroundColor: tema.colores[sin ? 'fondo' : 'neutro'],
                      }}
                    >
                      <Texto tamano="chico" color="textoSecundario">
                        {diaCorto(dia.fecha).slice(0, 2)}
                      </Texto>
                      <Icono nombre={iconoDelDia(dia)} tamano={tema.tamanos.subtitulo} color={tema.colores[sin ? 'textoSecundario' : 'texto']} />
                    </View>
                  );
                })}
              </View>
            </FilaTocable>
            {abierta && (
              <View style={{ gap: 2 }}>
                {semana.map(dia => (
                  <FilaDia key={dia.fecha} dia={dia} />
                ))}
              </View>
            )}
          </View>
        );
      })}
      {vistos.size > 0 && (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: tema.espacios.m, rowGap: tema.espacios.xs }}
        >
          {[...vistos].map(([icono, palabra]) => (
            <View key={icono} style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espacios.xs }}>
              <Icono nombre={icono} tamano={tema.tamanos.base} color={tema.colores.texto} />
              <Texto tamano="chico">{palabra}</Texto>
            </View>
          ))}
        </View>
      )}
      <View style={{ gap: 2 }}>
        <Texto tamano="chico" peso="seminegrita" color="textoSecundario">
          {f.semana}
        </Texto>
        <Texto peso="negrita">
          {resumen
            ? formatear(f.resumen, {
                senal: nombreDeSenal(resumen.senal).toLocaleLowerCase('es-MX'),
                dias: resumen.dias,
                de: resumen.de,
                confianza: copy.senales.confianzas[resumen.confianza],
              })
            : f.sinResumen}
        </Texto>
      </View>
    </TarjetaGrafica>
  );
}

/** Barra horizontal sobre el fondo de la escala fija de 7 días. `contorno`: la serie «De costumbre» (solo el borde). */
function Barra({ valor, contorno = false }: { valor: number; contorno?: boolean }) {
  const tema = useTema();
  const lleno = Math.max(0, Math.min(valor, DIAS_SEMANA));
  return (
    <View style={{ flexDirection: 'row', height: 18, borderRadius: 4, backgroundColor: tema.colores.neutro }}>
      {lleno > 0 && (
        <View
          style={{
            flex: lleno,
            borderRadius: 4,
            backgroundColor: contorno ? tema.colores.superficie : tema.colores.primario,
            borderWidth: contorno ? tema.bordes.delgado : 0,
            borderColor: tema.colores.primario,
          }}
        />
      )}
      {lleno < DIAS_SEMANA && <View style={{ flex: DIAS_SEMANA - lleno }} />}
    </View>
  );
}

/** 2 · Días con plática por semana: una barra por semana, de 7 días. Al tocarla, la frase de esa semana. */
export function GraficaContinuidad({ semanas }: { semanas: SemanaDePlatica[] }) {
  const tema = useTema();
  const recientes = [...semanas].reverse();
  const [elegida, setElegida] = useState<string | null>(null);
  const [conTexto, setConTexto] = useState(false);
  const frase = (s: SemanaDePlatica) =>
    formatear(p.continuidad.detalle, { desde: diaYMes(s.desde), hasta: diaYMes(s.hasta), dias: s.dias_con_platica, de: s.de });

  return (
    <TarjetaGrafica titulo={p.continuidad.titulo} texto={{ abierto: conTexto, alternar: () => setConTexto(!conTexto) }}>
      {recientes.map(s => {
        const abierta = elegida === s.desde;
        return (
          <View key={s.desde} style={{ gap: tema.espacios.xs }}>
            <FilaTocable
              etiqueta={formatear(p.continuidad.etiqueta, { desde: diaYMes(s.desde), hasta: diaYMes(s.hasta), dias: s.dias_con_platica, de: s.de })}
              abierta={abierta}
              onPress={() => setElegida(abierta ? null : s.desde)}
            >
              <Rango desde={s.desde} hasta={s.hasta} abierta={abierta} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espacios.s }}>
                <View style={{ flex: 1 }}>
                  <Barra valor={s.dias_con_platica} />
                </View>
                <Texto peso="negrita">{formatear(p.continuidad.valor, { dias: s.dias_con_platica, de: s.de })}</Texto>
              </View>
            </FilaTocable>
            {abierta && (
              <Texto accessibilityLiveRegion="polite" style={{ paddingHorizontal: tema.espacios.s }}>
                {frase(s)}
              </Texto>
            )}
          </View>
        );
      })}
      {conTexto && (
        <View style={{ gap: tema.espacios.xs }}>
          {recientes.map(s => (
            <Texto key={s.desde}>{frase(s)}</Texto>
          ))}
        </View>
      )}
    </TarjetaGrafica>
  );
}

function valorEnDias(n: number): string {
  return n === 1 ? p.habitual.valorUno : formatear(p.habitual.valor, { n });
}

/** La frase de un cambio contra la semana habitual (la que ya existía en el resumen). */
export function fraseHabitual(c: LineaBase['cambios'][number]): string {
  // Del malestar solo se guarda si lo mencionó (sí/no): no es una «señal» (docs/02 §1).
  const malestar = c.senal === 'malestar_fisico';
  const mas = malestar ? f.habitualMasMalestar : f.habitualMas;
  const menos = malestar ? f.habitualMenosMalestar : f.habitualMenos;
  return formatear(c.cambio === 'mas' ? mas : menos, {
    senal: nombreDeSenal(c.senal).toLocaleLowerCase('es-MX'),
    esta: c.esta_semana,
    habitual: c.habitual,
  });
}

function Muestra({ contorno }: { contorno: boolean }) {
  const tema = useTema();
  return (
    <View
      style={{
        width: 28,
        height: 14,
        borderRadius: 4,
        backgroundColor: contorno ? tema.colores.superficie : tema.colores.primario,
        borderWidth: contorno ? tema.bordes.delgado : 0,
        borderColor: tema.colores.primario,
      }}
    />
  );
}

/**
 * 3 · Comparado con su semana habitual: por cada señal que cambió, una barra llena (esta semana) y una de contorno
 * (de costumbre), con su valor escrito. Al tocar, la frase de siempre.
 */
export function GraficaHabitual({ lineaBase }: { lineaBase: LineaBase }) {
  const tema = useTema();
  const [abierta, setAbierta] = useState<string | null>(null);
  const [conTexto, setConTexto] = useState(false);
  const hayCambios = lineaBase.disponible && lineaBase.cambios.length > 0;

  return (
    <TarjetaGrafica titulo={f.habitual} texto={hayCambios ? { abierto: conTexto, alternar: () => setConTexto(!conTexto) } : undefined}>
      {!lineaBase.disponible ? (
        <Texto color="textoSecundario">{f.habitualPronto}</Texto>
      ) : !hayCambios ? (
        <Texto>{f.habitualSinCambios}</Texto>
      ) : (
        <>
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: tema.espacios.m, rowGap: tema.espacios.xs }}
          >
            {[false, true].map(contorno => (
              <View key={String(contorno)} style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espacios.xs }}>
                <Muestra contorno={contorno} />
                <Texto tamano="chico">{contorno ? p.habitual.leyendaHabitual : p.habitual.leyendaEsta}</Texto>
              </View>
            ))}
          </View>
          {lineaBase.cambios.map(c => {
            const esta = abierta === c.senal;
            const icono = c.senal === 'malestar_fisico' ? ICONO_MALESTAR : ICONO_SENAL[c.senal] ?? 'circle-outline';
            return (
              <View key={c.senal} style={{ gap: tema.espacios.xs }}>
                <FilaTocable etiqueta={fraseHabitual(c)} abierta={esta} onPress={() => setAbierta(esta ? null : c.senal)}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espacios.s }}>
                    <Icono nombre={icono} tamano={tema.tamanos.subtitulo} color={tema.colores.texto} />
                    <Texto peso="extra" style={{ flex: 1 }}>
                      {conMayuscula(nombreDeSenal(c.senal))}
                    </Texto>
                    <Icono nombre={esta ? 'chevron-up' : 'chevron-down'} tamano={tema.tamanos.base} color={tema.colores.textoSecundario} />
                  </View>
                  <Texto tamano="chico">{formatear(p.habitual.serieValor, { serie: p.habitual.leyendaEsta, valor: valorEnDias(c.esta_semana) })}</Texto>
                  <Barra valor={c.esta_semana} />
                  <Texto tamano="chico">{formatear(p.habitual.serieValor, { serie: p.habitual.leyendaHabitual, valor: valorEnDias(c.habitual) })}</Texto>
                  <Barra valor={c.habitual} contorno />
                </FilaTocable>
                {esta && (
                  <Texto accessibilityLiveRegion="polite" style={{ paddingHorizontal: tema.espacios.s }}>
                    {fraseHabitual(c)}
                  </Texto>
                )}
              </View>
            );
          })}
          {conTexto && (
            <View style={{ gap: tema.espacios.xs }}>
              {lineaBase.cambios.map(c => (
                <Texto key={c.senal}>{fraseHabitual(c)}</Texto>
              ))}
            </View>
          )}
        </>
      )}
    </TarjetaGrafica>
  );
}

function Casilla({ ayudo, chica = false }: { ayudo: boolean; chica?: boolean }) {
  const tema = useTema();
  const lado = chica ? 20 : 36;
  return (
    <View
      style={{
        width: lado,
        height: lado,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 4,
        borderWidth: tema.bordes.delgado,
        borderColor: ayudo ? tema.colores.primario : tema.colores.borde,
        backgroundColor: ayudo ? tema.colores.primarioSuave : tema.colores.superficie,
      }}
    >
      <Icono nombre={ayudo ? 'check' : 'minus'} tamano={chica ? 14 : tema.tamanos.base} color={tema.colores[ayudo ? 'texto' : 'textoSecundario']} />
    </View>
  );
}

/**
 * 4 · La plática le ayudó: una casilla por plática que empezó con señales de tristeza, soledad, inquietud o enojo;
 * con palomita las que terminaron con tranquilidad, alegría o nostalgia. La frase siempre está a la vista.
 */
export function GraficaAyudo({ evolucion }: { evolucion: Evolucion }) {
  const tema = useTema();
  const { ayudo, de } = evolucion;
  const frase = formatear(de === 1 ? f.leAyudoDeUna : f.leAyudo, { ayudo, de });
  return (
    <TarjetaGrafica titulo={p.ayudo.titulo}>
      {de === 0 ? (
        <Texto color="textoSecundario">{p.ayudo.sinDatos}</Texto>
      ) : (
        <>
          <View accessible accessibilityLabel={frase} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tema.espacios.xs }}>
            {Array.from({ length: de }, (_, i) => (
              <Casilla key={i} ayudo={i < ayudo} />
            ))}
          </View>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ gap: tema.espacios.xs }}>
            {[true, false].map(si => (
              <View key={String(si)} style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espacios.s }}>
                <Casilla ayudo={si} chica />
                <Texto tamano="chico" style={{ flexShrink: 1 }}>
                  {si ? p.ayudo.casillaAyudo : p.ayudo.casillaNo}
                </Texto>
              </View>
            ))}
          </View>
          <Texto peso="negrita">{frase}</Texto>
          <Texto tamano="chico" color="textoSecundario">
            {f.leAyudoDetalle}
          </Texto>
        </>
      )}
    </TarjetaGrafica>
  );
}
