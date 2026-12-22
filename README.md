# casa.

App web privada para llevar las compras, la despensa, las recetas y el ahorro de una pareja. Pensada para dos personas, para usarse desde el celular en la cocina o el súper, y para autoalojarse en **Coolify**.

- **Compras a mano o con foto al ticket** (IA de visión que lee la tienda, fecha, total y productos).
- **Despensa viva**: cada compra suma existencias; puedes ajustar cuando cocinas.
- **Panel del mes**: gasto, presupuesto, categorías, tiendas y últimas compras.
- **Recetas con IA** para cocinar con lo que ya hay en la despensa, con lista de lo que falta.
- **Recetario propio**: guarda tus platillos con ingredientes y cantidades para dos personas; la app los compara con tu despensa y te dice qué te falta para cocinarlos.
- **Gastos personales**: lo que cada uno gasta por su cuenta, separado del súper. Se puede capturar a mano o **escaneando el ticket**.
- **Servicios**: agua, luz, internet y otros pagos recurrentes, con vencimientos e historial.
- **Metas de ahorro con IA**: ahorro para un viaje o un colchón, con un plan que analiza sus gastos reales.
- **Estadísticas**: gasto mes a mes, precios que suben/bajan, productos que más pesan.
- **Ahorro**: reglas automáticas (aumentos de precio, tienda más barata, compras hormiga, presupuesto) + análisis con IA.
- **Diseño mobile-first** con captura rápida, autocompletado de productos y borrador automático.

## Stack

- **Frontend:** React 18 + Vite + TypeScript + Tailwind CSS + Recharts.
- **Backend:** Node.js + Express + SQLite (better-sqlite3), sesiones con cookie httpOnly.
- **IA:** cualquier endpoint compatible con OpenAI (Gemini, OpenAI, OpenCode Go, custom).
- **Datos:** un solo archivo SQLite + fotos de tickets, todo dentro de `DATA_DIR`.

No necesita base de datos externa ni servicios de terceros. Todo vive en tu servidor.

---

## Empezar en local

Requisitos: Node.js 20 (recomendado; mínimo 18.16) y npm.

```bash
cp .env.example .env
npm install
npm run dev
```

- App: http://localhost:5173
- API: http://localhost:8787/api

### Acceso directo en Windows

En el escritorio ya hay un acceso llamado **Casa**. Al abrirlo:

- Si el servidor no está corriendo, lo levanta en segundo plano.
- Espera a que responda la app.
- La abre en una ventana tipo aplicación (Edge). Si no hay Edge, usa el navegador por defecto.

Archivos que lo hacen posible: `Iniciar Casa.vbs`, `scripts/launch-casa.ps1` y el icono `web/public/casa.ico`.

Si mueves la carpeta del proyecto o lo clonas en otra PC, recrea el acceso con:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\crear-acceso.ps1
```

> El launcher abre una ventana nueva cada vez que haces doble clic si la app ya estaba abierta. Es normal: no duplica servidores, solo la ventana.

En `.env` define los dos usuarios. Al arrancar se crean o actualizan:

```env
USER1_NAME=Alex
USER1_EMAIL=alex@casa.local
USER1_PASSWORD=changeme123

USER2_NAME=Sam
USER2_EMAIL=sam@casa.local
USER2_PASSWORD=changeme123
```

> Si no defines usuarios, se crea uno temporal `casa@casa.local` / `casa1234`. Cámbialo antes de publicar.

### Variables de entorno

| Variable | Obligatoria | Descripción |
| --- | --- | --- |
| `PORT` | No | Puerto del servidor (8787 por defecto). |
| `DATA_DIR` | No | Carpeta de datos (SQLite + fotos). En producción: `/app/data`. |
| `USER1_*`, `USER2_*` | Sí | Nombre, email y contraseña de cada cuenta. |
| `AI_PROVIDER` | No | `gemini` (por defecto), `openai`, `opencode` o `custom`. |
| `AI_API_KEY` | Para IA | Clave del proveedor. Sin ella la app funciona, pero sin tickets/recetas/análisis IA. |
| `AI_MODEL` | No | Modelo a usar. Tiene valores por defecto por proveedor. |
| `AI_BASE_URL` | No | URL base compatible OpenAI (sin `/chat/completions`). |
| `CURRENCY` | No | Moneda (MXN). |
| `MONTHLY_BUDGET` | No | Presupuesto inicial; luego se cambia desde Ajustes. |

---

## Configurar la IA

La app habla el formato **OpenAI Chat Completions** con imágenes (`image_url` en base64) y pide JSON. Solo cambias proveedor/clave/modelo.

### Opción recomendada: Google Gemini (capa gratuita)

1. Entra a [Google AI Studio](https://aistudio.google.com/apikey) y crea una API key.
2. En `.env` / Coolify:

```env
AI_PROVIDER=gemini
AI_API_KEY=AIza...
AI_MODEL=gemini-3.5-flash-lite
```

La app usa `https://generativelanguage.googleapis.com/v1beta/openai` automáticamente.

`gemini-3.5-flash-lite` es rápido (~2-5 s por ticket) y suficiente para tickets legibles. Si una foto sale difícil, `gemini-3.5-flash` es más preciso pero tarda alrededor de un minuto. Los nombres de modelos cambian con el tiempo: si la API responde que un modelo ya no está disponible, consulta la lista de tu cuenta y ajusta `AI_MODEL`.

### OpenAI

```env
AI_PROVIDER=openai
AI_API_KEY=sk-...
AI_MODEL=gpt-4o-mini
```

### OpenCode Go / Console

Tu suscripción de OpenCode Go **sí sirve**: expone una API compatible con OpenAI.

```env
AI_PROVIDER=opencode
AI_API_KEY=oc_sk_...
AI_MODEL=gemini-4-argon
```

La app usa `https://opencode.ai/inference/go/openai/v1` y manda el header `x-opencode-session`, que Go requiere. Ten en cuenta que Go está pensado para agentes de código, con límites de uso; para una app doméstica que lee tickets todos los días, Gemini gratis o una clave de OpenAI suelen ser más predecibles. Puedes cambiar de proveedor cuando quieras sin tocar datos. Si tu plan no incluye ese modelo, elige otro con visión de la lista de Go (por ejemplo `claude-haiku-5-5`).

### Cualquier otro endpoint compatible

```env
AI_PROVIDER=custom
AI_BASE_URL=https://mi-proxy/v1
AI_API_KEY=...
AI_MODEL=mi-modelo-con-vision
```

> La IA necesita **visión** para leer tickets. Para recetas y análisis de ahorro basta texto.

### Costo aproximado

- **Gemini Flash (gratis):** capa gratuita suficiente para un hogar (con límites diarios).
- **OpenAI `gpt-4o-mini`:** ~$0.01 USD por ticket; recetas/ahorros cuestan centavos.
- **OpenCode Go:** incluido en la suscripción, sujeto a sus límites mensuales.

---

## Desplegar en Coolify

1. Sube este repo a GitHub/GitLab (o usa el repositorio local con el recurso "Dockerfile").
2. En Coolify: **New Resource → Application → Dockerfile**.
3. Configura:
   - **Port:** `8787`
   - **Health check path:** `/api/health`
   - **Persistent storage:** volumen en `/app/data` (obligatorio: base de datos y fotos).
4. Agrega las variables de entorno (como mínimo los dos usuarios y, si quieres IA, `AI_API_KEY`).
5. Asigna un dominio y activa HTTPS.
6. Deploy.

> La cookie de sesión se marca `Secure` automáticamente cuando el proxy envía `X-Forwarded-Proto: https`. Usa siempre el dominio con HTTPS; si entras por IP sin TLS, la sesión sigue funcionando pero sin esa marca.

El `Dockerfile` compila frontend y backend en una sola imagen; al iniciar, el servidor sirve la app y la API en el mismo puerto.

### Backup

Todo está en el volumen `/app/data`:

```
data/
  casa.db          ← compras, productos, despensa, recetas, ajustes
  tickets/         ← fotos de tickets
```

- Usa los backups de volúmenes de Coolify, o copia esa carpeta periódicamente.
- Desde **Ajustes → Descargar todo en CSV** puedes exportar el detalle para Excel/Sheets.

### Actualizar

`git pull` + redeploy en Coolify. El esquema se crea/actualiza al arrancar y los datos del volumen se conservan.

---

## Cómo se usa

1. **Primera compra:** botón `+` → *Escanear ticket* o *A mano*.
2. **Ticket con IA:** toma la foto; se comprime en el navegador, se manda a tu servidor, la IA devuelve el borrador y tú lo revisas antes de guardar.
3. **Despensa:** se llena sola con cada compra. Usa `−` cuando cocines y `+` si compras suelto.
4. **Recetas con IA:** con la despensa actual, genera 4 recetas y marca lo que falta.
5. **Recetario:** crea tus propios platillos con ingredientes y cantidades para dos personas. Al abrirlos o buscarlos, la app compara cada ingrediente con la despensa y te dice exactamente qué te falta y cuánto.
6. **Ahorro:** revisa hallazgos automáticos y pide el análisis con IA una vez al mes.
7. **Gastos personales:** registra café, transporte, ropa o suscripciones de cada uno. Puedes capturarlo a mano o con **Escanear ticket**: la IA llena monto, tienda, fecha y forma de pago, y la foto queda adjunta como respaldo. No entran a la despensa, pero sí al plan de las metas.
8. **Servicios:** agrega luz, agua, internet o renta con su día de pago. Marca “Pagar” cada mes y la app lleva historial y vencidos.
9. **Metas:** crea un viaje o un colchón, registra aportes y genera un plan con IA que analiza compras, gastos personales y servicios.
10. **Presupuesto:** se define en Ajustes; el panel muestra cuánto queda.

### Recetario y despensa

- Cada platillo guarda nombre, categoría, porciones (por defecto **2 personas**), tiempo, ingredientes con cantidad y unidad, pasos y notas.
- Las cantidades se guardan tal como las escribes para esas porciones. Si cambias las porciones en el formulario, las cantidades siguen siendo las que capturaste.
- La disponibilidad se calcula al momento de abrir el recetario, con la despensa actual:
  - **En despensa:** hay suficiente.
  - **No alcanza:** hay producto pero no la cantidad necesaria; te muestra cuánto falta.
  - **Falta:** no hay producto (o está en cero).
  - **Revisa cantidad:** hay producto, pero la despensa lo cuenta en otra unidad que no se puede convertir (por ejemplo, la receta pide ml y la despensa cuenta piezas).
- Se convierten unidades compatibles: `kg ↔ g`, `L ↔ ml` y `docena ↔ piezas`.
- La coincidencia de nombres es flexible: si un ingrediente se llama “Jitomate” y en la despensa está “Jitomate saladet”, lo reconoce. Si escribes el ingrediente eligiéndolo del autocompletado de la despensa, la coincidencia es exacta.
- Puedes buscar por nombre, categoría o ingrediente y filtrar entre **Todos**, **Puedo cocinar** y **Falta algo**.
- No modifica la despensa automáticamente: los ajustes de existencias se siguen haciendo en Despensa con `+` y `−`.

### Metas de ahorro con IA

El plan de una meta usa datos reales: promedio de gasto del hogar por categoría, gastos personales por categoría, servicios, presupuesto, compras pequeñas y productos que subieron de precio.

Devuelve:

- Cuánto apartar al mes y a la semana.
- Si la meta es alcanzable o necesita ajustes.
- Recortes por categoría (gasto actual → sugerido).
- Acciones concretas con productos o tiendas que aparecen en sus tickets.
- Un camino mes a mes con el ahorro acumulado.

El plan se guarda en la meta y se puede regenerar cuando cambien sus gastos. Si la IA no está configurada, los aportes y el progreso siguen funcionando.

### En el celular

La barra inferior muestra **Inicio · Compras · + · Despensa · Más**. En **Más** están Recetario, Recetas con IA, Gastos personales, Servicios, Metas, Estadísticas, Ahorro y Ajustes. En escritorio todo está en la barra lateral.

### Detalles útiles

- Cada producto se normaliza (minúsculas, sin acentos ni marcas de cantidad) para agrupar historial y comparar precios entre tiendas.
- Los precios se comparan por **precio unitario** (`total / cantidad`), así que capturar bien cantidad y unidad mejora las recomendaciones.
- Los borradores del formulario se guardan en el navegador: si se cierra la app, no se pierde la captura.
- El ticket original queda adjunto a la compra y se puede abrir en grande.

## Privacidad

- Usuarios, compras, fotos y recetas viven en **tu** servidor.
- Las fotos de tickets se envían al proveedor de IA solo en el momento de leerlas; no se envían a ningún otro servicio.
- Los planes de metas y el análisis de ahorro envían solo **datos agregados** de gastos (categorías, promedios, nombres de productos), nunca fotos ni datos de contacto.
- Si te importa la retención, usa un proveedor con política zero-retention o un modelo local con API compatible (por ejemplo, un servidor con visión propio vía `AI_PROVIDER=custom`).

## Estructura

```
server/src/
  index.ts          arranque, rutas, estáticos
  db.ts             esquema SQLite + despensa
  auth.ts           sesiones, login, rate limit
  ai.ts             prompts, visión, recetas, ahorro, planes de metas
  analytics.ts      consultas y agregados de compras
  finance.ts        gastos personales, servicios, metas y su resumen
  insights.ts       reglas de ahorro
  routes/           auth, compras, despensa, IA, recetas, recetario, stats,
                    ajustes, personal, servicios, metas
web/src/
  pages/            Inicio, Nueva compra, Compras, Despensa, Recetas, Recetario,
                    Personal, Servicios, Metas, Stats, Ahorro, Ajustes, Más
  components/       layout, UI, selector de mes, lector de tickets
  lib/              API, tipos, formato, auth, compresión de imágenes
```

## Problemas comunes

| Síntoma | Causa / solución |
| --- | --- |
| “La IA no está configurada” | Falta `AI_API_KEY` o el contenedor no se reinició tras agregarla. |
| La IA rechaza la clave | Clave incorrecta o proveedor sin saldo/capa gratuita. Revisa `AI_PROVIDER`. |
| “Model not found” o “no longer available” | Cambia `AI_MODEL` por un modelo vigente de tu cuenta (por ejemplo `gemini-3.5-flash-lite`). |
| El ticket sale incompleto | Foto borrosa o con sombras. Toma la foto completa y con buena luz; revisa siempre el borrador. |
| No puedo entrar | El email/contraseña se define en variables; al cambiarlas, reinicia el contenedor. |
| Se perdieron datos al actualizar | Falta el volumen persistente en `/app/data`. |
| Recetas repetidas | Se cachean mientras la despensa no cambie; usa “Generar otras” para forzar. |
| El plan de una meta tarda | La IA analiza varios meses de datos; con `gemini-3.5-flash-lite` suele tardar 5–20 s. Si falla, revisa la clave y vuelve a intentar. |
| Los servicios muestran montos viejos | El monto estimado se usa hasta que registras el pago real de ese mes con **Pagar**. |
| Una meta no aparece en el panel | Solo se muestran metas activas o vencidas; revisa que la fecha no haya pasado y que tenga monto pendiente. |

---

Hecho para usarse en pareja. Si algo se puede capturar en 10 segundos, se captura.
