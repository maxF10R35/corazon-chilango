# P24 · Retroalimentación docente de la sección SIE

```
Fase 24. Lee CLAUDE.md, docs/Recursos/602_SIE_CorazonChilango_Retroalimentacion.pdf (las 6 piezas), docs/02
(Familiar, Vinculo), docs/03, docs/09 §2 (alta de un familiar), docs/ARQUITECTURA.md, docs/06 §C (infraestructura del
piloto) y DECISIONES_PENDIENTES (#15, #46, #73–#76). Antes de codificar presenta un plan corto y espera aprobación.

Meta: cubrir lo que el docente pide para la entrega final. En la app: que cada contacto exista una sola vez y que
Coordinación vea si el servicio funciona. En documentos: actores y datos, arquitectura de despliegue, modelo ER,
indicadores con mockup, opciones con costo, ERP y LFPDPPP 2025.

A. APK 0.7.0 (#69–#72 y «Coordinación CC») y filas de prueba nuevas en docs/INSTALAR_APK.md, más volver a probar los
   avisos push (filas 37–39) con un teléfono por cuenta. Documentos: este prompt, backlog y decisiones #73–#76.
B. API, contacto único (pieza 3), con pruebas primero:
   - Apodos en el vínculo (migración que copia los de hoy, sin borrar nada); teléfono único del contacto.
   - Al dar de alta se busca el teléfono: si ya existe, solo se crea el vínculo y el familiar lo acepta (#73); la
     respuesta a quien lo agrega es la misma exista o no.
   - Cambio de teléfono por el propio familiar, o por el principal mientras el contacto no tenga cuenta (#74),
     registrado.
   - Si una base ya trae teléfonos repetidos, la API lo reporta al arrancar y no los fusiona sola.
C. App de B: «{persona} lo agregó como contacto» con aceptar o no; cambio de teléfono en Cuenta.
D. Indicadores de Coordinación (pieza 4), calculados desde TPS sin guardar: atendidas en plazo, tiempo medio de cierre
   y alertas que llegan a Coordinación, por nivel y semana; solo personas con permiso de aviso a Coordinación, sin
   nombres y con un mínimo de 5 alertas (#75). Tres tarjetas arriba de Pendientes y lista por vencimiento.
E. Documentos (piezas 1, 2, 5, 6): docs/10_seccion_SIE.md y su Word/PDF en entregas/. Precios de las páginas
   oficiales con fecha de consulta (#76); artículos de la LFPDPPP 2025 citados del DOF.
F. Pruebas en pantalla, /revisar-lenguaje por filas, /verificar-privacidad y /cerrar-fase.
```

**Cómo verifico**: dos personas que agregan al mismo teléfono comparten un solo contacto, con parentesco y apodos
propios, y la jerarquía le avisa una sola vez; Coordinación ve los tres indicadores sin nombres; los documentos de las
piezas 1, 2, 5 y 6 están listos para la entrega; el APK 0.7.0 probado en el teléfono.

## Decisiones del usuario (29/11), antes del plan

- Orden: P24 retroalimentación docente, P25 aviso de privacidad, decisiones del 29/11 y carpeta `especialistas/`,
  P26 baja por fallecimiento.
- El APK 0.7.0 se compila al empezar P24.
- #73: si el teléfono ya existe, se reutiliza el contacto, solo se crea el vínculo y el familiar lo acepta; a quien
  lo agrega se le responde igual exista o no; nombre y correo son del contacto; parentesco y apodos, de cada vínculo.
- #74: el teléfono lo cambia el propio familiar desde Cuenta; el principal, solo mientras el contacto no tenga cuenta.
  Queda registrado.
- #75: los indicadores los ve Coordinación, agregados, sin nombres, solo de personas con permiso de aviso a
  Coordinación, y con menos de 5 alertas dicen «Aún hay pocas alertas para calcularlo».
- #76: los precios los busca Claude en las páginas oficiales, con fecha de consulta, y el equipo los revisa.
