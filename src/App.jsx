import React, { useEffect, useMemo, useRef, useState } from "react";
import { products as demoProducts } from "./data/products.js";

const API_BASE_URL = (import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");
const PRODUCTS_PER_PAGE = 8;
const sizes = ["S", "M", "L", "XL"];
const demoShippingRates = [
  { id: "home", name: "Entrega a domicilio", price: 5000 },
  { id: "branch", name: "Retiro en sucursal", price: 3500 }
];
const CART_STORAGE_KEY = "las-meninas-cart";
const formatPrice = (amount) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0
  }).format(amount);

function sortSizeLabels(labels) {
  const alphaSizes = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];
  const uniqueSizeLabels = ["U", "UNICO", "ÚNICO"];
  return [...labels].sort((left, right) => {
    const leftNumber = /^\d+$/.test(left) ? Number(left) : null;
    const rightNumber = /^\d+$/.test(right) ? Number(right) : null;
    if (leftNumber !== null && rightNumber !== null) return leftNumber - rightNumber;
    if (leftNumber !== null) return -1;
    if (rightNumber !== null) return 1;

    const leftIsUnique = uniqueSizeLabels.includes(left.toLocaleUpperCase("es"));
    const rightIsUnique = uniqueSizeLabels.includes(right.toLocaleUpperCase("es"));
    if (leftIsUnique || rightIsUnique) {
      if (leftIsUnique && rightIsUnique) return left.localeCompare(right, "es", { sensitivity: "base" });
      return leftIsUnique ? 1 : -1;
    }

    const leftAlphaIndex = alphaSizes.indexOf(left.toUpperCase());
    const rightAlphaIndex = alphaSizes.indexOf(right.toUpperCase());
    if (leftAlphaIndex !== -1 && rightAlphaIndex !== -1) return leftAlphaIndex - rightAlphaIndex;
    if (leftAlphaIndex !== -1) return -1;
    if (rightAlphaIndex !== -1) return 1;
    return left.localeCompare(right, "es", { numeric: true, sensitivity: "base" });
  });
}

function getProductSizeOptions(product) {
  if (!Array.isArray(product?.variants)) return sizes;
  return sortSizeLabels([...new Set(product.variants
    .filter((variant) => Number(variant.stock) > 0 && variant.size != null)
    .map((variant) => String(variant.size).trim())
    .filter(Boolean))]);
}

function getProductColorValues(product) {
  const colorValue = product?.color
    ?? (Array.isArray(product?.colors) ? product.colors[0] : "");
  const color = String(colorValue ?? "").trim();
  return color ? [color] : [];
}

function getProductCollectionValues(product) {
  if (!Array.isArray(product?.collections)) return [];
  const uniqueCollections = new Map();
  product.collections.forEach((collection) => {
    const value = String(collection).trim();
    const key = value.toLocaleLowerCase("es");
    if (value && !uniqueCollections.has(key)) uniqueCollections.set(key, value);
  });
  return [...uniqueCollections.values()];
}

function loadCart(catalog) {
  try {
    const storedCart = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!storedCart) return [];

    const entries = JSON.parse(storedCart);
    const isValidCart = Array.isArray(entries) && entries.every((entry) =>
      entry
      && catalog.some((product) => product.id === entry.id
        && (!entry.color || getProductColorValues(product).includes(entry.color)))
      && typeof entry.size === "string"
      && entry.size.trim().length > 0
      && entry.size.length <= 20
      && Number.isSafeInteger(entry.quantity)
      && entry.quantity > 0);

    if (!isValidCart) throw new Error("El carrito guardado tiene un formato inválido.");

    return entries.map((entry) => ({
      ...catalog.find((product) => product.id === entry.id),
      size: entry.size,
      quantity: entry.quantity
    }));
  } catch (error) {
    console.error("No se pudo recuperar el carrito guardado.", error);
    return [];
  }
}

function Header({ itemCount, onOpenCart }) {
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="site-header">
      <a className="wordmark" href="#inicio" onClick={closeMenu} aria-label="LAS MENINAS, inicio">
        LAS MENINAS<span className="wordmark-dot"></span>
      </a>
      <button
        className="menu-toggle"
        type="button"
        aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((open) => !open)}
      >
        <span />
        <span />
      </button>
      <nav className={`main-nav${menuOpen ? " is-open" : ""}`} aria-label="Navegación principal">
        <a href="#productos" onClick={closeMenu}>Tienda</a>
        <a href="#ventas" onClick={closeMenu}>Ventas</a>
        <a href="#nosotros" onClick={closeMenu}>Nosotras</a>
        <a href="#origen" onClick={closeMenu}>De dónde somos</a>
        <a href="#preguntas-frecuentes" onClick={closeMenu}>Preguntas frecuentes</a>
      </nav>
      <button className="cart-trigger" type="button" onClick={onOpenCart} aria-label={`Abrir carrito, ${itemCount} productos`}>
        <span className="cart-trigger-label">Tu bolsa</span>
        <span className="cart-count">{itemCount}</span>
      </button>
    </header>
  );
}

function Hero() {
  return (
    <section className="hero" id="inicio">
      <div className="hero-image">
        <img
          src="https://images.unsplash.com/photo-1594631775771-890a902ae42d?auto=format&fit=crop&w=1800&q=90"
          alt="Lencería rosa y perfume sobre sábanas claras"
          fetchPriority="high"
        />
        <div className="hero-image-shade" />
        <p className="hero-image-caption">Tu lencería, a tu manera</p>
        <span className="hero-stamp">LM<br />JUJUY</span>
      </div>
      <div className="hero-copy">
        <p className="eyebrow">Lencería elegida para vos</p>
        <h1>LAS<br /><em>MENINAS</em></h1>
        <p className="hero-description">
          Piezas íntimas pensadas para acompañarte: conjuntos, corpiños, bombachas y pijamas.
        </p>
        <a className="button button-dark" href="#productos">
          Descubrí la colección <span aria-hidden="true">↗</span>
        </a>
        <div className="hero-note">
          <span className="hero-note-line" />
          <span>Tu intimidad. Tu manera.</span>
        </div>
      </div>
      <span className="hero-index" aria-hidden="true">01 / 04</span>
    </section>
  );
}

function ProductCard({ product, onOpen }) {
  return (
    <article className="product-card">
      <div className="product-image-wrap">
        <button
          className="product-image-trigger"
          type="button"
          onClick={() => onOpen(product)}
          aria-label={`Ver detalles de ${product.name}`}
        >
          <img className="product-image" src={product.image} alt="" loading="lazy" />
          <span className="view-product-label">Ver detalles</span>
        </button>
        {product.badge && <span className={`product-badge${product.badge === "Sale" ? " badge-sale" : ""}`}>{product.badge}</span>}
        <button
          className="quick-add"
          type="button"
          onClick={() => onOpen(product)}
          aria-label={`Elegir talle de ${product.name}`}
        >
          <span aria-hidden="true">↗</span> Elegir talle
        </button>
      </div>
      <div className="product-meta">
        <div>
          <p className="product-category">{product.category}</p>
          <h3>
            <button className="product-name" type="button" onClick={() => onOpen(product)}>
              {product.name}
            </button>
          </h3>
          {getProductColorValues(product).map((color) => (
            <p className="product-color" key={color}>Color: {color}</p>
          ))}
          <p className="product-description">{product.description}</p>
        </div>
        <div className="product-prices">
          {product.oldPrice && <del>{formatPrice(product.oldPrice)}</del>}
          <strong>{formatPrice(product.price)}</strong>
        </div>
      </div>
    </article>
  );
}

function ProductDetailDialog({ product, onAdd, onClose }) {
  const dialogRef = useRef(null);
  const [activePhoto, setActivePhoto] = useState(0);
  const [selectedSize, setSelectedSize] = useState("");
  const photos = product?.gallery ?? [];
  const productSizes = getProductSizeOptions(product);

  useEffect(() => {
    const dialog = dialogRef.current;
    setActivePhoto(0);
    setSelectedSize("");
    if (product && dialog && !dialog.open) dialog.showModal();
    if (!product && dialog?.open) dialog.close();
  }, [product]);

  const movePhoto = (direction) => {
    setActivePhoto((current) => (current + direction + photos.length) % photos.length);
  };

  return (
    <dialog
      className="product-detail-dialog"
      ref={dialogRef}
      aria-labelledby="product-detail-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      {product && (
        <div className="product-detail-layout">
          <div className="detail-gallery">
            <div className="detail-main-photo">
              <img src={photos[activePhoto] ?? product.image} alt={`${product.name}, foto ${activePhoto + 1}`} />
              {photos.length > 1 && (
                <>
                  <button className="gallery-arrow gallery-previous" type="button" onClick={() => movePhoto(-1)} aria-label="Ver foto anterior">‹</button>
                  <button className="gallery-arrow gallery-next" type="button" onClick={() => movePhoto(1)} aria-label="Ver foto siguiente">›</button>
                  <span className="gallery-counter" aria-live="polite">{activePhoto + 1} / {photos.length}</span>
                </>
              )}
            </div>
            {photos.length > 1 && (
              <div className="gallery-thumbnails" aria-label="Fotos del producto">
                {photos.map((photo, index) => (
                  <button
                    className={index === activePhoto ? "gallery-thumbnail is-active" : "gallery-thumbnail"}
                    key={photo}
                    type="button"
                    onClick={() => setActivePhoto(index)}
                    aria-label={`Ver foto ${index + 1} de ${product.name}`}
                    aria-pressed={index === activePhoto}
                  >
                    <img src={photo} alt="" />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="product-detail-info">
            <button className="detail-close" type="button" onClick={onClose} aria-label="Cerrar detalle">×</button>
            <p className="product-category">{product.category}</p>
            <h2 id="product-detail-title">{product.name}</h2>
            <div className="detail-prices">
              {product.oldPrice && <del>{formatPrice(product.oldPrice)}</del>}
              <strong>{formatPrice(product.price)}</strong>
            </div>
            <p className="detail-description">{product.longDescription}</p>
            <dl className="detail-specs">
              <div><dt>Material</dt><dd>{product.material}</dd></div>
              <div><dt>Calce</dt><dd>{product.fit}</dd></div>
              {getProductColorValues(product).map((color) => (
                <div key={color}><dt>Color</dt><dd>{color}</dd></div>
              ))}
              <div><dt>Talles</dt><dd>{product.sizes}</dd></div>
              <div><dt>Peso (aprox.)</dt><dd>{product.weight} g</dd></div>
              <div><dt>Medidas (aprox.)</dt><dd>{product.length} × {product.width} × {product.height} cm</dd></div>
              <div><dt>Cuidado</dt><dd>{product.care}</dd></div>
            </dl>
            <fieldset className="size-selector">
              <legend>Elegí tu talle</legend>
              <div className="size-options">
                {productSizes.length > 0 ? productSizes.map((size, index) => {
                  const inputId = `product-${product.id}-size-${size}`;
                  return (
                    <React.Fragment key={size}>
                      <input
                        className="size-option-input"
                        id={inputId}
                        type="radio"
                        name={`product-${product.id}-size`}
                        value={size}
                        checked={selectedSize === size}
                        onChange={(event) => setSelectedSize(event.target.value)}
                        required={index === 0}
                      />
                      <label className="size-option-label" htmlFor={inputId}>{size}</label>
                    </React.Fragment>
                  );
                }) : <p className="no-size-options">No hay talles disponibles.</p>}
              </div>
            </fieldset>
            <button
              className="button button-dark detail-add-button"
              type="button"
              disabled={!productSizes.includes(selectedSize)}
              onClick={() => {
                onAdd(product, selectedSize);
                onClose();
              }}
            >
              Agregar a tu bolsa <span aria-hidden="true">↗</span>
            </button>
            <p className="detail-note">Peso y medidas de empaque orientativos de ejemplo; confirmalos antes de cotizar. Consultá disponibilidad de talles.</p>
          </div>
        </div>
      )}
    </dialog>
  );
}

function CartDrawer({ open, items, shippingInfo, onClose, onQuantityChange, onCheckout }) {
  const dialogRef = useRef(null);
  const itemCount = items.reduce((count, item) => count + item.quantity, 0);
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) dialog.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);

  return (
    <dialog
      className="cart-dialog"
      ref={dialogRef}
      aria-labelledby="cart-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      <div className="cart-heading">
        <div>
          <p className="eyebrow">Las Meninas</p>
          <h2 id="cart-title">Tu bolsa <span>({itemCount})</span></h2>
        </div>
        <button className="close-button" type="button" onClick={onClose} aria-label="Cerrar carrito">×</button>
      </div>
      {items.length === 0 ? (
        <div className="cart-empty">
          <span aria-hidden="true">♡</span>
          <p>Tu bolsa está esperando algo especial.</p>
          <button className="text-link" type="button" onClick={onClose}>Seguir mirando</button>
        </div>
      ) : (
        <>
          <div className="cart-lines">
            {items.map((item) => (
              <article className="cart-line" key={`${item.id}-${item.size}`}>
                <img src={item.image} alt="" />
                <div className="cart-line-info">
                  <p>{item.category}</p>
                  <h3>{item.name}</h3>
                  <p className="cart-line-size">
                    Talle: {item.size}
                    {getProductColorValues(item).map((color) => ` · Color: ${color}`)}
                  </p>
                  <strong>{formatPrice(item.price)}</strong>
                  <div className="quantity-control" aria-label={`Cantidad de ${item.name}, talle ${item.size}`}>
                    <button type="button" onClick={() => onQuantityChange(item.id, item.size, -1)} aria-label={`Quitar una unidad de ${item.name}, talle ${item.size}`}>−</button>
                    <span>{item.quantity}</span>
                    <button type="button" onClick={() => onQuantityChange(item.id, item.size, 1)} aria-label={`Agregar una unidad de ${item.name}, talle ${item.size}`}>+</button>
                  </div>
                </div>
                <button className="remove-item" type="button" onClick={() => onQuantityChange(item.id, item.size, -item.quantity)} aria-label={`Eliminar ${item.name}, talle ${item.size}`}>×</button>
              </article>
            ))}
          </div>
          <div className="cart-summary">
            <div className="cart-total"><span>Subtotal</span><strong>{formatPrice(total)}</strong></div>
            <p>Envío e impuestos se calculan al coordinar tu compra.</p>
            {shippingInfo && (
              <p className="shipping-summary">
                Datos guardados para {shippingInfo.fullName} · {shippingInfo.city}, {shippingInfo.province}
              </p>
            )}
            <button className="button button-dark checkout-button" type="button" onClick={onCheckout}>
              Finalizar compra
            </button>
            <button className="text-link continue-link" type="button" onClick={onClose}>Seguir mirando</button>
          </div>
        </>
      )}
    </dialog>
  );
}

const emptyShippingInfo = {
  fullName: "",
  email: "",
  phone: "",
  address: "",
  apartment: "",
  city: "",
  province: "",
  postalCode: "",
  instructions: ""
};

function ShippingDialog({ open, initialValues, shipment, subtotal, onClose, onQuote }) {
  const dialogRef = useRef(null);
  const formRef = useRef(null);
  const [values, setValues] = useState(initialValues ?? emptyShippingInfo);
  const [quoteResult, setQuoteResult] = useState(undefined);
  const [quoteError, setQuoteError] = useState("");
  const [isQuoting, setIsQuoting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open) {
      setValues(initialValues ?? emptyShippingInfo);
      if (dialog && !dialog.open) dialog.showModal();
    }
    if (!open && dialog?.open) dialog.close();
  }, [open, initialValues]);

  useEffect(() => {
    if (open) {
      setQuoteResult(undefined);
      setQuoteError("");
      setIsQuoting(false);
    }
  }, [open]);

  const updateValue = (event) => {
    const { name, value } = event.currentTarget;
    setValues((current) => ({ ...current, [name]: value }));
    setQuoteResult(undefined);
    setQuoteError("");
  };

  const showDemoQuote = () => {
    if (!formRef.current?.reportValidity()) return;
    setQuoteError("");
    setQuoteResult({ mode: "demo", rates: demoShippingRates });
    onQuote(values);
  };

  const quoteShipping = async (event) => {
    event.preventDefault();
    setIsQuoting(true);
    setQuoteError("");
    setQuoteResult(undefined);
    try {
      const response = await fetch(`${API_BASE_URL}/envio/cotizar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postalCode: values.postalCode, ...shipment })
      });
      const responseText = await response.text();
      let data;
      if (responseText.trim()) {
        try {
          data = JSON.parse(responseText);
        } catch {
          if (response.status === 404) {
            throw new Error("No se encontró la ruta de cotización. Revisá la dirección del Worker.");
          }
          if (response.status >= 502) {
            throw new Error("No se pudo conectar al servicio de envíos.");
          }
          throw new Error(`El servidor respondió con HTTP ${response.status} y un formato que no es JSON.`);
        }
      }
      if (!response.ok) {
        if (response.status === 404) {
          throw new Error("No se encontró la ruta de cotización. Revisá la dirección del Worker.");
        }
        if (response.status >= 502 && data === undefined) {
          throw new Error("No se pudo conectar al servicio de envíos.");
        }
        throw new Error(data?.message || `No se pudo cotizar el envío (${response.status}).`);
      }
      if (data === undefined) {
        throw new Error("El backend respondió vacío. Revisá la respuesta de la API de Correo.");
      }
      setQuoteResult(data);
      onQuote(values);
    } catch (error) {
      setQuoteError(error instanceof TypeError
        ? "No se pudo conectar al servicio de envíos. Revisá la dirección del Worker."
        : error instanceof Error ? error.message : "No se pudo cotizar el envío.");
    } finally {
      setIsQuoting(false);
    }
  };

  return (
    <dialog
      className="shipping-dialog"
      ref={dialogRef}
      aria-labelledby="shipping-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      <div className="shipping-heading">
        <div>
          <p className="eyebrow">Último paso</p>
          <h2 id="shipping-title">Datos de envío</h2>
        </div>
        <button className="close-button" type="button" onClick={onClose} aria-label="Cerrar datos de envío">×</button>
      </div>
      <form
        className="shipping-form"
        ref={formRef}
        onSubmit={quoteShipping}
      >
        <p className="shipping-intro">Completá tus datos para coordinar la entrega.</p>
        <p className="shipment-estimate">
          Paquete estimado: {shipment.weight} g · {shipment.length} × {shipment.width} × {shipment.height} cm.
          Se suman pesos y alturas por cantidad; largo y ancho toman el máximo del carrito.
        </p>
        <div className="shipping-fields">
          <label className="shipping-field shipping-field-wide">
            Nombre y apellido
            <input name="fullName" autoComplete="name" value={values.fullName} onChange={updateValue} required />
          </label>
          <label className="shipping-field">
            Correo electrónico
            <input name="email" type="email" autoComplete="email" value={values.email} onChange={updateValue} required />
          </label>
          <label className="shipping-field">
            Teléfono o WhatsApp
            <input name="phone" type="tel" autoComplete="tel" value={values.phone} onChange={updateValue} required />
          </label>
          <label className="shipping-field shipping-field-wide">
            Calle y número
            <input name="address" autoComplete="street-address" value={values.address} onChange={updateValue} required />
          </label>
          <label className="shipping-field">
            Piso o departamento (opcional)
            <input name="apartment" autoComplete="address-line2" value={values.apartment} onChange={updateValue} />
          </label>
          <label className="shipping-field">
            Código postal
            <input
              name="postalCode"
              autoComplete="postal-code"
              inputMode="numeric"
              pattern="[0-9]{4}"
              maxLength={4}
              title="Ingresá un código postal de 4 dígitos."
              value={values.postalCode}
              onChange={updateValue}
              required
            />
          </label>
          <label className="shipping-field">
            Ciudad o localidad
            <input name="city" autoComplete="address-level2" value={values.city} onChange={updateValue} required />
          </label>
          <label className="shipping-field">
            Provincia
            <input name="province" autoComplete="address-level1" value={values.province} onChange={updateValue} required />
          </label>
          <label className="shipping-field shipping-field-wide">
            Referencias para la entrega (opcional)
            <textarea name="instructions" value={values.instructions} onChange={updateValue} rows="2" />
          </label>
        </div>
        <p className="shipping-disclaimer">Guardar estos datos no confirma el pedido ni realiza un pago.</p>
        <div className="shipping-actions">
          <button className="text-link" type="button" onClick={onClose}>
            {quoteResult !== undefined ? "Volver al carrito" : "Cancelar"}
          </button>
          <button className="button button-demo" type="button" onClick={showDemoQuote}>
            Ver tarifas de prueba
          </button>
          <button className="button button-dark" type="submit" disabled={isQuoting}>
            {isQuoting ? "Cotizando..." : "Cotizar envío"}
          </button>
        </div>
        {quoteError && <p className="shipping-quote-error" role="alert">{quoteError}</p>}
        {quoteResult?.mode === "demo" && (
          <section className="shipping-demo-result" aria-live="polite">
            <p className="shipping-demo-warning">Valores de prueba; no son tarifas reales de Correo Argentino.</p>
            {quoteResult.rates.map((rate) => (
              <article className="shipping-demo-rate" key={rate.id}>
                <h3>{rate.name}</h3>
                <p>Envío de prueba <strong>{formatPrice(rate.price)}</strong></p>
                <p>Total estimado <strong>{formatPrice(subtotal + rate.price)}</strong></p>
              </article>
            ))}
            <p className="shipping-demo-subtotal">Subtotal de productos: {formatPrice(subtotal)}</p>
          </section>
        )}
        {quoteResult !== undefined && quoteResult?.mode !== "demo" && (
          <details className="shipping-quote-result" open>
            <summary>Respuesta del servicio de envíos</summary>
            <pre>{JSON.stringify(quoteResult, null, 2)}</pre>
          </details>
        )}
      </form>
    </dialog>
  );
}

function App() {
  const [products, setProducts] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const [activeCategory, setActiveCategory] = useState("Todo");
  const [activeColor, setActiveColor] = useState("Todos");
  const [activeCollection, setActiveCollection] = useState("Todas");
  const [search, setSearch] = useState("");
  const [visibleProductCount, setVisibleProductCount] = useState(PRODUCTS_PER_PAGE);
  const [cart, setCart] = useState(() => loadCart(demoProducts));
  const [cartOpen, setCartOpen] = useState(false);
  const [shippingDialogOpen, setShippingDialogOpen] = useState(false);
  const [shippingInfo, setShippingInfo] = useState(null);
  const [activeProduct, setActiveProduct] = useState(null);
  const [notice, setNotice] = useState("");
  const noticeTimer = useRef(null);

  useEffect(() => {
    let cancelled = false;
    import("./firebase.js")
      .then(({ fetchActiveProducts }) => fetchActiveProducts())
      .then((databaseProducts) => {
        if (cancelled || !Array.isArray(databaseProducts)) return;
        const realProducts = databaseProducts
          .filter((product) => product && Number.isInteger(Number(product.id)))
          .map((databaseProduct) => {
            const variants = Array.isArray(databaseProduct.variants) ? databaseProduct.variants : [];
            const productColor = databaseProduct.color
              ?? (Array.isArray(databaseProduct.colors) ? databaseProduct.colors[0] : "");
            const availableSizes = sortSizeLabels(variants
              .filter((variant) => Number(variant.stock) > 0)
              .map((variant) => String(variant.size)));

            return {
              id: Number(databaseProduct.id),
              name: String(databaseProduct.name || ""),
              category: String(databaseProduct.category || "Sin categoría"),
              collections: (Array.isArray(databaseProduct.collection)
                ? databaseProduct.collection
                : String(databaseProduct.collection || "").split(","))
                .map((collection) => String(collection).trim())
                .filter(Boolean),
              price: Number(databaseProduct.price) || 0,
              oldPrice: databaseProduct.oldPrice ? Number(databaseProduct.oldPrice) : null,
              description: String(databaseProduct.description || ""),
              longDescription: String(databaseProduct.longDescription || databaseProduct.description || ""),
              material: String(databaseProduct.material || ""),
              fit: String(databaseProduct.fit || ""),
              sizes: availableSizes.length ? availableSizes.join(", ") : "Sin stock",
              variants,
              care: String(databaseProduct.care || ""),
              badge: String(databaseProduct.badge || ""),
              image: databaseProduct.image ? String(databaseProduct.image) : null,
              gallery: Array.isArray(databaseProduct.gallery) ? databaseProduct.gallery : [],
              color: String(productColor || "").trim(),
              weight: Number(databaseProduct.weightG) || 300,
              height: Number(databaseProduct.heightCm) || 5,
              width: Number(databaseProduct.widthCm) || 15,
              length: Number(databaseProduct.lengthCm) || 20
            };
          });
        setProducts(realProducts);
      })
      .catch((error) => {
        console.error("No se pudo cargar el catálogo de Firestore.", error);
        if (!cancelled) setCatalogError("No pudimos cargar el catálogo. Probá de nuevo más tarde.");
      })
      .finally(() => {
        if (!cancelled) setCatalogLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const colorOptions = useMemo(() => [...new Set(products.flatMap(getProductColorValues))]
    .sort((left, right) => left.localeCompare(right, "es", { sensitivity: "base" })), [products]);
  const collectionOptions = useMemo(() => [...new Set(products.flatMap(getProductCollectionValues))]
    .sort((left, right) => left.localeCompare(right, "es", { sensitivity: "base" })), [products]);
  const categories = useMemo(() => [
    "Todo",
    ...new Set(products
      .map((product) => String(product.category || "").trim())
      .filter((category) => category && category !== "Todo" && category !== "Sale")),
    "Sale"
  ], [products]);

  const visibleProducts = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("es");
    return products.filter((product) => {
      const matchesCategory = activeCategory === "Todo"
        || (activeCategory === "Sale"
          ? Boolean(product.oldPrice)
          : product.category === activeCategory);
      const matchesColor = activeColor === "Todos"
        || getProductColorValues(product).some((color) => color.toLocaleLowerCase("es") === activeColor.toLocaleLowerCase("es"));
      const matchesCollection = activeCollection === "Todas"
        || getProductCollectionValues(product).some((collection) =>
          collection.toLocaleLowerCase("es") === activeCollection.toLocaleLowerCase("es"));
      const matchesSearch = `${product.name} ${product.category} ${product.description} ${getProductCollectionValues(product).join(" ")}`
        .toLocaleLowerCase("es")
        .includes(term);
      return matchesCategory && matchesColor && matchesCollection && matchesSearch;
    });
  }, [products, activeCategory, activeColor, activeCollection, search]);

  const itemCount = cart.reduce((total, item) => total + item.quantity, 0);
  const subtotal = cart.reduce((total, item) => total + item.price * item.quantity, 0);
  const shipment = useMemo(() => cart.reduce((packageSize, item) => ({
    weight: packageSize.weight + item.weight * item.quantity,
    height: packageSize.height + item.height * item.quantity,
    width: Math.max(packageSize.width, item.width),
    length: Math.max(packageSize.length, item.length)
  }), { weight: 0, height: 0, width: 0, length: 0 }), [cart]);

  useEffect(() => () => window.clearTimeout(noticeTimer.current), []);

  const showNotice = (message) => {
    setNotice(message);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(""), 2400);
  };

  useEffect(() => {
    try {
      const entries = cart.map(({ id, size, quantity }) => ({ id, size, quantity }));
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(entries));
    } catch (error) {
      console.error("No se pudo guardar el carrito en este navegador.", error);
      showNotice("No se pudo guardar tu bolsa para la próxima visita.");
    }
  }, [cart]);

  const addToCart = (product, size) => {
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id && item.size === size);
      if (existing) {
        return current.map((item) => item.id === product.id && item.size === size
          ? { ...item, quantity: item.quantity + 1 }
          : item);
      }
      return [...current, { ...product, size, quantity: 1 }];
    });
    showNotice(`${product.name}, talle ${size}, se agregó a tu bolsa`);
  };

  const changeQuantity = (productId, size, amount) => {
    setCart((current) => current
      .map((item) => item.id === productId && item.size === size
        ? { ...item, quantity: item.quantity + amount }
        : item)
      .filter((item) => item.quantity > 0));
  };

  return (
    <>
      <div className="announcement">
        <span>LENCERÍA PARA VOS</span>
        <span className="announcement-separator">✳</span>
        <span>HECHO EN JUJUY</span>
      </div>
      <Header itemCount={itemCount} onOpenCart={() => setCartOpen(true)} />
      <main>
        <Hero />

        <section className="benefits" aria-label="Beneficios de compra">
          <p><span>✳</span> Precios en ARS</p>
          <p><span>✳</span> Desde Jujuy</p>
          <p><span>✳</span> Lencería para todos los días</p>
        </section>

        <section className="collection section-shell" id="productos">
          <div className="section-title-row">
            <div>
              <p className="eyebrow">Suave con vos</p>
              <h2>La colección íntima</h2>
            </div>
            <label className="search-field">
              <span aria-hidden="true">⌕</span>
              <span className="visually-hidden">Buscar en la colección</span>
              <input
                type="search"
                placeholder="¿Qué estás buscando?"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setVisibleProductCount(PRODUCTS_PER_PAGE);
                }}
              />
            </label>
          </div>
          <div className="collection-toolbar">
            <div className="category-filters" aria-label="Filtrar productos">
              {categories.map((category) => (
                <button
                  className={activeCategory === category ? "filter-chip is-active" : "filter-chip"}
                  key={category}
                  type="button"
                  aria-pressed={activeCategory === category}
                  onClick={() => {
                    setActiveCategory(category);
                    setVisibleProductCount(PRODUCTS_PER_PAGE);
                  }}
                >
                  {category}
                </button>
              ))}
            </div>
            <p>
              Mostrando {Math.min(visibleProductCount, visibleProducts.length)} de {visibleProducts.length} piezas
            </p>
          </div>
          <div className="color-filter-row" role="group" aria-label="Filtrar por color">
            <span className="color-filter-label">Color</span>
            <div className="category-filters">
              {["Todos", ...colorOptions].map((color) => (
                <button
                  className={activeColor === color ? "filter-chip is-active" : "filter-chip"}
                  key={color}
                  type="button"
                  aria-pressed={activeColor === color}
                  onClick={() => {
                    setActiveColor(color);
                    setVisibleProductCount(PRODUCTS_PER_PAGE);
                  }}
                >
                  {color}
                </button>
              ))}
            </div>
          </div>
          {collectionOptions.length > 0 && (
            <div className="collection-filter-row" role="group" aria-label="Filtrar por colección">
              <span className="color-filter-label">Colección</span>
              <div className="category-filters">
                {["Todas", ...collectionOptions].map((collection) => (
                  <button
                    className={activeCollection === collection ? "filter-chip is-active" : "filter-chip"}
                    key={collection}
                    type="button"
                    aria-pressed={activeCollection === collection}
                    onClick={() => {
                      setActiveCollection(collection);
                      setVisibleProductCount(PRODUCTS_PER_PAGE);
                    }}
                  >
                    {collection}
                  </button>
                ))}
              </div>
            </div>
          )}
          {catalogLoading ? (
            <p className="no-results">Cargando productos...</p>
          ) : catalogError ? (
            <p className="no-results">{catalogError}</p>
          ) : visibleProducts.length > 0 ? (
            <>
              <div className="product-grid">
                {visibleProducts.slice(0, visibleProductCount).map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onOpen={setActiveProduct}
                  />
                ))}
              </div>
              {visibleProductCount < visibleProducts.length && (
                <button
                  className="show-more-products"
                  type="button"
                  onClick={() => setVisibleProductCount((count) => count + PRODUCTS_PER_PAGE)}
                >
                  Mostrar más piezas
                </button>
              )}
            </>
          ) : (
            <p className="no-results">No encontramos esa pieza. Probá con otra búsqueda.</p>
          )}
        </section>

        <section className="sale-section" id="ventas">
          <div className="sale-image">
            <img
              src="https://images.unsplash.com/photo-1599836641623-a596a2c44abc?auto=format&fit=crop&w=1200&q=85"
              alt="Conjunto de encaje en una composición floral"
              loading="lazy"
            />
          </div>
          <div className="sale-copy">
            <p className="eyebrow">Un pequeño mimo</p>
            <h2>Algo lindo<br />a <em>mejor precio.</em></h2>
            <p>Descubrí tus próximas piezas favoritas en nuestra selección de temporada.</p>
            <a
              className="button button-light"
              href="#productos"
              onClick={() => setActiveCategory("Sale")}
            >
              Ver las piezas en sale <span aria-hidden="true">↗</span>
            </a>
            <span className="sale-sparkle" aria-hidden="true">✳</span>
          </div>
        </section>

        <section className="about-section" id="nosotros">
          <div className="about-mark" aria-hidden="true">LM</div>
          <div className="about-copy">
            <p className="eyebrow">Un poco de nosotras</p>
            <h2>La lencería también es una forma de sentirte <em>vos misma.</em></h2>
            <p>LAS MENINAS nace para celebrar la comodidad, la confianza y los pequeños detalles. Elegimos lencería femenina para acompañarte en tus días, a tu ritmo y a tu manera.</p>
            <a className="text-link" href="#origen">Conocé nuestra historia <span aria-hidden="true">↗</span></a>
          </div>
        </section>

        <section className="origin-section" id="origen">
          <p className="eyebrow">Nuestro local</p>
          <h2>LAS MENINAS<br /><em>Jujuy.</em></h2>
          <p>Boutique de carteras y ropa interior. Visitános o escribinos para más información.</p>
          <address className="store-contact" aria-label="Información del local">
            <a
              className="store-contact-item"
              href="https://www.google.com/maps/search/?api=1&query=El+Chichalero+495+esquina+El+Carnaval+Jujuy+Argentina"
              target="_blank"
              rel="noreferrer"
            >
              <span className="store-contact-label">DOMICILIO</span>
              <span className="store-contact-value">El Chichalero 495<br />Esquina El Carnaval</span>
            </a>
            <a className="store-contact-item" href="tel:+543884131698">
              <span className="store-contact-label">CELU / WHATSAPP</span>
              <span className="store-contact-value">388 413-1698</span>
            </a>
            <a
              className="store-contact-item"
              href="https://www.instagram.com/lasmeninas2/"
              target="_blank"
              rel="noreferrer"
            >
              <span className="store-contact-label">INSTAGRAM</span>
              <span className="store-contact-value">@lasmeninas2</span>
            </a>
            <p className="store-contact-item">
              <span className="store-contact-label">FACEBOOK</span>
              <span className="store-contact-value">LAS MENINAS</span>
            </p>
          </address>
          <a className="button button-dark faq-button" href="#preguntas-frecuentes">
            Preguntas frecuentes <span aria-hidden="true">↓</span>
          </a>
          <span className="origin-flower" aria-hidden="true">✳</span>
        </section>

        <section className="terms-section" id="preguntas-frecuentes">
          <div className="terms-intro">
            <p className="eyebrow">Te ayudamos a elegir</p>
            <h2>Preguntas frecuentes</h2>
            <p>Respuestas claras antes de hacer tu pedido.</p>
          </div>
          <div className="terms-list">
            <details>
              <summary>¿Cómo hago un pedido? <span>+</span></summary>
              <p>Elegí un producto y su talle, agregalo a tu bolsa y completá los datos de envío. La tienda todavía no procesa pagos ni confirma compras.</p>
            </details>
            <details>
              <summary>¿Cuánto cuesta el envío y cuándo llega? <span>+</span></summary>
              <p>Los importes que se muestran ahora son de prueba. Consultá el costo y el plazo real por WhatsApp antes de coordinar tu compra.</p>
            </details>
            <details>
              <summary>¿Qué talles y colores hay? <span>+</span></summary>
              <p>Los talles y colores disponibles aparecen en cada producto. La disponibilidad real se confirma antes de coordinar la compra.</p>
            </details>
            <details>
              <summary>¿Qué medios de pago aceptan? <span>+</span></summary>
              <p>El pago online todavía no está habilitado. Escribinos por WhatsApp para coordinar el medio de pago.</p>
            </details>
            <details>
              <summary>¿Puedo cambiar o devolver un producto? <span>+</span></summary>
              <p>Consultanos por WhatsApp antes de comprar para confirmar las condiciones de cambios y devoluciones.</p>
            </details>
          </div>
        </section>
      </main>

      <footer className="site-footer" id="contacto">
        <div className="footer-main">
          <a className="wordmark footer-wordmark" href="#inicio">LAS MENINAS<span className="wordmark-dot">.</span></a>
          <p>Boutique de carteras y ropa interior.</p>
          <a className="footer-email" href="https://wa.me/5493884131698" target="_blank" rel="noreferrer">
            WhatsApp · 388 413-1698 <span aria-hidden="true">↗</span>
          </a>
        </div>
        <div className="footer-bottom">
          <span>© 2026 LAS MENINAS</span>
          <a href="#preguntas-frecuentes">Preguntas frecuentes</a>
          <a href="#origen">Hecho en Jujuy</a>
        </div>
      </footer>

      <CartDrawer
        open={cartOpen}
        items={cart}
        shippingInfo={shippingInfo}
        onClose={() => setCartOpen(false)}
        onQuantityChange={changeQuantity}
        onCheckout={() => setShippingDialogOpen(true)}
      />
      <ShippingDialog
        open={shippingDialogOpen}
        initialValues={shippingInfo}
        shipment={shipment}
        subtotal={subtotal}
        onClose={() => setShippingDialogOpen(false)}
        onQuote={setShippingInfo}
      />
      <ProductDetailDialog
        product={activeProduct}
        onAdd={addToCart}
        onClose={() => setActiveProduct(null)}
      />
      <div className={`toast${notice ? " is-visible" : ""}`} role="status" aria-live="polite">{notice}</div>
    </>
  );
}

export default App;
