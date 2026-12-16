import { useCallback, useEffect, useState } from "react";

const GOOGLE_MAPS_URL = "https://maps.app.goo.gl/rm59Ki9UGxPc5Sfy5";
const ROTATION_INTERVAL = 6000;
const testimonials = [
  {
    name: "Esteban",
    text: "Excelentes productos. Muy buena atención, ideal para regalar y quedar muy bien."
  },
  {
    name: "Fabiana",
    text: "Muy lindo todo lo que venden hay mucha variedad de productos todos de excelente calidad y precio, aparte tienen disponibilidad horaria y la atención es insuperable!!!!"
  },
  {
    name: "Marisa",
    text: "excelentes productos. !!! calidad buenos precios y la mejor atencion."
  },
  {
    name: "Constanza",
    text: "Muy buena la atención, hermosos los productos y la calidad 💯 🔥…"
  },
  {
    name: "Alba",
    text: "La mejor atención y los productos super accesibles! Calidad y precio van de la mano!"
  },
  {
    name: "Ana",
    text: "Excelente atención de Patricia... Calidad y belleza en lencería... carteras y accesorios!!siempre dispuesta a brindar el mejor asesoramiento para que lleves el regalo perfecto!!! 🌹✨💝🎀🛍🎁…"
  }
];

export default function Testimonials() {
  const [offset, setOffset] = useState(0);
  const [paused, setPaused] = useState(false);
  const [direction, setDirection] = useState(0);
  const visibleTestimonials = Array.from(
    { length: 3 },
    (_, index) => testimonials[(offset + index) % testimonials.length]
  );

  const move = useCallback((step) => {
    setDirection(step);
    setOffset((current) => (current + step + testimonials.length) % testimonials.length);
  }, []);

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    const intervalId = window.setInterval(() => {
      move(1);
    }, ROTATION_INTERVAL);

    return () => window.clearInterval(intervalId);
  }, [move, paused]);

  return (
    <section className="testimonials-section scroll-reveal" id="opiniones" aria-labelledby="testimonials-title">
      <div className="testimonials-layout">
        <div
          className="testimonials-content"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
          }}
        >
          <div className="testimonials-heading">
            <p className="eyebrow">Unas palabras de quienes nos eligen</p>
            <h2 id="testimonials-title">Experiencia <em>LAS MENINAS.</em></h2>
          </div>

          <div className="testimonial-grid" aria-live={paused ? "polite" : "off"}>
            {visibleTestimonials.map((testimonial, index) => (
              <article className="testimonial-card" key={index}>
                <div
                  className={`testimonial-card-content${direction > 0 ? " is-next" : direction < 0 ? " is-previous" : ""}`}
                  key={testimonial.name}
                >
                  <p className="testimonial-stars" aria-label="5 de 5 estrellas">★★★★★</p>
                  <blockquote>{testimonial.text}</blockquote>
                  <p className="testimonial-author">{testimonial.name}</p>
                </div>
              </article>
            ))}
          </div>

          <div className="testimonial-controls" aria-label="Controles de opiniones">
            <button type="button" onClick={() => move(-1)} aria-label="Opiniones anteriores">←</button>
            <button type="button" onClick={() => move(1)} aria-label="Opiniones siguientes">→</button>
          </div>
        </div>

        <aside className="testimonials-map-cta">
          <p className="eyebrow" translate="no">Google Maps</p>
          <h3>¿Querés conocer más opiniones?</h3>
          <p>Visitá nuestra ficha y leé lo que comparten nuestras clientas.</p>
          <a className="button button-dark" href={GOOGLE_MAPS_URL} target="_blank" rel="noreferrer">
            Visitar en Google Maps <span aria-hidden="true">↗</span>
          </a>
        </aside>
      </div>
    </section>
  );
}
