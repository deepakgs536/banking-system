const API_BASE = 'http://localhost:3000/api';

// DOM Elements
const loginScreen = document.getElementById('login-screen');
const dashboardScreen = document.getElementById('dashboard-screen');
const loginForm = document.getElementById('login-form');
const loginError = document.getElementById('login-error');
const welcomeMessage = document.getElementById('welcome-message');
const balanceAmount = document.getElementById('balance-amount');
const transactionsList = document.getElementById('transactions-list');
const logoutBtn = document.getElementById('logout-btn');

// Modals
const depositModal = document.getElementById('deposit-modal');
const withdrawModal = document.getElementById('withdraw-modal');
const transferModal = document.getElementById('transfer-modal');
const paybillModal = document.getElementById('paybill-modal');

const btnDepositModal = document.getElementById('btn-deposit-modal');
const btnWithdrawModal = document.getElementById('btn-withdraw-modal');
const btnTransferModal = document.getElementById('btn-transfer-modal');
const btnPaybillModal = document.getElementById('btn-paybill-modal');

const closeModals = document.querySelectorAll('.close-modal');

const depositForm = document.getElementById('deposit-form');
const withdrawForm = document.getElementById('withdraw-form');
const transferForm = document.getElementById('transfer-form');
const paybillForm = document.getElementById('paybill-form');

const depositError = document.getElementById('deposit-error');
const withdrawError = document.getElementById('withdraw-error');
const transferError = document.getElementById('transfer-error');
const paybillError = document.getElementById('paybill-error');

// State
let token = localStorage.getItem('nexus_token');
let user = JSON.parse(localStorage.getItem('nexus_user'));

// App Initialization
function init() {
    if (token && user) {
        showDashboard();
        fetchDashboardData();
    } else {
        showLogin();
    }
}

// UI Navigation
function showLogin() {
    dashboardScreen.classList.remove('active');
    loginScreen.classList.add('active');
}

function showDashboard() {
    loginScreen.classList.remove('active');
    dashboardScreen.classList.add('active');
    welcomeMessage.textContent = user.name;
}

// Fetch helper with Auth
async function fetchAPI(endpoint, options = {}) {
    const headers = {
        'Content-Type': 'application/json',
        ...(token && { 'Authorization': `Bearer ${token}` })
    };

    const response = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
    const data = await response.json();

    if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
            logout(); // Token expired or invalid
        }
        throw new Error(data.error || 'API Request Failed');
    }

    return data;
}

// Login
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const accNum = document.getElementById('account-number').value;
    const pin = document.getElementById('pin').value;

    loginError.classList.add('hidden');

    try {
        const data = await fetchAPI('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ accountNumber: accNum, pin })
        });

        token = data.token;
        user = data.user;
        localStorage.setItem('nexus_token', token);
        localStorage.setItem('nexus_user', JSON.stringify(user));

        loginForm.reset();
        showDashboard();
        fetchDashboardData();
        resetInactivityTimer();
    } catch (err) {
        loginError.textContent = err.message;
        loginError.classList.remove('hidden');
    }
});

// Logout
function logout() {
    token = null;
    user = null;
    localStorage.removeItem('nexus_token');
    localStorage.removeItem('nexus_user');
    clearTimeout(inactivityTimer);
    showLogin();
}
logoutBtn.addEventListener('click', logout);

// Fetch Dashboard Data
async function fetchDashboardData() {
    try {
        const [balanceData, txData] = await Promise.all([
            fetchAPI('/atm/balance'),
            fetchAPI('/atm/transactions')
        ]);

        // Update Balance
        balanceAmount.textContent = Number(balanceData.balance).toFixed(2);

        // Update Transactions
        renderTransactions(txData.transactions);
    } catch (err) {
        console.error('Error fetching dashboard:', err);
    }
}

function renderTransactions(transactions) {
    transactionsList.innerHTML = '';

    if (transactions.length === 0) {
        transactionsList.innerHTML = '<p style="text-align:center; padding: 2rem; color: var(--text-secondary);">No recent transactions.</p>';
        return;
    }

    transactions.forEach(tx => {
        const date = new Date(tx.timestamp).toLocaleString();

        let isPositive = false;
        const txTypeStr = tx.type.toLowerCase().replace('_', ' ');

        if (tx.type === 'DEPOSIT' || tx.type === 'TRANSFER_IN') {
            isPositive = true;
        }

        const amountClass = isPositive ? 'amount-deposit' : 'amount-withdrawal';
        const prefix = isPositive ? '+' : '-';

        const div = document.createElement('div');
        div.className = 'transaction-item';
        div.innerHTML = `
      <div class="tx-info">
        <span class="tx-type">${txTypeStr}</span>
        <span class="tx-date">${date}</span>
      </div>
      <div class="tx-amount ${amountClass}">
        ${prefix} $${Number(tx.amount).toFixed(2)}
      </div>
    `;
        transactionsList.appendChild(div);
    });
}

// Modal Logic
function openModal(modal) {
    modal.classList.remove('hidden');
}
function closeModalHandler(modal) {
    modal.classList.add('hidden');
    // Reset inner forms and errors
    modal.querySelector('form').reset();
    modal.querySelectorAll('.error-message').forEach(el => el.classList.add('hidden'));
}

btnDepositModal.addEventListener('click', () => openModal(depositModal));
btnWithdrawModal.addEventListener('click', () => openModal(withdrawModal));
btnTransferModal.addEventListener('click', () => openModal(transferModal));
btnPaybillModal.addEventListener('click', () => openModal(paybillModal));

closeModals.forEach(btn => {
    btn.addEventListener('click', (e) => {
        const modal = e.target.closest('.modal-backdrop');
        closeModalHandler(modal);
    });
});

// Deposit
depositForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    depositError.classList.add('hidden');
    const amount = document.getElementById('deposit-amount').value;

    try {
        await fetchAPI('/atm/deposit', {
            method: 'POST',
            body: JSON.stringify({ amount: Number(amount) })
        });
        closeModalHandler(depositModal);
        fetchDashboardData(); // refresh data
    } catch (err) {
        depositError.textContent = err.message;
        depositError.classList.remove('hidden');
    }
});

// Withdraw
withdrawForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    withdrawError.classList.add('hidden');
    const amount = document.getElementById('withdraw-amount').value;

    try {
        await fetchAPI('/atm/withdraw', {
            method: 'POST',
            body: JSON.stringify({ amount: Number(amount) })
        });
        closeModalHandler(withdrawModal);
        fetchDashboardData(); // refresh data
    } catch (err) {
        withdrawError.textContent = err.message;
        withdrawError.classList.remove('hidden');
    }
});

// Transfer
transferForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    transferError.classList.add('hidden');
    const amount = document.getElementById('transfer-amount').value;
    const recipientAccount = document.getElementById('transfer-recipient').value;

    try {
        await fetchAPI('/atm/transfer', {
            method: 'POST',
            body: JSON.stringify({ amount: Number(amount), recipientAccount })
        });
        closeModalHandler(transferModal);
        fetchDashboardData(); // refresh data
    } catch (err) {
        transferError.textContent = err.message;
        transferError.classList.remove('hidden');
    }
});

// Pay Bill
paybillForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    paybillError.classList.add('hidden');
    const amount = document.getElementById('paybill-amount').value;
    const biller = document.getElementById('paybill-biller').value;

    try {
        await fetchAPI('/atm/paybill', {
            method: 'POST',
            body: JSON.stringify({ amount: Number(amount), biller })
        });
        closeModalHandler(paybillModal);
        fetchDashboardData(); // refresh data
    } catch (err) {
        paybillError.textContent = err.message;
        paybillError.classList.remove('hidden');
    }
});

// Session Timeout (15 minutes inactivity)
let inactivityTimer;
function resetInactivityTimer() {
    clearTimeout(inactivityTimer);
    if (token) {
        inactivityTimer = setTimeout(() => {
            alert('Your session has expired due to inactivity to protect your account.');
            logout();
        }, 15 * 60 * 1000); // 15 mins
    }
}

// Listen for activity
['mousemove', 'keydown', 'click', 'scroll'].forEach(evt => {
    document.addEventListener(evt, resetInactivityTimer);
});

// Boot app
init();
