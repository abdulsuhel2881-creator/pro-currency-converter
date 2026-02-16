// GLOBAL STATE
let currentRate = 1;
let lastUpdated = '';
let favorites = JSON.parse(localStorage.getItem('currencyFavorites')) || [];
let conversionHistory = JSON.parse(localStorage.getItem('conversionHistory')) || [];
let isLoading = false;

// DOM ELEMENTS
const elements = {
    amount: document.getElementById('amount'),
    fromCurrency: document.getElementById('fromCurrency'),
    toCurrency: document.getElementById('toCurrency'),
    swapBtn: document.getElementById('swapBtn'),
    convertBtn: document.getElementById('convertBtn'),
    result: document.getElementById('result'),
    resultAmount: document.getElementById('result-amount'),
    resultRate: document.getElementById('result-rate'),
    lastUpdated: document.getElementById('last-updated'),
    btnText: document.getElementById('btnText'),
    loadingSpinner: document.getElementById('loadingSpinner'),
    favoritesGrid: document.getElementById('favoritesGrid'),
    addFavorite: document.getElementById('addFavorite'),
    historyList: document.getElementById('historyList'),
    themeIcon: document.getElementById('themeIcon')
};

// INITIALIZE APP
document.addEventListener('DOMContentLoaded', function() {
    loadPopularCurrencies();
    renderFavorites();
    renderHistory();
    setupEventListeners();
    updateTheme();
});

// EVENT LISTENERS
function setupEventListeners() {
    // Convert button
    elements.convertBtn.addEventListener('click', handleConvert);
    
    // Swap currencies
    elements.swapBtn.addEventListener('click', swapCurrencies);
    
    // Input listeners
    elements.amount.addEventListener('input', debounce(convertIfValid, 500));
    elements.fromCurrency.addEventListener('change', convertIfValid);
    elements.toCurrency.addEventListener('change', convertIfValid);
    
    // Theme toggle
    elements.themeIcon.parentElement.addEventListener('click', toggleTheme);
    
    // Add favorite
    elements.addFavorite.addEventListener('click', addCurrentToFavorites);
    
    // Enter key support
    elements.amount.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') handleConvert();
    });
}

// CORE CONVERSION FUNCTION
async function handleConvert() {
    if (isLoading || !isValidAmount()) return;
    
    const amount = parseFloat(elements.amount.value);
    const from = elements.fromCurrency.value;
    const to = elements.toCurrency.value;
    
    showLoading(true);
    
    try {
        const rate = await fetchExchangeRate(from, to);
        if (rate) {
            const result = amount * rate;
            displayResult(result, rate, amount, from, to);
            addToHistory(amount, from, to, result, rate);
        }
    } catch (error) {
        showError('Failed to fetch rates. Using fallback data.');
        displayFallbackResult(amount, from, to);
    } finally {
        showLoading(false);
    }
}

// FREE EXCHANGE RATE API (no key needed)
async function fetchExchangeRate(from, to) {
    try {
        // Using free exchangerate.host API (no key required)
        const response = await fetch(
            `https://api.exchangerate.host/latest?base=${from}&symbols=${to}`
        );
        
        if (!response.ok) throw new Error('API unavailable');
        
        const data = await response.json();
        return data.rates[to];
    } catch (error) {
        console.error('API Error:', error);
        return null;
    }
}

// FALLBACK RATES (when API fails)
function getFallbackRate(from, to) {
    const rates = {
        'USD': { 'EUR': 0.92, 'INR': 83.5, 'GBP': 0.79, 'JPY': 149.2 },
        'EUR': { 'USD': 1.09, 'INR': 90.8, 'GBP': 0.86, 'JPY': 162.4 },
        'INR': { 'USD': 0.012, 'EUR': 0.011, 'GBP': 0.0095, 'JPY': 1.79 },
        'GBP': { 'USD': 1.27, 'INR': 105.8, 'EUR': 1.16, 'JPY': 189.5 },
        'JPY': { 'USD': 0.0067, 'INR': 0.56, 'EUR': 0.0062, 'GBP': 0.0053 }
    };
    return rates[from]?.[to] || 1;
}

// DISPLAY RESULTS
function displayResult(result, rate, amount, from, to) {
    elements.resultAmount.textContent = result.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
    
    elements.resultRate.textContent = `${amount} ${from} = ${result.toLocaleString()} ${to} (${(rate*100).toFixed(1)}%)`;
    elements.lastUpdated.textContent = `Last updated: ${new Date().toLocaleTimeString()}`;
    
    currentRate = rate;
    lastUpdated = new Date().toISOString();
    
    elements.result.style.background = 'linear-gradient(135deg, rgba(16, 185, 129, 0.15), rgba(34, 197, 94, 0.15))';
}

// FALLBACK DISPLAY
function displayFallbackResult(amount, from, to) {
    const rate = getFallbackRate(from, to);
    const result = amount * rate;
    
    elements.resultAmount.textContent = result.toLocaleString('en-US', { minimumFractionDigits: 2 });
    elements.resultRate.textContent = `${amount} ${from} = ${result.toLocaleString()} ${to} (fallback rate)`;
    elements.lastUpdated.textContent = 'Using fallback rates';
    
    elements.result.style.background = 'linear-gradient(135deg, rgba(245, 158, 11, 0.15), rgba(251, 191, 36, 0.15))';
}

// UTILITY FUNCTIONS
function swapCurrencies() {
    const from = elements.fromCurrency.value;
    const to = elements.toCurrency.value;
    
    elements.fromCurrency.value = to;
    elements.toCurrency.value = from;
    
    if (currentRate) {
        const amount = parseFloat(elements.amount.value);
        elements.resultAmount.textContent = (amount / currentRate).toLocaleString('en-US', {
            minimumFractionDigits: 2
        });
    }
}

function isValidAmount() {
    const amount = parseFloat(elements.amount.value);
    return amount > 0 && amount < 1000000;
}

function showLoading(show) {
    isLoading = show;
    elements.loadingSpinner.style.display = show ? 'block' : 'none';
    elements.btnText.textContent = show ? '' : 'Get Live Rate';
    elements.convertBtn.disabled = show;
}

function showError(message) {
    elements.result.innerHTML = `
        <div style="color: #ef4444; font-weight: 600; padding: 1rem;">
            ${message}
        </div>
    `;
}

// FAVORITES SYSTEM
function addCurrentToFavorites() {
    const from = elements.fromCurrency.value;
    const to = elements.toCurrency.value;
    
    const exists = favorites.some(fav => fav.from === from && fav.to === to);
    if (exists) {
        alert('This pair is already in favorites!');
        return;
    }
    
    favorites.unshift({ from, to, added: new Date().toISOString() });
    if (favorites.length > 10) favorites = favorites.slice(0, 10);
    
    localStorage.setItem('currencyFavorites', JSON.stringify(favorites));
    renderFavorites();
}

function renderFavorites() {
    elements.favoritesGrid.innerHTML = '';
    
    favorites.forEach((fav, index) => {
        const div = document.createElement('div');
        div.className = 'fav-item';
        div.innerHTML = `
            <div style="font-size: 0.9rem; font-weight: 600;">${fav.from} → ${fav.to}</div>
            <div style="font-size: 0.75rem; opacity: 0.7;">Quick convert</div>
        `;
        div.onclick = () => loadFavorite(fav);
        elements.favoritesGrid.appendChild(div);
    });
}

function loadFavorite(fav) {
    elements.fromCurrency.value = fav.from;
    elements.toCurrency.value = fav.to;
    elements.amount.value = '1';
    handleConvert();
}

// HISTORY SYSTEM
function addToHistory(amount, from, to, result, rate) {
    const entry = {
        amount,
        from,
        to,
        result: result.toFixed(2),
        rate: rate.toFixed(4),
        timestamp: new Date().toISOString()
    };
    
    conversionHistory.unshift(entry);
    if (conversionHistory.length > 20) conversionHistory = conversionHistory.slice(0, 20);
    
    localStorage.setItem('conversionHistory', JSON.stringify(conversionHistory));
    renderHistory();
}

function renderHistory() {
    elements.historyList.innerHTML = '';
    
    conversionHistory.slice(0, 10).forEach(entry => {
        const div = document.createElement('div');
        div.className = 'history-item';
        div.innerHTML = `
            <div>
                <div style="font-weight: 600;">${entry.amount} ${entry.from} → ${entry.result} ${entry.to}</div>
                <div style="font-size: 0.85rem; opacity: 0.7;">${new Date(entry.timestamp).toLocaleString()}</div>
            </div>
            <div style="font-weight: 500; color: var(--accent-primary);">${entry.rate}</div>
        `;
        elements.historyList.appendChild(div);
    });
}

// THEME SYSTEM
function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    updateTheme();
}

function updateTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    elements.themeIcon.className = savedTheme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
}

// UTILITY FUNCTIONS
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

function convertIfValid() {
    if (isValidAmount()) {
        handleConvert();
    }
}

function loadPopularCurrencies() {
    // Add more currencies dynamically
    const popularCurrencies = [
        'USD', 'EUR', 'INR', 'GBP', 'JPY', 'CAD', 'AUD', 'CHF', 'CNY', 'SGD'
    ];
    
    // This would populate dropdowns - already in HTML
}

// AUTO-CONVERT ON LOAD
setTimeout(() => {
    if (isValidAmount()) handleConvert();
}, 1000);
