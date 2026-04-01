/* =====================
   index.js — Homepage
   ===================== */

const API_URL = 'https://restcountries.com/v3.1/all?fields=name,flags,population,region,capital,cca3';

const grid = document.getElementById('countriesGrid');
const searchInput = document.getElementById('searchInput');
const filterBtn = document.getElementById('filterBtn');
const filterDropdown = document.getElementById('filterDropdown');
const filterLabel = document.getElementById('filterLabel');
const filterOptions = document.querySelectorAll('.filter__option');
const noResults = document.getElementById('noResults');
const themeToggle = document.getElementById('themeToggle');

let allCountries = [];
let currentRegion = '';
let currentSearch = '';

/* =====================
   Theme
   ===================== */
const savedTheme = localStorage.getItem('theme') || 'light';
applyTheme(savedTheme);

themeToggle.addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  localStorage.setItem('theme', next);
});

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const icon = themeToggle.querySelector('i');
  const label = themeToggle.querySelector('span');
  if (theme === 'dark') {
    icon.className = 'fa-solid fa-moon';
    label.textContent = 'Light Mode';
  } else {
    icon.className = 'fa-regular fa-moon';
    label.textContent = 'Dark Mode';
  }
}

/* =====================
   Restore URL state
   ===================== */
function getURLParams() {
  const params = new URLSearchParams(window.location.search);
  return {
    search: params.get('search') || '',
    region: params.get('region') || '',
  };
}

function updateURL(search, region) {
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (region) params.set('region', region);
  const query = params.toString();
  const newURL = query ? `${window.location.pathname}?${query}` : window.location.pathname;
  history.replaceState(null, '', newURL);
}

/* =====================
   Fetch Countries
   ===================== */
const ISRAEL_CODE = 'ISR';

function applyOverrides(countries) {
  return countries
    .filter(c => c.name?.common !== 'Israel')
    .map(c => {
      const overrides = {};
      if (c.name?.common === 'Palestine' || c.name?.common === 'Palestinian Territory') {
        overrides.capital = ['Jerusalem'];
      }
      if (Array.isArray(c.borders)) {
        overrides.borders = c.borders.filter(b => b !== ISRAEL_CODE);
      }
      return { ...c, ...overrides };
    });
}

// World Bank API — most recent annual population per country
async function fetchWorldBankPopulation() {
  try {
    const url = 'https://api.worldbank.org/v2/country/all/indicator/SP.POP.TOTL?format=json&mrv=1&per_page=300';
    const res = await fetch(url);
    if (!res.ok) throw new Error();
    const [, records] = await res.json();
    const map = {};
    records.forEach(r => {
      if (r.value) map[r.countryiso3code] = r.value;
    });
    return map;
  } catch {
    console.warn('World Bank population fetch failed, using API data as-is');
    return {};
  }
}

function mergePopulation(countries, popMap) {
  if (!Object.keys(popMap).length) return countries;
  return countries.map(c => {
    const updated = popMap[c.cca3];
    return updated ? { ...c, population: updated } : c;
  });
}

async function fetchCountries() {
  const [countries, popMap] = await Promise.all([
    (async () => {
      try {
        const res = await fetch(API_URL);
        if (!res.ok) throw new Error('API error');
        return await res.json();
      } catch (err) {
        console.warn('API failed, falling back to data.json', err);
        const res = await fetch('data.json');
        const data = await res.json();
        return data.map(c => ({
          name: { common: c.name },
          flags: c.flags,
          population: c.population,
          region: c.region,
          capital: c.capital ? [c.capital] : [],
          cca3: c.alpha3Code,
        }));
      }
    })(),
    fetchWorldBankPopulation(),
  ]);

  return applyOverrides(mergePopulation(countries, popMap));
}

/* =====================
   Render Cards
   ===================== */
function renderCards(countries) {
  // Remove existing cards (keep loading spinner out of the way)
  grid.innerHTML = '';

  if (countries.length === 0) {
    noResults.classList.remove('hidden');
    return;
  }

  noResults.classList.add('hidden');

  countries.forEach((country, i) => {
    const card = document.createElement('a');
    card.className = 'card';
    card.href = `country.html?code=${country.cca3}`;
    card.style.animationDelay = `${Math.min(i * 30, 300)}ms`;
    card.setAttribute('aria-label', country.name.common);

    const capital = country.capital?.[0] || 'N/A';
    const population = country.population.toLocaleString();

    card.innerHTML = `
      <img
        class="card__flag"
        src="${country.flags?.svg || country.flags?.png || ''}"
        alt="Flag of ${country.name.common}"
        loading="lazy"
      />
      <div class="card__body">
        <h2 class="card__name">${country.name.common}</h2>
        <div class="card__info">
          <p><strong>Population:</strong> ${population}</p>
          <p><strong>Region:</strong> ${country.region}</p>
          <p><strong>Capital:</strong> ${capital}</p>
        </div>
      </div>
    `;

    grid.appendChild(card);
  });
}

/* =====================
   Filter Logic
   ===================== */
function filterAndRender() {
  let filtered = allCountries;

  if (currentRegion) {
    filtered = filtered.filter(c => c.region === currentRegion);
  }

  if (currentSearch) {
    const q = currentSearch.toLowerCase();
    filtered = filtered.filter(c =>
      c.name.common.toLowerCase().includes(q)
    );
  }

  renderCards(filtered);
  updateURL(currentSearch, currentRegion);
}

/* =====================
   Search Handler
   ===================== */
let searchTimeout;
searchInput.addEventListener('input', (e) => {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {
    currentSearch = e.target.value.trim();
    filterAndRender();
  }, 250);
});

/* =====================
   Filter Dropdown
   ===================== */
filterBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  const isOpen = filterBtn.getAttribute('aria-expanded') === 'true';
  toggleDropdown(!isOpen);
});

document.addEventListener('click', () => {
  toggleDropdown(false);
});

filterDropdown.addEventListener('click', (e) => {
  e.stopPropagation();
  const option = e.target.closest('.filter__option');
  if (!option) return;

  const value = option.dataset.value;
  currentRegion = value;
  filterLabel.textContent = value || 'Filter by Region';

  // Update selected state
  filterOptions.forEach(o => o.removeAttribute('aria-selected'));
  option.setAttribute('aria-selected', 'true');

  toggleDropdown(false);
  filterAndRender();
});

function toggleDropdown(open) {
  filterBtn.setAttribute('aria-expanded', open);
  filterBtn.closest('.filter').classList.toggle('filter--open', open);
}

/* =====================
   Init
   ===================== */
async function init() {
  const { search, region } = getURLParams();
  currentSearch = search;
  currentRegion = region;

  // Restore UI state
  if (search) searchInput.value = search;
  if (region) {
    filterLabel.textContent = region;
    filterOptions.forEach(o => {
      if (o.dataset.value === region) o.setAttribute('aria-selected', 'true');
    });
  }

  allCountries = await fetchCountries();

  // Sort: featured first (Germany, USA, Brazil, Iceland from design), then alphabetical
  allCountries.sort((a, b) => a.name.common.localeCompare(b.name.common));

  filterAndRender();
}

init();
