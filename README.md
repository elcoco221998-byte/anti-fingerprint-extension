# AegisFP — Anti-Fingerprint Shield (Chrome Manifest V3)

**AegisFP** es una extensión profesional anti-fingerprinting para Google Chrome / Chromium (Manifest V3), diseñada desde cero con foco en **indetectabilidad real**, **determinismo por origen/sesión** y **cero rotura de sitios web**.

---

## Por qué es distinta a otras extensiones anti-fingerprint

Muchas extensiones inyectan etiquetas `<script>` en el DOM, usan `Proxy` detectables por pruebas de prototipo cíclico, añaden ruido aleatorio distinto en cada llamada (delatándose ante detectores como CreepJS) o rompen aplicaciones web reales (editores gráficos, videollamadas, bancos).

**AegisFP** evita esos fallos por diseño:

| Desafío | Enfoque clásico (detectable / frágil) | Enfoque **AegisFP v2.1 (Ghost Core)** |
|---|---|---|
| **Momento de inyección** | Inyección `<script>` desde `ISOLATED` (race condition + rastro en DOM/CSP) | Registro dinámico MV3 en `world: "MAIN"` a `document_start` con bootstrap síncrono por perfil. **0 rastros en el DOM** y **0 globales** en `window`. |
| **Enmascaramiento V8 y Stack Traces** | `Proxy` (falla `Object.setPrototypeOf(fn, fn)`) y fugas `chrome-extension://` en `err.stack` | Métodos shorthand + constructores nativos preservados + **sanitización automática de `Error.stack`**: pasa `toString`, `Object.setPrototypeOf` cíclico, `new fn()`, `Illegal invocation` y cero marcos `chrome-extension://`. |
| **Canvas 2D y TextMetrics** | Muta el canvas visible, ensucia colores sólidos o diverge en `getImageData` recortados | Perturbación local `±1 LSB` alineada por coordenadas absolutas pares en píxeles de borde anti-aliased: **paridad pixel-exacta** entre `toDataURL`, `toBlob` y cualquier recorte `getImageData(sx, sy, sw, sh)`, más `TextMetrics` nativo vía `WeakMap`. |
| **WebGL / GPU** | Strings de GPU imposibles para el SO (ej. Apple M1 en Windows) | Selección determinista desde cohortes reales **coherentes con el sistema operativo real** (Windows ANGLE / macOS Metal / Linux Mesa), límites `MAX_TEXTURE_SIZE`/`MAX_VIEWPORT_DIMS` coherentes y `readPixels` por bordes. |
| **AudioContext** | Ruido audible o inconsistente al releer `getChannelData` | Ruido determinista inaudible (`~1e-7`, `< -140 dB`), aplicado una sola vez por `AudioBuffer` (`WeakSet`) y saltando buffers silenciosos. |
| **ClientRects y MediaDevices** | Objetos falsos con `Object.create` que fallan slots internos C++ (`Illegal invocation`) | Devuelve las **instancias nativas reales de Blink** (`DOMRect`, `DOMRectList`, `MediaDeviceInfo`, `BatteryManager`) con overrides privados por `WeakMap` en sus prototipos. |
| **Iframes y Workers** | Mismatch entre ventana principal, iframes anidados y Workers (`blob:` / `module` / `data:`) | Adopción recursiva de iframes same-origin a cualquier profundidad (`nativeStringMap` compartido cross-realm) + sincronización completa de `hardwareConcurrency`, `deviceMemory`, **WebGL GPU** y **OffscreenCanvas** en Workers classic, module y `data:`. |
| **WebRTC y Client Hints** | Bloqueo brusco en JS que rompe Google Meet / Zoom | API nativa `chrome.privacy.network.webRTCIPHandlingPolicy`, normalización coherente de `navigator.userAgentData.getHighEntropyValues` en modo estricto y reglas `declarativeNetRequest`. |
| **Lista blanca** | Sigue inyectando código y hace `if (whitelisted) return;` | Usa `excludeMatches` nativo de `chrome.scripting`: **0% de código inyectado** en sitios en lista blanca. |

---

## Perfiles incluidos

- **Discreto**: Canvas 2D, AudioContext, Battery, MediaDevices, Iframes y protección WebRTC LAN. Máxima compatibilidad.
- **Equilibrado *(por defecto)***: Todo lo anterior + WebGL coherente con SO, ClientRects subpíxel, Hardware buckets (`hardwareConcurrency`/`deviceMemory`), Screen 24-bit, Blob Workers y señal `Sec-GPC: 1`.
- **Estricto**: Máximo sigilo — añade WebRTC `disable_non_proxied_udp`, filtro SDP de IPs privadas, reducción de cabeceras HTTP Client Hints de alta entropía (`declarativeNetRequest`), normalización de `availHeight` y temporizadores monotónicos de `100 µs`.

---

## Instalación en Chrome (sin paso de compilación)

La extensión está diseñada con **cero dependencias de ejecución** y lista para cargarse directamente desde la raíz del repositorio:

1. Clona o descarga este repositorio.
2. Abre `chrome://extensions/` en Google Chrome (versión 119+).
3. Activa el **Modo de desarrollador** (esquina superior derecha).
4. Haz clic en **Cargar descomprimida** (*Load unpacked*) y selecciona la carpeta raíz `anti-fingerprint-extension/`.
5. Fija **AegisFP** en la barra de extensiones para controlar perfiles, lista blanca, rotación de semilla y actividad por pestaña.

---

## Arquitectura del proyecto

```text
anti-fingerprint-extension/
├── manifest.json                  # Manifest V3 (CSP estricta, permisos mínimos)
├── icons/                         # Iconos vectoriales y PNG (16/32/48/128)
├── rules/
│   ├── headers-strict.json        # Declarative Net Request: elimina Client Hints de alta entropía
│   └── gpc.json                   # Declarative Net Request: añade cabecera Sec-GPC: 1
├── src/
│   ├── shared/
│   │   ├── constants.js           # Perfiles, validación de dominios y sanitización
│   │   └── storage.js             # Almacenamiento local/sesión y semillas criptográficas 256-bit
│   ├── background/
│   │   └── service-worker.js      # Registro dinámico MV3, WebRTC privacy, DNR, badges y logs
│   ├── content/
│   │   └── bridge.js              # Mundo ISOLATED: handshake autenticado y telemetría
│   ├── inject/
│   │   ├── preset-*.js            # Bootstrap síncrono sin race condition
│   │   └── main.js                # Motor stealth sellado en MAIN world
│   └── ui/
│       ├── common.css             # Sistema de diseño Obsidian & Emerald
│       ├── popup.{html,css,js}    # Panel rápido por pestaña
│       └── options.{html,css,js}  # Configuración avanzada, lista blanca, respaldo y diagnóstico
└── tests/
    ├── unit.test.js               # Tests unitarios (Node.js built-in test runner)
    ├── fixture.html               # Suite de auditoría anti-detección estilo CreepJS
    └── chrome-e2e.test.js         # Auditoría E2E real cargando la extensión en Google Chrome
```

---

## Pruebas automatizadas y auditoría stealth

Requiere Node.js 20+ (sin instalar dependencias externas):

```bash
# Tests unitarios (manifest, CSP, config, motor V8 stealth, invariantes)
npm test

# Auditoría E2E real en Google Chrome (carga la extensión desempaquetada vía CDP)
npm run test:e2e

# Suite completa
npm run test:all
```

---

## Permisos utilizados (principio de mínimo privilegio)

- `storage`: guardar configuración, lista blanca, registro local y semilla de sesión.
- `scripting`: registrar dinámicamente los escudos en `MAIN`/`ISOLATED` con `excludeMatches` nativos.
- `privacy`: configurar `webRTCIPHandlingPolicy` de forma nativa en Chrome.
- `declarativeNetRequest`: aplicar reglas opcionales de cabeceras HTTP Client Hints y `Sec-GPC: 1`.
- `tabs`: mostrar el dominio y contador de sondas neutralizadas de la pestaña activa en el popup.

No recopila ni envía ningún dato fuera de tu navegador.

## Licencia

MIT
