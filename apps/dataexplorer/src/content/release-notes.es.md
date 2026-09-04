# Notas de versión

---

## 1.5.x

### Resumen

La versión `1.5.x` añade **Flujos** (lienzo visual para pipelines de datos/peticiones con ejecución/depuración, plantillas, biblioteca, importación/exportación e IA de Flows); **zip** en Generar / **Repetir cada** para semillas padre–hijo rápidas; logos y retratos SVG locales; IA de Flows que **construye y optimiza** grafos; añade **acciones y tareas de IA** (Generar datos / Consultar dataclass con historial en el pie); añade **Relaciones** (lienzo orbital para enlaces N:1, centrar, desvincular, historial y duplicar con selección); añade **plan y ruta de consulta**, **Copiar como**, **Copiar sesión** en escritorio, **zoom de imagen**, alojamiento **Docker**, el **playground de plantillas** de entorno y mejoras de formularios de entidad (campos booleanos, campo de carga, vaciar antes de insertar); y pule los límites/vista previa de anonimización, los recuentos/recarga del catálogo, el estado en línea, el manejo de claves de relación, el teclado móvil, los filtros de registro de consola, los registros de flujo detallados (incluido contraer todo), los toasts compactos y la apertura de enlaces en escritorio.

### Funciones

#### Flujos

- **Espacio de trabajo de flujos** — Ábralo desde el control **Flujos** del pie, la paleta de comandos (**Flujos**) o la pantalla de bienvenida. Construya pipelines en un lienzo con anclas Inicio/Fin, una paleta de bloques, un esquema y un inspector.
- **Biblioteca** — Guarde flujos por base; busque, duplique, elimine, borrar todo; importar / exportar / copiar JSON.
- **Plantillas** — Parta del Tour de operadores, Evaluate y lógica, Consultar datos, HTTP · Ping `$info`, o Archivos de confianza.
- **Bloques de datos y red** — Listar (multi-dataclass), Crear, Generar, Actualizar, Purgar (consulta / conjunto de entidades / dataclass completa), Importar CSV, HTTP y Método (catálogo / singleton / dataclass / entidad).
- **Bloques de entrada** — Inyectar una carga (incluidos números `$faker`), ticks de Intervalo (`{ counter, timestamp }`) y Marca de tiempo — fuentes que disparan al iniciar (sin cable de entrada).
- **Código y lógica** — Asignar variables, Evaluar (TypeScript aislado `main()`), Si / Para / **Repetir cada** / Retraso, Registro, Cronología, Nota (Markdown, omitida en ejecución) y bloques de instrucción IA.
- **Operadores de flujo** — Map, Filter, Take, Merge, ForkJoin, Buffer, Debounce y operadores relacionados al estilo RxJS para componer pipelines. Las descripciones emergentes de la paleta y el lienzo enlazan a la documentación oficial de RxJS para operadores con nombre.
- **Ejecución y depuración** — Ejecutar, pausa/reanudar, detener, paso a paso; puntos de interrupción por bloque con activación/desactivación global; seguir el paso actual en el lienzo; registro de ejecución, watches y consola de evaluación en el punto de interrupción.
- **Registro de ejecución detallado** — Opción **Detallado** junto a dry run. Cada bloque registra pendiente y luego hecho (o error) con duración, entradas y salidas desplegables (el mismo árbol de objetos que la Consola). Duración y copiar quedan junto al texto. **Contraer todo** (barra de herramientas, menú overflow o menú contextual del registro) pliega las filas y árboles expandidos sin borrar el registro.
- **Bloques Nota** — Las notas Markdown son solo documentación: se omiten en ejecución y no se pueden desactivar ni recibir un punto de interrupción.
- **Ejecutar en el servidor** — Cuando la base expone `FlowRunner` y el flujo no tiene nodos solo de cliente; los flujos con carpetas de confianza siguen exigiendo escritorio o móvil.
- **IA de Flows** — Chat acoplado para **crear flujos rápidos** desde una instrucción y **refactorizar** el grafo (generate por lotes, zip de FK, repeatEach). Sugerencias que incluyen **Optimizar velocidad**. Configure un LLM en Ajustes.
- **Zip en Generar** — FK secuenciales: la fila `i` copia `entities[i]` de un generate anterior (ruta `from` como `nodes.addr.stdout.entities`, `attr` por defecto `ID`). El recuento sigue la lista padre. Prefiéralo a `$pick` cuando cada padre deba tener un número garantizado de hijos.
- **Repetir cada** — Bloque lógico que repite cada entidad de entrada N veces (literal o `{{$faker.number.int | between:10,50}}` por padre). Úselo con zip para «10–50 empleados por empresa» sin un bucle Para + Crear.
- **Faker por fila en Generar** — Las plantillas `$faker` / `$pick` siguen sin resolverse hasta crear cada entidad, así que nombres, direcciones y medios varían en el lote (createMany).
- **Logos y retratos SVG locales** — `{{$faker.company.logo}}` y `{{$faker.image.personPortrait}}` producen data URI SVG compactas (`female` / `male` opcionales). Sin petición CDN antes de `$upload`.
- **CSV y relaciones** — Importaciones CSV al estilo dataInit con columnas de relación `$rel_*`, oleadas ordenadas por dependencias y opción omitir-si-no-vacío.
- **Campos de IA alineados con el catálogo** — Reasigne claves de campos de IA a atributos reales del catálogo; rellene claves foráneas de entidades relacionadas desde `{{item.__KEY}}` al generar filas vinculadas.

#### Acciones y tareas de IA

- **Menú de acciones de IA** — En listas de dataclass, filas de la barra lateral y el grafo de estructura: **Generar datos**, **Consultar dataclass** y generar filtro/params (requiere LLM).
- **Tareas de IA** — Historial en el pie para ejecuciones en segundo plano; cancelar una o todas; diálogos de confirmación para pasos destructivos; inspección de actividad/traza.

#### Consultas y peticiones

- **Plan y ruta de consulta** — Active `$queryplan` / `$querypath` en el Query Builder, el Cliente HTTP y el Ejecutor de métodos; inspeccione acceso por índice vs secuencial, uniones, tiempos y JSON.
- **Copiar como** — Copie la petición actual o una entrada de red de la consola como código ejecutable (`HTTPRequest` 4D, cURL, JavaScript, Python y otros destinos).

#### Escritorio y alojamiento

- **Copiar sesión** — Inicie sesión en el navegador desde la pantalla de conexión; confirme para enviar las cookies de sesión a la app de escritorio (instale la clase descargable `CopySession`).
- **Docker** — Ejecute la imagen publicada o construya desde `DataExplorer.zip` con `BACKEND_URL` (véase Getting started).
- **Zoom de escritorio** — Menú Vista Acercar / Alejar / Tamaño real.

#### Entornos y plantillas

- **Playground de plantillas** — Conmutador de entorno → **Probar…** para evaluar plantillas, `$faker`, filtros y `$this` con ejemplos.
- **Filtros pipe** — Transformaciones adicionales, incluidas `capitalize`, `title`, variantes trim, `take_before` / `take_after`, `remove` / `replace`, padding y `default`.

#### Formularios de entidad y medios

- **Campos booleanos** — Casilla y edición bool-o-plantilla para atributos booleanos.
- **Campo de carga** — Campos imagen/blob con selección de archivo, arrastrar y soltar, plantillas de carpetas de confianza y limpieza del estado de carga.
- **Vaciar antes de insertar** — Opcionalmente elimine todas las entidades de la dataclass antes de crear por lotes (con confirmación).
- **Concurrencia de carga de medios** — Materialización de medios en paralelo y con caché para creación multi-entidad, anonimización y flujos.
- **Tratar la clave de relación 0 como vacía** — Opción de Ajustes para que las relaciones diferidas con clave `0` se muestren vacías en lugar de cargarse.

#### Relaciones

- **Lienzo Relaciones** — Explore los enlaces many-to-one de un registro en un grafo orbital (centro + anillo). Ábralo desde la paleta de comandos (**Relaciones**), el menú **⋯** de tarjetas o tabla, el visor de entidad o las celdas de entidad del terminal.
- **Seleccionar vs Centrar** — Haga clic en un registro vinculado para inspeccionarlo en el panel de detalles sin recentrar; **Centrar** expande su vecindario N:1 y recentra el lienzo.
- **Radios y desvincular** — Haga clic en un radio de relación para ver los detalles del enlace; **Desvincular** borra la clave foránea (con confirmación) sin eliminar el registro relacionado.
- **Historial y zoom** — Historial de selección atrás/adelante; acercar, alejar y ajustar (barra de herramientas, rueda del ratón o ⌘/Ctrl +/− / 0 con el lienzo enfocado).
- **Duplicar** — Confirmación antes de duplicar un registro en el lienzo; el toast de éxito ofrece **Seleccionar** para centrar el nuevo registro.
- **Acciones de fila** — Las acciones de lista y tarjeta de entidad pasan por un único menú **⋯** (Relaciones, copiar JSON, duplicar, eliminar).

#### Herramientas de selección y UX de medios

- **Límite y vista previa de anonimización** — Limite cuántas entidades anonimizar; vea límite vs conjunto de entidades vs totales de dataclass; vista previa más rica antes de ejecutar.
- **Zoom de imagen** — Abra las imágenes en una vista previa con zoom y desplazamiento (+ / − / 0, rueda, arrastrar).

#### Catálogo y conectividad

- **Recuentos de dataclass** — Cargue recuentos de entidades bajo demanda (automático si el catálogo es pequeño) para totales y gráficos de Inicio.
- **Recargar catálogo** — Vacíe la caché y recargue desde estados vacíos / de error.
- **Estado en línea** — Indicador sin conexión en el pie; la IA en la nube y las actualizaciones se pausan, mientras que REST en LAN y los LLM locales siguen disponibles.
- **Filtro de registro de consola** — Niveles de selección múltiple (log, info, warn, error, red) con un control triestado **Todos los registros**.
- **Retención de registros** — Límite de registros de flujos y límite de la consola: `0` conserva todas las entradas hasta que vacíe el registro.
- **Quitar entrada de consola** — Elimine líneas individuales del registro de consola o de red.
- **Restablecer selección** — Ejecutar una nueva consulta borra la selección múltiple anterior para que los resultados sigan sincronizados.
- **Toasts compactos** — Los toasts de éxito y error son más densos, con acciones en línea junto al título cuando hace falta.

### Documentación

- Páginas de la guía [Flujos](https://midrissi.github.io/4d-dataexplorer/guide/flows.html) (zip en Generar, Repetir cada, registro detallado, contraer todo, Notas, docs RxJS), [Consola](https://midrissi.github.io/4d-dataexplorer/guide/console.html) (filtro de nivel), [Carpetas de confianza](https://midrissi.github.io/4d-dataexplorer/guide/trusted-folders.html) (cuadrícula de iconos), [Acciones y tareas de IA](https://midrissi.github.io/4d-dataexplorer/guide/ai-actions.html), [Docker](https://midrissi.github.io/4d-dataexplorer/guide/getting-started.html#run-with-docker), plan de consulta (Query Builder / Cliente HTTP / Ejecutor de métodos), Copiar como, y Copiar sesión (escritorio macOS).

### Correcciones

- **Unicidad de Generar** — Generar ya no estampa un solo valor faker resuelto en todas las filas clonadas.
- **Retratos** — `$faker.image.personPortrait` ya no depende de una URL de imagen remota.
- **Teclado virtual móvil** — Los editores permanecen por encima del teclado en pantalla para que los campos sigan visibles al escribir.
- **Consola con muchas imágenes** — Las miniaturas de carpetas de confianza ya no inundan la consola; la vista de iconos permanece virtualizada para que las carpetas grandes no congelen la UI.
- **Solapamiento de la cuadrícula de iconos** — Las teselas mantienen una altura de miniatura fija, parten los nombres sin cortar la extensión y muestran el tipo como insignia atenuada bajo el nombre (no sobre la imagen).
- **Zoom de página de escritorio** — ⌘/Ctrl + inercia del trackpad ya no hace zoom al soltar el modificador; el zoom solo se aplica si el gesto empezó con ⌘ o Ctrl.
- **Enlaces externos de escritorio** — Los enlaces `https` / `http` / `mailto` (incluida la documentación RxJS de los operadores) se abren una sola vez en el navegador del sistema. Recompile la app de escritorio para que se apliquen los permisos de apertura.

## 1.4.x

### Resumen

La versión `1.4.x` añade **variables de entorno** (capas globales, perfil y base con `{{templates}}`, filtros pipe y dinámicas Faker); añade **carpetas de confianza** en escritorio y móvil (plantillas `{{$files.alias}}` para `$upload`); añade el **terminal ORDA** (modos REPL y Código con archivos snippet) en un dock inferior compartido con la Consola; añade **exportación REST** (colección v2.1 y OpenAPI 3.1 desde el catálogo, el Cliente HTTP y el Ejecutor de métodos); añade **herramientas de selección** (análisis `$distinct` / `$compute`, exportación/importación multi-formato y anonimización Faker con descarga, importar como nuevos o actualización in situ); añade **favoritos** para el Cliente HTTP y el Ejecutor de métodos; publica las apps **iOS y Android**; mejora el Ejecutor de métodos (params/cabeceras Advanced, `$method=entityset` por defecto, errores en el panel de resultado, estados vacíos y atajos mod-clic); mejora el registro de red de la consola (cuerpo en pending, abrir mientras pending, cancelar); y pule la UX móvil (Cliente HTTP y dock).

### Funciones

#### Variables de entorno

- **Editor de entornos** — Gestione los ámbitos **Globals**, **Perfil** y **Esta base** desde Herramientas, la paleta de comandos (**Entornos**) o el conmutador **Environment** del pie → **Gestionar…**.
- **Entornos activos** — Un entorno de perfil y uno de base activos a la vez; el conmutador del pie los selecciona y previsualiza la lista fusionada (los secretos permanecen enmascarados hasta revelarlos).
- **Plantillas** — Inserte `{{name}}` en el Cliente HTTP, el Ejecutor de métodos, el Query Builder, Crear entidad, snippets del terminal ORDA y otros campos con plantilla; se resuelven al enviar/ejecutar.
- **Filtros pipe** — Transformaciones estilo Liquid (`upper`, `lower`, `replace`, `unwrap`, `substring`, `hash:md5`, …) y opciones de generación (`female` / `male`, `min` / `max` / `between`, `after` / `before`).
- **Contexto `$this`** — Acceso al objeto de ejecución (`{{$this.firstName}}`, `{{$this.headers.Authorization}}`, `{{$this.methodName}}`, …) en formularios de entidad, Cliente HTTP, Ejecutor de métodos y Query Builder; resolución multipase entre campos hermanos.
- **Variables dinámicas** — Superficie Faker completa vía `{{$faker.module.method}}` (p. ej. `{{$faker.person.fullName}}`, `{{$faker.string.uuid}}`), más alias de reloj `{{$timestamp}}` / `{{$isoTimestamp}}`.
- **Plantillas helper** — `$pick` / `$sample` / `$unique` / `$repeat` / `$object` / `$vector` (y `$faker.helpers.*`) para listas, objetos JSON y arrays float tipo embedding; `count:n`, `count:min,max` o `count:>=n` / `count:<=n` para longitud dinámica; `$vector | dims:n` (opción `normalize`); la resolución profunda rehidrata hojas estructuradas exactas.
- **Listas con nombre** — Defina fuentes `$lists.nombre` fijas o respaldadas por dataclass en los ámbitos global, perfil o base; adminístrelas desde el conmutador **Listas** del pie y reutilícelas en plantillas `$pick`, `$sample` y `$unique`.
- **Chips y autocompletado** — Las variables conocidas se destacan como chips; sugerencias para claves de entorno, alias, helpers y rutas `$faker.*`; las claves sin resolver permanecen visibles como `{{…}}`.
- **Exportar / Importar** — Comparta entornos como JSON desde la barra del editor.
- **API del terminal** — Helpers `app.environment` y comandos `.env` / `.envs`.

#### Carpetas de confianza

- **Lista de permitidos** — En escritorio y móvil, añada carpetas locales (Home, Escritorio, Documentos o Descargas) con un alias. Los alias permanecen en este dispositivo y no forman parte de la exportación de perfil.
- **Plantillas $files** — `{{$files.photos}}` elige un archivo al azar, `{{$files.photos/cat.jpg}}` una ruta concreta, y `{{$files.photos/**/*.png}}` una coincidencia glob; opciones `| ext:` y `| recursive:false`.
- **Gestor de archivos** — Vista de lista o iconos, barra lateral y vista previa redimensionables, vista previa de imagen, y persistencia de la selección / carpetas expandidas.
- **Copiar plantillas** — Las acciones de vista previa copian los tokens `$files` con un tooltip de clic para copiar que pasa a Copiado.
- **Confirmar al quitar** — Quitar una carpeta de confianza pide confirmación; los archivos en disco no se eliminan.
- **Navegación por teclado** — Flechas, Inicio/Fin, Intro y Retroceso en el explorador; ↓ desde el filtro enfoca la lista.

#### Terminal ORDA

- **Dock inferior** — Consola y Terminal comparten un panel redimensionable con pestañas; el estado abierto y la pestaña activa se guardan por perfil.
- **REPL** — Ejecute expresiones `ds.*` con resaltado Monaco, autocompletado del catálogo (también dentro de `query("…")`) e historial ↑/↓.
- **Modo Código** — Edite snippets `.js` con nombre; Enter = nueva línea, Mayús+Enter (o Ejecutar) lanza el código; `⌘/Ctrl+Enter` siempre ejecuta.
- **Paquete de snippets** — Exportar/importar gzip (`.orda-snippets.gz`); `.load` / `.run` / `.rm` con completado de nombres.
- **Celdas de resultado** — Entidades y selecciones se abren en pestañas; binarios/imágenes con los visores existentes; el tráfico REST aparece en Consola → Red.
- **Comandos con punto** — `.help`, `.exit`, etc.; ayuda en render compacto.

#### Exportación REST

- **Pestaña Exportación REST** — Ábrala desde Herramientas o la paleta de comandos; un asistente en cuatro pasos (selección → categorías → variables → vista previa) genera una colección v2.1 o una spec OpenAPI 3.1 a partir del catálogo.
- **Catálogo de peticiones** — Auth, catalog, info, CRUD, entity sets, funciones dataclass / entity / entitySelection y singletons. Los métodos no expuestos y el login de directorio están desactivados por defecto.
- **Vista previa** — Expanda o contraiga carpetas (incluido expandir / contraer todo), active o no los emojis, Mayús+clic para aplicar o quitar un emoji por categoría, y opcionalmente adjunte la documentación oficial REST 4D a cada petición.
- **Cliente HTTP y Ejecutor de métodos** — Exporte también la petición actual o los favoritos como colección u OpenAPI.

#### Móvil

- **Apps iOS y Android** — Shells nativos con perfiles de conexión, HTTP sin CORS y layouts safe-area.
- **Dock táctil** — Consola/Terminal como overlay con objetivos más grandes; hoja de compartir / Descargas para exportaciones.
- **CI móvil** — GitHub Actions construye y publica artefactos móviles (incluida la firma Android).

#### Ejecutor de métodos

- **Params y cabeceras Advanced** — Params y Headers usan el mismo editor con pestañas subrayadas que el Cliente HTTP; el parámetro de consulta `$method=entityset` se rellena por defecto en nuevas ejecuciones (la UI es la fuente de verdad para `$method`).
- **Errores en el panel de resultado** — Errores de ejecución, red y cancelación aparecen en el panel de resultado (estado + cuerpo de error), como en el Cliente HTTP; los mensajes de validación permanecen bajo la configuración.
- **Estados vacíos** — Indicaciones claras de «seleccione un método» en los paneles de configuración y resultado hasta elegir un método; Ejecutar permanece deshabilitado (estilo outline) hasta entonces.
- **Atajos mod-clic** — `⌘/Ctrl+clic` abre una pestaña del Ejecutor de métodos en segundo plano; `⌘/Ctrl+Mayús+clic` abre la llamada en el Cliente HTTP (lista, favoritos, historial y selector de métodos).

#### Consola y medios

- **Vista previa de imagen de red** — Vista previa en línea de respuestas de imagen en el registro de red.
- **Peticiones en curso** — El cuerpo de la petición se publica en cuanto arranca la llamada; **Abrir en Cliente HTTP** está disponible mientras la entrada sigue pending.
- **Cancelar peticiones** — Aborte llamadas de red en curso desde la consola cuando esté admitido.
- **Compartir / guardar** — Comparta o descargue objetos binarios e imágenes por rutas nativas (corrige fallos de descarga WKWebView en iOS).

#### Favoritos y creación

- **Favoritos del Cliente HTTP** — Guarde, reabra y exporte favoritos (incluida la exportación collection / OpenAPI).
- **Favoritos del Ejecutor de métodos** — El mismo flujo de favoritos para llamadas a métodos.
- **Creación de entidades por lotes** — Cree varias entidades con campos con plantilla resueltos desde el mapa de entorno activo.

#### Herramientas de selección

- **Puntos de entrada** — Menú de herramientas de selección en listas de dataclass, menús contextuales de pestañas, resultados de selección del Ejecutor, conjuntos relacionados, filas de Home y paleta de comandos.
- **Analizar** — Valores distintos (`$distinct`) y tarjetas de cálculo (`$compute=$all`) para un atributo del conjunto de entidades actual.
- **Exportar / Importar** — Formatos extensibles (JSON, JSON REST, JSONL, CSV, TSV, SQL, XML, YAML, Markdown, HTML); la importación crea o actualiza registros en la dataclass abierta.
- **Anonimizar** — Asignación de campos con plantillas Faker (filtros `|`), valores fijos, conservar o vaciar; quitar campos del plan para omitirlos de los payloads; semilla opcional; vista previa al estilo del Cliente HTTP con modo auto-detectado.
- **Anonimización de imágenes** — Los atributos Image editables aceptan plantillas de imagen Faker como `{{$faker.image.personPortrait | female}}`; los retratos generados se descargan, cargan mediante `$upload?$rawPict=true` y se sustituyen por IDs de carga 4D antes de exportar o escribir.
- **Acciones de anonimización** — Descargar datos anonimizados, importar como registros nuevos, o sobrescribir los campos asignados del conjunto actual (confirmación; `__KEY` / `__STAMP` más solo campos modificados); el progreso cubre recuperación, generación Faker, cargas de imágenes paralelas y finalización, con cancelación mientras el trabajo sigue pendiente.

#### UX

- **Acerca de** — Diálogo de información desde el chrome móvil/escritorio.
- **Alturas de paneles** — La lista de entidades y paneles de petición recuerdan la altura; la altura de la consola se limita si el viewport es desconocido.
- **Cliente HTTP (móvil)** — Resumen de petición/respuesta adaptado a pantallas estrechas.
- **Cargas binarias HTTP** — Los selectores de cuerpo binario aceptan arrastrar y soltar en navegador y desktop, deducen el `Content-Type` del archivo seleccionado y sugieren endpoints `/rest/$upload?$rawPict=true` / `$binary=true`; los valores Content-Type completan tipos MIME comunes.
- **Notificaciones del Cliente HTTP** — Las respuestas que contienen `__WEBFORM.__NOTIFICATION` muestran la misma alerta tipada y el mismo sello de privilegio que los resultados del Ejecutor de métodos.
- **Decodificación de URL en consola** — Opción para decodificar URLs percent-encoded en el registro de red.
- **Conmutador de entorno** — Control del pie refinado para el perfil / base activos y el acceso a Gestionar.
- **Editores de petición compartidos** — El Cliente HTTP y el Ejecutor de métodos comparten el editor clave/valor Params/Headers para una edición Advanced coherente.
- **Gesto conservar solo** — Mayús+clic en una acción de papelera de asignaciones de campos, variables, listas con nombre, historial de peticiones, favoritos o filas clave/valor conserva ese elemento y elimina los demás tras confirmación.

### Documentación

- Páginas de la guía [Consola](https://midrissi.github.io/4d-dataexplorer/guide/console.html), [Terminal ORDA](https://midrissi.github.io/4d-dataexplorer/guide/terminal.html), [Exportación REST](https://midrissi.github.io/4d-dataexplorer/guide/rest-export.html), [Variables de entorno](https://midrissi.github.io/4d-dataexplorer/guide/environments.html), [Carpetas de confianza](https://midrissi.github.io/4d-dataexplorer/guide/trusted-folders.html), [Herramientas de selección](https://midrissi.github.io/4d-dataexplorer/guide/selection-tools.html) y [Apps móviles](https://midrissi.github.io/4d-dataexplorer/guide/mobile.html).
- La galería de inicio incluye el editor de entornos y capturas actualizadas (claro / oscuro).

### Correcciones

- **Descargas iOS** — Las exportaciones de snippets y ajustes usan la ruta nativa en lugar de `<a download>` (NSURLError -3000).
- **Restauración de pestaña** — Recargar con el Terminal abierto ya no fuerza la Consola.
- **Revelar entidad** — Abrir una entidad desde el terminal usa la clave primaria en lugar de `$filter` sobre `__KEY`.
- **Parámetros de consulta vacíos** — La exportación de colección desactiva por defecto `$filter` / `$orderby` / `$attributes` vacíos para que no se envíen hasta rellenarlos.
- **Respuestas OpenAPI** — Las specs exportadas listan los estados REST 4D conocidos (200, 401, 402, 404, 500).
- **Pestaña Docs de la colección** — La documentación de cada petición incluye el markdown oficial de 4D REST, no solo un resumen.
- **Filtros dinámicos** — Género y rangos numéricos / de fecha en `$faker.*` se resuelven con opciones Faker.
- **Alias Faker `userName`** — Las sugerencias y plantillas aceptan el nombre Faker v8 `internet.userName` como alias de `internet.username`.
- **Plantillas en docs** — La guía de entornos y la portada muestran ejemplos `{{…}}` sin romper el compilador Vue de VitePress.
- **Resultados obsoletos del Ejecutor** — Un fallo o cancelación ya no deja un éxito anterior bajo la configuración; los errores sustituyen la vista de resultado.
- **Cuerpo de red en pending** — Las entradas de consola ya no esperan a que termine la llamada para mostrar el cuerpo de petición saliente.

## 1.3.x

### Resumen

La versión `1.3.x` introduce Data Explorer Desktop (Tauri + React) con perfiles de conexión persistentes, integración nativa de ventana y actualizaciones automáticas en la app; añade un Ejecutor de métodos para seleccionar y ejecutar métodos ORDA expuestos con argumentos tipados y vistas de resultado especializadas; añade un Cliente HTTP para componer y reenviar solicitudes REST; añade un panel Consola redimensionable que registra mensajes de la aplicación y cada solicitud HTTP; mejora el manejo de conexiones multiplataforma con soporte HTTP fetch; amplía el tratamiento de datos binarios con carga diferida de BLOB; optimiza el renderizado del grafo de estructura para esquemas grandes; y refina la retroalimentación del asistente y la accesibilidad en superficies clave de navegación.

### Funcionalidades

#### Aplicación de escritorio

- **Data Explorer Desktop** - Nueva aplicación de escritorio construida con Tauri y React.
- **Conexiones guardadas** - Cree, edite y reutilice perfiles de conexión desde una pantalla de conexión dedicada en escritorio.
- **Ventana y tema** - Mejor comportamiento de inicio en escritorio con sincronización mejorada del estado de ventana y tema.
- **Actualizador automático** - Detección de actualizaciones y gestión del proceso en la app con notificaciones.
- **Pipeline de lanzamiento macOS** - El flujo de GitHub Actions ahora empaqueta y sube artefactos de escritorio para macOS.

#### Ejecutor de métodos

- **Pestaña Ejecutor de métodos** - Configure y ejecute métodos 4D expuestos desde una pestaña dedicada; ábrala desde la paleta de comandos, las vistas de clase de datos y entidad, o el asistente.
- **Llamadas según el alcance** - Llame métodos de datastore, clase de datos, entidad y selección de entidades con expresiones al estilo ORDA (`ds.method`, `ds.Table.method`, `ds.Table.entity(key).method`, `ds.Table.sel(key).method`).
- **Argumentos de ejecución** - Construya argumentos posicionales como valores personalizados, referencias de entidad o selecciones de entidades; reordene, duplique y valide antes de ejecutar.
- **Historial de ejecuciones** - Vuelva a abrir ejecuciones correctas recientes; ⌘/Ctrl+clic en las claves del historial para abrir la entidad o selección relacionada.
- **Vistas de resultado** - Inspeccione resultados JSON, o abra automáticamente vistas previas especializadas de entidad y selección de entidades.

#### Panel Consola

- **Consola acoplada** - Abra un panel inferior redimensionable desde la barra de estado o la paleta de comandos para inspeccionar registros mientras navega.
- **Registro de red** - Cada solicitud HTTP se registra con método, URL, estado, duración y tamaño de respuesta; expanda una entrada para inspeccionar cabeceras y cuerpos (secretos redactados).
- **Abrir en el Cliente HTTP** - Reproduzca una entrada de red capturada en el Cliente HTTP con método, URL, cabeceras y cuerpo saneados cuando estén disponibles.
- **Filtros y controles** - Filtre por nivel (todos, log, info, advertencia, error, red), contraiga todas las filas expandidas y limpie el búfer en memoria; los contadores de errores y advertencias aparecen en el botón Consola del pie de página.

#### Cliente HTTP

- **Pestaña Cliente HTTP** - Compose y envíe solicitudes HTTP desde Herramientas o la paleta de comandos hacia el servidor actual o un origen personalizado.
- **Editor de solicitud** - Autocompletado de método, servidor y ruta; Params, Headers, Body (ninguno / formulario / urlencoded / raw / binario) y Settings.
- **Inspector de respuesta** - Estado, tiempo, tamaño, cabeceras, cookies y cuerpo tras Enviar (⌘/Ctrl+Enter).
- **Opciones de escritorio** - Control de cookies de sesión, timeouts, límites de redirección y omisión TLS opcional en builds de escritorio.

#### Conectividad y carga de datos

- **Soporte HTTP fetch** - Los flujos de conexión se actualizaron para admitir llamadas HTTP basadas en fetch en distintos entornos.
- **Carga diferida de BLOB** - Se mejora la carga de objetos binarios con recuperación de BLOB bajo demanda en el visor de entidades.

#### Grafo de estructura e interfaz

- **Respuesta del grafo** - El renderizado del grafo de clases de datos ahora usa estimación de dimensiones de tarjeta y comparaciones optimizadas de resaltado de nodos.
- **Retroalimentación de actividad del asistente** - El chatbot ahora muestra estados de carga más claros y un indicador animado de destellos.
- **Mejoras de accesibilidad** - Barra lateral, barra de pestañas, paleta de comandos y vistas relacionadas recibieron mejoras de accesibilidad y refinamiento semántico de clases.

### Correcciones

- **Renderizado de objetos binarios** - Mejora de las rutas de manejo binario diferido en el visor de entidades.
- **Estabilidad en edición de conexiones** - Se estabilizaron los flujos de edición y actualización de conexiones en escritorio.
- **Diseño HTML de cobertura** - Se ajustó el padding en la salida HTML de cobertura generada para una visualización más limpia.

## 1.2.x

### Resumen

La versión `1.2.x` añade un gestor visual de campos para los atributos mostrados (incluidas rutas de relación anidadas), la carga bajo demanda de entidades relacionadas, un panel de metadatos agrupado, un visor de objetos binarios, asistencia del lenguaje ORDA en el generador de consultas, un asistente IA con herramientas configurables, un constructor de esquema JSON, editores de código basados en Monaco, gestión de conjuntos de entidades en el generador de consultas, el editor de metadatos del asistente, mutaciones de entidades en lote, autenticación por clave de acceso, mejoras en el grafo de estructura incluido el ajuste a la vista, estados de carga y error del visor de entidades y mejoras de interfaz en el asistente y el generador de consultas.

### Funcionalidades

#### Campos mostrados

- **Gestor de campos** — Elija y reordene los atributos mostrados en columnas de tabla y tarjetas desde un único panel; la selección se conserva por pestaña.
- **Atributos anidados** — Profundice en las relaciones para seleccionar atributos anidados (p. ej. `company.name`, y más profundo) tanto para la vista de tabla como de tarjetas.
- **Selección por vista** — Mantenga listas de atributos independientes para la vista de tabla y de tarjetas; arrastre para reordenar.
- **Guardar como predeterminado** — Guarde la selección actual como predeterminada para una clase de datos, o restablezca los valores predeterminados.

#### Visor de entidades

- **Relaciones diferidas** — Cargue entidades y conjuntos de entidades relacionados bajo demanda, en línea en las vistas de formulario y árbol.
- **Tabla compartida para relaciones** — Los conjuntos de entidades relacionados se muestran en la misma cuadrícula de datos que la vista de tabla.
- **Panel de metadatos** — Los atributos de sistema de 4D (`__KEY`, `__STAMP`, `__TIMESTAMP`, …) se agrupan en un panel de metadatos plegable.
- **Todos los atributos en el detalle** — La vista de detalle siempre muestra todos los atributos, incluso cuando el gestor de campos limita las columnas o campos en la lista.
- **Campos de tarjeta expandibles** — Las tarjetas muestran una vista previa de los primeros campos con un botón Mostrar más / Mostrar menos.
- **Visor de objetos binarios** — Previsualice objetos binarios privados de 4D (blobs e imágenes) directamente en el formulario y el visor de entidades.
- **Indicadores de carga** — Los datos de entidad muestran un estado de carga durante la obtención, incluidas las entidades y conjuntos de entidades relacionados.
- **Recuperación ante errores** — Cuando las entidades no se pueden cargar, un panel integrado permite reintentar, restablecer la consulta o cerrar la pestaña.
- **Imágenes diferidas** — Los atributos de imagen se cargan bajo demanda en las celdas de la tabla y el visor de entidades.
- **Tooltips de celda** — Pase el cursor sobre celdas truncadas de la tabla para ver el valor completo.
- **Ordenación de columnas** — Ordene las tablas de entidades por columna, incluidas las tablas de entidades relacionadas.

#### Editor de metadatos del asistente

- **Pestaña Editor de metadatos** — Documente clases de datos, atributos, métodos, singletons y métodos de catálogo para el asistente IA; abrir desde Herramientas, la paleta de comandos o la barra del asistente.
- **Generación de descripciones con IA** — Genere descripciones por campo o en lote para todas las entradas faltantes; generación opcional de esquema JSON para parámetros de método.
- **Indicadores de descripciones faltantes** — Resalte elementos sin documentación; filtre la barra lateral para mostrar solo entradas faltantes.
- **Editor JSON** — Edite el objeto de metadatos completo directamente; exporte el esquema como archivo JSON.

#### Asistente IA

- **Panel del asistente** — Panel de chat IA con herramientas para consultar datos, navegar entre pestañas, ejecutar comandos y controlar la interfaz.
- **Herramientas configurables** — Active o desactive espacios de nombres e herramientas individuales del asistente en Ajustes.
- **Modo pantalla completa** — Expanda el panel del asistente a pantalla completa; pulse Escape para salir.
- **Copiar traza** — Copie la traza de actividad del asistente al portapapeles desde el panel de actividad.
- **Diagramas Mermaid** — Renderizado y manejo de errores mejorados para gráficos Mermaid en las respuestas del asistente.

#### Operaciones de datos

- **Creación/actualización de entidades en lote** — Cree o actualice varias entidades en una llamada mediante la API y las herramientas datastore del asistente.

#### Constructor de esquema JSON

- **Pestaña Constructor de esquema** — Editor visual para construir esquemas JSON; abrir desde el menú Herramientas en el pie.
- **Editor de objetos** — Expandir o contraer objetos anidados y configurar atributos del esquema.

#### Editor de código

- **Editor Monaco** — Editores de código y JSON con autocompletado de esquema en toda la aplicación.
- **Preferencias del editor** — Configure tamaño de fuente, ajuste de línea y barra de herramientas en Ajustes; se aplica a formularios de entidades, el constructor de esquema y otros editores.

#### Consultas y conjuntos de entidades

- **Asistencia del lenguaje ORDA** — Autocompletado, información al pasar el cursor y ayuda de firmas para expresiones de consulta ORDA, con resolución de tipos basada en el catálogo.
- **Operaciones con conjuntos de entidades** — Combine conjuntos de entidades (`AND` / `OR` / `EXCEPT` / `INTERSECT`) y libere conjuntos de entidades mediante la API y las herramientas del asistente.
- **Vinculación de conjuntos** — Vincule pestañas de clases de datos a ID de conjuntos de entidades del servidor existentes; cargue, copie y edite ID en el generador de consultas.
- **Caché de conjuntos** — Los conjuntos de entidades del servidor se almacenan en caché y se liberan al cerrar pestañas.
- **Parámetros de filtro** — Defina parámetros de filtro tipados para expresiones de filtro parametrizadas en el generador de consultas.

#### Perfiles y apariencia

- **Cambio rápido de perfil** — Cambie de perfil desde el pie sin abrir Ajustes; el icono y color del perfil se muestran en la barra de estado.
- **Apariencia por perfil** — Personalice cada perfil con un icono y un color.
- **Tema Qodly** — Nuevo tema Qodly en modos claro y oscuro (tipografía Roboto, acento violeta).

#### Grafo de estructura

- **Firmas de métodos** — Firmas de métodos resaltadas en el grafo de estructura.
- **Indicadores de atributos** — Atributos expuestos y conexiones de relación resaltados visualmente en los nodos de clases de datos.
- **Navegación estable** — Los clics repetidos en una clase de datos ya no vacían el grafo; la ventana gráfica se valida y la selección de nodos se conserva.
- **Ajustar a la vista** — Recentre y haga zoom en el grafo de estructura para mostrar todos los nodos visibles.

#### Autenticación e internacionalización

- **Inicio de sesión con clave de acceso** — Inicie sesión con una clave de acceso REST cuando el servidor requiera autenticación.
- **Internacionalización** — Traducciones ampliadas en la interfaz del asistente, el generador de consultas y otros componentes.

### Correcciones

- **Estado de pestañas** — El estado por pestaña se mantiene coherente al cambiar de pestaña (sincronización de la pestaña activa); el ID de la pestaña activa se valida antes de cerrar pestañas o establecer ID de conjuntos de entidades.
- **Atajos de perfil** — Los atajos se fusionan con los valores predeterminados al cargar perfiles, evitando que una lista vacía borre los atajos configurados.
- **Ventana del grafo de estructura** — El desplazamiento/zoom programático ya no corrompe el estado guardado de la ventana.
- **Edición en vista de lista** — Edición en tabla desactivada en vista de lista para evitar cambios accidentales.
- **Orden de activación de pestañas** — Cerrar una pestaña ahora activa la pestaña usada más recientemente en lugar de la adyacente.

---

## 1.1.x

### Resumen

La versión `1.1.x` ofrece un 4D REST Explorer refinado para explorar clases de datos y entidades, con gestión de perfiles, barra de búsqueda global, modos rápidos de la paleta de comandos, mejoras en atajos de teclado, selección de idioma y un conjunto de capacidades centradas en la visualización y edición de datos.

### Funcionalidades

#### Inicio y navegación

- **Pantalla de bienvenida** — Resumen de tu base de datos: estadísticas, número de entidades y gráficos (`bar` y `pie`)
- **Barra de búsqueda global** — Barra de búsqueda en la cabecera; haz clic o enfoca para abrir la paleta de comandos.
- **Paleta de comandos** — Abrir entidades por ID, abrir una clase de datos o buscar clases desde un solo lugar
- **Comandos recientes** — Los comandos usados recientemente aparecen arriba en la paleta con un icono de reloj; el historial se guarda por perfil.
- **Modos rápidos** — Desde la búsqueda de la paleta, escribe `:` para ir a una entidad por índice, `>` para elegir una clase (vista estructura), `/` para abrir los datos de una clase, o `@` para cambiar de pestaña.
- **Atajos de teclado** — Atajos personalizados para acciones habituales (`paleta de comandos`, `ajustes`, `tema`, `estructura`, etc.)
- **Interfaz con pestañas** — Fijar pestañas, cerrar otras o reordenar arrastrando
- **Pestaña Notas de versión** — Abrir las notas de versión desde la barra de estado (pie); el contenido se muestra en una pestaña dedicada
- **Idioma** — Elegir el idioma de la app (inglés, francés, español) desde la barra de estado (pie); las notas de versión y la interfaz siguen el idioma seleccionado.

#### Clase de datos y entidades

- **Navegador de clases** — Trabajar con varias clases de datos en pestañas y cambiar entre disposición en tarjetas y tabla
- **Constructor de consultas** — Filtro, ordenación, selección de campos y límite; panel de consulta colapsable
- **Lista de entidades** — Lista paginada en un panel redimensionable con badges del número de entidades
- **Visor de entidad** — Inspeccionar el `JSON` de la entidad y crear, editar o eliminar entidades (salvo si el modo solo lectura está activado)
- **Ir a entidad** — Abrir una entidad por ID desde la paleta de comandos

#### Estructura y visualización

- **Grafo de estructura** — Diagrama de clases de datos y sus enlaces; resaltar una clase desde el menú contextual de la pestaña
- **Aspecto de clases** — Colores e iconos por clase en Ajustes

#### Perfiles y ajustes

- **Gestión de perfiles** — Crear, renombrar, duplicar y eliminar perfiles en Ajustes. Cada perfil tiene su propio tema, atajos, ancho de la barra lateral y otras preferencias.
- **Importar / exportar** — Exportar todos los ajustes o perfiles seleccionados a un archivo JSON, e importar ajustes o perfiles desde un archivo (con la opción de elegir qué perfiles importar).

#### Ajustes y apariencia

- **Apariencia** — Varios temas de color (`Slate`, `Tangerine`, `Violet Bloom`, `Graphite`, `Aurora`, etc.)
- **Modo claro / oscuro** — Seguir el sistema o cambiar manualmente
- **Vistas por defecto** — Elegir disposición por defecto (`tarjetas` o `tabla`) y tamaño de página para nuevas pestañas de clase
- **Atajos de teclado** — Activar o desactivar atajos y ver la lista completa en Ajustes
- **Aspecto de clases** — Definir colores e iconos para cada clase en la barra lateral y las pestañas

#### Atajos de teclado

- **Modal de atajos** — La sección «Vista» se muestra ahora en dos columnas para un diseño más compacto.
- **Grabar como acorde** — La opción «Grabar como acorde (secuencia de dos teclas)» está ahora en el modal de grabación de atajo, para poder elegir el modo acorde al grabar un atajo.
- **Visualización de atajos** — Los botones de atajo en Ajustes usan un estilo más ligero, solo con borde (sin fondo) para las teclas.

#### Seguridad y modos

- **Modo solo lectura** — Interruptor en la cabecera para desactivar crear/editar/eliminar y navegar con seguridad
- **Modo edición** — Crear, actualizar y eliminar entidades cuando está activado

### Técnico

- **API REST 4D** — Comunicación con tu servidor 4D por REST y soporte de parámetros de consulta estándar
- **Estado persistente** — Pestañas, ancho de la barra lateral y ajustes almacenados por base (`BASEID`)
