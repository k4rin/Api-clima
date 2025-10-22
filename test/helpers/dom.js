export function injectDOM() {
  document.body.innerHTML = `
    <div class="container">
      <div class="card">
        <header>
          <h1>Clima simples (Open‑Meteo)</h1>
          <span class="subtle">Sem chaves de API</span>
        </header>
        <form id="weather-form">
          <div class="field">
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"></svg>
            <input id="city" name="city" type="text" placeholder="Ex.: São Paulo" required />
          </div>
          <button type="submit" aria-label="Buscar clima">Buscar</button>
        </form>
        <div id="output" class="out muted">Informe uma cidade e clique em Buscar.</div>
        <footer>
          Dados de <a href="https://open-meteo.com/" target="_blank" rel="noreferrer noopener">Open‑Meteo</a>
        </footer>
      </div>
    </div>
  `;
}
