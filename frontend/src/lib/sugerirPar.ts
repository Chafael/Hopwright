import type { Mapa } from "./api";

// Para enseñar cómo un incidente cambia una ruta hace falta una salida y una llegada cuyo camino pase por su punto.
// 1. Se toman las ciudades cercanas a cada lado del punto: se parte de cada vecino directo (sin regresar por el
//    punto) y se toma la ciudad más cercana de ese lado.
// 2. Para cada par se calcula aquí, con los minutos de los tramos que ya trae el mapa, la ruta más rápida con el
//    punto abierto y con el punto cerrado.
// 3. Solo sirven los pares cuya ruta pasa por el punto y que tienen otro camino si se cierra. Si Tuxtla está entre
//    ellos, se usa como llegada (es a donde va la mayoría de la carga) y la salida es la ciudad más lejana del otro
//    lado. Si no, se eligen las dos ciudades más conectadas, que son las de más paso. Es solo para proponer; la
//    ruta que se muestra la calcula la API con Neo4j.
const TUXTLA = "07101";

export function sugerirPar(mapa: Mapa, idPunto: string): [string, string] | null {
  const vecinos = new Map<string, Map<string, number>>();
  const unir = (a: string, b: string, min: number) => {
    if (!vecinos.has(a)) vecinos.set(a, new Map());
    const actual = vecinos.get(a)!.get(b);
    if (actual === undefined || min < actual) vecinos.get(a)!.set(b, min);
  };
  for (const t of mapa.tramos) {
    if (t.tipo !== "CARRETERA" || t.abierto === false) continue;
    unir(t.desde, t.hasta, t.tiempoMin);
    unir(t.hasta, t.desde, t.tiempoMin);
  }
  const esCiudad = new Set(mapa.puntos.filter((p) => p.tipo === "Ciudad").map((p) => p.idPunto));

  // La ciudad más cercana, en número de tramos, saliendo por un vecino sin pasar por el punto
  function ciudadPorEseLado(inicio: string): string | null {
    const vistos = new Set([idPunto, inicio]);
    let frente = [inicio];
    for (let saltos = 0; saltos < 4 && frente.length > 0; saltos++) {
      const encontrada = frente.find((p) => esCiudad.has(p));
      if (encontrada) return encontrada;
      const siguiente: string[] = [];
      for (const p of frente) for (const v of vecinos.get(p)?.keys() ?? []) if (!vistos.has(v)) (vistos.add(v), siguiente.push(v));
      frente = siguiente.sort();
    }
    return null;
  }

  // Dijkstra por minutos; regresa el tiempo y si el camino pasó por el punto (o null si no hay camino)
  function rutaMasRapida(origen: string, destino: string, cerrado: boolean): { minutos: number; pasa: boolean } | null {
    const dist = new Map<string, number>([[origen, 0]]);
    const previo = new Map<string, string>();
    const hechos = new Set<string>();
    for (;;) {
      let actual: string | null = null;
      for (const [p, d] of dist) if (!hechos.has(p) && (actual === null || d < dist.get(actual)!)) actual = p;
      if (actual === null) return null;
      if (actual === destino) break;
      hechos.add(actual);
      for (const [v, min] of vecinos.get(actual) ?? []) {
        if (cerrado && v === idPunto) continue;
        const nuevo = dist.get(actual)! + min;
        if (nuevo < (dist.get(v) ?? Infinity)) (dist.set(v, nuevo), previo.set(v, actual));
      }
    }
    let pasa = false;
    for (let p: string | undefined = destino; p !== undefined; p = previo.get(p)) if (p === idPunto) pasa = true;
    return { minutos: dist.get(destino)!, pasa };
  }

  const candidatas: string[] = [];
  for (const v of [...(vecinos.get(idPunto)?.keys() ?? [])].sort()) {
    const c = ciudadPorEseLado(v);
    if (c && c !== idPunto && !candidatas.includes(c)) candidatas.push(c);
  }
  if (candidatas.length < 2) return null;

  const pares: [string, string][] = [];
  for (let i = 0; i < candidatas.length; i++) {
    for (let j = i + 1; j < candidatas.length; j++) {
      const abierto = rutaMasRapida(candidatas[i], candidatas[j], false);
      if (!abierto?.pasa) continue;
      if (!rutaMasRapida(candidatas[i], candidatas[j], true)) continue; // sin otro camino no se ve el desvío
      pares.push([candidatas[i], candidatas[j]]);
    }
  }
  if (pares.length === 0) return [candidatas[0], candidatas[1]];

  const coordenadas = new Map(mapa.puntos.map((p) => [p.idPunto, [p.latitud ?? 0, p.longitud ?? 0] as const]));
  const lejania = (a: string, b: string) => {
    const [x, y] = [coordenadas.get(a)!, coordenadas.get(b)!];
    return (x[0] - y[0]) ** 2 + (x[1] - y[1]) ** 2;
  };
  const conTuxtla = pares.filter((p) => p.includes(TUXTLA));
  if (conTuxtla.length > 0) {
    const salida = conTuxtla
      .map((p) => (p[0] === TUXTLA ? p[1] : p[0]))
      .sort((a, b) => lejania(b, TUXTLA) - lejania(a, TUXTLA))[0];
    return [salida, TUXTLA];
  }
  const conexiones = (p: string) => vecinos.get(p)?.size ?? 0;
  return pares.sort((a, b) => conexiones(b[0]) + conexiones(b[1]) - conexiones(a[0]) - conexiones(a[1]))[0];
}
