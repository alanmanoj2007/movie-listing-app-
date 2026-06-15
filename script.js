// ─── Config ───────────────────────────────────────────────
// Uses OMDb API — get a free key at https://www.omdbapi.com/apikey.aspx
// Replace the value below with your own key for production use.
const API_KEY = "trilogy";   // demo key — works for testing
const API_BASE = "https://www.omdbapi.com/";

// ─── DOM Refs ─────────────────────────────────────────────
const searchInput   = document.getElementById("searchInput");
const searchBtn     = document.getElementById("searchBtn");
const movieGrid     = document.getElementById("movieGrid");
const resultsSection = document.getElementById("resultsSection");
const statusSection = document.getElementById("statusSection");
const statusMessage = document.getElementById("statusMessage");
const resultsCount  = document.getElementById("resultsCount");
const emptyState    = document.getElementById("emptyState");
const movieModal    = document.getElementById("movieModal");
const modalClose    = document.getElementById("modalClose");
const modalContent  = document.getElementById("modalContent");

// ─── State ────────────────────────────────────────────────
let currentQuery = "";
let debounceTimer = null;

// ─── Helpers ──────────────────────────────────────────────
function showStatus(html) {
  statusMessage.innerHTML = html;
  statusSection.classList.remove("hidden");
  resultsSection.classList.add("hidden");
  emptyState.classList.add("hidden");
}

function showResults() {
  statusSection.classList.add("hidden");
  resultsSection.classList.remove("hidden");
  emptyState.classList.add("hidden");
}

function showEmpty() {
  statusSection.classList.add("hidden");
  resultsSection.classList.add("hidden");
  emptyState.classList.remove("hidden");
}

function starRating(imdbRating) {
  const n = parseFloat(imdbRating);
  if (isNaN(n)) return "";
  const filled = Math.round(n / 2);
  return "★".repeat(filled) + "☆".repeat(5 - filled);
}

function posterImg(url, title) {
  if (url && url !== "N/A") {
    return `<img class="card-poster" src="${url}" alt="Poster for ${title}" loading="lazy"
              onerror="this.parentElement.innerHTML=fallbackPoster('${escHtml(title)}')">`;
  }
  return fallbackPoster(title);
}

function fallbackPoster(title) {
  return `<div class="poster-fallback">🎬<span>${escHtml(title)}</span></div>`;
}

function escHtml(str) {
  return String(str).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}

// ─── Search ───────────────────────────────────────────────
async function searchMovies(query) {
  if (!query.trim()) { showEmpty(); return; }
  currentQuery = query.trim();

  showStatus(`<div class="spinner"></div><br>Searching for "<strong>${escHtml(query)}</strong>"…`);
  movieGrid.innerHTML = "";

  try {
    const res = await fetch(`${API_BASE}?apikey=${API_KEY}&s=${encodeURIComponent(query)}&type=movie`);
    const data = await res.json();

    if (data.Response === "False") {
      showStatus(`<p>No results found for "<strong>${escHtml(query)}</strong>".<br><span style="color:var(--muted);font-size:13px">Try a different title or check your spelling.</span></p>`);
      return;
    }

    const movies = data.Search;
    resultsCount.textContent = `${movies.length} result${movies.length !== 1 ? "s" : ""} for "${query}"`;

    movies.forEach(movie => {
      const card = createCard(movie);
      movieGrid.appendChild(card);
    });

    showResults();

  } catch (err) {
    showStatus(`<p style="color:#e06c6c">Something went wrong. Check your connection and try again.</p>`);
    console.error(err);
  }
}

// ─── Card ─────────────────────────────────────────────────
function createCard(movie) {
  const card = document.createElement("div");
  card.className = "movie-card";
  card.setAttribute("role", "button");
  card.setAttribute("tabindex", "0");
  card.setAttribute("aria-label", `${movie.Title} (${movie.Year})`);

  card.innerHTML = `
    <div class="card-poster-wrap">
      ${posterImg(movie.Poster, movie.Title)}
      <span class="card-year-badge">${movie.Year}</span>
    </div>
    <div class="card-body">
      <div class="card-title">${escHtml(movie.Title)}</div>
      <div class="card-type">${movie.Type || "movie"}</div>
    </div>
  `;

  card.addEventListener("click", () => openModal(movie.imdbID));
  card.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") openModal(movie.imdbID); });

  return card;
}

// ─── Modal ────────────────────────────────────────────────
async function openModal(imdbID) {
  modalContent.innerHTML = `<div style="text-align:center;padding:60px 0"><div class="spinner"></div></div>`;
  movieModal.classList.remove("hidden");
  document.body.style.overflow = "hidden";

  try {
    const res = await fetch(`${API_BASE}?apikey=${API_KEY}&i=${imdbID}&plot=full`);
    const m = await res.json();

    if (m.Response === "False") {
      modalContent.innerHTML = `<p style="padding:40px;color:var(--muted)">Details unavailable.</p>`;
      return;
    }

    const poster = (m.Poster && m.Poster !== "N/A")
      ? `<img class="modal-poster" src="${m.Poster}" alt="Poster for ${escHtml(m.Title)}">`
      : `<div class="modal-poster-fallback">🎬</div>`;

    const ratingVal = m.imdbRating !== "N/A" ? m.imdbRating : "—";
    const stars = m.imdbRating !== "N/A" ? starRating(m.imdbRating) : "";
    const genres = m.Genre !== "N/A" ? m.Genre.split(", ").map(g => `<span class="meta-chip">${escHtml(g)}</span>`).join("") : "";

    modalContent.innerHTML = `
      <div class="modal-inner">
        <div>${poster}</div>
        <div class="modal-info">
          <h2 class="modal-title">${escHtml(m.Title)}</h2>
          <div class="modal-meta">
            <span>${m.Year}</span>
            ${m.Rated !== "N/A" ? `<span class="meta-chip">${escHtml(m.Rated)}</span>` : ""}
            ${m.Runtime !== "N/A" ? `<span>${escHtml(m.Runtime)}</span>` : ""}
          </div>
          ${genres ? `<div class="modal-meta">${genres}</div>` : ""}
          ${ratingVal !== "—" ? `
          <div class="modal-rating">
            ${ratingVal}<small>/ 10 on IMDb</small>
            ${stars ? `<span class="stars" style="color:var(--accent)">${stars}</span>` : ""}
          </div>` : ""}
          ${m.Plot !== "N/A" ? `<p class="modal-plot">${escHtml(m.Plot)}</p>` : ""}
          <div class="modal-details">
            ${m.Director !== "N/A" ? `<div class="detail-row"><span class="detail-label">Director</span><span class="detail-value">${escHtml(m.Director)}</span></div>` : ""}
            ${m.Actors !== "N/A" ? `<div class="detail-row"><span class="detail-label">Cast</span><span class="detail-value">${escHtml(m.Actors)}</span></div>` : ""}
            ${m.Language !== "N/A" ? `<div class="detail-row"><span class="detail-label">Language</span><span class="detail-value">${escHtml(m.Language)}</span></div>` : ""}
            ${m.Country !== "N/A" ? `<div class="detail-row"><span class="detail-label">Country</span><span class="detail-value">${escHtml(m.Country)}</span></div>` : ""}
            ${m.BoxOffice && m.BoxOffice !== "N/A" ? `<div class="detail-row"><span class="detail-label">Box Office</span><span class="detail-value">${escHtml(m.BoxOffice)}</span></div>` : ""}
            ${m.Awards !== "N/A" ? `<div class="detail-row" style="grid-column:1/-1"><span class="detail-label">Awards</span><span class="detail-value">${escHtml(m.Awards)}</span></div>` : ""}
          </div>
        </div>
      </div>
    `;
  } catch (err) {
    modalContent.innerHTML = `<p style="padding:40px;color:var(--muted)">Failed to load details.</p>`;
    console.error(err);
  }
}

function closeModal() {
  movieModal.classList.add("hidden");
  document.body.style.overflow = "";
}

// ─── Events ───────────────────────────────────────────────
searchBtn.addEventListener("click", () => searchMovies(searchInput.value));

searchInput.addEventListener("keydown", e => {
  if (e.key === "Enter") searchMovies(searchInput.value);
});

// Live search with debounce
searchInput.addEventListener("input", () => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    const val = searchInput.value.trim();
    if (val.length >= 3) searchMovies(val);
    else if (val.length === 0) showEmpty();
  }, 500);
});

// Hint pills
document.querySelectorAll(".hint-pill").forEach(pill => {
  pill.addEventListener("click", () => {
    const q = pill.getAttribute("data-query");
    searchInput.value = q;
    searchMovies(q);
  });
});

// Close modal
modalClose.addEventListener("click", closeModal);
movieModal.addEventListener("click", e => { if (e.target === movieModal) closeModal(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });
