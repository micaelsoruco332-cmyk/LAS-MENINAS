import React, { useEffect, useMemo, useRef, useState } from "react";
import CookieConsent from "./CookieConsent.jsx";
import Testimonials from "./Testimonials.jsx";
import { CART_STORAGE_KEY, hydrateCart, loadCartEntries, serializeCart } from "./cart.js";
const AdminPanel = React.lazy(() => import("./Admin.jsx"));

const PRODUCTS_PER_PAGE = 8;
const WHATSAPP_PHONE = "5493884131698";
const sizes = ["S", "M", "L", "XL"];
const HERO_SLIDES = [
  {
    image: "/products/balconette.almendra.adelante.webp",
    alt: "Corpiño de encaje color almendra",
    caption: "Delicadeza en cada detalle"
  },
  {
    image: "/products/body.escotado.passion.webp",
    alt: "Body de encaje rojo",
    caption: "Un toque de pasión"
  },
  {
    image: "/products/camisolin.passion.webp",
    alt: "Camisolín rojo de encaje",
    caption: "Suavidad para tus momentos"
  },
  {
    image: "/products/corset.con.arco.venecia.webp",
    alt: "Corset negro de encaje",
    caption: "Encontrá tu propio estilo"
  }
];
const colorFilters = [
  { value: "rojo", label: "Rojo", swatch: "#a92f42", keywords: ["rojo", "roja", "red", "malbec", "vino", "borgona", "burgundy"] },
  { value: "blanco", label: "Blanco", swatch: "#fffdf8", keywords: ["blanco", "blanca", "white", "ivory", "marfil", "perla"] },
  { value: "negro", label: "Negro", swatch: "#292725", keywords: ["negro", "negra", "black"] },
  { value: "gris", label: "Gris", swatch: "#929292", keywords: ["gris", "gray", "grey", "plata", "silver"] },
  { value: "verde", label: "Verde", swatch: "#527a50", keywords: ["verde", "green", "menta", "penta", "oliva"] },
  { value: "azul", label: "Azul", swatch: "#4e76a5", keywords: ["azul", "blue", "cielo"] },
  { value: "violeta", label: "Violeta", swatch: "#80629c", keywords: ["violeta", "purple", "purpura", "lavanda", "lila"] },
  { value: "rosa", label: "Rosa", swatch: "#df7c9f", keywords: ["rosa", "pink", "fucsia", "magenta", "fresia", "petunia", "destello"] },
  { value: "beige", label: "Beige", swatch: "#c5a77f", keywords: ["beige", "nude", "almendra", "natural"] },
  { value: "naranja", label: "Naranja", swatch: "#d78348", keywords: ["naranja", "orange", "sunset", "coral"] },
  { value: "animal-print", label: "Animal print", swatch: "#b69069", keywords: ["animal", "print", "leopardo", "cebra", "tigre"] }
];
const formatPrice = (amount) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0
  }).format(amount);

function createWhatsAppOrderUrl(items, orderInfo) {
  const productLines = items.map((item) => {
    const color = getProductColorValues(item).join(", ");
    const options = [`talle ${item.size}`, color && `color ${color}`].filter(Boolean).join(" · ");
    return `• ${item.name} (${options}) — ${item.quantity} x ${formatPrice(item.price)} = ${formatPrice(item.price * item.quantity)}`;
  });
  const shippingLines = orderInfo.deliveryType === "shipping"
    ? [
      "Envío: Sí, a domicilio.",
      `Nombre: ${orderInfo.fullName}`,
      `Teléfono/WhatsApp: ${orderInfo.phone}`,
      orderInfo.email && `Email: ${orderInfo.email}`,
      `Dirección: ${orderInfo.address}${orderInfo.apartment ? `, ${orderInfo.apartment}` : ""}`,
      `Localidad: ${orderInfo.city}, ${orderInfo.province}`,
      `País: ${orderInfo.country}`,
      `Código postal argentino: ${orderInfo.postalCode}`,
      orderInfo.instructions && `Referencias: ${orderInfo.instructions}`,
      "El costo de envío me lo informarán una vez confirmado el pedido."
    ].filter(Boolean)
    : [
      "Envío: No, coordino el retiro/entrega por WhatsApp.",
      `Nombre: ${orderInfo.fullName}`,
      `Teléfono/WhatsApp: ${orderInfo.phone}`,
      orderInfo.email && `Email: ${orderInfo.email}`
    ].filter(Boolean);
  const message = [
    "Hola, quiero realizar este pedido:",
    "",
    ...productLines,
    "",
    `Total de productos (sin envío): ${formatPrice(items.reduce((total, item) => total + item.price * item.quantity, 0))}`,
    "Por favor, indíquenme por WhatsApp cómo realizar el pago.",
    "",
    ...shippingLines,
    "",
    "¿Me confirman disponibilidad y el total final? Gracias."
  ].join("\n");

  return `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(message)}`;
}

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
  const colorValues = [
    product?.color,
    ...(Array.isArray(product?.colors) ? product.colors : [])
  ].map((color) => String(color ?? "").trim()).filter(Boolean);
  return [...new Map(colorValues.map((color) => [color.toLocaleLowerCase("es"), color])).values()];
}

function getProductColorFilters(product) {
  const searchText = [
    ...getProductColorValues(product),
    product?.name,
    product?.image
  ].filter(Boolean).join(" ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es");

  return colorFilters
    .filter(({ keywords }) => keywords.some((keyword) => searchText.includes(keyword)))
    .map(({ value }) => value);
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

function Header({ itemCount, cartPulseKey, onOpenCart, onSelectCategory }) {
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
        <a
          href="#productos"
          onClick={() => {
            onSelectCategory("Sale");
            closeMenu();
          }}
        >
          SALE
        </a>
        <a href="#ventas" onClick={closeMenu}>Ventas</a>
        <a href="#nosotros" onClick={closeMenu}>Nosotras</a>
        <a href="#origen" onClick={closeMenu}>De dónde somos</a>
        <a href="#preguntas-frecuentes" onClick={closeMenu}>Preguntas frecuentes</a>
      </nav>
      <button className="cart-trigger" type="button" onClick={onOpenCart} aria-label={`Abrir carrito, ${itemCount} productos`}>
        <span className="cart-trigger-label">Tu bolsa</span>
        <span
          key={cartPulseKey}
          className={`cart-count${cartPulseKey ? " is-pulsing" : ""}`}
        >
          {itemCount}
        </span>
      </button>
    </header>
  );
}

function Hero() {
  const [activeSlide, setActiveSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const intervalId = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % HERO_SLIDES.length);
    }, 8000);
    return () => window.clearInterval(intervalId);
  }, [paused]);

  const moveSlide = (direction) => {
    setActiveSlide((current) => (current + direction + HERO_SLIDES.length) % HERO_SLIDES.length);
  };
  const slide = HERO_SLIDES[activeSlide];

  return (
    <section className="hero" id="inicio">
      <div
        className="hero-image"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
        }}
      >
        <img
          key={slide.image}
          src={slide.image}
          alt={slide.alt}
          fetchPriority={activeSlide === 0 ? "high" : "auto"}
        />
        <div className="hero-image-shade" />
        <p className="hero-image-caption" key={slide.caption}>{slide.caption}</p>
        <span className="hero-stamp">LM<br />JUJUY</span>
        <div className="hero-controls" role="group" aria-label="Galería de inicio">
          <button type="button" className="hero-slide-arrow" onClick={() => moveSlide(-1)} aria-label="Imagen anterior">‹</button>
          <div className="hero-slide-dots" role="group" aria-label="Elegir imagen">
            {HERO_SLIDES.map((heroSlide, index) => (
              <button
                type="button"
                key={heroSlide.image}
                className={index === activeSlide ? "hero-slide-dot is-active" : "hero-slide-dot"}
                onClick={() => setActiveSlide(index)}
                aria-label={`Mostrar imagen ${index + 1}: ${heroSlide.caption}`}
                aria-pressed={index === activeSlide}
              />
            ))}
          </div>
          <span className="hero-index" aria-hidden="true">
            {String(activeSlide + 1).padStart(2, "0")} / {String(HERO_SLIDES.length).padStart(2, "0")}
          </span>
          <button type="button" className="hero-slide-arrow" onClick={() => moveSlide(1)} aria-label="Imagen siguiente">›</button>
        </div>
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
    </section>
  );
}

function ProductCard({ product, onOpen, revealOrder }) {
  const [activePhoto, setActivePhoto] = useState(0);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const photos = [...new Set([
    product.image,
    ...(Array.isArray(product.gallery) ? product.gallery : [])
  ].filter((photo) =>
    typeof photo === "string"
    && photo.trim()
    && !/(?:medida|talle|tabla)/i.test(photo)
  ))];

  useEffect(() => {
    if (
      !isPreviewing
      || photos.length < 2
      || window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) return undefined;

    const intervalId = window.setInterval(() => {
      setActivePhoto((currentPhoto) => (currentPhoto + 1) % photos.length);
    }, 1200);

    return () => window.clearInterval(intervalId);
  }, [isPreviewing, photos.length]);

  const stopPreview = () => {
    setIsPreviewing(false);
    setActivePhoto(0);
  };

  return (
    <article className="product-card scroll-reveal" style={{ "--reveal-order": revealOrder }}>
      <div className="product-image-wrap">
        <button
          className="product-image-trigger"
          type="button"
          onClick={() => onOpen(product)}
          onMouseEnter={() => setIsPreviewing(true)}
          onMouseLeave={stopPreview}
          onFocus={() => setIsPreviewing(true)}
          onBlur={stopPreview}
          aria-label={`Ver detalles de ${product.name}${photos.length > 1 ? `, foto ${activePhoto + 1} de ${photos.length}` : ""}`}
        >
          <img
            key={photos[activePhoto] ?? product.image}
            className={`product-image${isPreviewing ? " is-previewing" : ""}`}
            src={photos[activePhoto] ?? product.image}
            alt=""
            loading="lazy"
          />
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
            <div className="detail-trust">
              <p>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
                  <path d="m9 12 2 2 4-4" />
                </svg>
                <span><strong>Tu información personal está protegida.</strong> La cuidamos durante todo el proceso de compra.</span>
              </p>
              <p>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20 7v5h-5M4 17v-5h5" />
                  <path d="M5.6 9a7 7 0 0 1 11.6-2L20 12M4 12l2.8 5a7 7 0 0 0 11.6-2" />
                </svg>
                <span>
                  <strong>Cambios y devoluciones.</strong> Encontrá la información en Preguntas frecuentes. Si necesitás más detalles,{" "}
                  <a className="detail-trust-link" href="https://wa.me/5493884131698" target="_blank" rel="noreferrer">escribinos por WhatsApp</a>.
                </span>
              </p>
            </div>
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
            <p className="detail-note">Peso y medidas de empaque orientativos; confirmalos al coordinar el envío por WhatsApp. Consultá disponibilidad de talles.</p>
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
                {shippingInfo.deliveryType === "shipping"
                  ? `Envío para ${shippingInfo.fullName} · ${shippingInfo.city}, ${shippingInfo.province}`
                  : `Retiro/entrega a coordinar · ${shippingInfo.fullName}`}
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
  instructions: "",
  deliveryType: "",
  country: "Argentina"
};

function ShippingDialog({ open, initialValues, items, onClose, onSubmit, onReserveStock, onOrderReserved }) {
  const dialogRef = useRef(null);
  const reservationInFlight = useRef(false);
  const [values, setValues] = useState({ ...emptyShippingInfo, ...initialValues });
  const [whatsAppUrl, setWhatsAppUrl] = useState("");
  const [reservationError, setReservationError] = useState("");
  const [reserving, setReserving] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) {
      setValues({ ...emptyShippingInfo, ...initialValues });
      setWhatsAppUrl("");
      setReservationError("");
      dialog.showModal();
    }
    if (!open && dialog?.open) dialog.close();
  }, [open, initialValues]);

  const updateValue = (event) => {
    const { name, value } = event.currentTarget;
    setValues((current) => ({ ...current, [name]: value }));
    setWhatsAppUrl("");
    setReservationError("");
  };

  const prepareOrder = (event) => {
    event.preventDefault();
    const url = createWhatsAppOrderUrl(items, values);
    setWhatsAppUrl(url);
    setReservationError("");
    onSubmit(values);
  };

  const reserveAndOpenWhatsApp = async (event) => {
    event.preventDefault();
    if (reservationInFlight.current) return;

    const whatsappWindow = window.open("about:blank", "_blank");
    if (!whatsappWindow) {
      setReservationError("Permití las ventanas emergentes para abrir WhatsApp y reservar el stock.");
      return;
    }

    whatsappWindow.opener = null;
    whatsappWindow.document.title = "Preparando tu pedido";
    reservationInFlight.current = true;
    setReserving(true);
    setReservationError("");
    try {
      await onReserveStock(items);
      onOrderReserved();
      whatsappWindow.location.replace(whatsAppUrl);
      onClose();
    } catch (error) {
      console.error("No se pudo reservar el stock del pedido.", error);
      whatsappWindow.close();
      setReservationError(error.message || "No se pudo reservar el stock. Revisá las cantidades e intentá de nuevo.");
    } finally {
      reservationInFlight.current = false;
      setReserving(false);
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
          <h2 id="shipping-title">Datos para tu pedido</h2>
        </div>
        <button className="close-button" type="button" onClick={onClose} aria-label="Cerrar datos del pedido">×</button>
      </div>
      <form
        className="shipping-form"
        onSubmit={prepareOrder}
      >
        <p className="shipping-intro">Completá tus datos y elegí si necesitás envío. Por ahora solo hacemos envíos dentro de Argentina; el pedido se confirma por WhatsApp.</p>
        <fieldset className="shipping-choice">
          <legend>¿Necesitás envío?</legend>
          <div className="shipping-choice-options">
            <label>
              <input
                type="radio"
                name="deliveryType"
                value="shipping"
                checked={values.deliveryType === "shipping"}
                onChange={updateValue}
                required
              />
              Sí, necesito envío
            </label>
            <label>
              <input
                type="radio"
                name="deliveryType"
                value="pickup"
                checked={values.deliveryType === "pickup"}
                onChange={updateValue}
                required
              />
              No, coordino por WhatsApp
            </label>
          </div>
        </fieldset>
        <div className="shipping-fields">
          <label className="shipping-field shipping-field-wide">
            Nombre y apellido
            <input name="fullName" autoComplete="name" value={values.fullName} onChange={updateValue} required />
          </label>
          <label className="shipping-field">
            Correo electrónico (opcional)
            <input name="email" type="email" autoComplete="email" value={values.email} onChange={updateValue} />
          </label>
          <label className="shipping-field">
            Tu teléfono o WhatsApp
            <input name="phone" type="tel" autoComplete="tel" value={values.phone} onChange={updateValue} required />
          </label>
          {values.deliveryType === "shipping" && (
            <>
              <label className="shipping-field shipping-field-wide">
                Calle y número
                <input name="address" autoComplete="street-address" value={values.address} onChange={updateValue} required />
              </label>
              <label className="shipping-field">
                Piso o departamento (opcional)
                <input name="apartment" autoComplete="address-line2" value={values.apartment} onChange={updateValue} />
              </label>
              <label className="shipping-field">
                País de envío
                <input name="country" value="Argentina" readOnly />
              </label>
              <label className="shipping-field">
                Código postal argentino
                <input
                  name="postalCode"
                  autoComplete="postal-code"
                  inputMode="numeric"
                  pattern="[0-9]{4}"
                  maxLength={4}
                  title="Ingresá un código postal argentino de 4 dígitos."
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
            </>
          )}
        </div>
        <p className="shipping-disclaimer">
          El precio del envío se informa una vez confirmado el pedido. El pago se coordina por WhatsApp.
        </p>
        <div className="shipping-actions">
          <button className="text-link" type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="button button-dark" type="submit">
            Preparar pedido
          </button>
        </div>
        {whatsAppUrl && (
          <section className="whatsapp-order-ready" aria-live="polite">
            <p>Tu pedido está listo. Al abrir WhatsApp se reserva el stock de los productos del carrito.</p>
            {reservationError && <p className="reservation-error" role="alert">{reservationError}</p>}
            <button
              className="button button-dark whatsapp-order-link"
              type="button"
              disabled={reserving}
              onClick={reserveAndOpenWhatsApp}
            >
              {reserving ? "Reservando stock..." : "Reservar stock y abrir WhatsApp"}
              {!reserving && <span aria-hidden="true"> ↗</span>}
            </button>
            <p className="whatsapp-order-note">El stock se descuenta al abrir. Si cancelás el pedido, escribinos para reponerlo.</p>
          </section>
        )}
      </form>
    </dialog>
  );
}

function Storefront() {
  const [products, setProducts] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const [activeCategory, setActiveCategory] = useState("Todo");
  const [activeColor, setActiveColor] = useState("Todos");
  const [areColorOptionsOpen, setAreColorOptionsOpen] = useState(false);
  const [activeCollection, setActiveCollection] = useState("Todas");
  const [search, setSearch] = useState("");
  const [visibleProductCount, setVisibleProductCount] = useState(PRODUCTS_PER_PAGE);
  const [cart, setCart] = useState([]);
  const [cartRestored, setCartRestored] = useState(false);
  const [cartPulseKey, setCartPulseKey] = useState(0);
  const [cartOpen, setCartOpen] = useState(false);
  const [shippingDialogOpen, setShippingDialogOpen] = useState(false);
  const [shippingInfo, setShippingInfo] = useState(null);
  const [activeProduct, setActiveProduct] = useState(null);
  const [notice, setNotice] = useState("");
  const [cookiePreferencesOpen, setCookiePreferencesOpen] = useState(false);
  const noticeTimer = useRef(null);
  const cartRestoredRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe;
    import("./firebase.js")
      .then(({ subscribeActiveProducts }) => {
        if (cancelled) return;
        unsubscribe = subscribeActiveProducts((databaseProducts) => {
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
                colors: Array.isArray(databaseProduct.colors) ? databaseProduct.colors : [],
                weight: Number(databaseProduct.weightG) || 300,
                height: Number(databaseProduct.heightCm) || 5,
                width: Number(databaseProduct.widthCm) || 15,
                length: Number(databaseProduct.lengthCm) || 20
              };
            });
          setProducts(realProducts);
          if (!cartRestoredRef.current) {
            setCart(hydrateCart(loadCartEntries(), realProducts));
            setCartRestored(true);
            cartRestoredRef.current = true;
          }
          setCatalogError("");
          setCatalogLoading(false);
        }, (error) => {
          console.error("No se pudo mantener actualizado el catálogo de Firestore.", error);
          if (!cancelled && !cartRestoredRef.current) {
            setCatalogError("No pudimos cargar el catálogo. Probá de nuevo más tarde.");
            setCatalogLoading(false);
          }
        });
      })
      .catch((error) => {
        console.error("No se pudo cargar el catálogo de Firestore.", error);
        if (!cancelled && !cartRestoredRef.current) {
          setCatalogError("No pudimos cargar el catálogo. Probá de nuevo más tarde.");
          setCatalogLoading(false);
        }
      });
    return () => {
      cancelled = true;
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const colorOptions = useMemo(() => [...new Set(products.flatMap(getProductColorValues))]
    .sort((left, right) => left.localeCompare(right, "es", { sensitivity: "base" })), [products]);
  const categories = useMemo(() => [
    "Todo",
    ...new Set(products
      .map((product) => String(product.category || "").trim())
      .filter((category) => category && category !== "Todo" && category !== "Sale")),
    "Sale"
  ], [products]);
  const categoryRowLength = Math.ceil(categories.length / 2);

  const categoryProducts = useMemo(() => products.filter((product) =>
    activeCategory === "Todo"
    || (activeCategory === "Sale"
      ? Boolean(product.oldPrice)
      : product.category === activeCategory)
  ), [products, activeCategory]);
  const availableColorFilters = useMemo(() => new Set(categoryProducts.flatMap(getProductColorFilters)), [categoryProducts]);
  const collectionOptions = useMemo(() => [...new Set(categoryProducts.flatMap(getProductCollectionValues))]
    .sort((left, right) => left.localeCompare(right, "es", { sensitivity: "base" })), [categoryProducts]);
  const collectionFilterOptions = ["Todas", ...collectionOptions];
  const collectionRowLength = Math.ceil(collectionFilterOptions.length / 2);

  const visibleProducts = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("es");
    return categoryProducts.filter((product) => {
      const matchesColor = activeColor === "Todos"
        || getProductColorFilters(product).includes(activeColor);
      const matchesCollection = activeCollection === "Todas"
        || getProductCollectionValues(product).some((collection) =>
          collection.toLocaleLowerCase("es") === activeCollection.toLocaleLowerCase("es"));
      const matchesSearch = `${product.name} ${product.category} ${product.description} ${getProductCollectionValues(product).join(" ")}`
        .toLocaleLowerCase("es")
        .includes(term);
      return matchesColor && matchesCollection && matchesSearch;
    });
  }, [categoryProducts, activeColor, activeCollection, search]);

  useEffect(() => {
    const revealElements = document.querySelectorAll(".scroll-reveal:not(.is-visible)");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    if (!("IntersectionObserver" in window)) {
      revealElements.forEach((element) => element.classList.add("is-visible"));
      return undefined;
    }

    const observer = new IntersectionObserver((entries, currentObserver) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        currentObserver.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -24px 0px" });

    revealElements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [catalogLoading, visibleProducts, visibleProductCount]);

  const itemCount = cart.reduce((total, item) => total + item.quantity, 0);

  useEffect(() => () => window.clearTimeout(noticeTimer.current), []);

  const showNotice = (message) => {
    setNotice(message);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(""), 2400);
  };

  useEffect(() => {
    if (!cartRestored) return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(serializeCart(cart)));
    } catch (error) {
      console.error("No se pudo guardar el carrito en este navegador.", error);
      showNotice("No se pudo guardar tu bolsa para la próxima visita.");
    }
  }, [cart, cartRestored]);

  const addToCart = (product, size) => {
    setCartPulseKey((currentKey) => currentKey + 1);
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

  const selectCategory = (category) => {
    setActiveCategory(category);
    setActiveColor("Todos");
    setActiveCollection("Todas");
    setVisibleProductCount(PRODUCTS_PER_PAGE);
  };

  const reserveStockForOrder = async (items) => {
    const { reserveProductStock } = await import("./firebase.js");
    await reserveProductStock(items.map(({ id, size, quantity }) => ({ id, size, quantity })));
  };

  return (
    <>
      <div className="announcement">
        <span>LENCERÍA PARA VOS</span>
        <span className="announcement-separator">✳</span>
        <span>HECHO EN JUJUY</span>
      </div>
      <Header
        itemCount={itemCount}
        cartPulseKey={cartPulseKey}
        onOpenCart={() => setCartOpen(true)}
        onSelectCategory={selectCategory}
      />
      <main>
        <Hero />

        <section className="benefits scroll-reveal" aria-label="Beneficios de compra">
          <p><span>✳</span> Precios en ARS</p>
          <p><span>✳</span> Desde Jujuy</p>
          <p><span>✳</span> Lencería para todos los días</p>
        </section>

        <section className="collection section-shell scroll-reveal" id="productos">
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
              {categories.map((category, index) => (
                <button
                  className={activeCategory === category ? "filter-chip is-active" : "filter-chip"}
                  key={category}
                  style={{
                    gridRow: index < categoryRowLength ? 1 : 2,
                    gridColumn: index < categoryRowLength ? index + 1 : index - categoryRowLength + 1
                  }}
                  type="button"
                  aria-pressed={activeCategory === category}
                  onClick={() => selectCategory(category)}
                >
                  {category === "Sale" ? "SALE" : category}
                </button>
              ))}
            </div>
            <p>
              Mostrando {Math.min(visibleProductCount, visibleProducts.length)} de {visibleProducts.length} piezas
            </p>
          </div>
          <div className="color-filter-row" role="group" aria-label="Filtrar por color">
            <span className="color-filter-label">Color</span>
            <div className="color-filter-controls">
              <div className="color-filter-actions">
                  <button
                    className={`color-filter-all${activeColor === "Todos" ? " is-active" : ""}`}
                    type="button"
                    title="Mostrar todos los colores"
                    aria-label="Mostrar todos los colores"
                    aria-pressed={activeColor === "Todos"}
                    onClick={() => {
                      setActiveColor("Todos");
                      setVisibleProductCount(PRODUCTS_PER_PAGE);
                    }}
                  >
                    <span className="color-swatch-dot color-swatch-all" aria-hidden="true" />
                    <span>Todos los colores</span>
                  </button>
                  <button
                    className="color-filter-toggle"
                    type="button"
                    aria-expanded={areColorOptionsOpen}
                    onClick={() => setAreColorOptionsOpen((open) => !open)}
                  >
                    <span>{areColorOptionsOpen ? "Ver menos colores" : "Ver más colores"}</span>
                    <span className="color-filter-chevron" aria-hidden="true">⌄</span>
                  </button>
              </div>
              {areColorOptionsOpen && (
                  <div className="color-swatch-list" role="group" aria-label="Elegir color">
                    {colorFilters.map((color) => (
                      <button
                        className={`color-filter-option${activeColor === color.value ? " is-active" : ""}`}
                        key={color.value}
                        type="button"
                        title={color.label}
                        aria-label={`Filtrar por color ${color.label}${availableColorFilters.has(color.value) ? "" : ", sin productos disponibles"}`}
                        aria-pressed={activeColor === color.value}
                        disabled={!availableColorFilters.has(color.value)}
                        onClick={() => {
                          setActiveColor(color.value);
                          setVisibleProductCount(PRODUCTS_PER_PAGE);
                        }}
                      >
                        <span
                          className={`color-swatch-dot${color.value === "animal-print" ? " color-swatch-animal" : ""}`}
                          style={{ "--swatch-color": color.swatch }}
                          aria-hidden="true"
                        />
                        <span>{color.label}</span>
                      </button>
                    ))}
                  </div>
              )}
            </div>
          </div>
          {collectionOptions.length > 0 && (
            <div className="collection-filter-row" role="group" aria-label="Filtrar por colección">
              <span className="color-filter-label">Colección</span>
              <div className="category-filters">
                {collectionFilterOptions.map((collection, index) => (
                  <button
                    className={activeCollection === collection ? "filter-chip is-active" : "filter-chip"}
                    key={collection}
                    style={{
                      gridRow: index < collectionRowLength ? 1 : 2,
                      gridColumn: index < collectionRowLength ? index + 1 : index - collectionRowLength + 1
                    }}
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
                {visibleProducts.slice(0, visibleProductCount).map((product, index) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onOpen={setActiveProduct}
                    revealOrder={index % PRODUCTS_PER_PAGE}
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

        <section className="sale-section scroll-reveal" id="ventas">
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
              onClick={() => selectCategory("Sale")}
            >
              Ver las piezas en sale <span aria-hidden="true">↗</span>
            </a>
            <p className="sale-tagline" id="nosotros">La lencería también es una forma de sentirte vos misma.</p>
            <span className="sale-sparkle" aria-hidden="true">✳</span>
          </div>
        </section>

        <Testimonials />

        <section className="origin-section scroll-reveal" id="origen">
          <div className="origin-layout">
            <div className="origin-copy">
              <p className="eyebrow">Un espacio para encontrarnos</p>
              <h2>LAS MENINAS<br /><em>Jujuy.</em></h2>
              <p>Somos una boutique de lencería, carteras y accesorios. Te esperamos para ayudarte a encontrar algo especial.</p>
              <a className="button button-dark origin-faq-button" href="#preguntas-frecuentes">
                Preguntas frecuentes <span aria-hidden="true">↓</span>
              </a>
            </div>
            <div className="origin-card">
              <div className="origin-map-art" aria-hidden="true">
                <span className="origin-map-label">SAN SALVADOR DE JUJUY</span>
                <span className="origin-map-pin">
                  <svg viewBox="0 0 24 24" focusable="false">
                    <path d="M12 22s7-6.2 7-13a7 7 0 1 0-14 0c0 6.8 7 13 7 13Z" />
                    <circle cx="12" cy="9" r="2.4" />
                  </svg>
                </span>
                <span className="origin-map-caption">LAS MENINAS · JUJUY</span>
              </div>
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
              <a
                className="button button-dark origin-directions"
                href="https://www.google.com/maps/search/?api=1&query=El+Chichalero+495+esquina+El+Carnaval+Jujuy+Argentina"
                target="_blank"
                rel="noreferrer"
              >
                Cómo llegar <span aria-hidden="true">↗</span>
              </a>
            </div>
          </div>
          <span className="origin-flower" aria-hidden="true">✳</span>
        </section>

        <section className="terms-section scroll-reveal" id="preguntas-frecuentes">
          <div className="terms-intro">
            <p className="eyebrow">Te ayudamos a elegir</p>
            <h2>Preguntas frecuentes</h2>
            <p>Respuestas claras antes de hacer tu pedido.</p>
          </div>
          <div className="terms-list">
            <details>
              <summary>¿Cómo hago un pedido? <span>+</span></summary>
              <p>Elegí tus productos y talles, completá si necesitás envío y prepará el pedido. Se abrirá WhatsApp para confirmar disponibilidad, envío y pago.</p>
            </details>
            <details>
              <summary>¿Cuánto cuesta el envío y cuándo llega? <span>+</span></summary>
              <p>El precio del envío se informa una vez confirmado el pedido. El costo no está incluido en el subtotal y el plazo se coordina por WhatsApp.</p>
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
              <p>Sí, contamos con cambios y devoluciones. Escribinos por WhatsApp antes de comprar para consultar las condiciones específicas.</p>
            </details>
          </div>
        </section>
      </main>

      <footer className="site-footer" id="contacto">
        <div className="footer-main">
          <a className="wordmark footer-wordmark" href="#inicio">LAS MENINAS<span className="wordmark-dot">.</span></a>
          <p>Boutique de lencería, carteras y accesorios.</p>
          <a className="footer-email" href="https://wa.me/5493884131698" target="_blank" rel="noreferrer">
            WhatsApp · 388 413-1698 <span aria-hidden="true">↗</span>
          </a>
        </div>
        <div className="footer-bottom">
          <span>© 2026 LAS MENINAS</span>
          <a href="#preguntas-frecuentes">Preguntas frecuentes</a>
          <a href="#origen">Hecho en Jujuy</a>
          <button type="button" className="cookie-preferences-link" onClick={() => setCookiePreferencesOpen(true)}>
            Preferencias de cookies
          </button>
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
        items={cart}
        onClose={() => setShippingDialogOpen(false)}
        onSubmit={setShippingInfo}
        onReserveStock={reserveStockForOrder}
        onOrderReserved={() => setCart([])}
      />
      <ProductDetailDialog
        product={activeProduct}
        onAdd={addToCart}
        onClose={() => setActiveProduct(null)}
      />
      <CookieConsent
        openPreferences={cookiePreferencesOpen}
        onClosePreferences={() => setCookiePreferencesOpen(false)}
      />
      <div className={`toast${notice ? " is-visible" : ""}`} role="status" aria-live="polite">{notice}</div>
    </>
  );
}

export default function App() {
  if (window.location.pathname !== "/admin") return <Storefront />;
  return (
    <React.Suspense fallback={<main className="admin-page"><p className="admin-loading">Cargando panel...</p></main>}>
      <AdminPanel />
    </React.Suspense>
  );
}
