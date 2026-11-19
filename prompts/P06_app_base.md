# P06 · App: tema, textos, navegación, inicio de sesión, perfiles y permisos

```
Fase 6. Construye la base visual de la app en app/ (Expo + TypeScript).

Referencias visuales: docs/referencias/Pantallas App/*.png (léelas como imágenes).
Conserva su identidad: verde azulado como color principal, naranja para la acción principal,
rojo SOLO para SOS, tarjetas blancas con borde grueso oscuro y sombra sólida desplazada,
tipografía sans redondeada. Corrige todo lo indicado en docs/04 §1 y §2.

Tareas:
1. src/theme/: colores (muestrea los hex de las capturas), tipografía con dos escalas
   (persona mayor ≥ 20 pt base; familiar ≥ 16 pt), espaciados, radios, sombra. Modo alto contraste.
2. src/copy/es-MX.ts: TODOS los textos, con APP_NAME = "Corazón Chilango", la leyenda fija,
   textos de SOS, estados de alerta en lenguaje simple, trato de usted a la persona mayor.
3. Componentes accesibles: BotonGrande (≥ 56 dp, accessibilityLabel), Tarjeta, ChipEstado
   (texto + ícono, nunca solo color), Leyenda, BotonSOS (abre tel:911 con Linking y muestra
   el aviso de que no se monitorea), BotonEscuchar (lee un texto con expo-speech).
4. Navegación por perfil (persona mayor / familiar / coordinación / demo).
5. Pantallas:
   - Inicio de sesión: teléfono +52 (solo visual) + "Elegir usuario de prueba" que lista
     /demo/usuarios. Aviso visible: "Acceso simulado con datos ficticios".
   - Selección de perfil (como la captura, más la opción Coordinación del piloto).
   - Permisos: un interruptor por tipo (docs/04 §3 punto 3), explicación simple y "Escuchar";
     guarda con PUT /consentimientos. Declara el proveedor externo de voz y qué recibe.
6. src/api/client.ts: agrega X-Demo-User automáticamente; manejo de errores en español.

Al terminar corre: python ../tools/check_lenguaje.py src  → 0 errores.
Muéstrame el plan antes de ejecutar.

IMPORTANTE (v2): incluye además las decisiones de docs/CAMBIOS_v2.md que aplican a esta fase: D1 (ASSISTANT_NAME = Cochi) y D13 (configuración inicial con Cochi por voz, incluida la excepción de crisis). Si ya implementaste esta fase antes de v2, usa P12 en lugar de repetirla.
```

**Cómo verifico**: `npx expo start --web`, entra como Doña Carmen, revisa permisos; prueba el modo alto contraste
y el botón Escuchar. Corre `/revisar-lenguaje`.
