let forecastChart = null;
let lightningInterval = null;

const countrySelect = document.getElementById('country');
const stateInput = document.getElementById('state');
const statesDatalist = document.getElementById('states-list');
const cityInput = document.getElementById('city');
const citiesDatalist = document.getElementById('cities-list');

// 1. Ao selecionar o País, habilita o Estado e busca as Províncias/Estados
countrySelect.addEventListener('change', async function() {
    const country = this.value;
    stateInput.value = '';
    cityInput.value = '';
    cityInput.disabled = true;

    if (!country) {
        stateInput.disabled = true;
        return;
    }

    stateInput.disabled = false;
    await loadStatesForCountry(country);
});

// 2. Ao alterar/digitar o Estado, busca Cidades pertencentes àquele Estado
stateInput.addEventListener('input', async function() {
    const country = countrySelect.value;
    const state = this.value.trim();
    cityInput.value = '';

    if (state.length >= 2) {
        cityInput.disabled = false;
        await loadCitiesForState(country, state);
    }
});

// Busca Estados/Províncias na API da Open-Meteo Geocoding
async function loadStatesForCountry(country) {
    try {
        const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(country)}&count=20&language=pt&format=json`;
        const response = await fetch(url);
        const data = await response.json();

        statesDatalist.innerHTML = '';
        if (data.results) {
            const uniqueStates = new Set();
            data.results.forEach(item => {
                if (item.admin1) uniqueStates.add(item.admin1);
            });

            uniqueStates.forEach(stateName => {
                const option = document.createElement('option');
                option.value = stateName;
                statesDatalist.appendChild(option);
            });
        }
    } catch (err) {
        console.error('Erro ao carregar estados:', err);
    }
}

// Busca Cidades dentro do Estado e País selecionados
async function loadCitiesForState(country, state) {
    try {
        const query = `${state} ${country}`;
        const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=20&language=pt&format=json`;
        const response = await fetch(url);
        const data = await response.json();

        citiesDatalist.innerHTML = '';
        if (data.results) {
            data.results.forEach(item => {
                const option = document.createElement('option');
                option.value = item.name;
                citiesDatalist.appendChild(option);
            });
        }
    } catch (err) {
        console.error('Erro ao carregar cidades:', err);
    }
}

// Submissão do Formulário
document.getElementById('weather-form').addEventListener('submit', async function(e) {
    e.preventDefault();

    const country = countrySelect.value;
    const state = stateInput.value.trim();
    const city = cityInput.value.trim();

    if (!city || !country) return;

    showLoader(true);

    try {
        const geoData = await getCoordinates(city, state, country);
        
        if (!geoData) {
            alert('Localização não encontrada. Tente novamente.');
            showLoader(false);
            return;
        }

        const weatherData = await getWeatherForecast(geoData.latitude, geoData.longitude);
        
        // Aplica o efeito dinâmico aprimorado com base no weathercode
        applyEnhancedWeatherEffects(weatherData.current_weather.weathercode);
        
        updateUI(geoData, weatherData);

    } catch (error) {
        console.error('Erro ao consultar tempo:', error);
        alert('Ocorreu um erro ao consultar as informações.');
    } finally {
        showLoader(false);
    }
});

// Coordenadas
async function getCoordinates(city, state, country) {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=10&language=pt&format=json`;
    const response = await fetch(url);
    const data = await response.json();

    if (!data.results || data.results.length === 0) return null;

    const matchedLocation = data.results.find(loc => {
        const matchesCountry = country ? loc.country?.toLowerCase().includes(country.toLowerCase()) : true;
        const matchesState = state ? loc.admin1?.toLowerCase().includes(state.toLowerCase()) : true;
        return matchesCountry && matchesState;
    });

    return matchedLocation || data.results[0];
}

// Previsão
async function getWeatherForecast(lat, lon) {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&daily=temperature_2m_max,temperature_2m_min&timezone=auto`;
    const response = await fetch(url);
    return await response.json();
}

// 🟢 EFEITOS VISUAIS ATMOSFÉRICOS AVANÇADOS
function applyEnhancedWeatherEffects(weathercode) {
    const body = document.getElementById('body-app');
    const bgContainer = document.getElementById('weather-bg');
    const flash = document.getElementById('flash-effect');

    // Limpa efeitos anteriores
    body.classList.remove('mode-sunny', 'mode-rainy', 'mode-cloudy');
    bgContainer.innerHTML = '';
    clearInterval(lightningInterval);

    // Mapeamento WMO da Open-Meteo
    const rainCodes = [51, 53, 55, 61, 63, 65, 80, 81, 82];
    const stormCodes = [95, 96, 99];
    const cloudyCodes = [2, 3, 45, 48];

    if (rainCodes.includes(weathercode) || stormCodes.includes(weathercode)) {
        body.classList.add('mode-rainy');

        // Gotas de chuva
        for (let i = 0; i < 75; i++) {
            const drop = document.createElement('div');
            drop.classList.add('drop');
            drop.style.left = `${Math.random() * 100}vw`;
            drop.style.animationDuration = `${0.5 + Math.random() * 0.6}s`;
            drop.style.animationDelay = `${Math.random() * 2}s`;
            bgContainer.appendChild(drop);
        }

        // Se for tempestade (95, 96, 99), adiciona efeito de relâmpagos
        if (stormCodes.includes(weathercode)) {
            lightningInterval = setInterval(() => {
                if (Math.random() > 0.6) {
                    flash.style.opacity = '0.8';
                    setTimeout(() => { flash.style.opacity = '0'; }, 80);
                    setTimeout(() => { flash.style.opacity = '0.5'; }, 160);
                    setTimeout(() => { flash.style.opacity = '0'; }, 240);
                }
            }, 4000);
        }

    } else if (cloudyCodes.includes(weathercode)) {
        body.classList.add('mode-cloudy');
        const cloud = document.createElement('div');
        cloud.classList.add('cloud-layer');
        bgContainer.appendChild(cloud);

    } else {
        // Céu Limpo / Ensolarado
        body.classList.add('mode-sunny');
    }
}

function updateUI(location, weather) {
    document.getElementById('placeholder').classList.add('hidden');
    document.getElementById('weather-display').classList.remove('hidden');

    document.getElementById('location-name').textContent = location.name;
    document.getElementById('location-details').textContent = `${location.admin1 || ''}, ${location.country}`;

    document.getElementById('current-temp').textContent = Math.round(weather.current_weather.temperature);
    document.getElementById('wind-speed').textContent = `${weather.current_weather.windspeed} km/h`;
    document.getElementById('humidity').textContent = `65%`; 

    renderChart(weather.daily);
}

function renderChart(dailyData) {
    const ctx = document.getElementById('forecastChart').getContext('2d');

    const labels = dailyData.time.map(dateStr => {
        const date = new Date(dateStr + 'T00:00:00');
        return date.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric' });
    });

    if (forecastChart) {
        forecastChart.destroy();
    }

    forecastChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Máx (°C)',
                    data: dailyData.temperature_2m_max,
                    borderColor: '#38bdf8',
                    backgroundColor: 'rgba(56, 189, 248, 0.12)',
                    tension: 0.4,
                    fill: true
                },
                {
                    label: 'Mín (°C)',
                    data: dailyData.temperature_2m_min,
                    borderColor: '#94a3b8',
                    borderDash: [5, 5],
                    tension: 0.4,
                    fill: false
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { labels: { color: '#f8fafc' } }
            },
            scales: {
                x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255, 255, 255, 0.05)' } },
                y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255, 255, 255, 0.05)' } }
            }
        }
    });
}

function showLoader(show) {
    const loader = document.getElementById('loader');
    if (show) {
        loader.classList.remove('hidden');
    } else {
        loader.classList.add('hidden');
    }
}