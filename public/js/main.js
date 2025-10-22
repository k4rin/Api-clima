// App simples: geocodifica a cidade e busca temperatura atual no Open‑Meteo

const $ = (sel) => document.querySelector(sel);
const form = $('#weather-form');
const out = $('#output');

/* ============================================================
   🗺️ 1. Geocodificação (busca coordenadas por nome)
============================================================ */
async function geocodeCity(city) {
  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.searchParams.set('name', city);
  url.searchParams.set('count', '5');
  url.searchParams.set('language', 'pt');
  url.searchParams.set('format', 'json');

  const res = await fetch(url.href);
  if (!res.ok) throw new Error(`Falha na geocodificação: HTTP ${res.status}`);
  const data = await res.json();

  if (!data.results || data.results.length === 0) {
    throw new Error('Cidade não encontrada');
  }

  if (data.results.length === 1) {
    const { latitude, longitude, name, country, admin1 } = data.results[0];
    return { latitude, longitude, label: [name, admin1, country].filter(Boolean).join(', ') };
  }

  out.innerHTML = `
    <p>Foram encontradas várias cidades com esse nome:</p>
    <select id="city-options" class="city-select">
      ${data.results.map((r, i) => `
        <option value="${i}">
          ${r.name}, ${r.admin1 || ''}, ${r.country}
        </option>`).join('')}
    </select>
    <button id="confirm-city">Confirmar</button>
  `;

  return new Promise((resolve) => {
    $('#confirm-city').addEventListener('click', () => {
      const index = Number($('#city-options').value);
      const r = data.results[index];
      resolve({
        latitude: r.latitude,
        longitude: r.longitude,
        label: [r.name, r.admin1, r.country].filter(Boolean).join(', ')
      });
    });
  });
}

/* ============================================================
   🌤️ 2. Buscar previsão semanal
============================================================ */
async function getWeeklyForecast(lat, lon) {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', lat);
  url.searchParams.set('longitude', lon);
  url.searchParams.set('daily', 'temperature_2m_max,temperature_2m_min,weathercode');
  url.searchParams.set('timezone', 'auto');

  const res = await fetch(url.href);
  if (!res.ok) throw new Error(`Falha na previsão semanal: HTTP ${res.status}`);
  const data = await res.json();
  return data.daily;
}

/* ============================================================
   🌈 3. Ícones de clima (mapeia weathercode da Open-Meteo)
============================================================ */
function getWeatherIcon(code) {
  const icons = {
    0: "☀️", 1: "🌤️", 2: "⛅", 3: "☁️",
    45: "🌫️", 48: "🌫️",
    51: "🌦️", 53: "🌧️", 55: "🌧️",
    61: "🌧️", 63: "🌧️", 65: "🌧️",
    66: "🌨️", 67: "🌨️",
    71: "🌨️", 73: "❄️", 75: "❄️",
    80: "🌧️", 81: "🌦️", 82: "⛈️",
    95: "⛈️", 96: "⛈️", 99: "⛈️"
  };
  return icons[code] || "🌤️";
}

/* ============================================================
   🎨 4. Interface
============================================================ */
function setLoading(msg = 'Carregando...') {
  out.classList.remove('error');
  out.classList.add('muted');
  out.textContent = msg;
}

function showError(err) {
  out.classList.add('error');
  out.classList.remove('muted');
  out.textContent = err.message || String(err);
}

function showWeeklyForecast(cityLabel, forecast) {
  const { time, temperature_2m_max, temperature_2m_min, weathercode } = forecast;

  let html = `<h3>Previsão para ${cityLabel}</h3><div class="cards-container">`;
  for (let i = 0; i < time.length; i++) {
    const day = new Date(time[i]).toLocaleDateString('pt-BR', {
      weekday: 'long', day: '2-digit', month: 'short'
    });

    const icon = getWeatherIcon(weathercode[i]);
    html += `
      <div class="weather-card">
      <div class="icon">${icon}</div>
        <div class="day">${day}</div>
        <div class="temps">
          <span class="max">Máx: ${temperature_2m_max[i]}°C</span>
          <span class="min">Mín: ${temperature_2m_min[i]}°C</span>
        </div>
      </div>`;
  }
  html += '</div>';
  out.innerHTML = html;
}

/* ============================================================
   🔎 5. Formulário de busca manual
============================================================ */
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const city = new FormData(form).get('city');
  if (!city || String(city).trim().length === 0) return;

  try {
    setLoading('Buscando localização...');
    const { latitude, longitude, label } = await geocodeCity(String(city).trim());

    setLoading('Buscando previsão semanal...');
    const forecast = await getWeeklyForecast(latitude, longitude);

    showWeeklyForecast(label, forecast);
  } catch (err) {
    showError(err);
  }
});

/* ============================================================
   📍 6. Geolocalização automática
============================================================ */
window.addEventListener('load', () => {
  if (!navigator.geolocation) {
    console.warn('Geolocalização não suportada.');
    return;
  }

  setLoading('Detectando sua localização...');

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const { latitude, longitude } = pos.coords;

      try {
        setLoading('Buscando previsão para sua localização...');
        const forecast = await getWeeklyForecast(latitude, longitude);
        showWeeklyForecast('Sua localização', forecast);

        out.insertAdjacentHTML('beforeend', `
          <p style="margin-top:1em; font-style:italic; color:#555;">
            Você pode buscar outra cidade acima 👆
          </p>
        `);
      } catch (err) {
        showError(err);
      }
    },
    () => {
      out.textContent = 'Informe uma cidade e clique em Buscar.';
      out.classList.add('muted');
    }
  );
});
