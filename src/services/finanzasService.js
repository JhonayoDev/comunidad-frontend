import api from "./api";

export const finanzasService = {
  dashboard(cid) {
    return api.get(`/condominios/${cid}/finanzas/dashboard`);
  },

  listarGastos(cid, params = {}) {
    return api.get(`/condominios/${cid}/finanzas/gastos`, { params });
  },

  /**
   * Crea un gasto. `config` opcional permite enviar la cabecera Idempotency-Key.
   */
  crearGasto(cid, data, config) {
    return api.post(`/condominios/${cid}/finanzas/gastos`, data, config);
  },

  /**
   * Anula un gasto. `config` opcional permite enviar la cabecera Idempotency-Key.
   */
  anularGasto(cid, id, motivo, config) {
    return api.patch(`/condominios/${cid}/finanzas/gastos/${id}/anular`, { motivo }, config);
  },

  listarCuentas(cid) {
    return api.get(`/condominios/${cid}/finanzas/cuentas`);
  },

  /**
   * Crea una cuenta. `config` opcional permite enviar la cabecera Idempotency-Key.
   */
  crearCuenta(cid, data, config) {
    return api.post(`/condominios/${cid}/finanzas/cuentas`, data, config);
  },

  /**
   * Actualiza una cuenta. `config` opcional permite enviar la cabecera Idempotency-Key.
   */
  actualizarCuenta(cid, id, data, config) {
    return api.put(`/condominios/${cid}/finanzas/cuentas/${id}`, data, config);
  },

  /**
   * Desactiva una cuenta. `config` opcional permite enviar la cabecera Idempotency-Key.
   */
  desactivarCuenta(cid, id, config) {
    return api.patch(`/condominios/${cid}/finanzas/cuentas/${id}/desactivar`, undefined, config);
  },

  listarCategorias(cid, params = {}) {
    return api.get(`/condominios/${cid}/finanzas/categorias`, { params });
  },

  /**
   * Crea una categoría. `config` opcional permite enviar la cabecera Idempotency-Key.
   */
  crearCategoria(cid, data, config) {
    return api.post(`/condominios/${cid}/finanzas/categorias`, data, config);
  },

  /**
   * Elimina una categoría. `config` opcional permite enviar la cabecera Idempotency-Key.
   */
  eliminarCategoria(cid, id, config) {
    return api.delete(`/condominios/${cid}/finanzas/categorias/${id}`, config);
  },

  listarLedger(cid, params = {}) {
    return api.get(`/condominios/${cid}/finanzas/ledger`, { params });
  },

  listarGastosComunes(cid) {
    return api.get(`/condominios/${cid}/gastos-comunes`);
  },

  obtenerGastoComun(cid, id) {
    return api.get(`/condominios/${cid}/gastos-comunes/${id}`);
  },

  /**
   * Crea un gasto común. `config` opcional permite enviar la cabecera Idempotency-Key.
   */
  crearGastoComun(cid, data, config) {
    return api.post(`/condominios/${cid}/gastos-comunes`, data, config);
  },

  listarCargosAdicionales(cid, params = {}) {
    return api.get(`/condominios/${cid}/finanzas/cargos-adicionales`, { params });
  },

  /**
   * Crea un cargo adicional. `config` opcional permite enviar la cabecera Idempotency-Key.
   */
  crearCargoAdicional(cid, data, config) {
    return api.post(`/condominios/${cid}/finanzas/cargos-adicionales`, data, config);
  },

  /**
   * Anula un cargo adicional. `config` opcional permite enviar la cabecera Idempotency-Key.
   */
  anularCargoAdicional(cid, id, motivo, config) {
    return api.patch(`/condominios/${cid}/finanzas/cargos-adicionales/${id}/anular`, { motivo }, config);
  },

  listarPagos(cid, params = {}) {
    return api.get(`/condominios/${cid}/finanzas/pagos`, { params });
  },

  /**
   * Crea un pago. `config` opcional permite enviar la cabecera Idempotency-Key.
   */
  crearPago(cid, data, config) {
    return api.post(`/condominios/${cid}/finanzas/pagos`, data, config);
  },

  listarPlantillas(cid) {
    return api.get(`/condominios/${cid}/finanzas/plantillas-gasto`);
  },

  /**
   * Crea una plantilla. `config` opcional permite enviar la cabecera Idempotency-Key.
   */
  crearPlantilla(cid, data, config) {
    return api.post(`/condominios/${cid}/finanzas/plantillas-gasto`, data, config);
  },

  /**
   * Actualiza una plantilla. `config` opcional permite enviar la cabecera Idempotency-Key.
   */
  actualizarPlantilla(cid, id, data, config) {
    return api.put(`/condominios/${cid}/finanzas/plantillas-gasto/${id}`, data, config);
  },

  /**
   * Elimina una plantilla. `config` opcional permite enviar la cabecera Idempotency-Key.
   */
  eliminarPlantilla(cid, id, config) {
    return api.delete(`/condominios/${cid}/finanzas/plantillas-gasto/${id}`, config);
  },
};
