let cachedToken = null;

const API_URLS = {
  test: "https://apitest.correoargentino.com.ar/micorreo/v1",
  prod: "https://api.correoargentino.com.ar/micorreo/v1",
};

function jsonResponse(request, env, body, status = 200, extraHeaders = {}) {
  const origin = request.headers.get("Origin");
  const allowedOrigins = (env.FRONT_ORIGIN || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "600",
    ...extraHeaders,
  };
  if (origin && allowedOrigins.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return new Response(JSON.stringify(body), { status, headers });
}

function emptyResponse(request, env, status) {
  const origin = request.headers.get("Origin");
  const allowedOrigins = (env.FRONT_ORIGIN || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  const headers = {
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "600",
  };
  if (origin && allowedOrigins.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return new Response(null, { status, headers });
}

function isOriginAllowed(request, env) {
  const origin = request.headers.get("Origin");
  if (!origin) return true;
  return (env.FRONT_ORIGIN || "")
    .split(",")
    .map((value) => value.trim())
    .includes(origin);
}

function getApiBaseUrl(env) {
  const apiUrl = API_URLS[env.CORREO_ENV];
  if (!apiUrl) throw new Error("CORREO_ENV debe ser test o prod.");
  return apiUrl;
}

function encodeBasicCredentials(username, password) {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function parseJsonResponse(response) {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("MiCorreo devolvió una respuesta inválida.");
  }
}

async function getToken(env, force = false) {
  if (cachedToken && !force) return cachedToken;
  if (!env.CORREO_USER || !env.CORREO_PASSWORD) {
    throw new Error("Faltan las credenciales de MiCorreo.");
  }

  const response = await fetch(`${getApiBaseUrl(env)}/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${encodeBasicCredentials(env.CORREO_USER, env.CORREO_PASSWORD)}`,
    },
  });
  const data = await parseJsonResponse(response);
  if (!response.ok || typeof data.token !== "string" || !data.token) {
    throw new Error(`No se pudo obtener el token de MiCorreo (${response.status}).`);
  }
  cachedToken = data.token;
  return cachedToken;
}

async function correo(env, path, options = {}, retry = true) {
  const headers = new Headers(options.headers || {});
  headers.set("Content-Type", "application/json");
  headers.set("Authorization", `Bearer ${await getToken(env)}`);

  const response = await fetch(`${getApiBaseUrl(env)}${path}`, {
    ...options,
    headers,
  });
  if (response.status === 401 && retry) {
    cachedToken = null;
    await getToken(env, true);
    return correo(env, path, options, false);
  }

  const data = await parseJsonResponse(response);
  if (!response.ok) {
    throw new Error(`MiCorreo respondió con HTTP ${response.status}.`);
  }
  return data;
}

async function getCustomerId(env) {
  if (env.CORREO_CUSTOMER_ID) return env.CORREO_CUSTOMER_ID;
  if (!env.CORREO_EMAIL || !env.CORREO_EMAIL_PASSWORD) {
    throw new Error("Falta configurar CORREO_CUSTOMER_ID en el Worker.");
  }

  const data = await correo(env, "/users/validate", {
    method: "POST",
    body: JSON.stringify({
      email: env.CORREO_EMAIL,
      password: env.CORREO_EMAIL_PASSWORD,
    }),
  });
  if (!data.customerId) throw new Error("MiCorreo no devolvió customerId.");
  return data.customerId;
}

async function readJsonBody(request) {
  const contentLength = Number(request.headers.get("Content-Length") || 0);
  if (contentLength > 4096) return { error: "El cuerpo de la solicitud es demasiado grande." };

  const text = await request.text();
  if (text.length > 4096) return { error: "El cuerpo de la solicitud es demasiado grande." };
  try {
    return { value: text ? JSON.parse(text) : null };
  } catch {
    return { error: "El cuerpo debe ser JSON válido." };
  }
}

async function applyRateLimit(request, env) {
  if (!env.API_RATE_LIMITER) throw new Error("Falta configurar el límite de solicitudes.");
  const ipAddress = request.headers.get("CF-Connecting-IP") || "local";
  return env.API_RATE_LIMITER.limit({ key: ipAddress });
}

async function quoteShipping(request, env) {
  const parsedBody = await readJsonBody(request);
  if (parsedBody.error) {
    return jsonResponse(request, env, { message: parsedBody.error }, 400);
  }
  const body = parsedBody.value;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return jsonResponse(request, env, { message: "Faltan los datos de la cotización." }, 400);
  }

  const postalCode = String(body.postalCode || "").trim();
  if (!/^\d{4}$/.test(postalCode)) {
    return jsonResponse(request, env, { message: "Ingresá un código postal de 4 dígitos." }, 400);
  }

  const dimensions = [body.weight, body.height, body.width, body.length].map(Number);
  const [weight, height, width, length] = dimensions;
  if (dimensions.some((value) => !Number.isFinite(value) || value <= 0)) {
    return jsonResponse(request, env, { message: "Peso y medidas inválidos." }, 400);
  }
  if (weight > 50000 || [height, width, length].some((value) => value > 200)
    || height + width + length > 300) {
    return jsonResponse(request, env, { message: "El paquete supera los límites de Correo Argentino." }, 400);
  }
  if (!/^\d{4}$/.test(String(env.CP_ORIGEN || ""))) {
    return jsonResponse(request, env, { message: "El código postal de origen no está configurado." }, 503);
  }

  const data = await correo(env, "/rates", {
    method: "POST",
    body: JSON.stringify({
      customerId: await getCustomerId(env),
      postalCodeOrigin: env.CP_ORIGEN,
      postalCodeDestination: postalCode,
      dimensions: {
        weight: Math.round(weight),
        height: Math.round(height),
        width: Math.round(width),
        length: Math.round(length),
      },
    }),
  });
  if (!Array.isArray(data.rates)) throw new Error("MiCorreo no devolvió tarifas.");
  return jsonResponse(request, env, data.rates);
}

async function listAgencies(request, env, provinceCode) {
  if (!/^[A-Za-z0-9]{1,3}$/.test(provinceCode)) {
    return jsonResponse(request, env, { message: "Código de provincia inválido." }, 400);
  }
  const params = new URLSearchParams({
    customerId: await getCustomerId(env),
    provinceCode,
  });
  const data = await correo(env, `/agencies?${params}`);
  return jsonResponse(request, env, data);
}

export async function handleRequest(request, env) {
  if (!isOriginAllowed(request, env)) {
    return jsonResponse(request, env, { message: "Origen no permitido." }, 403);
  }
  if (request.method === "OPTIONS") {
    return emptyResponse(request, env, 204);
  }

  const { pathname } = new URL(request.url);
  const isQuote = pathname === "/envio/cotizar";
  const agencyMatch = pathname.match(/^\/envio\/sucursales\/([^/]+)$/);
  if (!isQuote && !agencyMatch) {
    return jsonResponse(request, env, { message: "Ruta no encontrada." }, 404);
  }
  if ((isQuote && request.method !== "POST") || (agencyMatch && request.method !== "GET")) {
    return jsonResponse(request, env, { message: "Método no permitido." }, 405, {
      Allow: isQuote ? "POST, OPTIONS" : "GET, OPTIONS",
    });
  }

  try {
    const { success } = await applyRateLimit(request, env);
    if (!success) {
      return jsonResponse(request, env, { message: "Demasiadas solicitudes. Probá de nuevo más tarde." }, 429, {
        "Retry-After": "60",
      });
    }
    if (isQuote) return await quoteShipping(request, env);
    return await listAgencies(request, env, agencyMatch[1]);
  } catch (error) {
    console.error("Error en API de envíos:", error.message);
    return jsonResponse(request, env, { message: "No pudimos completar la solicitud ahora." }, 502);
  }
}

export default {
  fetch: handleRequest,
};
