/** @jest-environment jsdom */
import { injectDOM } from './helpers/dom.js';

const ORIGINAL_FETCH = global.fetch;

// Helpers de mocks de fetch
function mockFetchSequence(sequence) {
  let call = 0;
  global.fetch = jest.fn(() => {
    if (call >= sequence.length) {
      throw new Error('Fetch chamado mais vezes do que o esperado');
    }
    const item = sequence[call++];
    if (item.type === 'reject') {
      return Promise.reject(item.error || new Error('Network error'));
    }
    const resInit = { status: item.status ?? 200 };
    const ok = (resInit.status >= 200 && resInit.status < 300);
    return Promise.resolve({
      ok,
      status: resInit.status,
      json: async () => item.body,
    });
  });
}

function restoreFetch() {
  global.fetch = ORIGINAL_FETCH;
}

// Import dinâmico do módulo para registrar listeners após injetar DOM
async function loadMainModule() {
  return import('../public/js/main.js');
}

beforeEach(() => {
  jest.resetModules();
  injectDOM();
});

afterEach(() => {
  restoreFetch();
});

function submitFormWith(value) {
  const form = document.getElementById('weather-form');
  const input = document.getElementById('city');
  input.value = value;
  form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

describe('App de Clima - Fluxo', () => {
  test('Fluxo de sucesso: geocoding + forecast, renderiza temperatura', async () => {
    mockFetchSequence([
      // geocoding
      {
        status: 200,
        body: {
          results: [
            { latitude: -23.5505, longitude: -46.6333, name: 'São Paulo', country: 'Brasil', admin1: 'São Paulo' },
          ],
        },
      },
      // forecast
      {
        status: 200,
        body: {
          current_weather: { temperature: 21.3, windspeed: 5.6, weathercode: 1 },
        },
      },
    ]);

    await loadMainModule();
    submitFormWith('São Paulo');

    // aguarda microtasks e atualização de DOM
    await new Promise(r => setTimeout(r, 0));
    await new Promise(r => setTimeout(r, 0));

    const out = document.getElementById('output');
    expect(out.textContent).toMatch(/Temperatura atual em São Paulo/);
    expect(out.textContent).toMatch(/°C/);
  });

  test('Cidade não encontrada exibe erro', async () => {
    mockFetchSequence([
      { status: 200, body: { results: [] } },
    ]);

    await loadMainModule();
    submitFormWith('CidadeInexistente');

    await new Promise(r => setTimeout(r, 0));
    const out = document.getElementById('output');
    expect(out.classList.contains('error')).toBe(true);
    expect(out.textContent).toMatch(/Cidade não encontrada/i);
  });

  test('Erro HTTP na geocodificação', async () => {
    mockFetchSequence([{ status: 500, body: {} }]);

    await loadMainModule();
    submitFormWith('Lisboa');

    await new Promise(r => setTimeout(r, 0));
    const out = document.getElementById('output');
    expect(out.classList.contains('error')).toBe(true);
    expect(out.textContent).toMatch(/Falha na geocodificação: HTTP 500/);
  });

  test('Erro HTTP no forecast', async () => {
    mockFetchSequence([
      {
        status: 200,
        body: { results: [{ latitude: 38.7223, longitude: -9.1393, name: 'Lisboa', country: 'Portugal' }] },
      },
      { status: 502, body: {} },
    ]);

    await loadMainModule();
    submitFormWith('Lisboa');

    await new Promise(r => setTimeout(r, 0));
    await new Promise(r => setTimeout(r, 0));

    const out = document.getElementById('output');
    expect(out.classList.contains('error')).toBe(true);
    expect(out.textContent).toMatch(/Falha na previsão: HTTP 502/);
  });

  test('Erro de rede na geocodificação', async () => {
    mockFetchSequence([{ type: 'reject', error: new Error('Network down') }]);

    await loadMainModule();
    submitFormWith('Porto');

    await new Promise(r => setTimeout(r, 0));
    const out = document.getElementById('output');
    expect(out.classList.contains('error')).toBe(true);
    expect(out.textContent).toMatch(/Network down/);
  });

  test('Estados de loading atualizam a UI', async () => {
    let resolveGeo;
    let resolveForecast;

    // Mock manual para controlar tempo
    let call = 0;
    global.fetch = jest.fn(() => {
      call++;
      if (call === 1) {
        return new Promise((res) => {
          resolveGeo = () => res({ ok: true, status: 200, json: async () => ({ results: [{ latitude: 1, longitude: 2, name: 'X', country: 'Y' }] }) });
        });
      }
      return new Promise((res) => {
        resolveForecast = () => res({ ok: true, status: 200, json: async () => ({ current_weather: { temperature: 10, windspeed: 3, weathercode: 0 } }) });
      });
    });

    await loadMainModule();
    submitFormWith('Teste');

    const out = document.getElementById('output');
    // Após submit, deve mostrar texto de buscando localização
    expect(out.textContent).toMatch(/Buscando localização/i);

    // Resolve geocoding e verifica segunda mensagem
    resolveGeo();
    await new Promise(r => setTimeout(r, 0));
    expect(out.textContent).toMatch(/Buscando clima atual/i);

    // Resolve forecast e verifica resultado final
    resolveForecast();
    await new Promise(r => setTimeout(r, 0));
    expect(out.textContent).toMatch(/Temperatura atual em/);
  });

  test('Entrada em branco não dispara chamadas', async () => {
    global.fetch = jest.fn();
    await loadMainModule();

    submitFormWith('   ');
    await new Promise(r => setTimeout(r, 0));
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
