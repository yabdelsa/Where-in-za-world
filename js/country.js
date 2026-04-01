/* =====================
   country.js — Detail Page
   ===================== */

const backBtn = document.getElementById('backBtn');
const detail = document.getElementById('detail');
const themeToggle = document.getElementById('themeToggle');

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
   Back Button
   ===================== */
backBtn.addEventListener('click', (e) => {
  e.preventDefault();
  // Go back if history exists, else go to index
  if (document.referrer && document.referrer.includes('index.html')) {
    history.back();
  } else {
    // Preserve any search/filter state in referrer URL
    window.location.href = 'index.html';
  }
});

/* =====================
   Fetch country data
   ===================== */
async function fetchByCode(code) {
  try {
    const res = await fetch(`https://restcountries.com/v3.1/alpha/${code}`);
    if (!res.ok) throw new Error('API error');
    const [data] = await res.json();
    return applyDetailOverrides(normalizeV3(data));
  } catch (err) {
    console.warn('API failed, falling back to data.json', err);
    const res = await fetch('data.json');
    const countries = await res.json();
    const country = countries.find(c => c.alpha3Code === code);
    if (!country) return null;
    return applyDetailOverrides(normalizeV2(country));
  }
}

async function fetchNamesByCode(codes) {
  if (!codes || codes.length === 0) return [];
  try {
    const res = await fetch(`https://restcountries.com/v3.1/alpha?codes=${codes.join(',')}&fields=name,cca3`);
    if (!res.ok) throw new Error();
    const data = await res.json();
    return data.map(c => ({ name: c.name.common, code: c.cca3 }));
  } catch {
    // Fallback: look up in data.json
    const res = await fetch('data.json');
    const countries = await res.json();
    return codes
      .map(code => {
        const c = countries.find(x => x.alpha3Code === code);
        return c ? { name: c.name, code: c.alpha3Code } : null;
      })
      .filter(Boolean);
  }
}

/* =====================
   Data Normalizers
   ===================== */
const ISRAEL_CODE = 'ISR';

// World Bank population fetch (same as index.js)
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
    return {};
  }
}

function applyDetailOverrides(country) {
  if (country.name === 'Palestine' || country.name === 'Palestinian Territory') {
    country.capital = 'Jerusalem';
    country.currencies = 'Israeli New Shekel (ILS), Jordanian Dinar (JOD), US Dollar (USD), Euro (EUR) — managed by the Palestine Monetary Authority';
    // Add Syria, remove duplicates
    const existing = (country.borders || []).filter(b => b !== ISRAEL_CODE);
    if (!existing.includes('SYR')) existing.push('SYR');
    country.borders = existing;
  } else {
    country.borders = (country.borders || []).filter(b => b !== ISRAEL_CODE);
  }
  return country;
}

function normalizeV3(c) {
  const nativeNames = c.name?.nativeName ? Object.values(c.name.nativeName) : [];
  const nativeName = nativeNames[0]?.common || c.name?.common || 'N/A';

  const currencies = c.currencies
    ? Object.values(c.currencies).map(cur => cur.name).join(', ')
    : 'N/A';

  const languages = c.languages
    ? Object.values(c.languages).join(', ')
    : 'N/A';

  return {
    name: c.name?.common || 'N/A',
    nativeName,
    population: c.population,
    region: c.region || 'N/A',
    subregion: c.subregion || 'N/A',
    capital: c.capital?.[0] || 'N/A',
    tld: c.tld?.[0] || 'N/A',
    currencies,
    languages,
    flag: c.flags?.svg || c.flags?.png || '',
    borders: c.borders || [],
  };
}

function normalizeV2(c) {
  return {
    name: c.name || 'N/A',
    nativeName: c.nativeName || 'N/A',
    population: c.population,
    region: c.region || 'N/A',
    subregion: c.subregion || 'N/A',
    capital: c.capital || 'N/A',
    tld: c.topLevelDomain?.[0] || 'N/A',
    currencies: c.currencies?.map(cur => cur.name).join(', ') || 'N/A',
    languages: c.languages?.map(l => l.name).join(', ') || 'N/A',
    flag: c.flags?.svg || c.flags?.png || '',
    borders: c.borders || [],
  };
}

/* =====================
   Render Detail
   ===================== */
function renderDetail(country, borders) {
  document.title = `${country.name} | Where in the world?`;

  const borderTags = borders.length
    ? borders.map(b =>
        `<a href="country.html?code=${b.code}" class="border-tag">${b.name}</a>`
      ).join('')
    : '<span style="opacity:0.6">None</span>';

  detail.innerHTML = `
    <img
      class="detail__flag"
      src="${country.flag}"
      alt="Flag of ${country.name}"
    />
    <div class="detail__info">
      <h2 class="detail__name">${country.name}</h2>
      <div class="detail__columns">
        <div>
          <p class="detail__fact"><strong>Native Name:</strong> ${country.nativeName}</p>
          <p class="detail__fact"><strong>Population:</strong> ${country.population.toLocaleString()}</p>
          <p class="detail__fact"><strong>Region:</strong> ${country.region}</p>
          <p class="detail__fact"><strong>Sub Region:</strong> ${country.subregion}</p>
          <p class="detail__fact"><strong>Capital:</strong> ${country.capital}</p>
        </div>
        <div>
          <p class="detail__fact"><strong>Top Level Domain:</strong> ${country.tld}</p>
          <p class="detail__fact"><strong>Currencies:</strong> ${country.currencies}</p>
          <p class="detail__fact"><strong>Languages:</strong> ${country.languages}</p>
        </div>
      </div>
      <div class="detail__borders">
        <p class="detail__borders-label">Border Countries:</p>
        <div class="detail__border-tags">
          ${borderTags}
        </div>
      </div>
    </div>
  `;
}

function renderError() {
  detail.innerHTML = `
    <div style="grid-column: 1/-1; text-align:center; padding: 80px 0;">
      <p style="font-size:1.2rem; margin-bottom:16px;">Country not found.</p>
      <a href="index.html" class="back-btn">← Go Home</a>
    </div>
  `;
}

/* =====================
   Init
   ===================== */
async function init() {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');

  if (!code) {
    window.location.href = 'index.html';
    return;
  }

  const [country, popMap] = await Promise.all([
    fetchByCode(code),
    fetchWorldBankPopulation(),
  ]);

  if (!country) {
    renderError();
    return;
  }

  // Merge accurate population if available
  if (popMap[code]) country.population = popMap[code];

  const borders = await fetchNamesByCode(country.borders);
  renderDetail(country, borders);
}

init();
