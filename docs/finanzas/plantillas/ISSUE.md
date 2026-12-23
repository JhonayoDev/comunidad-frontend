## [<ID>] <título corto>

**Repo:** backend | frontend · **Tipo:** migración | backend | frontend | test | infra · **Tamaño:** S | M
**Depende de:** <IDs o "ninguno"> · **Modo:** supervisado | autonomo
**Reglas aplicables:** R1, R2, R4, R25–R30, <otras>
**Decisiones relacionadas:** <DA…>

### Objetivo
<1–2 líneas: qué queda funcionando al terminar>

### Lectura obligatoria (y nada más)
- `<ruta>` (<qué buscar / líneas>)
- `docs/finanzas/MAESTRO.md` sección <n> (solo ese rango)

### Alcance (hace)
1. 
2. 

### Fuera de alcance (no hace)
- 

### Archivos permitidos
Se listan también en `docs/finanzas/issues/<ID>.allowlist` (un patrón por línea, `**` permitido).
- `<patrón>`

### Contrato (si aplica)
<endpoints, JSON de ejemplo, códigos de error, permisos>

### Criterios de aceptación (verificables)
- [ ] <criterio> — verificación: `<comando o test>`
- [ ] 

### Pruebas requeridas
- `<NombreDeClaseTest>`: <qué prueba>

### Paradas específicas de este issue
- <situación que obliga a detenerse>

### Definición de hecho
- [ ] `scripts/verificar-finanzas.sh --issue <ID> --tests <Clases>` en PASS
- [ ] `docs/finanzas/ESTADO.md` actualizado
- [ ] PR abierto con la plantilla y comentario en el issue
