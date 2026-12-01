import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { construirApp } from "../../backend/src/server.js";

// La interfaz corre en otro origen (localhost:5173), así que el navegador pregunta antes de cada PATCH,
// PUT o DELETE. Si la respuesta no los incluye, la petición nunca llega a la API.
describe("CORS", () => {
  let app: FastifyInstance;
  beforeAll(async () => {
    app = await construirApp();
    await app.ready();
  });
  afterAll(async () => {
    await app.close().catch(() => undefined);
  });

  for (const metodo of ["PATCH", "PUT", "DELETE"]) {
    it(`permite ${metodo} desde la interfaz`, async () => {
      const r = await app.inject({
        method: "OPTIONS",
        url: "/vehiculos/CHP-1001/ubicacion",
        headers: { origin: "http://localhost:5173", "access-control-request-method": metodo },
      });
      expect(r.statusCode).toBe(204);
      expect(String(r.headers["access-control-allow-methods"])).toContain(metodo);
    });
  }
});
