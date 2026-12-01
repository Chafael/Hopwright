import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sugerirPar } from "../../frontend/src/lib/sugerirPar.js";

// La pantalla de un incidente propone una salida y una llegada a cada lado del punto para enseñar el desvío.
// Se prueba sobre la red real que carga Neo4j (database/graph/data/01_red_chiapas.cypher).
const cypher = readFileSync(new URL("../../database/graph/data/01_red_chiapas.cypher", import.meta.url), "utf8");
const puntos = [...cypher.matchAll(/\{id(?:Ciudad)?: '([^']+)', nombre: '([^']+)'[^}]*?lat: ([\d.-]+), lon: ([\d.-]+)/g)].map((m) => ({
  idPunto: m[1],
  nombre: m[2],
  tipo: (m[1].startsWith("INT-") ? "Interseccion" : m[1].startsWith("EST-") ? "Estacion" : "Ciudad") as "Ciudad" | "Interseccion" | "Estacion",
  latitud: Number(m[3]),
  longitud: Number(m[4]),
}));
const tramos = [...cypher.matchAll(/\{a: '([^']+)', b: '([^']+)', km: ([\d.]+), min: (\d+)/g)].map((m) => ({
  desde: m[1], hasta: m[2], tipo: "CARRETERA" as const, tipoVia: null, abierto: true, distanciaKm: Number(m[3]), tiempoMin: Number(m[4]), costoCaseta: 0,
}));
const mapa = { puntos, tramos, incidentes: [], vehiculos: [] };

describe("sugerirPar", () => {
  it("para la caseta de Chiapa de Corzo propone San Cristóbal y Tuxtla, una de cada lado", () => {
    expect(new Set(sugerirPar(mapa, "INT-CHC"))).toEqual(new Set(["07078", "07101"]));
  });

  it("si se cierra Suchiapa propone de Villaflores a Tuxtla, el viaje que normalmente pasa por ahí", () => {
    expect(sugerirPar(mapa, "07086")).toEqual(["07108", "07101"]);
  });

  it("nunca propone el mismo punto del incidente", () => {
    for (const p of ["07094", "INT-OXC", "07089"]) {
      const par = sugerirPar(mapa, p);
      expect(par).not.toBeNull();
      expect(par).not.toContain(p);
      expect(par![0]).not.toBe(par![1]);
    }
  });

  it("si el punto no tiene vecinos no propone nada", () => {
    expect(sugerirPar(mapa, "NO-EXISTE")).toBeNull();
  });
});
