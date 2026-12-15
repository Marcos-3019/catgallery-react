
const { useEffect, useMemo, useRef, useState } = React;

// API protegida mediante Cloudflare Worker.
const API_BASE =
  "https://catgallery-api.marcossantosmoreno79.workers.dev";

const FAVORITES_KEY = "catgallery-favorites-v1";

const BREED_ALIASES = {
  persa: "persian",
  siames: "siamese",
  bengali: "bengal",
  "azul ruso": "russian blue",
  esfinge: "sphynx",
  "gato esfinge": "sphynx",
  britanico: "british",
  "britanico de pelo corto": "british shorthair",
  siberiano: "siberian",
  abisinio: "abyssinian",
  birmano: "birman",
  "bosque de noruega": "norwegian forest cat",
  "angora turco": "turkish angora",
  exotico: "exotic shorthair"
};

function normalizeText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es");
}

function getSearchTerms(value) {
  const term = normalizeText(value.trim());
  if (!term) return [];

  return [term, BREED_ALIASES[term]].filter(Boolean);
}

function findBreedIds(searchValue, breeds, selectedBreed = "") {
  const terms = getSearchTerms(searchValue);

  if (!terms.length) return selectedBreed;

  const matchingIds = breeds
    .filter(breed => {
      const searchable = normalizeText([
        breed.name,
        breed.id,
        breed.temperament,
        breed.description,
        breed.origin
      ].filter(Boolean).join(" "));

      return terms.some(term => searchable.includes(term));
    })
    .map(breed => breed.id);

  return selectedBreed
    ? matchingIds.filter(id => id === selectedBreed).join(",")
    : matchingIds.join(",");
}

// Descripciones variadas para las fotografías.
const CAT_COPY = [
  {
    title: "Mirada curiosa",
    description: "Siempre parece estar descubriendo algo nuevo."
  },
  {
    title: "Pequeño explorador",
    description: "Listo para investigar cada rincón de la casa."
  },
  {
    title: "Rey del sofá",
    description: "Un experto en encontrar el lugar más cómodo."
  },
  {
    title: "Dulce compañero",
    description: "De esos felinos que alegran cualquier momento."
  },
  {
    title: "Bigotes con encanto",
    description: "Una combinación irresistible de ternura y carácter."
  },
  {
    title: "Elegancia felina",
    description: "Tiene ese estilo natural que no pasa desapercibido."
  },
  {
    title: "Aventurero de cuatro patas",
    description: "Su próxima aventura puede empezar en cualquier sitio."
  },
  {
    title: "Pequeña estrella",
    description: "No necesita hacer nada especial para llamar la atención."
  },
  {
    title: "Experto en siestas",
    description: "Domina el arte de descansar como nadie."
  },
  {
    title: "Espíritu juguetón",
    description: "Parece que siempre está a punto de empezar a jugar."
  },
  {
    title: "Belleza de bigotes",
    description: "Una mirada y un porte difíciles de olvidar."
  },
  {
    title: "Guardián de la casa",
    description: "Observa el mundo con toda la tranquilidad del experto."
  },
  {
    title: "Encanto misterioso",
    description: "Detrás de esos ojos se esconde mucha personalidad."
  },
  {
    title: "Amigo inseparable",
    description: "Un compañero perfecto para compartir buenos ratos."
  },
  {
    title: "Maestro del descanso",
    description: "Ha convertido la comodidad en todo un estilo de vida."
  },
  {
    title: "Curiosidad sin límites",
    description: "Cada pequeño detalle merece toda su atención."
  },
  {
    title: "Una estrella felina",
    description: "Su presencia convierte cualquier fotografía en especial."
  },
  {
    title: "Dosis de ternura",
    description: "Una cara capaz de sacarte una sonrisa al instante."
  }
];

function readFavorites() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(FAVORITES_KEY) || "[]"
    );

    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function getCatCopy(cat, breed) {
  const id = String(cat?.id || "cat");

  const seed = Array.from(id).reduce(
    (total, character) => total + character.charCodeAt(0),
    0
  );

  const copy = CAT_COPY[seed % CAT_COPY.length];

  const traits = String(breed?.temperament || "")
    .split(",")
    .map(item => item.trim())
    .filter(Boolean);

  const trait = traits.length
    ? traits[seed % traits.length]
    : "";

  return {
    title: copy.title,
    description: trait
      ? `${copy.description} Su carácter destaca por ser ${trait.toLowerCase()}.`
      : copy.description
  };
}

// Todas las peticiones pasan por Cloudflare Worker.
async function apiRequest(path, params = {}, signal) {
  const query = new URLSearchParams(params);

  const url = `${API_BASE}${path}${
    query.toString() ? `?${query.toString()}` : ""
  }`;

  const response = await fetch(url, {
    method: "GET",
    signal,
    headers: {
      Accept: "application/json"
    }
  });

  if (!response.ok) {
    if (response.status === 403) {
      throw new Error(
        "Cloudflare ha rechazado la petición. Comprueba la clave CAT_API_KEY del Worker."
      );
    }

    if (response.status === 404) {
      throw new Error(
        `La ruta ${path} no existe en Cloudflare Worker.`
      );
    }

    throw new Error(
      `Error al consultar el servidor (${response.status}).`
    );
  }

  return response.json();
}

async function fetchBreeds(signal) {
  const data = await apiRequest("/breeds", {}, signal);

  if (!Array.isArray(data)) {
    throw new Error("El listado de razas recibido no es válido.");
  }

  return data.sort((a, b) =>
    a.name.localeCompare(b.name, "es")
  );
}

function App() {
  const [cats, setCats] = useState([]);
  const [breeds, setBreeds] = useState([]);
  const [favorites, setFavorites] = useState(readFavorites);

  const [selectedBreed, setSelectedBreed] = useState("");
  const [search, setSearch] = useState("");
  const [view, setView] = useState("gallery");

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const [error, setError] = useState("");
  const [breedError, setBreedError] = useState("");

  const [selectedCat, setSelectedCat] = useState(null);
  const [page, setPage] = useState(0);

  const requestId = useRef(0);

  // Guardar favoritos en el navegador.
  useEffect(() => {
    try {
      localStorage.setItem(
        FAVORITES_KEY,
        JSON.stringify(favorites)
      );
    } catch {
      // La aplicación sigue funcionando sin almacenamiento local.
    }
  }, [favorites]);

  // Cargar razas desde Cloudflare.
  async function loadBreeds(signal) {
    setBreedError("");

    try {
      const data = await fetchBreeds(signal);
      setBreeds(data);
    } catch (error) {
      if (error.name === "AbortError") return;

      setBreedError(
        error.message ||
        "No se ha podido cargar el listado de razas."
      );
    }
  }

  useEffect(() => {
    const controller = new AbortController();

    loadBreeds(controller.signal);

    return () => controller.abort();
  }, []);

  // Cargar fotografías desde Cloudflare.
  async function loadCats({
    reset = false,
    breedIds = ""
  } = {}) {
    const currentRequest = ++requestId.current;

    if (reset) {
      setLoading(true);
      setError("");
    } else {
      setLoadingMore(true);
    }

    const nextPage = reset ? 0 : page + 1;

    const params = {
      limit: "18",
      page: String(nextPage),
      order: "ASC",
      has_breeds: "1"
    };

    if (breedIds) {
      params.breed_ids = breedIds;
    }

    try {
      const data = await apiRequest(
        "/images/search",
        params
      );

      if (!Array.isArray(data)) {
        throw new Error(
          "La respuesta de fotografías no es válida."
        );
      }

      if (currentRequest !== requestId.current) return;

      setCats(current =>
        reset ? data : [...current, ...data]
      );

      setPage(nextPage);
      setError("");

    } catch (error) {
      if (currentRequest === requestId.current) {
        setError(
          error.message ||
          "No se han podido cargar las fotografías."
        );
      }
    } finally {
      if (currentRequest === requestId.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }

  // Actualizar galería al cambiar búsqueda o raza.
  useEffect(() => {
    if (view !== "gallery") {
      requestId.current += 1;
      return undefined;
    }

    const timeout = window.setTimeout(() => {
      loadCats({
        reset: true,
        breedIds: findBreedIds(
          search,
          breeds,
          selectedBreed
        )
      });
    }, search.trim() ? 400 : 0);

    return () => window.clearTimeout(timeout);
  }, [search, selectedBreed, view, breeds]);

  function changeBreed(event) {
    setSelectedBreed(event.target.value);
    setSearch("");
    setView("gallery");
  }

  // Añadir o quitar favoritos.
  function toggleFavorite(cat) {
    setFavorites(current => {
      const exists = current.some(
        item => item.id === cat.id
      );

      return exists
        ? current.filter(item => item.id !== cat.id)
        : [...current, cat];
    });
  }

  // Búsqueda local y filtrado.
  const visibleCats = useMemo(() => {
    const source =
      view === "favorites" ? favorites : cats;

    const terms = getSearchTerms(search);

    if (!terms.length) return source;

    return source.filter(cat => {
      const breed = cat.breeds?.[0];

      const searchable = normalizeText([
        breed?.name,
        breed?.temperament,
        breed?.description,
        breed?.origin,
        cat.id
      ].filter(Boolean).join(" "));

      return terms.some(term =>
        searchable.includes(term)
      );
    });
  }, [cats, favorites, search, view]);

  // Tarjeta individual.
  function CatCard({ cat }) {
    const breed = cat.breeds?.[0];
    const copy = getCatCopy(cat, breed);

    const isFavorite = favorites.some(
      item => item.id === cat.id
    );

    return (
      <article className="cat-card">
        <div className="image-wrap">
          <img
            className="cat-image"
            src={cat.url}
            alt={
              breed
                ? `${copy.title}, gato de raza ${breed.name}`
                : `${copy.title}, fotografía de un gato`
            }
            loading="lazy"
            onError={event => {
              event.currentTarget.style.opacity = "0.25";
            }}
          />

          <button
            className={`fav-btn ${isFavorite ? "saved" : ""}`}
            onClick={() => toggleFavorite(cat)}
            aria-label={
              isFavorite
                ? "Quitar de favoritos"
                : "Añadir a favoritos"
            }
            title={
              isFavorite
                ? "Quitar de favoritos"
                : "Añadir a favoritos"
            }
          >
            {isFavorite ? "♥" : "♡"}
          </button>
        </div>

        <div className="card-content">
          <div className="card-top">
            <h3 className="cat-name">
              {copy.title}
            </h3>

            {breed && (
              <span className="breed-tag">
                {breed.name}
              </span>
            )}
          </div>

          <p className="cat-description">
            {copy.description}
          </p>

          <div className="card-actions">
            <button
              className="text-action"
              onClick={() => setSelectedCat(cat)}
            >
              Ver detalles →
            </button>

            <span className="image-id">
              ID: {cat.id}
            </span>
          </div>
        </div>
      </article>
    );
  }

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <a
            className="brand"
            href="#"
            onClick={event => {
              event.preventDefault();
              setView("gallery");
            }}
          >
            <span className="brand-mark">🐾</span>

            <span className="brand-name">
              Cat<span>Gallery</span>
            </span>
          </a>

          <nav
            className="nav-links"
            aria-label="Navegación principal"
          >
            <button
              className={`nav-btn ${
                view === "gallery" ? "active" : ""
              }`}
              onClick={() => setView("gallery")}
            >
              Galería
            </button>

            <button
              className={`nav-btn ${
                view === "favorites" ? "active" : ""
              }`}
              onClick={() => setView("favorites")}
            >
              Favoritos
              <span className="nav-count">
                {favorites.length}
              </span>
            </button>
          </nav>
        </div>
      </header>

      <section className="hero">
        <div className="hero-inner">
          <div>
            <div className="eyebrow">
              Un universo de bigotes
            </div>

            <h1>
              Pequeños felinos.<br />
              Grandes personalidades.
            </h1>

            <p>
              Explora fotografías de gatos de todo el mundo,
              descubre sus razas y guarda tus favoritos en
              tu propia colección.
            </p>
          </div>

          <div className="hero-art" aria-hidden="true">
            🐱
          </div>
        </div>
      </section>

      <main>
        <div className="toolbar">
          <div>
            <h2 className="section-title">
              {view === "favorites"
                ? "Tus favoritos"
                : "Explora la galería"}
            </h2>

            <p className="section-subtitle">
              {view === "favorites"
                ? "Tu colección personal de gatos."
                : "Encuentra tu próximo flechazo felino."}
            </p>
          </div>

          <div className="controls">
            <label className="search-wrap">
              <span className="search-icon">⌕</span>

              <input
                className="search-input"
                type="search"
                placeholder="Buscar raza o personalidad..."
                value={search}
                onChange={event =>
                  setSearch(event.target.value)
                }
                aria-label="Buscar gatos"
              />
            </label>

            {view === "gallery" && (
              <select
                className="breed-select"
                value={selectedBreed}
                onChange={changeBreed}
                aria-label="Filtrar por raza"
              >
                <option value="">
                  Todas las razas
                </option>

                {breeds.map(breed => (
                  <option
                    key={breed.id}
                    value={breed.id}
                  >
                    {breed.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {breedError && view === "gallery" && (
          <div className="status error">
            {breedError}{" "}

            <button
              className="text-action"
              onClick={() => loadBreeds()}
            >
              Reintentar
            </button>
          </div>
        )}

        {loading && view === "gallery" ? (
          <div className="status">
            <div className="spinner"></div>
            Buscando gatos para ti...
          </div>
        ) : error &&
          view === "gallery" &&
          cats.length === 0 ? (
          <div className="status error">
            {error}
            <br /><br />

            <button
              className="secondary-btn"
              onClick={() =>
                loadCats({
                  reset: true,
                  breedIds: findBreedIds(
                    search,
                    breeds,
                    selectedBreed
                  )
                })
              }
            >
              Volver a intentar
            </button>
          </div>
        ) : visibleCats.length === 0 ? (
          <div className="empty-state">
            <div className="empty-emoji">
              {view === "favorites" ? "💜" : "🐈"}
            </div>

            <h3>
              {view === "favorites"
                ? "Todavía no tienes favoritos"
                : "No encontramos resultados"}
            </h3>

            <p>
              {view === "favorites"
                ? "Pulsa el corazón de cualquier fotografía para guardarla aquí."
                : "Prueba con otra búsqueda o selecciona una raza diferente."}
            </p>

            {view === "favorites" && (
              <button
                className="primary-btn"
                style={{ marginTop: 18 }}
                onClick={() => setView("gallery")}
              >
                Explorar galería
              </button>
            )}
          </div>
        ) : (
          <>
            <section
              className="gallery-grid"
              aria-label="Galería de gatos"
            >
              {visibleCats.map(cat => (
                <CatCard
                  key={cat.id}
                  cat={cat}
                />
              ))}
            </section>

            {view === "gallery" && (
              <div className="load-area">
                <button
                  className="primary-btn"
                  onClick={() =>
                    loadCats({
                      reset: false,
                      breedIds: findBreedIds(
                        search,
                        breeds,
                        selectedBreed
                      )
                    })
                  }
                  disabled={loadingMore}
                >
                  {loadingMore
                    ? "Cargando..."
                    : "Cargar más gatos"}
                </button>
              </div>
            )}
          </>
        )}

        {error &&
          cats.length > 0 &&
          view === "gallery" && (
            <div className="status error">
              {error}
            </div>
          )}
      </main>

      <footer className="footer">
        Hecho con <strong>♥</strong> para amantes de los gatos ·
        Imágenes proporcionadas por The Cat API
      </footer>

      {selectedCat && (
        <div
          className="modal-backdrop"
          onClick={() => setSelectedCat(null)}
          role="presentation"
        >
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label="Detalles del gato"
            onClick={event => event.stopPropagation()}
          >
            <button
              className="modal-close"
              onClick={() => setSelectedCat(null)}
              aria-label="Cerrar"
            >
              ×
            </button>

            <img
              className="modal-image"
              src={selectedCat.url}
              alt="Fotografía del gato"
            />

            <div className="modal-body">
              <h2>
                {getCatCopy(
                  selectedCat,
                  selectedCat.breeds?.[0]
                ).title}
              </h2>

              <p>
                {selectedCat.breeds?.[0]?.description ||
                  getCatCopy(
                    selectedCat,
                    selectedCat.breeds?.[0]
                  ).description}
              </p>

              {selectedCat.breeds?.[0] && (
                <div className="facts">
                  <span className="fact">
                    Raza: {selectedCat.breeds[0].name}
                  </span>

                  <span className="fact">
                    Origen: {
                      selectedCat.breeds[0].origin ||
                      "Desconocido"
                    }
                  </span>

                  <span className="fact">
                    Esperanza de vida: {
                      selectedCat.breeds[0].life_span || "—"
                    } años
                  </span>

                  <span className="fact">
                    Peso: {
                      selectedCat.breeds[0].weight?.metric ||
                      "—"
                    } kg
                  </span>
                </div>
              )}

              <div style={{ marginTop: 22 }}>
                <button
                  className="primary-btn"
                  onClick={() =>
                    toggleFavorite(selectedCat)
                  }
                >
                  {favorites.some(
                    item => item.id === selectedCat.id
                  )
                    ? "♥ Quitar de favoritos"
                    : "♡ Añadir a favoritos"}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

const root = ReactDOM.createRoot(
  document.getElementById("root")
);

root.render(<App />);
