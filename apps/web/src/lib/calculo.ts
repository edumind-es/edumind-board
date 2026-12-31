// Estrategias de cálculo (sin React ni Konva): dado un cálculo, devuelve el
// plan de pasos que el widget «Cálculo» va revelando uno a uno en la
// pizarra. La idea de fondo es la misma en todas las operaciones: no hay
// que aprender tablas nuevas, hay que DESCOMPONER los números (propiedad
// distributiva, valor posicional) y hacerlo visible.
//
// Se prueba aparte (calculo.test.ts) y lo comparten el widget y el
// Inspector, que necesita saber cuántos pasos hay.

export type OperacionCalculo = "suma" | "resta" | "multiplicacion" | "division" | "potencia" | "raiz";
export type EstrategiaCalculo = "descomponer" | "atajo";

export type DatosCalculo = {
  operacion: OperacionCalculo;
  a: number;
  b: number;
  estrategia: EstrategiaCalculo;
};

/** Apoyo visual que acompaña a los pasos (el widget decide si lo pinta). */
export type VisualCalculo =
  // Modelo de área: un rectángulo partido en trozos, uno por producto parcial.
  // El producto k (columnas por filas, fila dentro de columna) se destapa
  // cuando se ha revelado el paso `primerProducto + k`.
  | { tipo: "area"; columnas: number[]; filas: number[]; primerProducto: number }
  // Tabla posicional: las cifras suben `lugares` lugares al multiplicar por 10ⁿ.
  | { tipo: "posicional"; antes: number; despues: number; lugares: number }
  // Un cuadrado de lado `lado`: potencia de exponente 2 o raíz cuadrada.
  | { tipo: "cuadrado"; lado: number; area: number; sobra: number };

export type PlanCalculo = {
  /** Nombre de la estrategia que se está viendo. */
  titulo: string;
  /** El cálculo tal cual: «23 × 14». */
  expresion: string;
  /** Pasos en orden; el widget enseña los `paso` primeros. */
  pasos: string[];
  /** Lo que se escribe tras el «=» cuando están todos los pasos a la vista. */
  resultado: string;
  /** Algo que el docente debe saber: no hay atajo, se han cambiado de orden… */
  aviso?: string;
  visual?: VisualCalculo;
};

export const MAX_PASOS_CALCULO = 40;
/** Límites de los números que admite la pizarra (más cifras no se leen desde el fondo). */
export const MAX_OPERANDO_CALCULO = 99_999;
export const MAX_EXPONENTE_CALCULO = 10;

const SUPERINDICES = "⁰¹²³⁴⁵⁶⁷⁸⁹";
export function superindice(n: number): string {
  return String(Math.abs(Math.trunc(n))).split("").map((c) => SUPERINDICES[Number(c)]).join("");
}

/** 234 → [200, 30, 4]. Los ceros no cuentan: 205 → [200, 5]. */
export function partes(n: number): number[] {
  const entero = Math.abs(Math.trunc(n));
  if (entero === 0) return [0];
  return String(entero)
    .split("")
    .map((cifra, i, todas) => Number(cifra) * 10 ** (todas.length - 1 - i))
    .filter((parte) => parte > 0);
}

/** 10, 100, 1000… → cuántos ceros; el resto → null. */
export function potenciaDeDiez(n: number): number | null {
  if (n < 10 || !Number.isInteger(n)) return null;
  const ceros = Math.round(Math.log10(n));
  return 10 ** ceros === n ? ceros : null;
}

const sumaDe = (valores: number[]) => valores.join(" + ");

// ── Suma ────────────────────────────────────────────────────────────────────

function sumaDescomponer(a: number, b: number): PlanCalculo {
  const pa = partes(a);
  const pb = partes(b);
  const pasos: string[] = [];
  if (pa.length > 1) pasos.push(`${a} = ${sumaDe(pa)}`);
  if (pb.length > 1) pasos.push(`${b} = ${sumaDe(pb)}`);
  // Se suman los trozos del mismo orden: centenas con centenas, decenas con decenas…
  const lugares = Math.max(String(a).length, String(b).length);
  const sumandos: number[] = [];
  for (let lugar = lugares - 1; lugar >= 0; lugar -= 1) {
    const valor = 10 ** lugar;
    const xa = pa.find((p) => p >= valor && p < valor * 10) ?? 0;
    const xb = pb.find((p) => p >= valor && p < valor * 10) ?? 0;
    if (xa && xb) {
      pasos.push(`${xa} + ${xb} = ${xa + xb}`);
      sumandos.push(xa + xb);
    } else if (xa || xb) {
      sumandos.push(xa || xb);
    }
  }
  if (sumandos.length > 1) pasos.push(`${sumaDe(sumandos)} = ${a + b}`);
  if (pasos.length === 0) pasos.push(`${a} + ${b} = ${a + b}`);
  return { titulo: "Sumar descomponiendo", expresion: `${a} + ${b}`, pasos, resultado: String(a + b) };
}

/**
 * Número redondo más cercano por arriba que esté «cerca»: 38 → 40, 98 → 100,
 * 95 → 100. Devuelve null si b ya es redondo o está lejos de serlo (entonces
 * compensar no ahorra nada).
 */
export function redondoCercano(b: number): { redondo: number; diferencia: number } | null {
  let mejor: { redondo: number; diferencia: number } | null = null;
  for (const t of [10, 100, 1000, 10_000]) {
    const redondo = Math.ceil(b / t) * t;
    const diferencia = redondo - b;
    if (diferencia <= 0 || diferencia > t * 0.4) continue;
    if (!mejor || diferencia < mejor.diferencia) mejor = { redondo, diferencia };
  }
  return mejor;
}

function sumaCompensar(a: number, b: number): PlanCalculo {
  const cerca = redondoCercano(b) ? b : redondoCercano(a) ? a : null;
  if (cerca === null) {
    return { ...sumaDescomponer(a, b), aviso: `Ni ${a} ni ${b} están cerca de un número redondo: mejor descomponer.` };
  }
  const otro = cerca === b ? a : b;
  const { redondo, diferencia } = redondoCercano(cerca)!;
  const pasos = [
    `${cerca} está cerca de ${redondo} (le faltan ${diferencia})`,
    `${otro} + ${redondo} = ${otro + redondo}`,
    `${otro + redondo} − ${diferencia} = ${a + b}`
  ];
  return { titulo: "Sumar redondeando y compensando", expresion: `${a} + ${b}`, pasos, resultado: String(a + b) };
}

// ── Resta ───────────────────────────────────────────────────────────────────

function ordenarResta(a: number, b: number) {
  if (a >= b) return { mayor: a, menor: b, aviso: undefined };
  return { mayor: b, menor: a, aviso: `${a} es menor que ${b}: se restan al revés.` };
}

function restaDescomponer(a: number, b: number): PlanCalculo {
  const { mayor, menor, aviso } = ordenarResta(a, b);
  const pm = partes(menor);
  const pasos: string[] = [];
  if (pm.length > 1) pasos.push(`${menor} = ${sumaDe(pm)}`);
  // Se quita el sustraendo a trozos, de mayor a menor.
  let resto = mayor;
  for (const parte of pm) {
    pasos.push(`${resto} − ${parte} = ${resto - parte}`);
    resto -= parte;
  }
  return { titulo: "Restar descomponiendo", expresion: `${mayor} − ${menor}`, pasos, resultado: String(mayor - menor), aviso };
}

function restaCompensar(a: number, b: number): PlanCalculo {
  const { mayor, menor, aviso } = ordenarResta(a, b);
  const cerca = redondoCercano(menor);
  if (!cerca) {
    return { ...restaDescomponer(a, b), aviso: aviso ?? `${menor} no está cerca de un número redondo: mejor descomponer.` };
  }
  const { redondo, diferencia } = cerca;
  const pasos = [
    `${menor} está cerca de ${redondo} (le faltan ${diferencia})`,
    `${mayor} − ${redondo} = ${mayor - redondo}`,
    `Hemos quitado ${diferencia} de más: ${mayor - redondo} + ${diferencia} = ${mayor - menor}`
  ];
  return { titulo: "Restar redondeando y compensando", expresion: `${mayor} − ${menor}`, pasos, resultado: String(mayor - menor), aviso };
}

// ── Multiplicación ──────────────────────────────────────────────────────────

/** Multiplicar por 10, 100, 1000: cada cifra sube un lugar en la tabla posicional. */
function multiplicarPorDiez(n: number, ceros: number): PlanCalculo {
  const potencia = 10 ** ceros;
  const nombre = ceros === 1 ? "decena" : ceros === 2 ? "centena" : "unidad de millar";
  const pasos = [
    `×${potencia}: cada unidad se convierte en una ${nombre}`,
    `Las cifras suben ${ceros === 1 ? "un lugar" : `${ceros} lugares`} y se rellenan con ${ceros === 1 ? "un cero" : `${ceros} ceros`}`,
    `${n} × ${potencia} = ${n * potencia}`
  ];
  return {
    titulo: "Multiplicar por 10, 100, 1000",
    expresion: `${n} × ${potencia}`,
    pasos,
    resultado: String(n * potencia),
    visual: { tipo: "posicional", antes: n, despues: n * potencia, lugares: ceros }
  };
}

function multiplicacionDescomponer(a: number, b: number): PlanCalculo {
  const expresion = `${a} × ${b}`;
  if (a === 0 || b === 0) {
    return { titulo: "Multiplicar por cero", expresion, pasos: ["Cualquier número multiplicado por 0 da 0"], resultado: "0" };
  }
  const cerosB = potenciaDeDiez(b);
  if (cerosB !== null) return multiplicarPorDiez(a, cerosB);
  const cerosA = potenciaDeDiez(a);
  if (cerosA !== null) return { ...multiplicarPorDiez(b, cerosA), expresion };

  const columnas = partes(a);
  const filas = partes(b);
  const pasos: string[] = [];
  if (columnas.length > 1) pasos.push(`${a} = ${sumaDe(columnas)}`);
  if (filas.length > 1) pasos.push(`${b} = ${sumaDe(filas)}`);
  const productos = columnas.flatMap((c) => filas.map((f) => ({ c, f, valor: c * f })));
  if (productos.length === 1) {
    return { titulo: "Multiplicar", expresion, pasos: [`${a} × ${b} = ${a * b}`], resultado: String(a * b) };
  }
  pasos.push(`${expresion} = ${productos.map((p) => `${p.c} × ${p.f}`).join(" + ")}`);
  const primerProducto = pasos.length;
  for (const p of productos) pasos.push(`${p.c} × ${p.f} = ${p.valor}`);
  pasos.push(`${sumaDe(productos.map((p) => p.valor))} = ${a * b}`);
  return {
    titulo: "Multiplicar descomponiendo (propiedad distributiva)",
    expresion,
    pasos,
    resultado: String(a * b),
    visual: { tipo: "area", columnas, filas, primerProducto }
  };
}

/** Atajos derivados de la tabla del 10, que ya dominan. */
type Atajo = { regla: string; pasos: (n: number) => string[] };
const ATAJOS: Record<number, Atajo> = {
  5: { regla: "×5 = la mitad de ×10", pasos: (n) => [`${n} × 10 = ${n * 10}`, `La mitad de ${n * 10} es ${n * 5}`] },
  9: { regla: "×9 = ×10 − ×1", pasos: (n) => [`${n} × 10 = ${n * 10}`, `${n * 10} − ${n} = ${n * 9}`] },
  11: { regla: "×11 = ×10 + ×1", pasos: (n) => [`${n} × 10 = ${n * 10}`, `${n * 10} + ${n} = ${n * 11}`] },
  12: { regla: "×12 = ×10 + ×2", pasos: (n) => [`${n} × 10 = ${n * 10}`, `${n} × 2 = ${n * 2}`, `${n * 10} + ${n * 2} = ${n * 12}`] },
  15: { regla: "×15 = ×10 + la mitad de ×10", pasos: (n) => [`${n} × 10 = ${n * 10}`, `La mitad de ${n * 10} es ${n * 5}`, `${n * 10} + ${n * 5} = ${n * 15}`] },
  19: { regla: "×19 = ×20 − ×1", pasos: (n) => [`${n} × 20 = ${n * 20}`, `${n * 20} − ${n} = ${n * 19}`] },
  20: { regla: "×20 = el doble de ×10", pasos: (n) => [`${n} × 10 = ${n * 10}`, `El doble de ${n * 10} es ${n * 20}`] },
  21: { regla: "×21 = ×20 + ×1", pasos: (n) => [`${n} × 20 = ${n * 20}`, `${n * 20} + ${n} = ${n * 21}`] },
  25: { regla: "×25 = ×100 ÷ 4", pasos: (n) => [`${n} × 100 = ${n * 100}`, `${n * 100} ÷ 4 = ${n * 25}`] },
  50: { regla: "×50 = la mitad de ×100", pasos: (n) => [`${n} × 100 = ${n * 100}`, `La mitad de ${n * 100} es ${n * 50}`] },
  99: { regla: "×99 = ×100 − ×1", pasos: (n) => [`${n} × 100 = ${n * 100}`, `${n * 100} − ${n} = ${n * 99}`] },
  101: { regla: "×101 = ×100 + ×1", pasos: (n) => [`${n} × 100 = ${n * 100}`, `${n * 100} + ${n} = ${n * 101}`] }
};
export const FACTORES_CON_ATAJO = Object.keys(ATAJOS).map(Number);

function multiplicacionAtajo(a: number, b: number): PlanCalculo {
  const expresion = `${a} × ${b}`;
  if (a === 0 || b === 0) return multiplicacionDescomponer(a, b);
  // El atajo va sobre el factor que lo tiene; da igual el orden (conmutativa).
  const [factor, otro] = ATAJOS[b] ? [b, a] : ATAJOS[a] ? [a, b] : [null, null];
  if (factor !== null && otro !== null) {
    const atajo = ATAJOS[factor]!;
    return { titulo: `Atajo: ${atajo.regla}`, expresion, pasos: [atajo.regla, ...atajo.pasos(otro)], resultado: String(a * b) };
  }
  // Sin atajo de tabla: redondear y compensar (7 × 18 = 7 × 20 − 7 × 2). Solo
  // con factores de dos cifras o más: los de una cifra ya son la tabla.
  const redondeable = (n: number) => n >= 10 && redondoCercano(n) !== null;
  const cerca = redondeable(b) ? { f: b, o: a } : redondeable(a) ? { f: a, o: b } : null;
  if (cerca) {
    const { redondo, diferencia } = redondoCercano(cerca.f)!;
    const pasos = [
      `×${cerca.f} = ×${redondo} − ×${diferencia}`,
      `${cerca.o} × ${redondo} = ${cerca.o * redondo}`,
      `${cerca.o} × ${diferencia} = ${cerca.o * diferencia}`,
      `${cerca.o * redondo} − ${cerca.o * diferencia} = ${a * b}`
    ];
    return { titulo: "Atajo: redondear y compensar", expresion, pasos, resultado: String(a * b) };
  }
  return { ...multiplicacionDescomponer(a, b), aviso: `No hay atajo para ×${b}: se descompone.` };
}

// ── División ────────────────────────────────────────────────────────────────

/** Trozos «amigos» del dividendo: múltiplos redondos del divisor (96 = 80 + 16). */
export function trozosDivision(a: number, b: number): Array<{ trozo: number; cociente: number }> {
  const trozos: Array<{ trozo: number; cociente: number }> = [];
  let resto = a;
  while (resto >= b) {
    let potencia = 1;
    while (b * potencia * 10 <= resto) potencia *= 10;
    const cociente = Math.floor(resto / (b * potencia)) * potencia;
    trozos.push({ trozo: cociente * b, cociente });
    resto -= cociente * b;
  }
  return trozos;
}

function conResto(cociente: number, resto: number) {
  return resto ? `${cociente}, resto ${resto}` : String(cociente);
}

function divisionDescomponer(a: number, b: number): PlanCalculo {
  const expresion = `${a} ÷ ${b}`;
  if (b === 0) return { titulo: "Dividir", expresion, pasos: ["No se puede dividir entre 0"], resultado: "—" };
  if (a < b) {
    return { titulo: "Dividir", expresion, pasos: [`${a} es menor que ${b}: no cabe ni una vez`], resultado: conResto(0, a) };
  }
  const trozos = trozosDivision(a, b);
  const resto = a - trozos.reduce((s, t) => s + t.trozo, 0);
  if (trozos.length === 1 && !resto) {
    return { titulo: "Dividir", expresion, pasos: [`${a} ÷ ${b} = ${trozos[0]!.cociente}`], resultado: String(trozos[0]!.cociente) };
  }
  const pasos = [`${a} = ${sumaDe([...trozos.map((t) => t.trozo), ...(resto ? [resto] : [])])}`];
  for (const t of trozos) pasos.push(`${t.trozo} ÷ ${b} = ${t.cociente}`);
  const cociente = trozos.reduce((s, t) => s + t.cociente, 0);
  pasos.push(
    trozos.length > 1
      ? `${sumaDe(trozos.map((t) => t.cociente))} = ${cociente}${resto ? `, y sobran ${resto}` : ""}`
      : `Cociente ${cociente}${resto ? `, y sobran ${resto}` : ""}`
  );
  return { titulo: "Dividir a trozos (cocientes parciales)", expresion, pasos, resultado: conResto(cociente, resto) };
}

const ATAJOS_DIVISION: Record<number, Atajo> = {
  4: { regla: "÷4 = la mitad de la mitad", pasos: (n) => [`La mitad de ${n} es ${n / 2}`, `La mitad de ${n / 2} es ${n / 4}`] },
  5: { regla: "÷5 = el doble y ÷10", pasos: (n) => [`El doble de ${n} es ${n * 2}`, `${n * 2} ÷ 10 = ${n / 5}`] },
  8: { regla: "÷8 = la mitad tres veces", pasos: (n) => [`La mitad de ${n} es ${n / 2}`, `La mitad de ${n / 2} es ${n / 4}`, `La mitad de ${n / 4} es ${n / 8}`] },
  20: { regla: "÷20 = ÷10 y la mitad", pasos: (n) => [`${n} ÷ 10 = ${n / 10}`, `La mitad de ${n / 10} es ${n / 20}`] },
  25: { regla: "÷25 = ×4 y ÷100", pasos: (n) => [`${n} × 4 = ${n * 4}`, `${n * 4} ÷ 100 = ${n / 25}`] },
  50: { regla: "÷50 = el doble y ÷100", pasos: (n) => [`El doble de ${n} es ${n * 2}`, `${n * 2} ÷ 100 = ${n / 50}`] }
};

function divisionAtajo(a: number, b: number): PlanCalculo {
  const atajo = ATAJOS_DIVISION[b];
  if (!atajo || b === 0 || a % b !== 0) {
    const base = divisionDescomponer(a, b);
    if (b === 0 || a < b) return base;
    return { ...base, aviso: atajo ? `${a} no es múltiplo de ${b}: se hace a trozos.` : `No hay atajo para ÷${b}: se hace a trozos.` };
  }
  return { titulo: `Atajo: ${atajo.regla}`, expresion: `${a} ÷ ${b}`, pasos: [atajo.regla, ...atajo.pasos(a)], resultado: String(a / b) };
}

// ── Potencia ────────────────────────────────────────────────────────────────

function potencia(base: number, exponente: number): PlanCalculo {
  const expresion = `${base}${superindice(exponente)}`;
  if (exponente === 0) {
    return { titulo: "Potencia", expresion, pasos: ["Cualquier número elevado a 0 es 1"], resultado: "1" };
  }
  if (exponente === 1) {
    return { titulo: "Potencia", expresion, pasos: [`Elevado a 1 es el mismo número: ${base}`], resultado: String(base) };
  }
  const resultado = base ** exponente;
  if (resultado > Number.MAX_SAFE_INTEGER) {
    return { titulo: "Potencia", expresion, pasos: [`${expresion} es demasiado grande para la pizarra`], resultado: "…" };
  }
  const pasos = [`${expresion} = ${Array.from({ length: exponente }, () => base).join(" × ")}`];
  let acumulado = base;
  for (let i = 1; i < exponente; i += 1) {
    pasos.push(`${acumulado} × ${base} = ${acumulado * base}`);
    acumulado *= base;
  }
  return {
    titulo: exponente === 2 ? "Potencia: el cuadrado de un número" : "Potencia: producto repetido",
    expresion,
    pasos,
    resultado: String(resultado),
    visual: exponente === 2 ? { tipo: "cuadrado", lado: base, area: resultado, sobra: 0 } : undefined
  };
}

// ── Raíz ────────────────────────────────────────────────────────────────────

function raiz(radicando: number, indice: number): PlanCalculo {
  const cubica = indice === 3;
  const simbolo = cubica ? "∛" : "√";
  const expresion = `${simbolo}${radicando}`;
  const elevar = (n: number) => (cubica ? n * n * n : n * n);
  const producto = (n: number) => (cubica ? `${n} × ${n} × ${n}` : `${n} × ${n}`);
  let entera = Math.floor(cubica ? Math.cbrt(radicando) : Math.sqrt(radicando));
  // Corregir el redondeo de coma flotante en los bordes (p. ej. cbrt(27) = 2.9999…)
  while (elevar(entera + 1) <= radicando) entera += 1;
  while (entera > 0 && elevar(entera) > radicando) entera -= 1;
  const sobra = radicando - elevar(entera);
  const pasos = [
    cubica
      ? `${expresion}: buscamos un número que multiplicado tres veces por sí mismo dé ${radicando}`
      : `${expresion}: buscamos un número que multiplicado por sí mismo dé ${radicando}`
  ];
  for (let n = Math.max(1, entera - 2); n < entera; n += 1) {
    pasos.push(`${producto(n)} = ${elevar(n)}, se queda corto`);
  }
  if (sobra === 0) {
    pasos.push(`${producto(entera)} = ${radicando} ✓`);
  } else {
    pasos.push(`${producto(entera)} = ${elevar(entera)}, se queda corto`);
    pasos.push(`${producto(entera + 1)} = ${elevar(entera + 1)}, se pasa`);
    pasos.push(`${expresion} está entre ${entera} y ${entera + 1}: raíz entera ${entera}, sobran ${sobra}`);
  }
  return {
    titulo: cubica ? "Raíz cúbica por tanteo" : "Raíz cuadrada: el lado del cuadrado",
    expresion,
    pasos,
    resultado: conResto(entera, sobra),
    visual: cubica ? undefined : { tipo: "cuadrado", lado: entera, area: radicando, sobra }
  };
}

// ── Entrada ─────────────────────────────────────────────────────────────────

function limpiar(n: number, max: number) {
  return Math.max(0, Math.min(max, Math.trunc(Number.isFinite(n) ? n : 0)));
}

/** El plan de pasos de un cálculo. Nunca lanza: números raros se recortan. */
export function planificarCalculo(datos: DatosCalculo): PlanCalculo {
  const a = limpiar(datos.a, MAX_OPERANDO_CALCULO);
  const atajo = datos.estrategia === "atajo";
  switch (datos.operacion) {
    case "suma": {
      const b = limpiar(datos.b, MAX_OPERANDO_CALCULO);
      return atajo ? sumaCompensar(a, b) : sumaDescomponer(a, b);
    }
    case "resta": {
      const b = limpiar(datos.b, MAX_OPERANDO_CALCULO);
      return atajo ? restaCompensar(a, b) : restaDescomponer(a, b);
    }
    case "multiplicacion": {
      const b = limpiar(datos.b, MAX_OPERANDO_CALCULO);
      return atajo ? multiplicacionAtajo(a, b) : multiplicacionDescomponer(a, b);
    }
    case "division": {
      const b = limpiar(datos.b, MAX_OPERANDO_CALCULO);
      return atajo ? divisionAtajo(a, b) : divisionDescomponer(a, b);
    }
    case "potencia":
      return potencia(limpiar(datos.a, 999), limpiar(datos.b, MAX_EXPONENTE_CALCULO));
    case "raiz":
      return raiz(a, datos.b === 3 ? 3 : 2);
  }
}

/** Cuántos pasos se ven con `paso` pedido (el Inspector y los botones no se pasan). */
export function pasosVisibles(plan: PlanCalculo, paso: number): number {
  return Math.max(0, Math.min(plan.pasos.length, Math.trunc(paso)));
}
