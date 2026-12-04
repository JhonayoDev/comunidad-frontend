# SOLICITUD — Importación de planilla: los bienes siempre se declaran como PROPIETARIO

> **MIGRADO A ISSUE** — Project "Gestion Comunidad Briku" · https://github.com/JhonayoDev/briku/issues/111 (sub-issue de https://github.com/JhonayoDev/comunidad-frontend/issues/51)
> Este documento se conserva como borrador de trazabilidad; la fuente de verdad del trabajo es el issue.
>
> **Estado:** migrado a issue (docs conservados)
> **Fecha:** 2026-12-03
> **Repo backend:** `JhonayoDev/briku`
> **Rama propuesta:** `feature/bienes-import-propietario` (base `develop`)

## 1. Contexto

En la carga masiva de la planilla de integrantes (V67) el tipo del vínculo del
estacionamiento/bodega se deriva del tipo de vínculo de **la persona** con la
unidad:

```java
// ImportacionService.vincularEstacionamiento (~línea 525)
TipoVinculoEstacionamiento tipoEst = tipoVinculo == TipoVinculoUnidad.PROPIETARIO
    ? TipoVinculoEstacionamiento.PROPIETARIO
    : TipoVinculoEstacionamiento.ARRENDATARIO;
```

Lo mismo hace `ImportacionService.ejecutar` para bodegas (~línea 457).

Esto mezcla dos conceptos distintos:

- **Propiedad del bien:** la casa es dueña del estacionamiento/bodega.
- **Rol de la persona en la casa:** propietario, arrendatario o residente adicional.

En un condominio real la planilla suele cargar al **arrendatario** de una casa
(es quien vive ahí y usa el estacionamiento). Como el bien se deriva de esa
fila, queda `ARRENDATARIO` y **sin `PROPIETARIO`**. La vista Arriendos lo
interpreta como un trato sin casa dueña.

### Evidencia (condominio *vista horizonte*, 2026-12-02)

- **48 estacionamientos** con vínculo `ARRENDATARIO` y sin `PROPIETARIO`.
- **37 filas de arrendatario** en el import del 2026-09-25 declaran 1
  estacionamiento cada una; **las 37 filas de dueño de esas mismas casas
  declaran `estacionamientos: []`**.
- Ejemplo E-3 / casa 3: el dueño (Fernando/Fernanda, `PROPIETARIO`,
  `esOcupante=NO`) no declara el E-3; el arrendatario (Lucas, `ARRENDATARIO`,
  `esOcupante=SI`) sí. Resultado: `E-3 = ARRENDATARIO → casa 3`, sin dueño.
- **47 estacionamientos residentes** sin ningún vínculo (no declarados en
  ninguna fila).
- Los 13 `EV-*` y la bodega `oficina` están correctos (`PROPIETARIO` de la
  unidad `CONDOMINIO`).

## 2. Decisión de diseño

El wizard de carga masiva **solo declara propiedad**. Los arriendos entre casas
son un módulo separado (vista Arriendos) y no forman parte del wizard ni de la
configuración.

```
Wizard (carga)             Configuración → Bienes          Arriendos (feature)
personas + casas + bienes  completar/corregir dueños       contratos entre casas
como PROPIETARIO           traspasos, CONDOMINIO            (ARRENDATARIO + fechas)
```

Consecuencias:

1. La planilla nunca crea `ARRENDATARIO` para bienes.
2. El tipo del bien **no** depende del rol de la persona de la fila.
3. Un bien declarado por una casa queda `PROPIETARIO` de esa casa, aunque el
   único dato cargado sea el del arrendatario (el dueño del bien es la casa, no
   la persona).
4. Un bien puede seguir sin dueño si ninguna fila lo declara; eso se resuelve en
   `Configuración → Bienes`, no en el import.

## 3. Contrato solicitado

### 3.1 Payload

Sin cambios de forma (`FilaImportacion` actual: `unidad`, `persona`,
`vinculo`, `vehiculos[]`, `bodegas[]`, `estacionamientos[]`).

La semántica cambia: **todo bien declarado en la fila pertenece a la unidad de
esa fila**. El backend no debe mirar `vinculo.tipo` para decidir el tipo del
bien.

### 3.2 Ejecución

Para cada bien declarado (estacionamiento standalone, estacionamiento anidado
en un vehículo o bodega):

- Crear el vínculo `PROPIETARIO` con la unidad de la fila.
- Aplicar también a filas `RESIDENTE_ADICIONAL`: hoy `vinculaRecursos` omite
  los bienes de esas filas y se pierden silenciosamente (caso E-204).
- Dedupe por `(bien, unidad)` con el `existsBy...ActivoTrue` actual
  (idempotente en re-entrada).
- Si el mismo bien aparece en **dos unidades distintas** del lote: **409**
  (`BatchValidationException` con `fields[]` y mensaje claro:
  "El estacionamiento E-3 está declarado en las casas 2 y 3; elige una casa
  dueña"). El frontend ya resuelve el conflicto antes de enviar; el 409 es red
  de seguridad.
- Nunca crear `ARRENDATARIO` desde la importación.

### 3.3 Contadores y respuesta

Mantener `estacionamientosVinculados`, `bodegasVinculadas`, `filasOk`,
`filasError` y el resto de `ImportacionResultadoResponse`.

### 3.4 Endpoint manual de arriendos (`POST /{bien}/vinculos`)

Mantener:

- Un solo `PROPIETARIO` activo (cierra el anterior con `fechaInicio - 1`).
- Solape de `ARRENDATARIO` rechazado.

Agregar:

- **Auto-arriendo:** rechazar `ARRENDATARIO` cuando la unidad arrendataria es la
  misma que el `PROPIETARIO` activo (o la unidad `CONDOMINIO`).
- **Dueño requerido:** rechazar (409) un `ARRENDATARIO` si el bien no tiene un
  `PROPIETARIO` activo que cubra el inicio del arriendo. Mensaje accionable:
  "El bien no tiene dueño declarado; declara el dueño en Configuración → Bienes
  antes de arrendarlo".
- `EV-*` no arrendable (reforzar la regla que la UI ya aplica).

## 4. Criterios de aceptación

- [ ] Importar una fila de una casa arrendada (persona `ARRENDATARIO`) con
      `estacionamientos: ["E-3"]` deja `E-3` como `PROPIETARIO` de esa casa y
      **sin** `ARRENDATARIO`.
- [ ] Importar una fila `RESIDENTE_ADICIONAL` con un estacionamiento/bodega
      crea el vínculo `PROPIETARIO` (no se ignora).
- [ ] El mismo bien en dos unidades del lote responde `409` con los números de
      casa en el mensaje y `fields[]` (sin persistir el lote).
- [ ] El mismo bien en la misma unidad, repetido en dos filas, crea un solo
      vínculo.
- [ ] Re-ejecutar el mismo import no duplica vínculos ni cambia el tipo.
- [ ] `POST /{bien}/vinculos` con `ARRENDATARIO` sin dueño responde `409`.
- [ ] `POST /{bien}/vinculos` con `ARRENDATARIO` a la misma casa dueña responde
      `409`.
- [ ] Los 48 casos existentes de *vista horizonte* se corrigen desde
      `Configuración → Bienes` (frontend), no con migración de datos.

## 5. Tests backend sugeridos

- `ImportacionServiceTest`:
  - fila `ARRENDATARIO` con estacionamiento → `PROPIETARIO`;
  - fila `RESIDENTE_ADICIONAL` con estacionamiento/bodega → vínculo creado;
  - mismo bien en dos unidades → `BatchValidationException` con `fields`;
  - mismo bien en la misma unidad dos veces → un vínculo;
  - re-ejecución idempotente.
- `VinculoEstacionamientoServiceTest` / `VinculoBodegaServiceTest`:
  - `ARRENDATARIO` sin `PROPIETARIO` → `409`;
  - auto-arriendo → `409`;
  - solape → `409` (existente);
  - traspaso de `PROPIETARIO` → cierra el anterior (existente).

## 6. Fuera de alcance

- Monto/cobro del arriendo (pendiente F6 de `ACCIONES_PENDIENTES.md`).
- Autoservicio del residente para declarar arriendos.
- Migración automática de los 48 bienes existentes (se hace desde la vista de
  Bienes del frontend, con confirmación).
