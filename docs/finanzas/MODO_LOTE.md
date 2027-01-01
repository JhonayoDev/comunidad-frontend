# Modo lote — implementación autónoma por bloques (Finanzas)

Rige cuando el chat dice «modo lote». Donde contradiga R31/F15 o el protocolo supervisado, prevalece este documento. No cambia el resto de las reglas (R1–R30, F1–F14).

## 1. Ramas y quién integra

- Cada bloque tiene una rama de integración `bloque/F1-<N>-<slug>`, creada desde `develop` actualizado, con el mismo nombre en backend y frontend.
- Cada issue trabaja en `feature/<ID>-<slug>` creada desde la rama de bloque; su PR va con `--base bloque/...`.
- El agente **puede** hacer squash merge del PR de un issue a la rama de bloque si se cumplen los criterios de la sección 3. No cierra el issue: lo comenta y le pone la etiqueta `integrado`.
- El agente **nunca** hace push ni merge a `develop`, `staging` o `main`, ni force-push. El PR bloque → `develop` lo abre el agente y lo fusiona Juan tras la revisión; recién ahí se cierran los issues del bloque.
- Gate con la base correcta: `BASE=origin/bloque/F1-<N>-<slug> scripts/verificar-finanzas.sh --issue <ID> --tests <clases>`. Sin `BASE` compara contra `develop` y marca como ajenos los archivos de los issues anteriores del bloque.
- Los issues de frontend leen los contratos del backend desde su rama de bloque: antes de empezar, `git -C ../comunidad branch --show-current` debe ser la rama de bloque del backend, con el árbol limpio. Si el contrato no está, es un tope (sección 2).
- Nunca se ejecuta la app contra la BD de staging ni de producción, ni con un `.env` de otro entorno. Solo Testcontainers y la BD local de desarrollo. Si una migración de bloque se edita después de haberse aplicado en la BD local, el agente lo avisa para que Juan la reinicie.

## 2. Qué decide solo el agente y cuándo se detiene

**Decide solo** (lo registra como comentario `DECISIÓN (agente):` en el issue y en el informe):

| # | Caso |
|---|---|
| D1 | Nombres internos, estructura de clases privadas, orden, mensajes de log |
| D2 | Agregar a la allowlist tests de clases ya permitidas y ediciones mecánicas de compilación (tipos, literales, imports) en tests existentes, sin tocar aserciones y con el mismo conteo de `@Test`. Máximo 5 archivos, listados en el informe |
| D3 | Usar el valor por defecto que el issue indica para un `FALTA DEFINIR` marcado «no bloquea» |
| D4 | Desempatar entre dos formas equivalentes con el patrón más cercano ya existente en el repo |
| D5 | Comprimir `ESTADO.md` y la documentación |
| D6 | Corregir erratas del issue (rutas, números de línea), dejando constancia |
| D7 | Resolver una contradicción a favor de una `DECISIÓN` de Juan ya documentada |
| D8 | Agregar tests de borde extra (nunca quitar ni debilitar) |

**Se detiene** (registra `BLOQUEO` en el issue con una tabla: qué pasó, evidencia, opciones A/B/C y recomendación; no hace merge; sigue con el siguiente issue independiente):

| # | Tope |
|---|---|
| H1 | Migración que modifica o elimina datos, columnas, tipos o restricciones existentes, o que toca tablas append-only, salvo lo que el issue autorice expresamente. Lo aditivo (tabla nueva, columna nullable, índice, CHECK sobre tabla nueva) está permitido |
| H2 | Permisos, roles o seguridad fuera de lo que el issue lista |
| H3 | Archivo de producción fuera de la allowlist |
| H4 | Contradicción entre el issue y MAESTRO/DA/REGLAS que no resuelva una `DECISIÓN` de Juan |
| H5 | Test eliminado, deshabilitado o debilitado (salvo D2) |
| H6 | Invariante de dinero, concurrencia o tenant que falla o no se puede probar |
| H7 | Más de 400 líneas netas de código de producción (los tests no cuentan) |
| H8 | Dependencia nueva o cambio de configuración global |
| H9 | El mismo error persiste tras 2 intentos de corrección |
| H10 | Suite completa o gate en FAIL que no se arregla dentro del alcance |
| H11 | `FALTA DEFINIR` marcado «bloquea» |

Si hay 2 bloqueos en la sesión, o un bloqueo del que dependen 3 o más issues, el lote termina.

## 3. Bucle por issue

1. **Preflight:** árbol limpio; rama de bloque al día (`git pull --ff-only`); dependencias del issue en estado `integrado`; lee `REGLAS`, `ESTADO.md`, el issue (con sus comentarios `DECISIÓN`/`BLOQUEO`) y su lectura obligatoria.
2. **Plan** de máximo 8 líneas, publicado como comentario del issue. No espera OK.
3. `git switch -c feature/<ID>-<slug>` desde la rama de bloque. Implementa solo la allowlist.
4. Registra el baseline de tests, corre las pruebas dirigidas y el gate con `BASE=`.
5. Autoverificación (a)–(g) y el informe `docs/finanzas/informes/<bloque>/<ID>.md` (sección 4). El informe y `ESTADO.md` siempre están permitidos.
6. **Suite completa** solo si el issue toca infraestructura compartida (notificaciones, seguridad, storage) o migra tablas existentes; si no, queda para el cierre del bloque.
7. Con todo en verde y sin tope: commit `[<ID>] …`, push, PR contra la rama de bloque con el informe, `gh pr merge --squash --delete-branch`, comentario en el issue y etiqueta `integrado`. Vuelve a `git switch bloque/...` y `git pull --ff-only`.
8. Con un tope: no hay merge. Etiqueta `bloqueado`, vuelve a la rama de bloque (la rama feature queda sin fusionar) y sigue con el siguiente issue cuyas dependencias estén `integrado`. Los dependientes del bloqueado se omiten.
9. Máximo 4 issues de backend o 3 de frontend por sesión. Al terminar deja `ESTADO.md` con «Siguiente» y entrega la tabla final.

## 4. Informe por issue

~~~markdown
# [<ID>] <título> — informe de integración
PR #<n> · SHA <sha> · rama de bloque <bloque> · integrado: sí/no
## Criterios de aceptación
| Criterio | Estado | Evidencia (archivo:línea o test) |
## Decisiones del agente (D1–D8)
| # | Decisión | Motivo |
## Fuera de la allowlist original
Archivos y razón (D2). «Ninguno» si no hubo.
## Migración (si hay)
Archivo, qué hace, guardas, consultas previas al despliegue y su resultado en la BD local.
## Tests
Baseline → final por clase; conteo de `@Test` antes/después; suite completa: sí/no (resultado).
## Desviaciones del issue
Lista o «ninguna».
## Riesgos que el agente ve
Dinero, tenant, concurrencia, seguridad, rendimiento. «Ninguno» si no hubo.
## Lo que un humano debería mirar (máximo 3)
~~~

## 5. Dónde viven los informes

`docs/finanzas/informes/<bloque>/<ID>.md`, uno por issue, y `INFORME_BLOQUE.md` consolidado al cerrar el bloque.

## 6. Cierre de bloque

Cuando todos los issues del bloque están `integrado` o `bloqueado`: suite completa en la rama de bloque; informe consolidado (tabla de issues, todas las decisiones del agente, todo lo fuera de allowlist, migraciones con sus consultas previas, conteos de tests, riesgos y una lista de pruebas manuales para Juan); PR `bloque/... → develop`. Sin merge.

## 7. Revisión de bloque

La hace un revisor independiente sobre el informe consolidado y el PR de cada issue (citando el SHA de cada uno). Los cambios van en `fix/<bloque>-<n>` desde la rama de bloque, con PR a esa rama, y el informe se regenera. Una migración del bloque puede editarse mientras no haya llegado a `develop`.

## 8. Prompts

### P8 — Lote

~~~markdown
MODO LOTE. Repo: <backend|frontend>. Bloque: bloque/F1-<N>-<slug>. Issues, en orden: #<a> (F1-xx), #<b> (F1-yy), #<c> (F1-zz).
Lee SOLO docs/finanzas/MODO_LOTE.md, REGLAS(_FRONTEND).md y ESTADO.md. Si la rama de bloque no existe, créala desde develop actualizado y súbela con `git push -u origin bloque/...`. Para cada issue, en orden, ejecuta el bucle completo de la sección 3 sin pedirme OK. Respeta los topes de la sección 2: ante uno, registra BLOQUEO y sigue con el siguiente issue independiente. Termina al acabar los issues, al llegar al máximo de la sección 3.9 o ante 2 bloqueos. Entrega SOLO la tabla final (issue, PR, estado, tests antes/después, decisiones del agente, bloqueos) y DETENTE. No cierres issues ni toques develop, staging ni main.
~~~

### P9 — Cierre de bloque

~~~markdown
CIERRE DE BLOQUE. Repo: <backend|frontend>. Rama: bloque/F1-<N>-<slug>. Lee MODO_LOTE.md (sección 6) y docs/finanzas/informes/<bloque>/. 1) Lista los issues del bloque y su estado (`integrado`/`bloqueado`). 2) Ejecuta la suite completa (backend: ./mvnw test --no-transfer-progress; frontend: pnpm test --run, pnpm lint, pnpm verificar:estandar, pnpm build, y después `git restore audit/`) y pega solo el resumen. 3) Genera docs/finanzas/informes/<bloque>/INFORME_BLOQUE.md consolidando los informes. 4) Abre el PR bloque → develop con ese informe como cuerpo. DETENTE; no hagas merge.
~~~

### P10 — Revisión de bloque

~~~markdown
Eres revisor del BLOQUE <bloque> (repo <backend|frontend>). No implementes nada. Lee MODO_LOTE.md (sección 7), REGLAS, INFORME_BLOQUE.md, todos los comentarios `DECISIÓN`/`BLOQUEO` de los issues del bloque y, uno por uno, el diff de cada PR (`gh pr diff <PR>`), citando el SHA de cada PR. Por issue: criterios CUMPLE/NO CUMPLE con evidencia; reglas violadas; decisiones del agente que NO aceptarías, con motivo; tests que faltan; riesgos de dinero, tenant, concurrencia y seguridad. Revisa además en todo el bloque: migraciones (aditivas, guardas, consultas previas), permisos nuevos o cambiados, y archivos fuera de la allowlist. Termina con APROBAR BLOQUE o CAMBIOS REQUERIDOS y la lista de cambios agrupada por issue, con severidad (bloquea / no bloquea). Máximo 100 líneas.
~~~

### P11 — Ajustes tras la revisión

~~~markdown
MODO LOTE, AJUSTES. Repo: <backend|frontend>. Bloque: bloque/F1-<N>-<slug>. Lee MODO_LOTE.md y la revisión que te pego abajo. Aplica SOLO los cambios que la revisión marca como «bloquea», cada uno en `fix/<bloque>-<n>` desde la rama de bloque, con su PR contra ella y el mismo bucle de la sección 3. Regenera INFORME_BLOQUE.md. DETENTE sin tocar develop.
<pegar aquí la revisión>
~~~

## 9. Adiciones tras el piloto (Bloque 0)

- **Los tests nuevos no pueden ser vacíos.** Por cada test nuevo que verifique un comportamiento, el agente comprueba que FALLA sin el cambio de producción: `git stash push -u -- <archivos de producción del issue>`, corre esos tests, confirma que fallan y restaura con `git stash pop`. En el informe, una línea por test con la clasificación de «falla sin el cambio»: `conductual` (falla en ejecución porque el comportamiento no existe sin el cambio), `solo compilación` (no compila sin los símbolos/firmas nuevos, aunque no llegue a ejecutarse) o `no falla` (pasa sin el cambio). Un test `no falla` se corrige o se registra como riesgo/test de regresión; un `solo compilación` debe indicar qué símbolo falta.
- **Sin `Thread.sleep` fijo como única sincronización en tests nuevos.** Para trabajo asíncrono se espera con reintentos acotados (máximo 5 s) sobre una condición específica, nunca sobre una búsqueda global. Un `Thread.sleep` corto DENTRO de ese bucle de reintentos, con condición específica y tope de tiempo, está permitido; el `Thread.sleep` fijo suelto (única sincronización, sin condición) está prohibido.
- **Los arreglos de revisión (`fix/...`) usan el gate del issue original** (`--issue <ID original>`), un fix por issue.
- **Consultas previas al despliegue:** el agente las deja escritas como SQL en el informe para que Juan las ejecute en staging antes de promover; no las ejecuta contra ninguna BD que no sea de pruebas.
