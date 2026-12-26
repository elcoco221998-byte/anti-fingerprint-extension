# AegisFP — Anti-Fingerprint Shield (Chrome Manifest V3)

**AegisFP** es una extensión profesional anti-fingerprinting para Google Chrome / Chromium (Manifest V3), diseñada desde cero con foco en **indetectabilidad real**, **determinismo por origen/sesión** y **cero rotura de sitios web**.

---

## Por qué es distinta a otras extensiones anti-fingerprint

Muchas extensiones inyectan etiquetas `<script>` en el DOM, usan `Proxy` detectables por pruebas de prototipo cíclico, añaden ruido aleatorio distinto en cada llamada (delatándose ante detectores como CreepJS) o rompen aplicaciones web reales (editores gráficos, videollamadas, bancos).

**AegisFP** evita esos fallos por diseño:

| Desafío | Enfoque clásico (detectable / frágil) | Enfoque **AegisFP v2.7 (Phantom Device Pro)** |
|---|---|---|
| **Momento de inyección y Hardware** | Inyección `<script>` o cambio asíncrono de semilla a mitad de página (race condition en Android) | Registro dinámico MV3 en `world: "MAIN"` a `document_start` con 64 seeds síncronos (`slot-0..7.js` × `epoch-0..7.js`) + **bloqueo inmutable de semilla por documento** (`seedLocked`): 0 race conditions incluso con Service Worker dormido. |
| **Identidad Real del Equipo (Client Hints)** | Expone tu modelo real (`SM-S938U1`) y versión real de SO (`Android 17.0.0`) por `Sec-CH-UA-*` y `userAgentData` | Cada perfil virtual asigna un **dispositivo real coherente** (ej. `Pixel 8 Pro` + `Mali-G715`, `SM-S928B` + `Adreno 750`, `Android 15.0.0`/`14.0.0`) sincronizando **cabeceras HTTP DNR (`Sec-CH-UA-Model`, `Platform-Version`, `Device-Memory`), JS `userAgentData`, WebGL y WebGPU** en Equilibrado y Estricto. |
| **Nuevo Dispositivo + Limpieza** | Solo cambia una semilla pero deja cookies, `localStorage`, `IndexedDB` y Service Workers del equipo anterior | Botón **Nuevo equipo** en 1 clic: borra rastreadores con `chrome.browsingData` (por sitio actual, global o solo huella, preservando historial/contraseñas) y rota slot, modelo, GPU, época y semilla 256-bit. |
| **Enmascaramiento V8 y Stack Traces** | `Proxy` (falla `Object.setPrototypeOf`) y fugas `chrome-extension://` en `err.stack` / `Error.prepareStackTrace` | Métodos shorthand + constructores nativos preservados + **sanitización automática de `Error.stack` e inmunidad a trampas `Error.prepareStackTrace`** (`CallSite[]`). |
| **Canvas 2D y TextMetrics** | Modifica canarios monocromos (`21×120` `#66666666`), canarios `putImageData` o fuerza CPU sobre lienzos GPU | **Proyección idempotente cero-RGB (solo bit 0 de Alpha) con escritura sucia 1×1 y filtro multi-tono**, excluyendo canarios monocromos/estrechos y `putImageData`, con mismo backend Skia GPU/CPU en DOM, `OffscreenCanvas` y recarga `Image`. |
| **WebGL / WebGPU** | Altera triángulos canario `41×41` (`R === A` en `readPixels`), filtra `0x9245` sin pedir extensión o contradice WebGPU | Cohortes GPU modernas coherentes con tu SO real, **respeta `null` si `WEBGL_debug_renderer_info` no se solicitó**, excluye canarios `readPixels` (`41×41` / `R === A`) y alinea **WebGPU `GPUAdapter.info` con WebGL**. |
| **AudioContext** | Ruido audible o altera buffers escritos manualmente vía `copyToChannel` | Ruido determinista inaudible (`~1e-7`, `< -140 dB`), aplicado una sola vez por `AudioBuffer`, saltando silencios y respetando buffers escritos por JS (`copyToChannel`). |
| **ClientRects y MediaDevices** | Objetos falsos con `Object.create` que fallan slots internos C++ (`Illegal invocation`) | Devuelve las **instancias nativas reales de Blink** (`DOMRect`, `DOMRectList`, `MediaDeviceInfo`, `BatteryManager`) con overrides privados por `WeakMap` en sus prototipos. |
| **Zona horaria e Idioma (VPN/Proxy)** | Offset fijo que falla verano/invierno (DST) o contradice la cabecera `Accept-Language` | Perfiles regionales opcionales con cálculo **DST exacto** (`Date.getTimezoneOffset()` = `Intl` en enero y julio), `navigator.languages`, Workers y cabecera HTTP `Accept-Language` dinámica por DNR. |
| **Iframes y Workers** | Mismatch en `<iframe sandbox="allow-same-origin">` (vía `window[0]` / `innerHTML`) o `OffscreenCanvas.convertToBlob()` en Workers | Adopción síncrona al insertar en el DOM (`appendChild`, `insertBefore`, `append`, `innerHTML`, `insertAdjacentHTML`) + sincronización completa de CPU, RAM, **WebGL GPU** y **OffscreenCanvas (`getImageData` + `convertToBlob`)** en Workers classic, module y `data:`. |
| **WebRTC y Lista blanca** | Bloqueo brusco en JS o inyección innecesaria en sitios confiables | Política nativa `chrome.privacy.network.webRTCIPHandlingPolicy` + `excludeMatches` y `excludedRequestDomains` nativos (**0% de código o reglas aplicadas** en lista blanca). |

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
