# QA permanente — Comunidad Frontend

> **Issue canónico:** [#46 — QA permanente: matriz de regresión por vista + rondas de verificación](https://github.com/JhonayoDev/comunidad-frontend/issues/46)
> **Este documento es la versión versionada de la matriz.** El issue es el índice vivo y el registro de rondas (un comentario por ronda).
> **No se cierra.** Las features y épicas se cierran cuando su bloque de QA pasa; este issue queda abierto para la siguiente entrega.

---

## 0. Cómo se usa

1. **Cada entrega abre una ronda** (`R1`, `R2`, …) en la sección 2 con los flujos específicos de esa entrega.
2. La **matriz de la sección 3** es la red de seguridad: todas las vistas, con lo mínimo que hay que mirar. Las vistas marcadas **●** fueron tocadas directa o indirectamente por la entrega en curso y por eso su revisión es obligatoria en la ronda.
3. **Una ronda se registra como comentario en el issue** con: fecha, commit/PR, qué se revisó, resultado (✅ / ❌ + issue de bug), y qué quedó pendiente.
4. **Cada hallazgo se convierte en un issue `bug`** (nunca se arregla dentro de la ronda). Al cerrar la ronda se actualiza la columna **Última** de la matriz con el número de ronda.
5. Si una vista cambia de comportamiento esperado, se actualiza **este doc en el mismo PR** que el cambio.

### Estados

| Símbolo | Significado |
|---|---|
| ✅ | Verificado en la ronda indicada |
| ⚠️ | Verificado con observaciones (ver issue de bug) |
| ⬜ | Pendiente |
| — | No aplica para el perfil / no implementado |

### Issues relacionados

- **#37 — QA visual: desviaciones del estándar de botones.** Se ejecuta en la ronda que toque UI; no se duplica aquí.
- **#19 — P4 follow-up: reenvío de notificación de encomienda/carta.** Cubierto por la fila `ADM-11`.

---

## 1. Entorno y cuentas necesarias

Un solo condominio de prueba con: ≥ 2 unidades (una con propietario + arrendatario + adicional), 1 estacionamiento, 1 bodega, 1 sector, 1 piso, planilla importada, 1 solicitud abierta, 1 caso, 1 encomienda pendiente y 1 visita activa.

| ID | Cuenta | Rol global | Rol/cargo en condominio | Para verificar |
|---|---|---|---|---|
| `U-SUPER` | super admin | `SUPER_ADMIN` | — | Panel SaaS completo |
| `U-SOPORTE` | soporte | `SOPORTE` | — | Auditoría y plantillas (sin gestión de condominios) |
| `U-ADM-EXT` | administrador externo | `ADMINISTRADOR` | — | Portal administración sin unidad |
| `U-ADM-INT` | administrador interno | `RESIDENTE` | cargo `ADMINISTRADOR` + unidad | Contexto residente ↔ administrador |
| `U-PRES` | presidente | `RESIDENTE` | cargo `PRESIDENTE` + unidad | Comité + finanzas (ver/crear) |
| `U-TES` | tesorero | `RESIDENTE` | cargo `TESORERO` + unidad | Finanzas + pagos |
| `U-SEC` | secretario | `RESIDENTE` | cargo `SECRETARIO` + unidad | Personas, miembros, casos |
| `U-DEL` | delegado | `RESIDENTE` | cargo `DELEGADO` + unidad | Bitácora, dashboard |
| `U-RES` | residente sin cargo | `RESIDENTE` | — | Portal residente puro |
| `U-GUA` | guardia | `GUARDIA` | — | Portería, visitas, encomiendas |
| `U-TRA` | trabajador | `TRABAJADOR` | cargo `JARDINERO` o `MANTENCION` | Portal staff sin `UNIDAD_VER` |
| `U-PRO` | proveedor | `PROVEEDOR` | — | Portal proveedor (solo perfil) |
| `U-NUEVO` | sin contraseña | — | cargo asignado | `setup-password` desde email |

**Datos mínimos para contextos:** una persona con **dos** contextos a la vez (p. ej. `U-ADM-INT`: residente + administrador) y otra con **tres** si es posible (residente + secretario + trabajador).

**Entorno:** backend remoto (`apicomunidad.ideaspace.dpdns.org`). Ojo con el **cold start**: la instancia axios tiene `timeout: 10000`; un primer request tras inactividad puede fallar (ver P-end en `ACCIONES_PENDIENTES.md`). Reintentar antes de reportar.

---

## 2. Rondas abiertas

> Cada ronda en curso mantiene su checklist aquí. Al cerrarla se marca el resultado y se agrega la fila en la sección 6.

### R8 — Arriendos: bloquear bien sin dueño y enlazar a Bienes (issue #52)

> Alcance: ajustes acotados a `/arriendos`. Un bien sin dueño no se arrienda: primero se declara en Configuración → Bienes. Los tratos legacy sin dueño quedan separados como **datos pendientes**, no como contratos.
> Caso guía: *Vista Horizonte* (48 usos sin dueño heredados y 95 bienes sin propietario; `E-1` con dueño como trato válido).

- [ ] El aviso de "sin propietario" en `/arriendos` enlaza a **Bienes** (no a la planilla) con `?pendientes=1`; Bienes abre con "Solo pendientes de dueño" activo y el chip correspondiente.
- [ ] Un bien sin dueño **no se puede arrendar**: si se entra con `?nuevo=1&...&bien=<sin dueño>`, el diálogo muestra el mensaje bloqueante con "Ir a Bienes", el botón "Registrar arriendo" queda deshabilitado y el composable rechaza la llamada sin tocar el backend.
- [ ] **Prefill desde Bienes**: "Registrar arriendo" de un bien con dueño abre `/arriendos?nuevo=1&duena=<unidadId>&tipo=<tipo>&bien=<id>` con casa dueña y bien preseleccionados.
- [ ] Los **tratos válidos siguen funcionando** (caso `E-1`): se registran, se terminan/cancelan con confirmación y el historial conserva los cerrados.
- [ ] Los arriendos legacy sin dueño aparecen en la sección **"Datos pendientes"** (separada de la tabla de contratos), con la casa que los usa, la vigencia y la acción **"Declarar dueño"** → Bienes con el bien buscado. No suman en "Tratos vigentes/Programados".
- [ ] Desde **UnidadDetalle**, "Arrendar" solo aparece en bienes con `propietario`; un bien en uso sin dueño muestra **"Declarar dueño"** → Bienes (`?pendientes=1&q=<bien>`).
- [ ] Los `EV-*` de visitas no aparecen como pendientes ni como arrendables.
- [ ] Sin `UNIDAD_EDITAR` la vista es solo lectura: se ven contratos, pendientes e historial, pero no "Registrar arriendo", "Terminar/Cancelar" ni "Declarar dueño".
- [ ] Tras declarar el dueño en Bienes y volver a Arriendos, el bien deja de figurar como pendiente y queda disponible para arrendar (la vista recarga al entrar).
- [ ] PWA: el aviso, la sección de pendientes, los botones y la tabla no se desbordan en 375 px.
### R7 — Configuración → Bienes (issue #54)

> Alcance: nueva vista `/bienes`. Es la vista de **configuración** posterior a la carga: completa y corrige la propiedad de estacionamientos y bodegas (sin vínculos, solo en uso, con dueño, del condominio). **No registra arriendos** (vive en `/arriendos`).
> Caso guía: *Vista Horizonte* (48 bienes en uso sin dueño y 47 sin asignar; `EV-*` de visitas y bodega `oficina` del condominio).

- [ ] El menú muestra **Bienes** para ADMINISTRADOR y cargos PRESIDENTE/SECRETARIO/ADMINISTRADOR; la ruta responde y un perfil sin `UNIDAD_VER` no ve la lista (mensaje de permiso).
- [ ] La cabecera resume los **cuatro estados** con conteos reales (sin asignar, uso sin dueño, con dueño y del condominio) y, dentro de "Con dueño", cuántos están arrendados hoy.
- [ ] Los `EV-*` aparecen como del condominio o pendientes, **nunca** como arrendables; la bodega `oficina` (unidad `CONDOMINIO`) figura como del condominio y en solo lectura.
- [ ] **Asignar casa dueña** a un bien sin vínculos crea `POST /{bien}/vinculos` tipo `PROPIETARIO`; el selector incluye casas, departamentos y la unidad del condominio, y no permite guardar sin casa.
- [ ] **Convertir en propiedad** un "uso sin dueño": el diálogo propone la casa que lo usa; al confirmar se desactivan sus `ARRENDATARIO` (incluidos los futuros) y se declara `PROPIETARIO` desde el inicio del uso. El aviso recuerda que si era un arriendo real se registra en Arriendos.
- [ ] **Traspasar** un bien con dueño pide la casa nueva y explica que el dueño anterior se cierra el día anterior; el historial conserva ambos.
- [ ] **Marcar del condominio** pide confirmación y usa la unidad `CONDOMINIO`; si el condominio no la tiene, muestra un error claro sin romper la vista.
- [ ] **Acciones masivas**: seleccionar varios bienes (checkbox por fila y "todos los de esta página") habilita "Convertir en propiedad (N)" y "Asignar a una casa (N)" solo con los que aplican; un fallo por bien se reporta con su nombre sin abortar el resto.
- [ ] **Historial** por bien reutiliza el timeline de Arriendos (dueños y arriendos cerrados) con Reintentar si falla.
- [ ] **Registrar arriendo** en un bien con dueño navega a `/arriendos` con casa dueña, tipo y bien precargados; los bienes sin dueño no ofrecen la acción.
- [ ] Búsqueda por bien, casa dueña o casa que lo usa (sin acentos, multi-token) y filtros Estado/Bien/Casa con chips removibles; el estado vive en la URL (`?estado=&tipo=&casa=&q=&page=`).
- [ ] Paginación de 25; tabla `.planilla` en desktop y cards en mobile con la misma información; estados vacíos accionables ("Ir a la planilla").
- [ ] Un perfil sin `UNIDAD_EDITAR` (p. ej. PRESIDENTE/SECRETARIO) ve la lista y el historial, lee el aviso de solo lectura y no ve asignar/convertir/traspasar/masivo/condominio.
- [ ] Si falla un listado auxiliar (`403` en bodegas), las unidades y el otro tipo siguen visibles con aviso; el diálogo de dueño y el de historial cierran con Esc/X/máscara sin el error `initDrag` (`:draggable="false"`).
- [ ] **Dashboard admin**: si hay bienes pendientes aparece la tarjeta "Bienes pendientes: N" con acceso a `/bienes`; si el conteo falla (403/404) la tarjeta no aparece y el dashboard sigue cargando.
- [ ] PWA: resumen, búsqueda, chips, cards y barra de acciones masivas no se desbordan en 375 px.

### R6 — Propiedad de bienes en la planilla (issue #53)

> Alcance: la planilla/wizard declara **propiedad** de estacionamientos y bodegas: la celda de un bien significa "esta casa es dueña", sin importar el rol de la persona de la fila (propietario, arrendatario o adicional). Los **arriendos entre casas** se registran en `/arriendos`, no en la planilla. Un bien declarado en dos casas (o en una casa distinta de la dueña ya registrada, incluidos los `EV-*` del condominio) es un conflicto que se confirma antes de validar/guardar.
> Caso guía: *Vista Horizonte* con la casa 2 dueña de `E-5`, las 48 filas `ARRENDATARIO` que antes dejaban bienes sin dueño y los `EV-*` de visitas.

- [ ] Una fila con vínculo `ARRENDATARIO` o `RESIDENTE_ADICIONAL` que declara `E-5`/`B-12` crea el bien como **`PROPIETARIO`** de esa casa (antes quedaba `ARRENDATARIO` o sin vínculo).
- [ ] El panel "Propiedad de estacionamientos y bodegas" resume por casa, los bienes **sin dueño**, los **del condominio** (`EV-*`, `oficina`) y enlaza a **Arriendos** para los tratos entre casas.
- [ ] El mismo bien declarado en dos casas abre el diálogo "Bienes declarados en más de una casa": se elige la casa dueña (o "Dejar sin dueño") y las demás declaraciones se quitan del borrador; sin confirmar, "Validar" y "Guardar" no envían el lote.
- [ ] Si el bien ya pertenece a otra casa registrada, el diálogo solo permite quitar la declaración nueva y remite a **Configuración → Bienes** para el traspaso; un bien del condominio (`EV-*`) no se puede asignar a una casa.
- [ ] Las filas ya registradas (`esNuevo === false`) nunca se modifican desde el wizard: un cambio de dueño se hace en **Configuración → Bienes**.
- [ ] Los vínculos `ARRENDATARIO` reconstruidos desde el backend (arriendos existentes) se muestran con Tag **"Arrendado"** y no cuentan como propiedad de la casa.
- [ ] El `409` del backend ("Hay bienes declarados en más de una unidad; elige una casa dueña por bien.") se explica con ese mismo diálogo; no aparece un error crudo.

### R5 — Arriendos entre casas (estacionamientos y bodegas)

> Alcance: nueva vista `/arriendos`. La casa/departamento es el sujeto; el arriendo de un estacionamiento o bodega es un trato privado entre propietarios que el condominio solo registra. Solo administración (ADMINISTRADOR y cargos PRESIDENTE/SECRETARIO/ADMINISTRADOR) registra y termina tratos; el resto consulta.
> Caso guía: *Vista Horizonte* con la casa 2 dueña de `E-5` y `B-12`, la casa 1 arrendataria y los `EV-` de visitas.

- [ ] El menú muestra **Arriendos** para ADMINISTRADOR y cargos PRESIDENTE/SECRETARIO/ADMINISTRADOR; la ruta responde y un cargo sin `UNIDAD_VER` no la ve.
- [ ] La cabecera resume **tratos vigentes, programados, bienes arrendables (est · bod) y bienes sin propietario**; los `EV-*` no cuentan como bienes ni aparecen en "sin propietario".
- [ ] Si hay bienes sin propietario, el aviso explica que se asignan en la planilla de Configuración y enlaza a `SetupPlanilla`.
- [ ] **Registrar arriendo**: casa dueña (solo casas con estacionamientos/bodegas propios; sin `EV-*`) → bien de esa casa → casa arrendataria (casas/departamentos, sin la dueña) → vigencia. Se puede elegir duración (30/60/90/180/365 días, término inclusivo), fecha exacta o "sin fecha de término"; el resumen muestra "Desde … hasta … · N días".
- [ ] Un bien arrendado o con trato programado lo indica en el diálogo y propone partir al día siguiente del término (o de hoy si está libre).
- [ ] El solape con otro trato del mismo bien se bloquea inline (mismo rango inclusivo que el backend) y el error `409` del backend se muestra dentro del diálogo sin cerrarlo.
- [ ] La lista muestra una fila por trato (bien + tipo, casa dueña, casa arrendataria, vigencia y días, estado Vigente/Programado) en tabla `.planilla` desktop y cards mobile.
- [ ] **Terminar** (vigente) y **Cancelar** (programado) piden confirmación; al aceptar el trato desaparece de la lista y queda en el historial; un fallo muestra el mensaje sin sacar la fila.
- [ ] **Historial** por bien lista dueños y arriendos (incluidos los cerrados) del más reciente al más antiguo, con estado y vigencia; tiene Reintentar si falla.
- [ ] Búsqueda por bien, casa dueña o arrendataria (sin acentos, multi-token) y filtros Estado/Bien/Casa dueña con chips removibles; el estado vive en la URL (`?q=&estado=&tipo=&duena=&page=`).
- [ ] Desde **Unidades**: el botón "Arriendos" abre la vista (filtrada por la casa si se entra desde su detalle) y el botón de arriendo por bien propio abre el diálogo con casa, tipo y bien prellenados.
- [ ] El detalle de la casa muestra la vigencia de cada bien ("Arrendado hasta …", "Arriendo programado desde …", "Propiedad hasta …") y la nota de que la propiedad se asigna en la planilla.
- [ ] Un perfil sin `UNIDAD_EDITAR` (p. ej. PRESIDENTE/SECRETARIO) ve la lista y el historial, pero no los botones de registrar/terminar, y lee el aviso de solo lectura.

### R4 — Unidades como consulta operativa

> Alcance: `/unidades` deja de ser CRUD. Crear/editar/eliminar unidades vive en `SetupUnidades`; aquí se busca una casa, se expande y se opera sobre sus personas y vehículos. Cabecera solo con datos reales (sin capacidad del plan ni "libres"). La unidad `CONDOMINIO` es un panel fijo de solo lectura.
> Caso guía: *Vista Horizonte* con **204 unidades**, **300 estacionamientos** (287 residentes + 13 `EV-`), **1 bodega** (`oficina`), **3 áreas comunes**, 263 vehículos y 478 vínculos.

- [ ] La cabecera muestra **204 unidades · 300 estacionamientos (287 residentes · 13 visitas) · 1 bodega · 3 áreas comunes**; no aparece la capacidad del plan ni conteos de "libres".
- [ ] No hay botones para crear, editar ni desactivar unidades; "Configurar unidades" navega a `setup/unidades`.
- [ ] El panel `CONDOMINIO` aparece fijo, en solo lectura, con los 13 `EV-`, la bodega `oficina` y las 3 áreas comunes, **sin peticiones adicionales** (sale de los índices globales).
- [ ] Al entrar se hacen **5 peticiones en paralelo** (unidades, estacionamientos, bodegas, áreas comunes, vehículos); ninguna por casa.
- [ ] Expandir una casa hace **una** petición (`/unidades/{id}/vinculos`); abrir/cerrar la misma casa de nuevo no repite la petición.
- [ ] La columna **Personas** expande la casa igual que el chevron de **Detalle** (misma petición cacheada), con `aria-expanded`/`aria-controls` (solo al estar expandida), cursor de mano y hover; sin datos cargados invita con "Ver personas", en carga muestra "Cargando…" con spinner y al expandir muestra el conteo y la persona principal (o "Sin personas"), sin quedar como un texto/botón muerto. Si la petición falla muestra "No se pudo cargar" y **reintenta** al pulsar (o con el botón "Reintentar" del detalle), sin dejar la casa cacheadas como "sin personas".
- [ ] La casa expandida muestra propietario, arrendatario y adicionales con Tags (Vive aquí / Responsable), sus vehículos y sus estacionamientos/bodegas/áreas comunes; estos últimos salen del índice sin request extra.
- [ ] Búsqueda: `100` muestra primero la unidad 100 y luego 1000; `20` encuentra 200; sector con tilde (`nunoa`) encuentra `Ñuñoa`; `Esc` limpia.
- [ ] Filtros Tipo/Sector/Piso en fila desplegable con chips removibles y "Limpiar filtros" (no toca la búsqueda).
- [ ] Estado en URL (`?q=&tipo=&sector=&piso=&page=`): recargar restaura búsqueda, filtros y página; otros params se preservan.
- [ ] Paginación de 25 con `Paginator`; en mobile se ve la lista de cards y en desktop la tabla `.planilla`, ambas con la misma información.
- [ ] **Editar persona**: solo nombre y teléfono (email/RUT se gestionan en Personas); al guardar se actualiza el nombre en la fila sin recargar todo.
- [ ] **Quitar persona**: el diálogo ofrece "solo de esta casa" (`PATCH /vinculos/{id}/desactivar`) y "del condominio" (`PATCH /personas/{id}/desactivar` con motivo opcional); cada alcance deja el mensaje correcto.
- [ ] **Quitar vehículo** pide confirmación y desaparece de la casa (`PATCH /vehiculos/{id}/desactivar`).
- [ ] **Agregar vehículo**: mover uno existente de otra casa (`PUT /vehiculos/{id}` con `unidadId`) y crear uno nuevo (`POST`); una patente ya activa en el condominio da `409` visible en el diálogo.
- [ ] Permisos: `ADMINISTRADOR` ve editar/quitar/mover; `PRESIDENTE`/`SECRETARIO` (solo `VEHICULO_VER` y sin `VINCULO_ELIMINAR`/`PERSONA_ELIMINAR`) ven la consulta sin esas acciones.
- [ ] Si un listado auxiliar falla (p. ej. `403` en vehículos), las casas siguen visibles con un aviso y sin `403` en cascada.
- [ ] Los 3 diálogos nuevos (`Editar persona`, `Quitar persona`, `Agregar vehículo`) cierran con Esc/X/máscara sin el error `initDrag` (`:draggable="false"`).
- [ ] PWA: la barra de búsqueda, los chips, las cards y el detalle no se desbordan en 375 px.

### R3 — Contexto del cargo guardia/conserje (issue #50)

> Alcance: un usuario **sin participación residencial** cuyo cargo es `GUARDIA` o `CONSERJE` debe entrar al portal de guardia (píldora "Guardia" si tiene más de un contexto, `GuardiaDashboard`, menú y bottom nav de guardia) en vez de caer en "Residente". `JARDINERO`/`MANTENCION` conservan el portal "Trabajador" y el comité el suyo.
> Caso guía: `Jorge Andrés Silva Núñez` (cargo `GUARDIA` en *Condominio Los Robles*, sin vínculo de unidad) y un `CONSERJE` equivalente.

- [ ] Login del cargo `GUARDIA` sin unidad → aterriza en `/guardia` (`GuardiaDashboard`), no en `Inicio`.
- [ ] Header: no aparece la píldora "Residente"; con un solo contexto no hay píldoras y el menú es el de guardia (Inicio, Portón, Encomiendas, Bitácora, Autoriz., Solic., Checklist).
- [ ] Cargo `CONSERJE` → mismo portal y mismas rutas que `GUARDIA` (sin 403).
- [ ] URL directa a `/mi-unidad`, `/mis-deudas` o `/inicio` con contexto guardia → redirige a `/guardia` (sin bucle).
- [ ] Un residente con cargo `GUARDIA` ve **dos** píldoras (Residente + Guardia); cambiar de píldora cambia menú y Home en ambos sentidos.
- [ ] Recargar con el condominio guardia seleccionado mantiene el contexto guardia (no vuelve a residente).
- [ ] `JARDINERO`/`MANTENCION` siguen en `TrabajadorDashboard` y `PRESIDENTE`/`TESORERO`/`SECRETARIO`/`DELEGADO`/`ADMINISTRADOR` en su dashboard; sin regresiones.
- [ ] PWA instalada: la bottom nav muestra la barra de guardia (Visita · Bitácora · Home · Autoriz. · Encomiendas), no la de residente.
- [ ] `MisPermisos` del cargo muestra los permisos reales (`DASHBOARD_GUARDIA`, `ACCESO_*`, `ENCOMIENDA_*`, …) sin "sin catalogar" nuevos.
- [ ] **Multi-cargo:** una persona con dos cargos activos (`ADMINISTRADOR` + `CONSERJE`, p. ej. `juan ramirez` en *Vista Horizonte*) muestra las píldoras **Residente · Administrador · Conserje**; al elegir **Conserje** el Home, el menú y la bottom nav pasan al espacio de guardia y al volver a **Administrador** recuperan el administrativo. El backend ya envía `cargos` + `rolesContextuales` (briku#108/#109).

### R2 — Búsqueda de Personas (issue #47)

> Alcance: barra única con `IconField`, ayuda contextual en un (i), filtros en una fila desplegable con chips, búsqueda de identidad inline (email completo o RUT válido, debounce 400 ms), normalización de acentos/RUT/teléfono, filtro "Solo sin vínculo", estado en URL y `:draggable="false"` en los diálogos de la vista.
> Caso guía: `cintya@gmail.com` existe en la plataforma pero **no** tiene membresía en el condominio; debe aparecer en la tarjeta de identidad y ofrecer "Asociar a este condominio" sin crear un duplicado.

- [ ] Escribir `CINTYA@GMAIL.COM` en la barra → tras ~400 ms aparece la tarjeta "Búsqueda en la plataforma" (una sola petición, no una por tecla).
- [ ] La tarjeta muestra sus membresías y ofrece **Asociar a este condominio** (sin membresía aquí) o **Reactivar** (membresía `INACTIVO`).
- [ ] Asociar abre el diálogo de vínculo con la persona ya reutilizada; al guardar, la tarjeta se actualiza a "Ya pertenece a este condominio".
- [ ] RUT válido (`12.345.678-5`) como consulta de identidad; RUT inválido o incompleto **no** dispara la búsqueda global.
- [ ] Nombre, teléfono o casa **no** disparan la búsqueda global: la barra indica que hace falta email completo o RUT.
- [ ] Búsqueda local: `munoz` encuentra `Muñoz`, `perez juan` encuentra `Juan Pérez`, `1234` encuentra por teléfono y `12345` por RUT parcial.
- [ ] Contador "N de M coincidencias" con `aria-live`; se actualiza al filtrar.
- [ ] Cada fila muestra `Membresía …` y `Cuenta …` (no `Activa`/`Activo` sueltos), y las cabeceras **Participación** y **Membresía** tienen un (i) con la explicación de cada valor; en mobile la leyenda aparece **una sola vez** sobre la lista (no por fila).
- [ ] Filtros en una **fila desplegable** (Mostrar/Ocultar con `aria-expanded`): `Estado`, `Participación` y "Solo sin vínculo"; el botón muestra el contador y los chips removibles aparecen al aplicar. "Limpiar filtros" deja `Estado = Todos` sin tocar la búsqueda.
- [ ] El texto explicativo vive en el **(i)** "Cómo buscar personas", no como párrafo fijo; al llegar con filtros en la URL el panel aparece abierto.
- [ ] Estado en URL (`?q=&estado=&tipo=&sinVinculo=1&page=`): recargar y atrás/adelante restauran búsqueda, filtros y página; otros query params se preservan.
- [ ] Estados vacíos accionables: sin resultados por filtro vs sin coincidencias de búsqueda (este último invita a usar email/RUT).
- [ ] Cerrar la tarjeta de identidad no borra el texto y no la reabre hasta cambiar la consulta.
- [ ] Permisos: sin `PERSONA_VER` no aparece la tarjeta de identidad; sin `PERSONA_CREAR` no se ofrece "Crear persona"; sin `VINCULO_CREAR` el alta no permite asociar.
- [ ] Abrir y cerrar los 9 diálogos con Esc/X/máscara sin el error `initDrag`. El barrido app-wide de #48 ya está aplicado: los **83 `<Dialog>`/`<ConfirmDialog>` de 45 archivos** llevan `:draggable="false"`, así que cualquier diálogo de la app debe cerrar sin excepción.
- [ ] Regresión del alta atómica: crear una persona nueva desde la tarjeta ("Crear persona") reutiliza el email/RUT escrito y respeta el flujo de asociación.
- [ ] Persona con **varios cargos activos** (caso `juan ramirez` en *Vista Horizonte*: ADMINISTRADOR, CONSERJE, TESORERO, SECRETARIO) muestra **un Tag por cargo** en la lista, en mobile y en el detalle, no solo el primero. Si `GET /miembros` falla, la vista degrada al `cargo` único sin romperse.

### R1 — Épica #44 / PR #45

> Alcance: membresía por condominio, alta atómica de personas, reutilización, baja/reactivación, listado `TODOS` + "Sin vínculo", espacios de trabajo por contexto, portales staff, catálogo de permisos y su impacto en la carga masiva.

### A1. Alta atómica de personas (`PersonasView`)

- [ ] Alta **a una unidad**: propietario, arrendatario y residente adicional; `fechaInicio` obligatoria.
- [ ] `esOcupante`, `recibeNotificaciones` y `esResponsable` se reflejan en el vínculo creado.
- [ ] Segundo `esResponsable` en la misma unidad → `409` con mensaje claro (no rompe el formulario).
- [ ] Alta **a un cargo**: trabajador (jardinero/aseo/conserje/guardia) sin unidad y sin cuenta.
- [ ] Alta **a un cargo** de comité (`PRESIDENTE`/`SECRETARIO`/`ADMINISTRADOR`) → permisos efectivos = rol + cargo.
- [ ] Alta **a proveedor**: `empresa`/`rubro`/`contacto`; la UI avisa que el backend solo persiste `tipoAlta = PROVEEDOR`.
- [ ] Validaciones locales: unidad obligatoria, cargo obligatorio, `fechaInicio` requerida en unidad/cargo y **no** en proveedor.
- [ ] El alta crea **una sola** persona + membresía + asociación (no quedan registros huérfanos).
- [ ] Después de crear, la persona aparece en el listado con el filtro por defecto (`TODOS`).

### A2. Reutilización y conflicto

- [ ] Email existente **en otro condominio** → muestra sus membresías y solo agrega la asociación aquí.
- [ ] RUT existente con **email distinto** → mismo comportamiento (antes era imposible).
- [ ] `409` por email o RUT → aparece **"Reintentar reutilizando la persona"** y no se duplica.
- [ ] `GET /personas/buscar` sin `PERSONA_VER` → `403` limpio (sin romper la vista).
- [ ] Buscar por email/RUT inexistente → estado `noEncontrada` y ofrece crear.
- [ ] Anti-race: escribir rápido y salir del campo no deja resultados de una búsqueda vieja.

### A3. Membresía, baja y reactivación

- [ ] Filtros `ACTIVO` / `PENDIENTE` / `INACTIVO` / `TODOS` + `tipoParticipacion` + `q` local.
- [ ] Persona `PENDIENTE` (creada por importación o contrato legado) aparece en su filtro y **"Asociar"** la activa.
- [ ] Baja local con motivo → desaparece de `ACTIVO`, se desactivan vínculos/cargo y **no** afecta el login ni el acceso en otro condominio.
- [ ] Reactivar → vuelve a `ACTIVO`; verificar si recupera vínculo/cargo o exige reasociar.
- [ ] Auditoría de baja/reactivación con motivo y autor.
- [ ] Un condominio ya poblado (post-migración V85/V86) conserva todas las personas y accesos.

### A4. Listado sin personas ocultas

- [ ] Filtro por defecto **`TODOS`** (no `ACTIVO`).
- [ ] Tag **"Sin vínculo"** solo cuando no hay unidad, cargo ni `tiposParticipacion`.
- [ ] Los cruces muestran nombres completos: `SolicitudesAdminView` (responsable asignado), `MiembrosView` (selector de persona), `usePlanillaDatos` (re-entrada).
- [ ] Una persona dada de baja **no desaparece** del selector de responsable de solicitudes (nombre resuelto, no "—").

### A5. Espacios de trabajo por contexto

- [ ] Con residente + administrador: el menú muestra **solo** el espacio activo; nunca ambos.
- [ ] Cambiar contexto en el header cambia menú, vistas y **Home** (residente → `Inicio`, administrador → `Dashboard`, tesorero → `FinanzasDashboard`).
- [ ] `Menu`, `Perfil`, `Notificaciones` y `MisPermisos` siguen accesibles en cualquier contexto.
- [ ] URL directa a una ruta de otro contexto → redirige al dashboard del contexto activo (sin bucle).
- [ ] El contexto sobrevive recarga y cambio de condominio; al volver a un condominio se elige el contexto inicial correcto.
- [ ] Residente con cargo **sin unidad** entra directo al contexto del cargo (no al residente vacío).
- [ ] Píldoras visibles solo con más de un contexto.
- [ ] Residente con cargo operativo (guardia) conserva su espacio operativo.

### A6. Portales staff

- [ ] `U-TRA` cae en `TrabajadorDashboard`, `U-PRO` en `ProveedorDashboard` (login y `goHome`).
- [ ] `UNIDAD_VER` no está: no aparecen unidades, residentes ni finanzas; no hay `403` en cascada.
- [ ] Notificaciones y perfil funcionan o degradan con aviso honesto.
- [ ] Comunicados: hoy el card puede verse vacío aunque existan (F5 en `ACCIONES_PENDIENTES.md`) — registrar el comportamiento real.
- [ ] Bottom nav PWA no muestra la barra de residente al staff.
- [ ] Crear usuario con rol `TRABAJADOR`/`PROVEEDOR` envía setup-password y el portal funciona.

### A7. Permisos

- [ ] `MisPermisos` no muestra "Permisos sin catalogar" para `MI_PERFIL_VER`, `MI_PERFIL_EDITAR`, `COMUNICADO_VER`.
- [ ] `GET /me/permisos` devuelve lo esperado por rol/cargo (residente, guardia, admin, trabajador).
- [ ] Nav oculto por permisos: una ruta visible en menú nunca debe dar `403` al abrir (reportar cada caso).

### A8. Carga masiva (regresión)

- [ ] Wizard `setup/planilla`: preview JSON y ejecutar; los importados quedan `ACTIVO` y visibles en `Personas`.
- [ ] Importación CSV/XLSX: preview con conteos, ejecutar, resultado con `errores[]`.
- [ ] **Re-entrada del wizard** con integrantes ya registrados: las filas muestran nombre (no vacío).
- [ ] Editar fila existente: PUT persona, `recibe-notificaciones`, recrear vínculo si cambia tipo/ocupante/responsable.
- [ ] Importar email de alguien `PENDIENTE`/`INACTIVO` → se reutiliza y activa (conteos coherentes).
- [ ] Baja local + re-importación → no duplica persona y reactiva la membresía.
- [ ] `409` de responsable por casa se mapea a la fila, no aborta el resto.

### A9. Regresiones en módulos "completados"

- [ ] `SolicitudesAdminView`: filtros, detalle, seguimiento interno/público, resolver RUT, vincular caso.
- [ ] `MiembrosView`: alta de trabajador navega a `Personas?nueva=CARGO`; selector de personas completo.
- [ ] `UnidadesView`, `SetupUnidades/Sectores/Pisos/Entidades`: sin cambios de contrato (solo verificar que cargan).
- [ ] `PerfilView`: RUT solo-lectura, teléfono formateado, `?seccion=datos`.
- [ ] `MisSolicitudesView`: alta con `?nueva=`, estado "Enviada", evidencia por archivo.
- [ ] `NotificacionesView` / campana: badge y listado tras cambiar de contexto.

---

## 3. Matriz de regresión por módulo

**●** = tocada por alguna entrega en curso (R1 / PR #45, R2 / #47, R3 / #50) → revisión obligatoria.
**Prioridad:** P1 = bloquea operación o corrompe datos · P2 = funcionalidad importante · P3 = cosmético.

### 3.1 Autenticación (público)

| ID | Vista / ruta | Perfil | Qué verificar | ● | P | Última |
|---|---|---|---|---|---|---|
| AUTH-01 | `Login` `/login` | — | Credenciales válidas/ inválidas, error visible, redirección por rol y contexto | ● | P1 | ⬜ |
| AUTH-02 | `ForgotPassword` | — | Envío de email, mensaje neutro (no revela si existe) | | P2 | ⬜ |
| AUTH-03 | `ResetPassword` | — | Token válido/expirado, `passwordNueva` + confirmación, login posterior | | P1 | ⬜ |
| AUTH-04 | `SetupPassword` | — | Primer acceso desde email, token de un solo uso, 500 de `LazyInitialization` (P-end) | | P1 | ⬜ |
| AUTH-05 | `ConfirmarCambioEmail` | — | Confirmación de cambio de email, mensaje de éxito/error | | P2 | ⬜ |
| AUTH-06 | `VerificarCambioEmail` | — | Verificación desde email, estado del perfil actualizado | | P2 | ⬜ |

### 3.2 Compartidas (todos los autenticados)

| ID | Vista / ruta | Perfil | Qué verificar | ● | P | Última |
|---|---|---|---|---|---|---|
| COM-01 | `Menu` `/menu` | Todos | Solo el contexto activo; ítems sin `403`; badge de notificaciones | ● | P1 | ⬜ |
| COM-02 | `Perfil` `/perfil` | Todos | Datos, RUT solo-lectura, teléfono, preferencias, cambio de password/email | ● | P1 | ⬜ |
| COM-03 | `Notificaciones` `/notificaciones` | Todos | Listado, marcar leída/todas, expandir RUT, SSE en vivo | ● | P1 | ⬜ |
| COM-04 | `MisPermisos` `/permisos` | Todos | Catálogo sin "sin catalogar", permisos reales por rol/cargo | ● | P2 | ⬜ |
| COM-05 | `AppHeader` (global) | Todos | Píldoras de contexto, campana, tema claro/oscuro, `goHome` | ● | P1 | ⬜ |
| COM-06 | `BottomNavigation` (PWA) | Todos | Solo standalone + touch; FAB Home al dashboard del contexto | ● | P2 | ⬜ |

### 3.3 Administración del condominio

| ID | Vista / ruta | Perfil | Qué verificar | ● | P | Última |
|---|---|---|---|---|---|---|
| ADM-01 | `Dashboard` `/dashboard` | Admin + cargos | Totales, banner "Configuración pendiente", accesos activos, accesos rápidos | ● | P1 | ⬜ |
| ADM-02 | `Personas` `/personas` | Admin + cargos | Barra única (nombre/email/RUT/teléfono/casa, sin acentos, multi-token) + ayuda (i), filtros en fila desplegable + chips, identidad inline por email/RUT, estado en URL, alta atómica, reutilización, `409`, filtros `TODOS`, "Sin vínculo", baja/reactivación, corrección de RUT | ● | P1 | ⬜ |
| ADM-03 | `Unidades` `/unidades` | Admin + cargos | Consulta operativa: cabecera real (sin capacidad), búsqueda por número exact-first, filtros Tipo/Sector/Piso + URL, panel `CONDOMINIO` solo-lectura, expansión con 1 request cacheado, editar persona, quitar persona (casa vs condominio), quitar vehículo, mover/crear vehículo (409), paginación 25 | ● | P1 | ⬜ |
| ADM-04 | `SolicitudesAdmin` `/solicitudes-admin` | Admin + cargos | Filtros server-side, gestión, seguimiento, resolver RUT, casos | ● | P1 | ⬜ |
| ADM-05 | `Personal` `/personal` | Admin + cargos | Listado de personal, turnos, checklist | | P2 | ⬜ |
| ADM-06 | `PlantillasNotificacion` | Admin | Editar/restaurar plantilla, variables | | P2 | ⬜ |
| ADM-07 | `ReglasNotificacion` | Admin | Audiencia, canales múltiples, obligatoriedad por canal, PUT completo | | P2 | ⬜ |
| ADM-08 | `Anuncios` `/anuncios` | Admin + cargos | Crear/publicar/cerrar comunicado | | P2 | ⬜ |
| ADM-09 | `ConfiguracionAlmacenamiento` | Admin | R2/Drive, prueba de conexión, guardado | | P2 | ⬜ |
| ADM-10 | `Archivos` `/archivos` | Admin + cargos | Subida, listado, descarga, visibilidad por rol | | P2 | ⬜ |
| ADM-11 | `Encomiendas` `/encomiendas` | Guardia + Admin | Registrar, entregar (nombre/RUT), cerrar, accesos | | P1 | ⬜ |
| ADM-12 | `CasosAdmin` `/casos-admin` | Admin + cargos | Lista/detalle, seguimientos, solicitudes vinculadas, finanzas solo-lectura | ● | P2 | ⬜ |
| ADM-13 | `Miembros` `/miembros` | Presidente/Secretario | Alta de trabajador → `Personas?nueva=CARGO`, selector completo | ● | P1 | ⬜ |
| ADM-14 | `Arriendos` `/arriendos` | Admin + cargos | Lista de tratos entre casas, alta con solape/duraciones, terminar/cancelar con confirmación, historial por bien, filtros + URL, bien sin dueño **bloqueado** con aviso/enlace a Bienes, "Datos pendientes" separados de los contratos, solo lectura sin `UNIDAD_EDITAR` | ● | P1 | ⬜ |
| ADM-15 | `Bienes` `/bienes` | Admin + cargos | Cuatro estados con conteos reales, asignar/convertir/traspasar dueño, marcar del condominio (incluye `EV-*`), acciones masivas con reporte por bien, historial, filtros + URL, "Registrar arriendo" → Arriendos, solo lectura sin `UNIDAD_EDITAR` | ● | P1 | ⬜ |

### 3.4 Wizard de configuración (admin)

| ID | Vista / ruta | Perfil | Qué verificar | ● | P | Última |
|---|---|---|---|---|---|---|
| SET-01 | `SetupLayout` | Admin + cargos | Progreso por datos, pasos ocultos, navegación | | P2 | ⬜ |
| SET-02 | `SetupUnidades` | Admin + cargos | 5 fases, batch, reedición, 409 por fila, degradación sin `SECTOR_*` | ● | P2 | ⬜ |
| SET-03 | `SetupSectores` | Admin + cargos | CRUD, 409 "en uso" revierte la fila, nombres reutilizables | | P2 | ⬜ |
| SET-04 | `SetupPisos` | Admin + cargos | Pisos negativos, 409 "en uso", orden | | P2 | ⬜ |
| SET-05 | `SetupEstacionamientos` | Admin + cargos | Multigrupo E-/EV-, batch, reedición, prefijo fijo | ● | P2 | ⬜ |
| SET-06 | `SetupBodegas` | Admin + cargos | Bloque único, batch, reedición | ● | P2 | ⬜ |
| SET-07 | `SetupPlanilla` | Admin + cargos | Planilla persona-por-fila, propiedad de bienes (#53), preview→ejecutar, re-entrada | ● | P1 | ⬜ |
| SET-08 | `SetupAccesos` | Admin + cargos | Puntos de acceso, QR/PIN, guardado | | P2 | ⬜ |
| SET-09 | `SetupAreasComunes` | Admin + cargos | Espacios comunes, reservas, reglas | | P3 | ⬜ |

### 3.5 Finanzas (cargos)

| ID | Vista / ruta | Perfil | Qué verificar | ● | P | Última |
|---|---|---|---|---|---|---|
| FIN-01 | `FinanzasDashboard` `/finanzas` | Presidente/Tesorero | KPIs, morosidad, período activo | | P1 | ⬜ |
| FIN-02 | `Gastos` | Presidente/Tesorero | CRUD, anular, comprobantes, filtros | | P1 | ⬜ |
| FIN-03 | `Cuentas` | Presidente | Cuentas bancarias, saldos | | P2 | ⬜ |
| FIN-04 | `GastosComunes` | Presidente/Tesorero | Emisión por período, prorrateo, estados | | P1 | ⬜ |
| FIN-05 | `CargosAdicionales` | Presidente/Tesorero/Secretario | Crear cargo, asignar unidad/persona | | P1 | ⬜ |
| FIN-06 | `Ledger` | Presidente/Tesorero | Movimientos, saldos, filtros | | P2 | ⬜ |
| FIN-07 | `Pagos` | Presidente/Tesorero | Registrar pago, conciliar, comprobante | | P1 | ⬜ |
| FIN-08 | `PlantillasGasto` | Presidente/Tesorero | Plantilla → gasto, ítems | | P2 | ⬜ |
| FIN-09 | `Categorias` | Presidente/Tesorero | CRUD, uso en gastos | | P3 | ⬜ |

### 3.6 Guardia / operaciones

| ID | Vista / ruta | Perfil | Qué verificar | ● | P | Última |
|---|---|---|---|---|---|---|
| GUA-01 | `GuardiaDashboard` `/guardia` | Guardia | Tarjetas polling 30 s, movimientos, autorizaciones, turno | | P1 | ⬜ |
| GUA-02 | `Porton` `/porton` | Guardia/Admin | Búsqueda por patente, salida rápida | | P1 | ⬜ |
| GUA-03 | `Visitas` `/visitas` | Guardia/Admin | Listado, filtros, estados, salida | | P1 | ⬜ |
| GUA-04 | `BusquedaDetalle` | Guardia/Admin | Resultado de patente, prefill de ingreso | | P2 | ⬜ |
| GUA-05 | `RegistrarVisita` | Guardia/Admin | AutoComplete de casa, prefill, autorización | | P1 | ⬜ |
| GUA-06 | `Bitacora` | Guardia/Admin + cargos | Registrar novedad, filtros colapsables, fechas | | P2 | ⬜ |
| GUA-07 | `ChecklistTemplates` | Guardia/Admin + cargos | Plantillas, toggle Sí/No legible (claro/oscuro) | | P3 | ⬜ |
| GUA-08 | `Autorizaciones` | Guardia/Admin + cargos | Aprobar/rechazar, tipos, vencimiento | | P1 | ⬜ |
| GUA-09 | `Solicitudes` / `Escanear` | Guardia | Placeholder "en construcción" (sin `404`) | | P3 | ⬜ |
| GUA-10 | Contexto de cargo `GUARDIA`/`CONSERJE` | Guardia/Conserje | Píldora con el cargo real ("Conserje"/"Guardia"), `GuardiaDashboard`, menú/bottom nav de guardia, multi-cargo (`cargos` + `rolesContextuales`), `JARDINERO`/`MANTENCION` en portal trabajador | ● | P1 | ⬜ |

### 3.7 Residente

| ID | Vista / ruta | Perfil | Qué verificar | ● | P | Última |
|---|---|---|---|---|---|---|
| RES-01 | `Inicio` `/inicio` | Residente | Resumen, encomiendas, autorizaciones, polling 60 s | | P1 | ⬜ |
| RES-02 | `MiUnidad` `/mi-unidad` | Residente | Unidades, vehículos, personas, gasto actual | | P1 | ⬜ |
| RES-03 | `Gestiones` `/gestiones` | Residente | Acceso a solicitudes propias (sin casos internos) | ● | P2 | ⬜ |
| RES-04 | `MisEncomiendas` | Residente | Listado, estados, sin datos de otras unidades | | P1 | ⬜ |
| RES-05 | `MisAutorizaciones` | Residente | Crear autorización, vigencia, QR | | P1 | ⬜ |
| RES-06 | `MisDeudas` | Residente | Cuotas, estados, detalle | | P1 | ⬜ |
| RES-07 | `MisSolicitudes` | Residente | Alta por tipo, "Enviada", evidencia, respuesta, cancelar | ● | P1 | ⬜ |
| RES-08 | `Configuracion` | Residente/Admin/Guardia | Preferencias, notificaciones | | P3 | ⬜ |

### 3.8 Portales staff

| ID | Vista / ruta | Perfil | Qué verificar | ● | P | Última |
|---|---|---|---|---|---|---|
| STA-01 | `TrabajadorDashboard` `/trabajador` | TRABAJADOR | Perfil, notificaciones, comunicados con degradación | ● | P1 | ⬜ |
| STA-02 | `ProveedorDashboard` `/proveedor` | PROVEEDOR | Solo perfil; sin módulos de residentes | ● | P1 | ⬜ |

### 3.9 SaaS (SUPER_ADMIN / SOPORTE)

| ID | Vista / ruta | Perfil | Qué verificar | ● | P | Última |
|---|---|---|---|---|---|---|
| SAA-01 | `SuperAdminDashboard` | Super admin | Totales, accesos a módulos | | P1 | ⬜ |
| SAA-02 | `SaasCondominios` | Super admin | Filtros server-side, paginación, "Entrar" | | P1 | ⬜ |
| SAA-03 | `SaasCrearCondominio` | Super admin | Validación Chile, responsable, plan | | P1 | ⬜ |
| SAA-04 | `SaasCondominioDetail` | Super admin | Capacidad, secciones, enlaces | | P1 | ⬜ |
| SAA-05 | `SaasCondominioSetup` | Super admin | Storage, capacidad, admin, activación (poll) | | P1 | ⬜ |
| SAA-06 | `SaasUsuarios` | Super admin | Listado, roles, estado de activación | | P2 | ⬜ |
| SAA-07 | `SaasPlanes` | Super admin | Crear/editar/desactivar/reactivar, 409 de código | | P1 | ⬜ |
| SAA-08 | `SaasSuscripcion` | Super admin | Estado de suscripción, período | | P2 | ⬜ |
| SAA-09 | `SaasModulos` | Super admin | Activar/desactivar módulos por condominio | | P2 | ⬜ |
| SAA-10 | `SaasAuditoria` | Super admin/Soporte | Filtros, orden, paginación, planilla responsive | | P2 | ⬜ |
| SAA-11 | `SaasPlantillas` | Super admin/Soporte | Plantillas globales, restauración | | P2 | ⬜ |
| SAA-12 | `SaasReglasNotificacion` | Super admin | Catálogo global, canales, obligatoriedad por canal | | P2 | ⬜ |
| SAA-13 | `SaasEmailConfig` | Super admin | Routing de emails por tipo | | P2 | ⬜ |
| SAA-14 | `SaasAlmacenamiento` | Super admin | Config global de storage | | P3 | ⬜ |
| SAA-15 | `CargosPermisos` | Super admin | Placeholder (sin backend) | | P3 | ⬜ |

---

## 4. Transversales (aplican a toda vista tocada)

- [ ] **Responsive**: 375 px, 768 px, 1280 px. Tablas `.planilla` → cards en mobile; sin scroll horizontal accidental.
- [ ] **Tema**: claro y oscuro; diálogos, `Select`/`AutoComplete`/`MultiSelect`/`ConfirmDialog` legibles (tokens `overlay.modal`).
- [ ] **PWA**: instalada en standalone, bottom nav solo ahí, `safe-area` inferior respetada.
- [ ] **Permisos**: cada acción visible corresponde a un permiso real; sin `403` en cascada ni botones que fallan en silencio.
- [ ] **Consola limpia**: sin `console.error` inesperados; los `catch` registran el error real.
- [ ] **Fechas nulas/ inválidas**: no lanzan `RangeError` (`src/utils/fechas.js`).
- [ ] **Formato chileno**: RUT (`12.345.678-9`), teléfono (`+56 9 1234 5678`), normalización antes de enviar.
- [ ] **Cold start / timeout 10 s**: reintentar y registrar si falla el primer request.
- [ ] **Auditoría**: las acciones sensibles (baja, RUT, planes, permisos) dejan registro en `SaasAuditoria`.
- [ ] **Estado vacío**: listas sin datos muestran mensaje útil (no spinner infinito ni tabla en blanco).
- [ ] **Navegación**: recargar en una ruta profunda no rompe; `atrás` del navegador respeta el contexto.

---

## 5. Protocolo de hallazgos

1. Reproducir 2 veces (y una tras recargar) antes de reportar.
2. Crear issue `bug` en `comunidad-frontend` con: pasos, perfil usado, resultado esperado vs real, captura y request/response relevante.
3. Añadirlo al Project `Gestion Comunidad Briku`.
4. Enlazarlo en el comentario de la ronda y en la fila de la matriz (`⚠️ #nn`).
5. Si el problema es del backend → issue `BE:` en `JhonayoDev/briku` con trazabilidad al de frontend.

---

## 6. Registro de rondas

| Ronda | Fecha | Alcance | Commit / PR | Resultado | Hallazgos | Pendiente |
|---|---|---|---|---|---|---|
| R8 | — | Arriendos: bloquear bien sin dueño y enlazar a Bienes (#52) | `feature/arriendos-bienes` · PR #57 | ⬜ | — | — |
| R7 | — | Configuración → Bienes (#54) | `feature/bienes-configuracion` · PR #56 | ⬜ | — | — |
| R6 | — | Propiedad de bienes en la planilla (#53) | `feature/bienes-wizard-propiedad` · PR #55 | ⬜ | — | — |
| R5 | — | Arriendos entre casas (estacionamientos y bodegas) | `feature/arriendos` | ⬜ | — | — |
| R4 | — | Unidades como consulta operativa | `feature/unidades-consulta` | ⬜ | — | — |
| R3 | — | Contexto del cargo guardia/conserje (#50) | `fix/personas-busqueda` | ⬜ | — | — |
| R2 | — | Búsqueda de Personas (#47) | `fix/personas-busqueda` | ⬜ | — | — |
| R1 | — | Épica #44 / PR #45 | `fix/personas-crear-vincular-42` | ⬜ | — | — |

---

## 7. Mantenimiento de este documento

- Al **cerrar una ronda**: actualizar la columna `Última` de la matriz y agregar la fila en la sección 6.
- Al **cambiar una vista**: ajustar su fila (qué verificar) en el mismo PR.
- Al **agregar una vista nueva**: agregar su fila con prioridad y sin marcar.
- Si una fila deja de aplicar (vista eliminada), marcarla `—` y anotar el motivo; no borrar el historial.
