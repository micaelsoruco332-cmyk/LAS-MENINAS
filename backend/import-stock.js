// Importa productos, precios, talles e inventario desde el catálogo Excel a Firestore.
//
// Uso, desde la raíz del proyecto:
//   node --env-file=backend/.env backend/import-stock.js catalogo-las-meninas-stock.xlsx --dry
//   node --env-file=backend/.env backend/import-stock.js catalogo-las-meninas-stock.xlsx
//
// Opciones:
//   --dry        valida y resume el archivo, sin tocar la base
//   --reiniciar  elimina de Firestore los productos que no estén en el Excel
//
// En PRODUCTOS, Imagen contiene el archivo principal y las imágenes adicionales
// separadas por coma. TALLES define las variantes y STOCK sus cantidades.
// Las celdas vacías de cantidad se consideran cero; los productos sin precio quedan ocultos.

import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ExcelJS from "exceljs";

const args = process.argv.slice(2);
const file = args.find((arg) => !arg.startsWith("--"));
const dry = args.includes("--dry");
const reiniciar = args.includes("--reiniciar");
const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));

if (!file) {
  console.error("Falta el archivo. Ejemplo: node backend/import-stock.js catalogo-las-meninas-stock.xlsx --dry");
  process.exit(1);
}

const text = (value) => {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") {
    if (Array.isArray(value.richText)) return value.richText.map((part) => part.text).join("").trim();
    if (value.text !== undefined) return String(value.text).trim();
    if (value.result !== undefined) return text(value.result);
  }
  return String(value).trim();
};

const normalize = (value) => text(value)
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLocaleLowerCase("es")
  .replace(/[^a-z0-9]+/g, " ")
  .trim();

const parseNumber = (value) => {
  if (typeof value === "number") return value;
  const raw = text(value).replace(/[^\d-]/g, "");
  return raw ? Number(raw) : Number.NaN;
};

const parsePrice = (value) => {
  if (value === null || value === undefined || text(value) === "") return null;
  return parseNumber(value);
};

const imagePath = (value) => {
  const image = text(value);
  if (!image) return null;
  if (/^(https?:)?\/\//i.test(image) || image.startsWith("/")) return image;
  return `/products/${image}`;
};

function findSheet(workbook, name) {
  const normalizedName = normalize(name);
  return workbook.worksheets.find((worksheet) => normalize(worksheet.name) === normalizedName);
}

function findColumn(worksheet, aliases, sheetName) {
  const normalizedAliases = aliases.map(normalize);
  const header = worksheet.getRow(1);
  for (let column = 1; column <= worksheet.columnCount; column += 1) {
    const label = normalize(header.getCell(column).value);
    if (normalizedAliases.some((alias) => label === alias || label.startsWith(`${alias} `))) {
      return column;
    }
  }
  throw new Error(`Falta la columna "${aliases[0]}" en la hoja "${sheetName}".`);
}

function getColumns(worksheet, sheetName, requiredColumns) {
  return Object.fromEntries(Object.entries(requiredColumns).map(([key, aliases]) => [
    key,
    findColumn(worksheet, aliases, sheetName)
  ]));
}

const workbook = new ExcelJS.Workbook();
await workbook.xlsx.readFile(file);

const wsProductos = findSheet(workbook, "PRODUCTOS");
const wsTalles = findSheet(workbook, "TALLES");
const wsStock = findSheet(workbook, "STOCK");
if (!wsProductos || !wsTalles || !wsStock) {
  console.error('El Excel debe tener las hojas "PRODUCTOS", "TALLES" y "STOCK".');
  process.exit(1);
}

let productColumns;
let sizeColumns;
let stockColumns;
try {
  productColumns = getColumns(wsProductos, "PRODUCTOS", {
    id: ["ID"],
    name: ["Producto", "Nombre"],
    category: ["Categoría", "Categoria"],
    collection: ["Colecciones", "Colección", "Coleccion"],
    price: ["Precio unitario de venta (ARS)", "Precio"],
    description: ["Descripción", "Descripcion"],
    images: ["Imagen", "Imágenes", "Imagenes"],
  });
  sizeColumns = getColumns(wsTalles, "TALLES", {
    id: ["ID producto", "ID"],
    size: ["Talle", "Talle disponible"],
  });
  stockColumns = getColumns(wsStock, "STOCK", {
    id: ["ID producto", "ID"],
    size: ["Talle"],
    quantity: ["Cantidad", "Stock"],
  });
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const errors = [];
const warnings = [];
const products = new Map();
const declaredSizes = new Map();
const stockByVariant = new Map();
const productsWithInvalidInventory = new Set();
const productsWithoutCategory = [];
const productsWithoutInventory = [];
let blankStockQuantities = 0;
let emptyStockRows = 0;

wsProductos.eachRow({ includeEmpty: false }, (row, rowNumber) => {
  if (rowNumber === 1) return;
  const id = parseNumber(row.getCell(productColumns.id).value);
  const name = text(row.getCell(productColumns.name).value);
  if (!Number.isFinite(id) && !name) return;

  const rawCategory = text(row.getCell(productColumns.category).value);
  const category = rawCategory || "Sin categoría";
  const price = parsePrice(row.getCell(productColumns.price).value);
  if (!Number.isInteger(id) || id <= 0) errors.push(`PRODUCTOS fila ${rowNumber}: ID inválido`);
  if (!name) errors.push(`PRODUCTOS fila ${rowNumber}: falta el nombre`);
  if (!rawCategory && Number.isInteger(id) && id > 0) productsWithoutCategory.push(id);
  if (price !== null && (!Number.isFinite(price) || !Number.isInteger(price) || price <= 0)) {
    errors.push(`PRODUCTOS fila ${rowNumber}: precio inválido`);
  }
  if (Number.isInteger(id) && products.has(id)) errors.push(`PRODUCTOS fila ${rowNumber}: ID ${id} repetido`);
  if (!Number.isInteger(id) || id <= 0) return;

  const collections = [...new Map(
    text(row.getCell(productColumns.collection).value)
      .split(",")
      .map((collection) => collection.trim())
      .filter(Boolean)
      .map((collection) => [collection.toLocaleLowerCase("es"), collection])
  ).values()];
  const images = text(row.getCell(productColumns.images).value)
    .split(",")
    .map(imagePath)
    .filter(Boolean);

  products.set(id, {
    id,
    name,
    category,
    collection: collections.join(", ") || null,
    price,
    colors: [],
    description: text(row.getCell(productColumns.description).value) || null,
    image: images[0] || null,
    gallery: images,
    sizes: [],
  });
});

wsTalles.eachRow({ includeEmpty: false }, (row, rowNumber) => {
  if (rowNumber === 1) return;
  const id = parseNumber(row.getCell(sizeColumns.id).value);
  const sizeValue = text(row.getCell(sizeColumns.size).value);
  if (!Number.isFinite(id) && !sizeValue) return;
  if (!Number.isInteger(id) || id <= 0) {
    errors.push(`TALLES fila ${rowNumber}: ID inválido`);
    return;
  }
  if (!products.has(id)) {
    errors.push(`TALLES fila ${rowNumber}: el ID ${id} no existe en PRODUCTOS`);
    return;
  }
  if (!sizeValue) return;

  const sizes = sizeValue.split(",").map((size) => size.trim()).filter(Boolean);
  const currentSizes = declaredSizes.get(id) || [];
  for (const size of sizes) {
    if (currentSizes.some((existing) => existing.toLocaleUpperCase("es") === size.toLocaleUpperCase("es"))) {
      productsWithInvalidInventory.add(id);
      continue;
    }
    currentSizes.push(size);
  }
  declaredSizes.set(id, currentSizes);
});

wsStock.eachRow({ includeEmpty: false }, (row, rowNumber) => {
  if (rowNumber === 1) return;
  const id = parseNumber(row.getCell(stockColumns.id).value);
  const size = text(row.getCell(stockColumns.size).value);
  const rawQuantity = row.getCell(stockColumns.quantity).value;
  if (!Number.isFinite(id) && !size) return;
  if (!Number.isInteger(id) || id <= 0) {
    errors.push(`STOCK fila ${rowNumber}: ID inválido`);
    return;
  }
  if (!products.has(id)) {
    errors.push(`STOCK fila ${rowNumber}: el ID ${id} no existe en PRODUCTOS`);
    return;
  }
  if (productsWithInvalidInventory.has(id)) return;
  if (!size) {
    const quantity = rawQuantity === null || rawQuantity === undefined || text(rawQuantity) === ""
      ? 0
      : parseNumber(rawQuantity);
    if (!Number.isInteger(quantity) || quantity < 0) {
      errors.push(`STOCK fila ${rowNumber}: cantidad inválida`);
    } else if (quantity > 0) {
      errors.push(`STOCK fila ${rowNumber}: hay unidades sin un talle asociado`);
    } else {
      emptyStockRows += 1;
    }
    return;
  }
  const key = `${id}\u0000${size.toLocaleUpperCase("es")}`;
  if (stockByVariant.has(key)) {
    productsWithInvalidInventory.add(id);
    return;
  }
  const quantity = rawQuantity === null || rawQuantity === undefined || text(rawQuantity) === ""
    ? 0
    : parseNumber(rawQuantity);
  if (rawQuantity === null || rawQuantity === undefined || text(rawQuantity) === "") blankStockQuantities += 1;
  if (!Number.isInteger(quantity) || quantity < 0) {
    errors.push(`STOCK fila ${rowNumber}: cantidad inválida`);
    return;
  }
  stockByVariant.set(key, { id, size, quantity });
});

for (const variant of stockByVariant.values()) {
  const declared = declaredSizes.get(variant.id) || [];
  if (!declared.some((size) => size.toLocaleUpperCase("es") === variant.size.toLocaleUpperCase("es"))) {
    productsWithInvalidInventory.add(variant.id);
  }
}
for (const [key, variant] of stockByVariant) {
  if (productsWithInvalidInventory.has(variant.id)) stockByVariant.delete(key);
}

for (const product of products.values()) {
  if (productsWithInvalidInventory.has(product.id)) {
    productsWithoutInventory.push(product.id);
    continue;
  }
  const sizes = declaredSizes.get(product.id) || [];
  if (sizes.length === 0) {
    productsWithoutInventory.push(product.id);
    continue;
  }

  for (const size of sizes) {
    const key = `${product.id}\u0000${size.toLocaleUpperCase("es")}`;
    const stock = stockByVariant.get(key);
    product.sizes.push({ size, stock: stock?.quantity ?? 0 });
    stockByVariant.delete(key);
  }
}

for (const variant of stockByVariant.values()) {
  errors.push(`STOCK: el talle ${variant.size} del producto ${variant.id} no figura en TALLES`);
}

const list = [...products.values()];
const productsWithoutPrice = list.filter((product) => product.price === null);
const totalStock = list.reduce((total, product) =>
  total + product.sizes.reduce((sum, size) => sum + size.stock, 0), 0);
const totalSizes = list.reduce((total, product) => total + product.sizes.length, 0);
const productsDirectory = path.resolve(scriptDirectory, "../public/products");
const missingImages = [...new Set(list.flatMap((product) => product.gallery)
  .filter((image) => image.startsWith("/products/"))
  .map((image) => image.slice("/products/".length))
  .filter((filename) => !existsSync(path.join(productsDirectory, filename))))];

console.log(`Productos: ${list.length} | variantes: ${totalSizes} | unidades en stock: ${totalStock}`);
if (productsWithoutPrice.length) {
  console.log(`Sin precio (se cargan ocultos): ${productsWithoutPrice.map((product) => `${product.id} ${product.name}`).join("; ")}`);
}
if (productsWithoutCategory.length) {
  warnings.push(`${productsWithoutCategory.length} productos sin categoría se cargarán como "Sin categoría" (IDs: ${productsWithoutCategory.join(", ")}).`);
}
if (productsWithoutInventory.length) {
  warnings.push(`${productsWithoutInventory.length} productos se cargarán sin talles y con stock cero.`);
}
if (productsWithInvalidInventory.size) {
  warnings.push(`Los productos ${[...productsWithInvalidInventory].join(", ")} se cargarán sin variantes ni stock por inconsistencias en TALLES/STOCK.`);
}
if (blankStockQuantities) {
  warnings.push(`${blankStockQuantities} cantidades vacías en STOCK se consideran cero.`);
}
if (emptyStockRows) {
  warnings.push(`${emptyStockRows} filas de STOCK sin talle y sin unidades se ignoraron.`);
}
if (missingImages.length) {
  warnings.push(`No se encontraron estos archivos de imagen en public/products: ${missingImages.join(", ")}`);
}
warnings.forEach((warning) => console.warn(`Advertencia: ${warning}`));

if (errors.length) {
  console.error("\nHay errores en el Excel, no se carga nada:");
  errors.forEach((error) => console.error(` - ${error}`));
  process.exit(1);
}
if (dry) {
  console.log("\nPrueba terminada (--dry): no se tocó la base.");
  process.exit(0);
}

if (!process.env.FIREBASE_PROJECT_ID) {
  console.error("Falta FIREBASE_PROJECT_ID en backend/.env.");
  process.exit(1);
}
const { db } = await import("./firebase.js");
const productsCollection = db.collection("products");
const batchSize = 450;

for (let offset = 0; offset < list.length; offset += batchSize) {
  const batch = db.batch();
  for (const product of list.slice(offset, offset + batchSize)) {
    batch.set(productsCollection.doc(String(product.id)), {
      id: product.id,
      name: product.name,
      category: product.category,
      collection: product.collection,
      price: product.price,
      oldPrice: null,
      colors: product.colors,
      description: product.description,
      longDescription: null,
      material: null,
      fit: null,
      sizes: product.sizes.map(({ size }) => size),
      care: null,
      badge: null,
      image: product.image,
      gallery: product.gallery,
      weightG: 300,
      heightCm: 5,
      widthCm: 15,
      lengthCm: 20,
      variants: product.sizes,
      active: product.price !== null,
    }, { merge: true });
  }
  await batch.commit();
}

if (reiniciar) {
  const currentProducts = await productsCollection.get();
  const importedIds = new Set(list.map((product) => String(product.id)));
  const staleProducts = currentProducts.docs.filter((document) => !importedIds.has(document.id));
  for (let offset = 0; offset < staleProducts.length; offset += batchSize) {
    const batch = db.batch();
    staleProducts.slice(offset, offset + batchSize).forEach((document) => batch.delete(document.ref));
    await batch.commit();
  }
  console.log(`Se eliminaron ${staleProducts.length} productos que no están en el Excel.`);
}

const importedSnapshot = await productsCollection.get();
const units = importedSnapshot.docs.reduce((total, document) => {
  const variants = document.data().variants || [];
  return total + variants.reduce((sum, variant) => sum + Number(variant.stock || 0), 0);
}, 0);
console.log(`Listo: ${list.length} productos importados. En Firestore hay ${importedSnapshot.size} productos y ${units} unidades.`);
