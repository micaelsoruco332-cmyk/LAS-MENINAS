// Backend mínimo para cotizar envíos con la API MiCorreo de Correo Argentino.
// Las credenciales viven SOLO acá (variables de entorno), nunca en el React.
//
// Requisitos: Node 18+  ->  npm install express cors
// Variables de entorno (archivo .env o las de tu hosting):
//   CORREO_ENV          "test" o "prod"
//   CORREO_USER         usuario (userToken) que te da Correo para ese ambiente
//   CORREO_PASSWORD     contraseña (passwordToken) del mismo ambiente
//   CORREO_CUSTOMER_ID  tu customerId de MiCorreo (si no lo tenés, ver getCustomerId)
//   CORREO_EMAIL / CORREO_EMAIL_PASSWORD  email y clave de la cuenta MiCorreo (solo para getCustomerId)
//   CP_ORIGEN           código postal desde el que se despacha, ej. "4600"
//   FRONT_ORIGIN        URL de tu frontend, ej. "http://localhost:5173"

import express from "express";
import cors from "cors";

const BASE_URL =
  process.env.CORREO_ENV === "prod"
    ? "https://api.correoargentino.com.ar/micorreo/v1"
    : "https://apitest.correoargentino.com.ar/micorreo/v1";

let token = null;
let customerId = process.env.CORREO_CUSTOMER_ID || null;

// 1) Token JWT: se pide con Basic Auth (usuario:contraseña de Correo).
async function getToken(force = false) {
  if (token && !force) return token;
  const basic = Buffer.from(
    `${process.env.CORREO_USER}:${process.env.CORREO_PASSWORD}`
  ).toString("base64");
  const res = await fetch(`${BASE_URL}/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${basic}` },
  });
  if (!res.ok) throw new Error(`No se pudo obtener el token (${res.status})`);
  token = (await res.json()).token;
  return token;
}

// 2) Llamada autenticada. Si el token venció (401), pide uno nuevo y reintenta una vez.
async function correo(path, options = {}, retry = true) {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
      Authorization: `Bearer ${await getToken()}`,
    },
  });
  if (res.status === 401 && retry) {
    await getToken(true);
    return correo(path, options, false);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.message || `Error ${res.status}`);
    error.status = res.status;
    throw error;
  }
  return data;
}

// 3) Si no tenés el customerId a mano, se obtiene con el email y clave de MiCorreo.
async function getCustomerId() {
  if (customerId) return customerId;
  const data = await correo("/users/validate", {
    method: "POST",
    body: JSON.stringify({
      email: process.env.CORREO_EMAIL,
      password: process.env.CORREO_EMAIL_PASSWORD,
    }),
  });
  customerId = data.customerId;
  return customerId;
}

const app = express();
app.use(express.json());
app.use(cors({ origin: process.env.FRONT_ORIGIN || "http://localhost:5173" }));

// Cotizar envío. El front manda: { postalCode, weight, height, width, length }
// weight en gramos, medidas en cm. Límites de Correo: 50.000 g, 200 cm por lado, 300 cm sumando los tres.
app.post("/api/envio/cotizar", async (req, res) => {
  try {
    const { postalCode, weight, height, width, length } = req.body;
    const cp = String(postalCode || "").replace(/\D/g, "");
    if (cp.length !== 4) {
      return res.status(400).json({ message: "Ingresá un código postal de 4 dígitos." });
    }
    const dims = [weight, height, width, length].map(Number);
    if (dims.some((n) => !Number.isFinite(n) || n <= 0)) {
      return res.status(400).json({ message: "Peso y medidas inválidos." });
    }

    const data = await correo("/rates", {
      method: "POST",
      body: JSON.stringify({
        customerId: await getCustomerId(),
        postalCodeOrigin: process.env.CP_ORIGEN,
        postalCodeDestination: cp,
        // sin deliveredType, Correo devuelve domicilio (D) y sucursal (S)
        dimensions: {
          weight: Math.round(weight),
          height: Math.round(height),
          width: Math.round(width),
          length: Math.round(length),
        },
      }),
    });

    res.json(data.rates);
  } catch (error) {
    console.error("Cotización falló:", error.message);
    res.status(error.status || 500).json({ message: "No pudimos cotizar el envío ahora." });
  }
});

// Sucursales por provincia (código de provincia de Correo; Jujuy = "Y").
app.get("/api/envio/sucursales/:provinceCode", async (req, res) => {
  try {
    const params = new URLSearchParams({
      customerId: await getCustomerId(),
      provinceCode: req.params.provinceCode,
    });
    res.json(await correo(`/agencies?${params}`));
  } catch (error) {
    console.error("Sucursales falló:", error.message);
    res.status(error.status || 500).json({ message: "No pudimos traer las sucursales." });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Backend de envíos en http://localhost:${PORT}`));