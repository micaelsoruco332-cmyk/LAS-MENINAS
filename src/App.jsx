import React, { useEffect, useMemo, useRef, useState } from "react";
import { products } from "./data/products.js";

const categories = ["Todo", "Conjuntos", "Corpiños & bombachas", "Bodies", "Pijamas", "Sale"];
const formatPrice = (amount) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0
  }).format(amount);

function Header({ itemCount, onOpenCart }) {
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="site-header">
      <a className="wordmark" href="#inicio" onClick={closeMenu} aria-label="LAS MENINAS, inicio">
        LAS MENINAS<span className="wordmark-dot">.</span>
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
        <a href="#terminos" onClick={closeMenu}>Términos</a>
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

function ProductCard({ product, onAdd, onOpen }) {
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
          onClick={() => onAdd(product)}
          aria-label={`Agregar ${product.name} a tu bolsa`}
        >
          <span aria-hidden="true">+</span> Agregar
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
  const photos = product?.gallery ?? [];

  useEffect(() => {
    const dialog = dialogRef.current;
    setActivePhoto(0);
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
              <div><dt>Talles</dt><dd>{product.sizes}</dd></div>
              <div><dt>Cuidado</dt><dd>{product.care}</dd></div>
            </dl>
            <button
              className="button button-dark detail-add-button"
              type="button"
              onClick={() => {
                onAdd(product);
                onClose();
              }}
            >
              Agregar a tu bolsa <span aria-hidden="true">↗</span>
            </button>
            <p className="detail-note">Fotos y características de ejemplo. Consultá disponibilidad de talles.</p>
          </div>
        </div>
      )}
    </dialog>
  );
}

function CartDrawer({ open, items, onClose, onQuantityChange }) {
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
              <article className="cart-line" key={item.id}>
                <img src={item.image} alt="" />
                <div className="cart-line-info">
                  <p>{item.category}</p>
                  <h3>{item.name}</h3>
                  <strong>{formatPrice(item.price)}</strong>
                  <div className="quantity-control" aria-label={`Cantidad de ${item.name}`}>
                    <button type="button" onClick={() => onQuantityChange(item.id, -1)} aria-label={`Quitar una unidad de ${item.name}`}>−</button>
                    <span>{item.quantity}</span>
                    <button type="button" onClick={() => onQuantityChange(item.id, 1)} aria-label={`Agregar una unidad de ${item.name}`}>+</button>
                  </div>
                </div>
                <button className="remove-item" type="button" onClick={() => onQuantityChange(item.id, -item.quantity)} aria-label={`Eliminar ${item.name}`}>×</button>
              </article>
            ))}
          </div>
          <div className="cart-summary">
            <div className="cart-total"><span>Subtotal</span><strong>{formatPrice(total)}</strong></div>
            <p>Envío e impuestos se calculan al coordinar tu compra.</p>
            <button className="button button-dark checkout-button" type="button" disabled>
              Próximamente: finalizar compra
            </button>
            <button className="text-link continue-link" type="button" onClick={onClose}>Seguir mirando</button>
          </div>
        </>
      )}
    </dialog>
  );
}

function App() {
  const [activeCategory, setActiveCategory] = useState("Todo");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [activeProduct, setActiveProduct] = useState(null);
  const [notice, setNotice] = useState("");
  const noticeTimer = useRef(null);

  const visibleProducts = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("es");
    return products.filter((product) => {
      const matchesCategory = activeCategory === "Todo"
        || (activeCategory === "Sale"
          ? Boolean(product.oldPrice)
          : activeCategory === "Corpiños & bombachas"
            ? ["Corpiños", "Bombachas"].includes(product.category)
            : product.category === activeCategory);
      const matchesSearch = `${product.name} ${product.category} ${product.description}`
        .toLocaleLowerCase("es")
        .includes(term);
      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, search]);

  const itemCount = cart.reduce((total, item) => total + item.quantity, 0);

  useEffect(() => () => window.clearTimeout(noticeTimer.current), []);

  const showNotice = (message) => {
    setNotice(message);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(""), 2400);
  };

  const addToCart = (product) => {
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id);
      if (existing) {
        return current.map((item) => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...current, { ...product, quantity: 1 }];
    });
    showNotice(`${product.name} se agregó a tu bolsa`);
  };

  const changeQuantity = (productId, amount) => {
    setCart((current) => current
      .map((item) => item.id === productId ? { ...item, quantity: item.quantity + amount } : item)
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
                onChange={(event) => setSearch(event.target.value)}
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
                  onClick={() => setActiveCategory(category)}
                >
                  {category}
                </button>
              ))}
            </div>
            <p>{visibleProducts.length} piezas</p>
          </div>
          {visibleProducts.length > 0 ? (
            <div className="product-grid">
              {visibleProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onAdd={addToCart}
                  onOpen={setActiveProduct}
                />
              ))}
            </div>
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
          <p className="eyebrow">De acá, con amor</p>
          <h2>Una tienda con raíces<br />en <em>Jujuy.</em></h2>
          <p>Desde Jujuy elegimos cada pieza con dedicación. Este es nuestro lugar en el mundo y el punto de partida de LAS MENINAS.</p>
          <span className="origin-flower" aria-hidden="true">✳</span>
        </section>

        <section className="terms-section" id="terminos">
          <div className="terms-intro">
            <p className="eyebrow">Antes de elegir</p>
            <h2>Información importante</h2>
            <p>Un resumen simple para comprar con tranquilidad.</p>
          </div>
          <div className="terms-list">
            <details>
              <summary>Envíos y tiempos de entrega <span>+</span></summary>
              <p>Completá aquí las zonas de envío, los servicios disponibles, los costos y los plazos de entrega antes de publicar la tienda.</p>
            </details>
            <details>
              <summary>Cambios y devoluciones <span>+</span></summary>
              <p>Agregá aquí las condiciones de cambios y devoluciones de la tienda, y revisalas según la normativa vigente antes de publicar.</p>
            </details>
            <details>
              <summary>Pagos y disponibilidad <span>+</span></summary>
              <p>Los productos están sujetos a disponibilidad. Los medios de pago y las condiciones finales se confirmarán antes de habilitar el checkout.</p>
            </details>
            <details>
              <summary>Términos y condiciones <span>+</span></summary>
              <p>Los precios y condiciones de esta maqueta son ilustrativos. Antes de vender, completá los datos legales, fiscales, de contacto, entrega, cambios y privacidad de tu negocio.</p>
            </details>
          </div>
        </section>
      </main>

      <footer className="site-footer" id="contacto">
        <div className="footer-main">
          <a className="wordmark footer-wordmark" href="#inicio">LAS MENINAS<span className="wordmark-dot">.</span></a>
          <p>Vestite para vos.</p>
          <span className="footer-email">Sumá aquí tu WhatsApp o Instagram</span>
        </div>
        <div className="footer-bottom">
          <span>© 2026 LAS MENINAS</span>
          <a href="#terminos">Términos y condiciones</a>
          <a href="#origen">Hecho en Jujuy</a>
        </div>
      </footer>

      <CartDrawer
        open={cartOpen}
        items={cart}
        onClose={() => setCartOpen(false)}
        onQuantityChange={changeQuantity}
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
