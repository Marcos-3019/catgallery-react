const { useEffect, useMemo, useState } = React;

const API_BASE = "https://api.thecatapi.com/v1";
const FAVORITES_KEY = "catgallery-favorites-v1";

function readFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    return [];
  }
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
  const [selectedCat, setSelectedCat] = useState(null);
  const [page, setPage] = useState(0);

  useEffect(() => {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
  }, [favorites]);

  useEffect(() => {
    fetch(`${API_BASE}/breeds`)
      .then(response => {
        if (!response.ok) throw new Error("No se pudieron cargar las razas.");
        return response.json();
      })
      .then(data => setBreeds(data.sort((a, b) => a.name.localeCompare(b.name, "es"))))
      .catch(() => setError("No se ha podido cargar el listado de razas. Comprueba tu conexión e inténtalo de nuevo."));
  }, []);

  async function loadCats(reset = false, breedId = selectedBreed) {
    if (reset) {
      setLoading(true);
      setError("");
    } else {
      setLoadingMore(true);
    }

    const nextPage = reset ? 0 : page + 1;
    const params = new URLSearchParams({
      limit: "12",
      page: String(nextPage),
      order: "ASC",
      has_breeds: "1"
    });
    if (breedId) params.set("breed_ids", breedId);

    try {
      const response = await fetch(`${API_BASE}/images/search?${params.toString()}`);
      if (!response.ok) throw new Error("La API ha respondido con un error. Inténtalo de nuevo en unos segundos.");
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error("La respuesta de la API no tiene el formato esperado.");
      setCats(current => reset ? data : [...current, ...data]);
      setPage(nextPage);
      setError("");
    } catch (err) {
      setError(err.message || "No se han podido cargar las imágenes.");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }

  useEffect(() => {
    loadCats(true, "");
  }, []);

  function changeBreed(event) {
    const breedId = event.target.value;
    setSelectedBreed(breedId);
    setView("gallery");
    setPage(0);
    loadCats(true, breedId);
  }

  function toggleFavorite(cat) {
    setFavorites(current => {
      const exists = current.some(item => item.id === cat.id);
      return exists ? current.filter(item => item.id !== cat.id) : [...current, cat];
    });
  }

  const visibleCats = useMemo(() => {
    const source = view === "favorites" ? favorites : cats;
    const term = search.trim().toLowerCase();
    if (!term) return source;
    return source.filter(cat => {
      const breed = cat.breeds && cat.breeds[0];
      return (breed?.name || "Gato").toLowerCase().includes(term) ||
        (breed?.temperament || "").toLowerCase().includes(term) ||
        cat.id.toLowerCase().includes(term);
    });
  }, [cats, favorites, search, view]);

  function CatCard({ cat }) {
    const breed = cat.breeds && cat.breeds[0];
    const isFavorite = favorites.some(item => item.id === cat.id);
    return (
      <article className="cat-card">
        <div className="image-wrap">
          <img className="cat-image" src={cat.url} alt={breed ? `Gato de raza ${breed.name}` : "Fotografía de un gato"} loading="lazy"
            onError={event => { event.currentTarget.style.opacity = "0.25"; }} />
          <button className={`fav-btn ${isFavorite ? "saved" : ""}`} onClick={() => toggleFavorite(cat)}
            aria-label={isFavorite ? "Quitar de favoritos" : "Añadir a favoritos"} title={isFavorite ? "Quitar de favoritos" : "Añadir a favoritos"}>
            {isFavorite ? "♥" : "♡"}
          </button>
        </div>
        <div className="card-content">
          <div className="card-top">
            <h3 className="cat-name">{breed ? breed.name : "Gato adorable"}</h3>
            {breed && <span className="breed-tag">{breed.origin || "Sin origen"}</span>}
          </div>
          <p className="cat-description">{breed ? (breed.temperament || "Una personalidad única.") : "Una nueva cara para alegrarte el día."}</p>
          <div className="card-actions">
            <button className="text-action" onClick={() => setSelectedCat(cat)}>Ver detalles →</button>
            <span className="image-id">ID: {cat.id}</span>
          </div>
        </div>
      </article>
    );
  }

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="#" onClick={event => { event.preventDefault(); setView("gallery"); }}>
            <span className="brand-mark">🐾</span>
            <span className="brand-name">Cat<span>Gallery</span></span>
          </a>
          <nav className="nav-links" aria-label="Navegación principal">
            <button className={`nav-btn ${view === "gallery" ? "active" : ""}`} onClick={() => setView("gallery")}>Galería</button>
            <button className={`nav-btn ${view === "favorites" ? "active" : ""}`} onClick={() => setView("favorites")}>
              Favoritos <span className="nav-count">{favorites.length}</span>
            </button>
          </nav>
        </div>
      </header>

      <section className="hero">
        <div className="hero-inner">
          <div>
            <div className="eyebrow">Un universo de bigotes</div>
            <h1>Pequeños felinos.<br/>Grandes personalidades.</h1>
            <p>Explora fotografías de gatos de todo el mundo, descubre sus razas y guarda tus favoritos en tu propia colección.</p>
          </div>
          <div className="hero-art" aria-hidden="true">🐱</div>
        </div>
      </section>

      <main>
        <div className="toolbar">
          <div>
            <h2 className="section-title">{view === "favorites" ? "Tus favoritos" : "Explora la galería"}</h2>
            <p className="section-subtitle">{view === "favorites" ? "Tu colección personal de gatos." : "Encuentra tu próximo flechazo felino."}</p>
          </div>
          <div className="controls">
            <label className="search-wrap">
              <span className="search-icon">⌕</span>
              <input className="search-input" type="search" placeholder="Buscar raza o personalidad..." value={search}
                onChange={event => setSearch(event.target.value)} aria-label="Buscar gatos"/>
            </label>
            {view === "gallery" && (
              <select className="breed-select" value={selectedBreed} onChange={changeBreed} aria-label="Filtrar por raza">
                <option value="">Todas las razas</option>
                {breeds.map(breed => <option key={breed.id} value={breed.id}>{breed.name}</option>)}
              </select>
            )}
          </div>
        </div>

        {loading && view === "gallery" ? (
          <div className="status"><div className="spinner"></div>Buscando gatos para ti...</div>
        ) : error && view === "gallery" && cats.length === 0 ? (
          <div className="status error">{error}<br/><br/><button className="secondary-btn" onClick={() => loadCats(true)}>Volver a intentar</button></div>
        ) : visibleCats.length === 0 ? (
          <div className="empty-state">
            <div className="empty-emoji">{view === "favorites" ? "💜" : "🐈"}</div>
            <h3>{view === "favorites" ? "Todavía no tienes favoritos" : "No encontramos resultados"}</h3>
            <p>{view === "favorites" ? "Pulsa el corazón de cualquier fotografía para guardarla aquí." : "Prueba con otra búsqueda o selecciona una raza diferente."}</p>
            {view === "favorites" && <button className="primary-btn" style={{marginTop:18}} onClick={() => setView("gallery")}>Explorar galería</button>}
          </div>
        ) : (
          <>
            <section className="gallery-grid" aria-label="Galería de gatos">
              {visibleCats.map(cat => <CatCard key={cat.id} cat={cat}/>)}
            </section>
            {view === "gallery" && (
              <div className="load-area">
                <button className="primary-btn" onClick={() => loadCats(false)} disabled={loadingMore}>
                  {loadingMore ? "Cargando..." : "Cargar más gatos"}
                </button>
              </div>
            )}
          </>
        )}
        {error && cats.length > 0 && view === "gallery" && <div className="status error">{error}</div>}
      </main>

      <footer className="footer">Hecho con <strong>♥</strong> para amantes de los gatos · Imágenes proporcionadas por The Cat API</footer>

      {selectedCat && (
        <div className="modal-backdrop" onClick={() => setSelectedCat(null)} role="presentation">
          <section className="modal" role="dialog" aria-modal="true" aria-label="Detalles del gato" onClick={event => event.stopPropagation()}>
            <button className="modal-close" onClick={() => setSelectedCat(null)} aria-label="Cerrar">×</button>
            <img className="modal-image" src={selectedCat.url} alt="Fotografía del gato"/>
            <div className="modal-body">
              <h2>{selectedCat.breeds?.[0]?.name || "Un gato adorable"}</h2>
              <p>{selectedCat.breeds?.[0]?.description || "Una fotografía de nuestra colección felina."}</p>
              {selectedCat.breeds?.[0] && (
                <div className="facts">
                  <span className="fact">Origen: {selectedCat.breeds[0].origin || "Desconocido"}</span>
                  <span className="fact">Esperanza de vida: {selectedCat.breeds[0].life_span || "—"} años</span>
                  <span className="fact">Peso: {selectedCat.breeds[0].weight?.metric || "—"} kg</span>
                </div>
              )}
              <div style={{marginTop:22}}>
                <button className="primary-btn" onClick={() => toggleFavorite(selectedCat)}>
                  {favorites.some(item => item.id === selectedCat.id) ? "♥ Quitar de favoritos" : "♡ Añadir a favoritos"}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(<App/>);
