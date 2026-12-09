<p align="center">
  <img src="public/logo.png" alt="Railodex" width="112">
</p>

<h1 align="center">RAILODEX</h1>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs&logoColor=fff" alt="Next.js 16">
  <img src="https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=111" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=fff" alt="TypeScript 5">
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-38bdf8?logo=tailwindcss&logoColor=fff" alt="Tailwind CSS 4">
  <img src="https://img.shields.io/badge/Three.js-3D-000?logo=threedotjs&logoColor=fff" alt="Three.js">
  <img src="https://img.shields.io/badge/Supabase-Postgres_+_Auth-3ecf8e?logo=supabase&logoColor=fff" alt="Supabase">
  <img src="https://img.shields.io/badge/Cloudflare-Workers-f38020?logo=cloudflare&logoColor=fff" alt="Cloudflare Workers">
</p>

<p align="center">
  <a href="https://railodex.aleixaj.com"><strong>railodex.aleixaj.com</strong></a> ·
  <a href="https://railodex.aleixaj.com/login">Ver la demo sin cuenta</a>
</p>

App web para catalogar colecciones de **modelismo ferroviario**: locomotoras, automotores, coches de viajeros, vagones y accesorios, con todo el detalle que le importa a un coleccionista (referencia, escala, época, rodaje, decoder y funciones, compra, estado, mantenimiento y dónde está guardado cada artículo).

Está pensada sobre todo para **personas mayores**, que son buena parte de los aficionados: letra grande que se puede agrandar más, alto contraste, botones grandes, textos sin jerga y ayudas «¿Qué es esto?» en los campos difíciles. Es una app real y publicada, con base de datos, login, fotos, demo pública y decisiones técnicas documentadas.

## Alcance del proyecto

- **Colección** en cuadrícula, lista o tabla, con búsqueda, filtros (escala, tipo, compañía, época, sistema, fabricante, situación), orden y páginas de 48 artículos.
- **Buscador general** (Ctrl+K, ⌘K o «/»): encuentra artículos, referencias, matrículas, direcciones DCC, composiciones, reservas y pantallas desde cualquier sitio.
- **Papelera:** lo que se elimina se puede recuperar durante 30 días, con un «Deshacer» al momento. Después se borra solo, con sus fotos y documentos.
- **Cajas o sets:** junta los artículos que venían en la misma caja (un set de tres coches con una sola referencia) para no perder cuáles van juntos.
- **Ficha de cada artículo:** galería de fotos, datos del modelo y del tren real, rodaje con su dibujo (Bo'Bo', Co'Co', 1'D1'…), sistema analógico o digital con protocolo, dirección DCC, decoder, tabla de funciones y **CVs del decoder** (con los comunes explicados), compra y valor, historial de mantenimiento, préstamos, documentos (PDF o fotos) y una **ficha imprimible** de una hoja.
- **Añadir artículo** con un asistente por pasos y vista previa en directo. Al escribir fabricante y referencia busca en el **catálogo común** de Railodex y rellena el formulario al momento. Si el modelo no está, se le puede preguntar a la IA (Gemini, opcional). Tiene listas y calendario propios, recorte de fotos y una ventana con dibujos para elegir el rodaje sin saberse los códigos.
- **Composiciones:** montar trenes con artículos de la colección, ordenarlos y ver avisos si se mezclan épocas o escalas.
- **Deseos y preventas:** lista de deseos con prioridad y precio objetivo, y preventas con señal y fecha prevista. «Ya la tengo» la pasa a la colección.
- **Mantenimiento:** todo el historial junto, el gasto, las locomotoras que llevan más de un año sin revisar y las que pasan de **20 horas de uso** desde la última limpieza (las sesiones se apuntan en la ficha).
- **Ubicaciones:** árbol de vitrinas y estanterías con **etiquetas QR** imprimibles que llevan al artículo.
- **Almacén 3D** (función Pro, de momento abierta a todos): el usuario dice cuántas estanterías, módulos y baldas tiene, coloca cada artículo en su balda y lo encuentra con el buscador, que ilumina la balda y lleva la cámara hasta ella. En el móvil se ve como un plano 2D.
- **Digital:** direcciones DCC (las repetidas en rojo), decoders y locomotoras preparadas para digitalizar.
- **Estadísticas:** valor frente a lo invertido, gasto por año, por fabricante y por compañía.
- **Importar y exportar:** CSV con vista previa, exportación a CSV, copia de seguridad en JSON e informe para el seguro.
- **Préstamos:** a quién se ha dejado un artículo y cuándo tiene que volver, con aviso si se pasa la fecha.
- **Enseñar la colección:** un enlace de solo lectura para el club o la familia, sin login, que no muestra dónde se guardan los artículos, las notas ni lo que se pagó.
- **Avisos en Inicio** (préstamos vencidos, preventas que llegan, locomotoras sin revisar) y, opcionalmente, por email.
- **Instalable en el móvil** como una app más (PWA), sin pasar por la tienda, y **funciona sin conexión**: un _service worker_ (`public/sw.js`) guarda las páginas principales y las ya vistas, y al salir de la cuenta se borran.
- **Demo pública sin cuenta** con una colección de ejemplo ([ver sección](#demo-sin-cuenta)).
- **Cuatro idiomas:** español, catalán, inglés y francés, con selector de banderas en la barra superior.
- **Ajustes:** nombre, tamaño de letra, tema claro u oscuro, mostrar u ocultar los precios (ocultos por defecto), contraseña, planes y borrar la cuenta con todos sus datos.

## Demo sin cuenta

En la pantalla de entrada, **«Ver la demo sin cuenta»** abre la app ya llena: 21 artículos con fotos reales, historial de mantenimiento, un préstamo vencido, deseos, preventas y tres composiciones.

- **Cada visitante tiene su propia demo.** Es una cuenta anónima de Supabase, así que puede añadir, editar y borrar sin estropearle nada a nadie.
- **Se borra sola.** Al pulsar «Salir» la cuenta se elimina en el momento, y las que se quedan abiertas las borra cada hora un trabajo de `pg_cron` cuando tienen más de un día.
- **Límites de la demo**, aplicados en la base de datos y no solo en la interfaz: no puede subir archivos (el almacenamiento no se llena con ficheros que nadie borraría), no puede crear el enlace para compartir, no usa la IA (su cupo gratuito es de todos) y el catálogo común no aprende de ella.
- **Las fotos de ejemplo** son archivos estáticos compartidos (`public/demo/`), no copias en el almacenamiento para cada visitante.

## Catálogo común

Railodex no depende de ninguna API externa de modelos: construye su propio catálogo con lo que guardan sus usuarios.

- Cada artículo nuevo enseña al catálogo **solo los datos del modelo** (fabricante, referencia, escala, época, compañía, matrícula, rodaje, decoder…). Nunca el nombre que le pone cada uno, el precio, las notas, dónde lo guarda ni quién es.
- Se busca por fabricante y referencia normalizados («Roco 73845», «roco-73845»…), al instante y gratis.
- La primera respuesta para cada campo se queda; las siguientes solo rellenan los huecos.
- Lo hace un _trigger_ de Postgres que nunca bloquea el guardado: si el catálogo falla, el artículo se guarda igual.

## Seguridad y privacidad

- **Cada usuario solo ve y toca sus propias filas** gracias a Row Level Security en todas las tablas. Fotos, préstamos, documentos y composiciones comprueban además que el artículo al que apuntan es suyo.
- **Límites en la propia base de datos:** 100 artículos en el plan gratis, 8 fotos por artículo, 10 documentos y tamaño máximo de los textos. Así nadie se los salta llamando a la API directamente con la clave pública.
- **Fotos privadas** en un bucket por usuario, servidas por la app tras comprobar la sesión. El enlace compartido solo abre las fotos exactas que enseña, y nunca las de artículos vendidos.
- **Borrar la cuenta** elimina las filas, las fotos y los documentos de verdad, no solo los esconde.
- **Cabeceras de seguridad** (`X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`) y sesión validada en el servidor en cada petición.

## Accesibilidad

- Tipografía **Atkinson Hyperlegible**, diseñada para personas con baja visión, a 17 px de base y con cuatro tamaños elegibles en Ajustes.
- Contraste alto en los temas claro y oscuro, y botones grandes (los principales, de 48 px de alto).
- Textos en lenguaje llano, ayudas «¿Qué es esto?» en los términos técnicos y mensajes de error que dicen qué hacer.
- Animaciones suaves que se desactivan si el sistema pide **reducir movimiento**.

## Rendimiento

- Las fotos se guardan dos veces (hasta 1600 px para la ficha y una miniatura de 800 px para las listas), en WebP, y se sirven con una URL fija para que el navegador las guarde para siempre.
- Una página es una sola ronda de consultas: las fotos vienen dentro de la misma consulta que los artículos.
- La comprobación de sesión se comparte entre el layout y la página (`cache()` en `requireUser`).
- El cliente de Supabase del navegador solo se descarga al subir fotos o documentos, el recortador de fotos al llegar a ese paso y la escena 3D del almacén (Three.js, lo más pesado de la app) solo al abrir esa página.
- Las letras Atkinson tienen su propia letra de reserva medida (en `globals.css`), así que el texto no salta cuando llegan.
- El Worker comprimido ocupa unos 2,8 MB de los 3 MB del plan gratuito de Cloudflare.

## Stack técnico

| Capa               | Elección                           | Motivo                                                                                                               |
| ------------------ | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Framework          | Next.js 16 (App Router)            | Server Components y Server Actions: casi toda la lógica corre en el servidor y el navegador descarga poco.           |
| UI                 | React 19                           | `useActionState` y transiciones para formularios sin librerías extra.                                                |
| Lenguaje           | TypeScript 5                       | Modelos de datos compartidos entre formularios, acciones y consultas.                                                |
| Estilos            | Tailwind CSS 4 + tokens            | Un sistema de colores con temas claro y oscuro definido en CSS.                                                      |
| Datos y login      | Supabase (Postgres, Auth, Storage) | Base de datos con RLS, login por email, cuentas anónimas para la demo y almacenamiento privado, en el plan gratuito. |
| Tareas programadas | `pg_cron`                          | La limpieza de demos vive en la base de datos, sin un servidor aparte.                                               |
| IA (opcional)      | Gemini (Google AI Studio)          | Plan gratuito, con varios modelos de respaldo si uno está saturado.                                                  |
| 3D                 | Three.js con React Three Fiber     | La escena del almacén se escribe como componentes de React y se carga solo cuando hace falta.                        |
| Idiomas            | Diccionarios propios               | Cuatro idiomas sin librería: el texto en español es la clave y cada idioma lo traduce.                               |
| Iconos             | Lucide + iconos propios            | El coche de viajeros está dibujado a mano en la misma rejilla que Lucide.                                            |
| Despliegue         | Cloudflare Workers con OpenNext    | Gratis, rápido en todo el mundo y con dominio propio.                                                                |

## Arquitectura

```txt
Navegador
   │  formularios y enlaces (Server Actions, sin API REST propia)
   ▼
Next.js en Cloudflare Workers
   ├─ src/proxy.ts           refresca la sesión y manda al login lo privado
   ├─ Server Components      leen con el cliente de Supabase del usuario
   └─ Server Actions         validan y escriben (buildItemRow, límites, mensajes)
   │
   ▼
Supabase
   ├─ Postgres + RLS         cada fila con user_id; políticas por tabla
   ├─ triggers               límites del plan, catálogo común
   ├─ pg_cron                borra las demos de más de un día
   └─ Storage privado        item-photos, item-docs (<usuario>/<artículo>/<archivo>)
```

Las consultas se hacen siempre con la sesión del propio usuario, nunca con una clave de administrador, así que una fuga en la app no puede saltarse RLS. Las únicas funciones `security definer` (ver la colección compartida, el catálogo común y borrar la propia cuenta) están acotadas y documentadas en sus migraciones.

## Estructura del proyecto

```txt
src/
├── app/
│   ├── login/              entrada, registro, recuperar contraseña y demo
│   ├── auth/               vuelta de los emails de confirmación y recuperación
│   ├── (app)/              todo lo que pide sesión, una carpeta por pantalla (almacen/ es el 3D)
│   ├── ver/[token]/        colección compartida de solo lectura
│   ├── foto/, documento/   sirven fotos y documentos privados comprobando la sesión
│   └── creditos/           autores y licencias de las fotos
├── components/
│   ├── item-wizard/        asistente para añadir y editar artículos
│   ├── shell/              barra lateral y barra superior
│   └── ui.tsx              piezas compartidas (botones, tarjetas, insignias)
└── lib/
    ├── catalog.ts          listas de opciones (escalas, épocas, rodajes…)
    ├── item-row.ts         valida el formulario y lo convierte en una fila
    ├── warehouse.ts        medidas y límites del almacén 3D
    ├── i18n/               idiomas: diccionarios y funciones para traducir
    ├── demo/               datos de la colección de ejemplo y su carga
    └── supabase/           clientes para navegador, servidor y proxy
supabase/migrations/        esquema, RLS, límites, catálogo y demo
public/demo/, public/login/ fotos de ejemplo y del mosaico de entrada
design/                     maquetas de diseño y el logo original
```

## Puesta en marcha local

1. Crea un proyecto gratuito en [supabase.com](https://supabase.com).
2. En el **SQL Editor**, ejecuta en orden los archivos de `supabase/migrations/`:
   - `20261125025818_init_coleccion.sql`: artículos, fotos e historial.
   - `20261125110913_composiciones_y_deseos.sql`: composiciones y lista de deseos.
   - `20261126120000_limites_en_la_base.sql`: límites del plan, de fotos y de textos.
   - `20261130120000_prestamos_documentos_compartir.sql`: préstamos, documentos, enlace para compartir, avisos y borrar la cuenta.
   - `20261130180000_catalogo_comun.sql`: catálogo común.
   - `20261130210000_revision_seguridad.sql`: el enlace compartido solo abre sus fotos y el catálogo no guarda nombres.
   - `20261201090000_demo_publica.sql`: límites de la demo y limpieza diaria.
   - `20261205120000_almacen_3d.sql`: almacén con estanterías, módulos y baldas, y la balda de cada artículo.
   - `20261209120000_papelera_cajas_horas.sql`: papelera de 30 días, cajas o sets y horas de uso.
3. En **Authentication → Sign In / Providers**, activa **Allow anonymous sign-ins** (lo necesita la demo).
4. En **Authentication → URL Configuration**, añade `http://localhost:3000/auth/**` a _Redirect URLs_.
5. Copia `.env.example` a `.env.local` y rellena la URL del proyecto y la clave _publishable_ (Project Settings → API Keys).
6. Arranca:

   ```bash
   npm install
   npm run dev
   ```

   y abre http://localhost:3000. Para probar la demo sin cerrar tu sesión, abre http://127.0.0.1:3000, que tiene sus propias cookies.

## Scripts

```bash
npm run dev       # servidor de desarrollo en http://localhost:3000
npm run build     # build de producción de Next.js
npm run check     # tipos, lint y formato (antes de cada commit)
npm run format    # formatea todo con Prettier
npm run preview   # build para Cloudflare y lo sirve en local igual que en producción
npm run deploy    # build y publicación en Cloudflare desde tu ordenador
```

## Producción

- Web: [`https://railodex.aleixaj.com`](https://railodex.aleixaj.com), en **Cloudflare Workers** con el adaptador OpenNext (`wrangler.jsonc`, `open-next.config.ts`).
- Cada push a `main` se compila y publica solo (Workers → Builds):
  - Build: `npx opennextjs-cloudflare build`
  - Deploy: `npx opennextjs-cloudflare deploy`
  - Ramas que no son producción: `npx opennextjs-cloudflare upload`
- **Variables de build** (quedan dentro del build): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` y, opcionalmente, `NEXT_PUBLIC_SITE_URL`.
- **Secretos del Worker** (Settings → Variables and Secrets): `GEMINI_API_KEY` y los del email.
- En Supabase, la _Site URL_ apunta al dominio público y `https://railodex.aleixaj.com/auth/**` está entre las _Redirect URLs_.

Extras opcionales, cada uno se activa con sus variables (ver `.env.example`):

- **IA:** `GEMINI_API_KEY` de [Google AI Studio](https://aistudio.google.com). Sin `GEMINI_MODEL` usa `gemini-3-flash-preview` y, si falla, `gemini-3.6-flash`. La búsqueda web no entra en el plan gratuito, así que responde con lo que el modelo ya sabe y puede equivocarse.
- **Avisos por email:** `RESEND_API_KEY` ([Resend](https://resend.com)), `REMINDERS_FROM`, `SUPABASE_SECRET_KEY` y `CRON_SECRET`. Cualquier programador de tareas puede llamar a `/api/avisos` con `Authorization: Bearer <CRON_SECRET>`.

## Límites conocidos

- Supabase devuelve como mucho 1.000 filas por consulta. La colección va por páginas y las exportaciones, estadísticas e Inicio piden las filas de mil en mil (`lib/fetch-all.ts`); el resto de pantallas aún lo leen de una vez.
- Lo que lleva más de 30 días en la papelera se borra al abrir Inicio o la Papelera, no con `pg_cron`: Supabase no deja borrar archivos del almacenamiento desde SQL. Si alguien no vuelve, sus artículos siguen en la papelera.
- Sin conexión se puede mirar, pero no guardar cambios.
- El catálogo común no tiene moderación: si la primera entrada de un modelo está mal, se queda hasta que alguien la corrija en la base de datos.
- El límite de 10 preguntas a la IA cada 10 minutos se guarda en la memoria del servidor, así que se reinicia con cada despliegue.
- Los avisos por email necesitan un _Cron Trigger_ de Cloudflare que todavía no está configurado.
- `src/proxy.ts` corre en Node.js, que OpenNext soporta como experimental en Workers.

## Hoja de ruta

- [x] Colección, ficha completa, fotos y asistente para añadir artículos.
- [x] Composiciones, deseos y preventas, mantenimiento, ubicaciones con QR y digital.
- [x] Estadísticas, importar y exportar, copia de seguridad e informe para el seguro.
- [x] Préstamos, documentos, enlace para compartir, avisos e instalación como app.
- [x] Catálogo común que aprende de los artículos guardados, con la IA como respaldo.
- [x] Revisión de seguridad: límites en la base de datos, fotos compartidas acotadas y borrado real de la cuenta.
- [x] Publicación en Cloudflare Workers con dominio propio.
- [x] Demo pública sin cuenta, aislada y con limpieza automática.
- [x] Cuatro idiomas: español, catalán, inglés y francés.
- [x] Almacén 3D con buscador de baldas.
- [x] Papelera, cajas o sets, CVs del decoder, horas de uso, buscador general, colección por páginas y modo sin conexión.
- [ ] Avisos por email en producción (Cron Trigger).
- [ ] Planes de pago.
- [ ] App móvil con Expo, sobre la misma base de datos.

## Créditos

- **Fotos:** trenes reales de [Wikimedia Commons](https://commons.wikimedia.org), con licencias libres (CC BY, CC BY-SA, CC0 y dominio público). Las de la pantalla de entrada son «imágenes destacadas» de Commons. El autor y la licencia de cada una están en la página [`/creditos`](https://railodex.aleixaj.com/creditos).
- **Tipografía:** Atkinson Hyperlegible Next y Mono (Braille Institute) y Bricolage Grotesque, vía Google Fonts; JetBrains Mono para los rótulos del almacén 3D.
- **Iconos:** [Lucide](https://lucide.dev) y un icono propio para el coche de viajeros.
- **Logo:** generado con Gemini a partir de un prompt propio y retocado para la app.

---

Proyecto de portfolio de [AleixAj](https://github.com/AleixAj).
