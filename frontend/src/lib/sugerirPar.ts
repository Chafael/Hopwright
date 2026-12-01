import type { Mapa } from "./api";

// Para enseñar cómo un incidente cambia una ruta hace falta una salida y una llegada que pasen por su punto.
// Se buscan dos ciudades cercanas que estén en lados distintos del punto: se parte de cada vecino directo
// (sin regresar por el punto) y se toma la ciudad más cercana de cada lado.
export function sugerirPar(mapa: Mapa, idPunto: string): [string, string] | null {
  const vecinos = new Map<string, Set<string>>();
  for (const t of mapa.tramos) {
    if (t.tipo !== "CARRETERA") continue;
    if (!vecinos.has(t.desde)) vecinos.set(t.desde, new Set());
    if (!vecinos.has(t.hasta)) vecinos.set(t.hasta, new Set());
    vecinos.get(t.desde)!.add(t.hasta);
    vecinos.get(t.hasta)!.add(t.desde);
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
      for (const p of frente) for (const v of vecinos.get(p) ?? []) if (!vistos.has(v)) (vistos.add(v), siguiente.push(v));
      frente = siguiente.sort();
    }
    return null;
  }

  const candidatas: string[] = [];
  for (const v of [...(vecinos.get(idPunto) ?? [])].sort()) {
    const c = ciudadPorEseLado(v);
    if (c && !candidatas.includes(c)) candidatas.push(c);
  }
  if (candidatas.length < 2) return null;

  // De todas las ciudades encontradas, las dos más alejadas entre sí: así el punto queda en medio del camino
  const coordenadas = new Map(mapa.puntos.map((p) => [p.idPunto, [p.latitud ?? 0, p.longitud ?? 0] as const]));
  let mejor: [string, string] = [candidatas[0], candidatas[1]];
  let mayor = -1;
  for (let i = 0; i < candidatas.length; i++) {
    for (let j = i + 1; j < candidatas.length; j++) {
      const [a, b] = [coordenadas.get(candidatas[i])!, coordenadas.get(candidatas[j])!];
      const d = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
      if (d > mayor) (mayor = d), (mejor = [candidatas[i], candidatas[j]]);
    }
  }
  return mejor;
}
