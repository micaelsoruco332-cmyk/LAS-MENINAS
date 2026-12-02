import assert from "node:assert/strict";
import test from "node:test";
import { handleRequest } from "./index.js";

function createEnv(limit = { success: true }) {
  return {
    FRONT_ORIGIN: "https://shop.example",
    API_RATE_LIMITER: {
      limit: async () => limit,
    },
  };
}

function createRequest(path, { method = "GET", origin = "https://shop.example", body } = {}) {
  return new Request(`https://worker.example${path}`, {
    method,
    headers: {
      Origin: origin,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body,
  });
}

test("allows preflight only from the configured storefront origin", async () => {
  const response = await handleRequest(
    createRequest("/envio/cotizar", { method: "OPTIONS" }),
    createEnv(),
  );

  assert.equal(response.status, 204);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), "https://shop.example");
});

test("rejects requests from an unlisted origin", async () => {
  const response = await handleRequest(
    createRequest("/envio/cotizar", { method: "POST", origin: "https://other.example" }),
    createEnv(),
  );

  assert.equal(response.status, 403);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), null);
});

test("validates the postal code before calling Correo", async () => {
  const response = await handleRequest(
    createRequest("/envio/cotizar", {
      method: "POST",
      body: JSON.stringify({ postalCode: "12A4", weight: 300, height: 5, width: 15, length: 20 }),
    }),
    createEnv(),
  );

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { message: "Ingresá un código postal de 4 dígitos." });
});

test("rate limits quote requests before calling Correo", async () => {
  const response = await handleRequest(
    createRequest("/envio/cotizar", {
      method: "POST",
      body: JSON.stringify({ postalCode: "4600", weight: 300, height: 5, width: 15, length: 20 }),
    }),
    createEnv({ success: false }),
  );

  assert.equal(response.status, 429);
  assert.equal(response.headers.get("Retry-After"), "60");
});
