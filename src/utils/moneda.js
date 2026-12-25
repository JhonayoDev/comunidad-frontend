const formateadorCLP = new Intl.NumberFormat("es-CL", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

function formateadorPorcentaje(decimales) {
  return new Intl.NumberFormat("es-CL", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimales,
  });
}

export function formatearCLP(monto) {
  const numero = Number(monto);
  if (!Number.isFinite(numero)) return "$0";
  const entero = Math.round(numero);
  if (entero === 0) return "$0";
  const abs = formateadorCLP.format(Math.abs(entero));
  return entero < 0 ? `-$${abs}` : `$${abs}`;
}

export function esMontoCLPValido(monto, max = 9_999_999_999) {
  return (
    typeof monto === "number" &&
    Number.isSafeInteger(monto) &&
    monto >= 0 &&
    monto <= max
  );
}

export function formatearPorcentaje(valor, decimales = 0) {
  const numero = Number(valor);
  if (!Number.isFinite(numero)) return "0%";
  const dec = Math.max(0, Math.trunc(Number(decimales) || 0));
  const redondeado = Number(numero.toFixed(dec));
  const texto = formateadorPorcentaje(dec).format(redondeado === 0 ? 0 : redondeado);
  return `${texto}%`;
}
