## [<ID>] <título>

Cierra <repo>#<N>.

### Qué cambia
- 

### Verificación
```
<pegar resumen de scripts/verificar-finanzas.sh>
```

### Checklist
- [ ] Solo archivos de la allowlist (el script lo comprueba)
- [ ] Sin migraciones antiguas modificadas
- [ ] Tests de aislamiento y permiso denegado (si hay endpoints)
- [ ] Sin `now()` sin Clock, sin double/float, sin SMTP/HTTP en transacciones
- [ ] `ESTADO.md` actualizado
- [ ] Desviaciones o BLOQUEOS registrados en el issue: <ninguno | enlace>
- [ ] El PR apunta a `develop` (nunca a `main`)
