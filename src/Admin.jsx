import React, { useEffect, useMemo, useState } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  deleteAdminProduct,
  fetchAdminProducts,
  getFirebaseAuth,
  saveAdminProduct,
} from "./firebase.js";

const ADMIN_EMAIL = "lasmeninasboutique01@gmail.com";
const DISCOUNT_OPTIONS = Array.from({ length: 99 }, (_, index) => String(index + 1));

function getProductMissingInfo(product) {
  const images = [
    product.image,
    ...(Array.isArray(product.gallery) ? product.gallery : [])
  ];
  const hasImages = images.some((image) =>
    typeof image === "string" && image.trim() && !/(?:medida|talle|tabla)/i.test(image));
  const hasDescription = [product.description, product.longDescription]
    .some((description) => typeof description === "string" && description.trim());
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const variantsWithSizes = variants.filter((variant) => String(variant?.size || "").trim());
  const legacySizes = Array.isArray(product.sizes)
    ? product.sizes.filter((size) => String(size || "").trim())
    : String(product.sizes || "").split(",").filter((size) => size.trim());
  const hasSizes = variantsWithSizes.length > 0 || legacySizes.length > 0;
  const hasStock = variantsWithSizes.some((variant) => Number(variant.stock) > 0);

  return [
    !hasImages && "fotos",
    !hasDescription && "descripción",
    !hasSizes && "talles",
    hasSizes && !hasStock && "stock"
  ].filter(Boolean);
}

function getInitialDiscountPercent(product) {
  const savedPercent = Number(product.discountPercent);
  if (Number.isFinite(savedPercent) && savedPercent > 0 && savedPercent < 100) {
    return String(savedPercent);
  }

  const oldPrice = Number(product.oldPrice);
  const price = Number(product.price);
  if (oldPrice > price && price > 0) {
    return ((oldPrice - price) / oldPrice * 100).toFixed(6).replace(/0+$/, "").replace(/\.$/, "");
  }
  return "10";
}

function createProduct(id) {
  return {
    id,
    name: "",
    category: "",
    collection: "",
    price: null,
    oldPrice: null,
    colors: [],
    description: "",
    longDescription: null,
    material: null,
    fit: null,
    sizes: [],
    care: null,
    badge: null,
    image: "",
    gallery: [],
    weightG: 300,
    heightCm: 5,
    widthCm: 15,
    lengthCm: 20,
    variants: [],
    active: false,
  };
}

function ProductEditor({ product, isNew = false, onSave, onDelete, saving }) {
  const [form, setForm] = useState(() => ({
    name: String(product.name || ""),
    category: String(product.category || ""),
    collection: Array.isArray(product.collection)
      ? product.collection.join(", ")
      : String(product.collection || ""),
    price: product.price == null
      ? ""
      : String(Number(product.oldPrice) > Number(product.price) ? product.oldPrice : product.price),
    description: String(product.description || ""),
    images: [...new Set([
      product.image,
      ...(Array.isArray(product.gallery) ? product.gallery : [])
    ].filter((image) => typeof image === "string" && image.trim()))],
    active: product.active !== false,
    onSale: Number(product.oldPrice) > Number(product.price),
    discountPercent: getInitialDiscountPercent(product),
    variants: Array.isArray(product.variants)
      ? product.variants.map((variant) => ({
        size: String(variant.size || ""),
        stock: String(Number(variant.stock) || 0),
      }))
      : [],
  }));
  const [error, setError] = useState("");

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const updateImage = (index, value) => {
    setForm((current) => ({
      ...current,
      images: current.images.map((image, imageIndex) => imageIndex === index ? value : image),
    }));
  };

  const updateVariant = (index, field, value) => {
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant, variantIndex) =>
        variantIndex === index ? { ...variant, [field]: value } : variant),
    }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");

    const name = form.name.trim();
    const category = form.category.trim();
    const price = form.price.trim() === "" ? null : Number(form.price);
    if (!name || !category) {
      setError("Completá el nombre y la categoría.");
      return;
    }
    if (price !== null && (!Number.isInteger(price) || price < 0)) {
      setError("El precio debe ser un número entero mayor o igual a cero.");
      return;
    }
    if (form.active && (!price || price <= 0)) {
      setError("Para mostrar el producto en la tienda, asignale un precio mayor a cero.");
      return;
    }
    const discountPercent = Number(form.discountPercent);
    if (form.onSale && (!Number.isFinite(discountPercent) || discountPercent <= 0 || discountPercent >= 100)) {
      setError("El descuento debe ser un porcentaje mayor que 0 y menor que 100.");
      return;
    }

    const variants = [];
    const seenSizes = new Set();
    for (const variant of form.variants) {
      const size = variant.size.trim();
      const stock = Number(variant.stock);
      if (!size && stock === 0) continue;
      if (!size || !Number.isSafeInteger(stock) || stock < 0) {
        setError("Cada variante necesita un talle y un stock entero igual o mayor a cero.");
        return;
      }
      const normalizedSize = size.toLocaleLowerCase("es");
      if (seenSizes.has(normalizedSize)) {
        setError(`El talle ${size} está repetido.`);
        return;
      }
      seenSizes.add(normalizedSize);
      variants.push({ size, stock });
    }
    if (variants.length > 12) {
      setError("Cada producto puede tener hasta 12 talles.");
      return;
    }

    const images = [...new Set(form.images.map((image) => image.trim()).filter(Boolean))];
    if (images.some((image) => image.length > 500)) {
      setError("Cada URL o ruta de imagen puede tener hasta 500 caracteres.");
      return;
    }
    const discountedPrice = form.onSale
      ? Math.round(price * (100 - discountPercent) / 100)
      : price;
    if (form.onSale && (discountedPrice <= 0 || discountedPrice >= price)) {
      setError("El descuento debe reducir el precio y dejar el precio final por encima de cero.");
      return;
    }
    try {
      await onSave({
        ...product,
        id: product.id,
        name,
        category,
        collection: form.collection.trim() || null,
        price: discountedPrice,
        oldPrice: form.onSale ? price : null,
        discountPercent: form.onSale ? discountPercent : null,
        badge: form.onSale ? "Sale" : product.badge === "Sale" ? null : product.badge || null,
        description: form.description.trim() || null,
        image: images[0] || null,
        gallery: images,
        sizes: variants.map((variant) => variant.size),
        variants,
        active: form.active,
      });
    } catch (saveError) {
      console.error("No se pudo guardar el producto.", saveError);
      setError(saveError.message || "No se pudo guardar el producto.");
    }
  };

  return (
    <form className="admin-product-form" onSubmit={submit}>
      <div className="admin-product-heading">
        <div>
          <span className="admin-product-id">Producto #{product.id}{isNew ? " · nuevo" : ""}</span>
          <h2>{form.name || "Nuevo producto"}</h2>
        </div>
        {!isNew && (
          <button
            className="admin-button admin-button-danger"
            type="button"
            disabled={saving}
            onClick={() => onDelete(product)}
          >
            Eliminar
          </button>
        )}
      </div>

      <div className="admin-fields-grid">
        <label className="admin-field">
          Nombre
          <input
            required
            maxLength={120}
            value={form.name}
            onChange={(event) => updateField("name", event.target.value)}
          />
        </label>
        <label className="admin-field">
          Categoría
          <input
            required
            maxLength={60}
            value={form.category}
            onChange={(event) => updateField("category", event.target.value)}
          />
        </label>
        <label className="admin-field">
          Precio {form.onSale ? "original" : ""} (ARS)
          <input
            type="number"
            min="0"
            step="1"
            value={form.price}
            onChange={(event) => updateField("price", event.target.value)}
          />
        </label>
        <label className="admin-field">
          Colección
          <input
            maxLength={120}
            placeholder="Separá varias con coma"
            value={form.collection}
            onChange={(event) => updateField("collection", event.target.value)}
          />
        </label>
        <label className="admin-field admin-field-wide">
          Descripción
          <textarea
            rows="2"
            maxLength={1000}
            value={form.description}
            onChange={(event) => updateField("description", event.target.value)}
          />
        </label>
      </div>

      <div className="admin-sale-settings">
        <label className="admin-active-toggle">
          <input
            type="checkbox"
            checked={form.onSale}
            onChange={(event) => updateField("onSale", event.target.checked)}
          />
          <span>Agregar este producto a Sale</span>
        </label>
        {form.onSale && (
          <label className="admin-field admin-sale-discount">
            Descuento
            <select
              value={form.discountPercent}
              onChange={(event) => updateField("discountPercent", event.target.value)}
            >
              {!DISCOUNT_OPTIONS.includes(form.discountPercent) && (
                <option value={form.discountPercent}>{form.discountPercent}% (actual)</option>
              )}
              {DISCOUNT_OPTIONS.map((percent) => (
                <option value={percent} key={percent}>{percent}%</option>
              ))}
            </select>
          </label>
        )}
      </div>

      <section className="admin-images" aria-label="Imágenes del producto">
        <div className="admin-images-heading">
          <div>
            <h3>Imágenes del producto</h3>
            <p>La primera será la imagen principal. Usá una URL o ruta, por ejemplo /products/imagen.webp.</p>
          </div>
          <button
            className="admin-button admin-button-secondary"
            type="button"
            onClick={() => updateField("images", [...form.images, ""])}
          >
            Agregar imagen
          </button>
        </div>
        {form.images.length === 0 ? (
          <p className="admin-empty-variants">Todavía no hay imágenes. Agregá una para mostrar el producto.</p>
        ) : (
          <div className="admin-image-list">
            {form.images.map((image, index) => (
              <div className="admin-image-row" key={`image-${index}`}>
                <ProductThumbnail src={image} />
                <label className="admin-field">
                  {index === 0 ? "Imagen principal" : `Imagen ${index + 1}`}
                  <input
                    maxLength={500}
                    value={image}
                    placeholder="/products/imagen.webp"
                    onChange={(event) => updateImage(index, event.target.value)}
                  />
                </label>
                <button
                  className="admin-remove-variant"
                  type="button"
                  aria-label={`Quitar imagen ${index + 1}`}
                  onClick={() => updateField("images", form.images.filter((_, imageIndex) => imageIndex !== index))}
                >
                  Quitar
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="admin-variants">
        <div className="admin-variants-heading">
          <div>
            <h3>Talles y stock</h3>
            <p>Un talle puede quedar cargado con stock 0.</p>
          </div>
          <button
            className="admin-button admin-button-secondary"
            type="button"
            disabled={form.variants.length >= 12}
            onClick={() => updateField("variants", [...form.variants, { size: "", stock: "0" }])}
          >
            Agregar talle
          </button>
        </div>
        {form.variants.length === 0 ? (
          <p className="admin-empty-variants">Sin talles cargados. El producto no tendrá disponibilidad para compra.</p>
        ) : (
          <div className="admin-variant-list">
            {form.variants.map((variant, index) => (
              <div className="admin-variant-row" key={`${product.id}-${index}`}>
                <label className="admin-field">
                  Talle
                  <input
                    maxLength={30}
                    value={variant.size}
                    onChange={(event) => updateVariant(index, "size", event.target.value)}
                  />
                </label>
                <label className="admin-field">
                  Stock
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={variant.stock}
                    onChange={(event) => updateVariant(index, "stock", event.target.value)}
                  />
                </label>
                <button
                  className="admin-remove-variant"
                  type="button"
                  aria-label={`Quitar talle ${variant.size || index + 1}`}
                  onClick={() => updateField("variants", form.variants.filter((_, itemIndex) => itemIndex !== index))}
                >
                  Quitar
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <label className="admin-active-toggle">
        <input
          type="checkbox"
          checked={form.active}
          onChange={(event) => updateField("active", event.target.checked)}
        />
        <span>Visible en la tienda</span>
      </label>

      {error && <p className="admin-message admin-message-error" role="alert">{error}</p>}
      <div className="admin-form-actions">
        <button className="admin-button admin-button-primary" type="submit" disabled={saving}>
          {saving ? "Guardando..." : isNew ? "Crear producto" : "Guardar cambios"}
        </button>
      </div>
    </form>
  );
}

function AdminProductCard({ product, onSave, onDelete, saving }) {
  const [expanded, setExpanded] = useState(false);
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const units = variants.reduce((total, variant) => total + (Number(variant.stock) || 0), 0);
  const missingInfo = getProductMissingInfo(product);

  return (
    <article className="admin-product-card admin-product-card-collapsed">
      <button
        className="admin-product-summary"
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((current) => !current)}
      >
        <span className="admin-product-summary-main">
          <ProductThumbnail src={product.image} />
          <span className="admin-product-summary-text">
            <strong>#{product.id} · {product.name || "Sin nombre"}</strong>
            <small>{product.category || "Sin categoría"} · {variants.length} talles · {units} unidades</small>
            {missingInfo.length > 0 && (
              <small className="admin-product-issues">Falta: {missingInfo.join(", ")}</small>
            )}
          </span>
        </span>
        <span className={product.active ? "admin-product-status is-active" : "admin-product-status"}>
          {product.active ? "Visible" : "Oculto"} · {expanded ? "Cerrar" : "Editar"}
        </span>
      </button>
      {expanded && (
        <ProductEditor
          product={product}
          onSave={onSave}
          onDelete={onDelete}
          saving={saving}
        />
      )}
    </article>
  );
}

function ProductThumbnail({ src }) {
  const imageSource = typeof src === "string" ? src.trim() : "";
  const [failedSource, setFailedSource] = useState("");

  if (!imageSource || failedSource === imageSource) {
    return <span className="admin-product-thumbnail is-empty" aria-hidden="true">LM</span>;
  }

  return (
    <img
      className="admin-product-thumbnail"
      src={imageSource}
      alt=""
      loading="lazy"
      onError={() => setFailedSource(imageSource)}
    />
  );
}

function AdminPanel() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState("");
  const [password, setPassword] = useState("");
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [showIncomplete, setShowIncomplete] = useState(false);
  const [creating, setCreating] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const auth = getFirebaseAuth();
    return onAuthStateChanged(auth, (currentUser) => {
      if (currentUser && currentUser.email?.toLocaleLowerCase("en") !== ADMIN_EMAIL) {
        setAuthError("Esta cuenta no está autorizada para administrar la tienda.");
        setUser(null);
        signOut(auth).catch((error) => console.error("No se pudo cerrar la sesión no autorizada.", error));
      } else {
        setUser(currentUser);
      }
      setAuthReady(true);
    }, (error) => {
      console.error("No se pudo verificar la sesión de Firebase.", error);
      setAuthError("No pudimos verificar la sesión. Probá de nuevo.");
      setAuthReady(true);
    });
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    let cancelled = false;
    setLoading(true);
    setLoadError("");
    fetchAdminProducts()
      .then((loadedProducts) => {
        if (!cancelled) setProducts(loadedProducts);
      })
      .catch((error) => {
        console.error("No se pudieron cargar los productos para administración.", error);
        if (!cancelled) setLoadError("No se pudieron cargar los productos. Revisá las reglas de Firestore e intentá de nuevo.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("es");
    return products.filter((product) =>
      (!showIncomplete || getProductMissingInfo(product).length > 0)
      && `${product.id} ${product.name || ""} ${product.category || ""}`
        .toLocaleLowerCase("es")
        .includes(term));
  }, [products, search, showIncomplete]);
  const incompleteCount = useMemo(
    () => products.filter((product) => getProductMissingInfo(product).length > 0).length,
    [products]
  );

  const handleSignIn = async (event) => {
    event.preventDefault();
    setAuthError("");
    try {
      await signInWithEmailAndPassword(getFirebaseAuth(), ADMIN_EMAIL, password);
      setPassword("");
    } catch (error) {
      console.error("No se pudo iniciar sesión en el panel admin.", error);
      setAuthError("No se pudo iniciar sesión. Verificá la contraseña y que la cuenta esté creada en Firebase Authentication.");
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(getFirebaseAuth());
    } catch (error) {
      console.error("No se pudo cerrar la sesión de administración.", error);
      setNotice("No se pudo cerrar la sesión. Probá de nuevo.");
    }
  };

  const handleSave = async (product) => {
    setSavingId(product.id);
    setNotice("");
    try {
      await saveAdminProduct(product);
      setProducts((current) => [
        ...current.filter((entry) => entry.id !== product.id),
        product,
      ].sort((left, right) => Number(left.id) - Number(right.id)));
      setCreating(false);
      setNotice(`Producto #${product.id} guardado.`);
    } catch (error) {
      console.error("No se pudo guardar el producto en Firestore.", error);
      throw error;
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (product) => {
    if (!window.confirm(`¿Eliminar "${product.name}" de forma permanente?`)) return;
    setSavingId(product.id);
    setNotice("");
    try {
      await deleteAdminProduct(product.id);
      setProducts((current) => current.filter((entry) => entry.id !== product.id));
      setNotice(`Producto "${product.name}" eliminado.`);
    } catch (error) {
      console.error("No se pudo eliminar el producto de Firestore.", error);
      setNotice("No se pudo eliminar el producto. Revisá las reglas de Firestore e intentá de nuevo.");
    } finally {
      setSavingId(null);
    }
  };

  const nextId = products.reduce((largest, product) => Math.max(largest, Number(product.id) || 0), 0) + 1;

  if (!authReady) {
    return <main className="admin-page"><p className="admin-loading">Verificando acceso...</p></main>;
  }

  if (!user) {
    return (
      <main className="admin-page">
        <header className="admin-login-header">
          <a className="wordmark" href="/">LAS MENINAS<span className="wordmark-dot">.</span></a>
          <span>ADMINISTRACIÓN</span>
        </header>
        <section className="admin-login-card">
          <p className="eyebrow">Acceso privado</p>
          <h1>Administrar la tienda</h1>
          <p>Ingresá con la cuenta autorizada para gestionar productos y stock.</p>
          <form onSubmit={handleSignIn}>
            <label className="admin-field">
              Correo
              <input type="email" value={ADMIN_EMAIL} readOnly />
            </label>
            <label className="admin-field">
              Contraseña
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            {authError && <p className="admin-message admin-message-error" role="alert">{authError}</p>}
            <button className="admin-button admin-button-primary" type="submit">Ingresar</button>
          </form>
          <a className="admin-back-link" href="/">Volver a la tienda</a>
        </section>
      </main>
    );
  }

  return (
    <main className="admin-page">
      <header className="admin-header">
        <a className="wordmark" href="/">LAS MENINAS<span className="wordmark-dot">.</span></a>
        <div className="admin-header-user">
          <span>{user.email}</span>
          <button className="admin-button admin-button-secondary" type="button" onClick={handleSignOut}>
            Cerrar sesión
          </button>
        </div>
      </header>

      <section className="admin-content">
        <div className="admin-title-row">
          <div>
            <p className="eyebrow">Panel privado</p>
            <h1>Productos y stock</h1>
            <p>Actualizá inventario o administrá el catálogo directamente en Firestore.</p>
          </div>
          <button
            className="admin-button admin-button-primary"
            type="button"
            onClick={() => {
              setCreating((current) => !current);
              setNotice("");
            }}
          >
            {creating ? "Cancelar" : "+ Agregar producto"}
          </button>
        </div>

        <div className="admin-toolbar">
          <label className="admin-search">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              placeholder="Buscar por nombre, categoría o ID"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <div className="admin-toolbar-actions">
            <button
              className={showIncomplete ? "admin-button admin-button-primary" : "admin-button admin-button-secondary"}
              type="button"
              onClick={() => setShowIncomplete((current) => !current)}
              aria-pressed={showIncomplete}
            >
              {showIncomplete ? "Mostrar todos" : `Ver incompletos (${incompleteCount})`}
            </button>
            <span>{products.length} productos cargados</span>
          </div>
        </div>

        {notice && <p className="admin-message admin-message-success" role="status">{notice}</p>}
        {loadError && <p className="admin-message admin-message-error" role="alert">{loadError}</p>}
        {loading ? (
          <p className="admin-loading">Cargando catálogo...</p>
        ) : (
          <div className="admin-product-list">
            {creating && (
              <article className="admin-product-card">
                <ProductEditor
                  key={`new-${nextId}`}
                  product={createProduct(nextId)}
                  isNew
                  onSave={handleSave}
                  saving={savingId === nextId}
                />
              </article>
            )}
            {filteredProducts.map((product) => (
                <AdminProductCard
                  key={product.id}
                  product={product}
                  onSave={handleSave}
                  onDelete={handleDelete}
                  saving={savingId === product.id}
                />
            ))}
            {filteredProducts.length === 0 && !creating && (
              <p className="admin-empty">
                {showIncomplete
                  ? "No hay productos incompletos que coincidan con esa búsqueda."
                  : "No hay productos que coincidan con esa búsqueda."}
              </p>
            )}
          </div>
        )}
      </section>
    </main>
  );
}

export default AdminPanel;
