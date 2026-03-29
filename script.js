// --- KHỞI TẠO DỮ LIỆU ---
let bookings = JSON.parse(localStorage.getItem('v6_final_bookings')) || [];
const roomsCount = 10;

const save = () => localStorage.setItem('v6_final_bookings', JSON.stringify(bookings));
const formatVND = (n) => new Intl.NumberFormat('vi-VN').format(n) + 'đ';

// --- LOGIC GIÁ & PHÒNG ---
const roomSelect = document.getElementById('bk-room-id');
for(let i=1; i<=roomsCount; i++) roomSelect.innerHTML += `<option value="R${i}">Phòng R${i}</option>`;

function getPriceForDate(dateStr) {
    const day = new Date(dateStr).getDay();
    return (day === 5 || day === 6) ? 1500000 : 1200000; // Thứ 6, 7 là 1.5tr
}

function autoCalculatePrice() {
    const cin = document.getElementById('bk-in').value;
    const cout = document.getElementById('bk-out').value;
    const priceInput = document.getElementById('bk-price');
    if(cin && cout && !priceInput.value) {
        let total = 0;
        let curr = new Date(cin);
        while(curr < new Date(cout)) {
            total += getPriceForDate(curr.toISOString().split('T')[0]);
            curr.setDate(curr.getDate() + 1);
        }
        priceInput.placeholder = `Tạm tính: ${formatVND(total)}`;
    }
}

// --- KIỂM TRA TRÙNG LỊCH ---
function checkConflict(roomId, cin, cout) {
    const newIn = new Date(cin);
    const newOut = new Date(cout);
    return bookings.some(b => {
        if(b.roomId !== roomId) return false;
        const bIn = new Date(b.checkIn);
        const bOut = new Date(b.checkOut);
        return (newIn < bOut && newOut > bIn);
    });
}

function addBooking() {
    const data = {
        name: document.getElementById('bk-name').value,
        phone: document.getElementById('bk-phone').value,
        roomId: document.getElementById('bk-room-id').value,
        checkIn: document.getElementById('bk-in').value,
        checkOut: document.getElementById('bk-out').value,
        price: document.getElementById('bk-price').value,
        source: document.getElementById('bk-source').value
    };

    if(!data.name || !data.checkIn || !data.checkOut) return alert("Nhập đủ thông tin!");
    if(checkConflict(data.roomId, data.checkIn, data.checkOut)) return alert("Phòng này đã bị trùng lịch!");

    // Tính giá cuối cùng
    let finalTotal = parseInt(data.price);
    if(!data.price) {
        finalTotal = 0;
        let curr = new Date(data.checkIn);
        while(curr < new Date(data.checkOut)) {
            finalTotal += getPriceForDate(curr.toISOString().split('T')[0]);
            curr.setDate(curr.getDate() + 1);
        }
    }

    bookings.push({ ...data, totalPrice: finalTotal, id: Date.now() });
    save();
    alert("Thành công!");
    switchTab('rooms');
}

// --- SƠ ĐỒ PHÒNG (REAL-TIME) ---
function renderRooms() {
    const grid = document.getElementById('room-grid');
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    grid.innerHTML = '';

    for(let i=1; i<=roomsCount; i++) {
        const rid = `R${i}`;
        const active = bookings.find(b => rid === b.roomId && now >= new Date(b.checkIn) && now < new Date(b.checkOut));
        const incoming = bookings.find(b => rid === b.roomId && b.checkIn === todayStr && !active);

        let config = { status: 'Trống', style: 'border-emerald-500 bg-white', guest: '---', badge: '' };
        if(active) {
            config = { status: 'Đang ở', style: 'border-red-500 bg-red-50', guest: active.name, 
                       badge: active.checkOut === todayStr ? '<span class="status-tag bg-orange-500 text-white">Sắp đi</span>' : '' };
        } else if(incoming) {
            config = { status: 'Chờ Check-in', style: 'border-amber-400 bg-amber-50', guest: incoming.name, badge: '' };
        }

        grid.innerHTML += `
            <div class="room-card border-t-8 p-4 ${config.style}">
                <div class="flex justify-between items-start">
                    <span class="text-2xl font-black">${rid}</span>
                    ${config.badge}
                </div>
                <p class="text-[10px] font-bold text-slate-400 mt-2 uppercase tracking-tighter">Khách lưu trú</p>
                <p class="font-bold text-slate-700 truncate">${config.guest}</p>
                <p class="text-[10px] italic mt-auto text-slate-400">${config.status}</p>
            </div>`;
    }
}

// --- BÁO CÁO & BIỂU ĐỒ ---
let myChart = null;

function toggleFilterUI() {
    const type = document.getElementById('filter-type').value;
    document.getElementById('filter-date').classList.toggle('hidden', type !== 'day');
    document.getElementById('filter-month').classList.toggle('hidden', type !== 'month');
    document.getElementById('filter-year').classList.toggle('hidden', type !== 'year');
    renderReports();
}

function renderReports() {
    const type = document.getElementById('filter-type').value;
    const filterVal = (type==='day') ? document.getElementById('filter-date').value : 
                     (type==='month') ? document.getElementById('filter-month').value : document.getElementById('filter-year').value;

    const today = new Date(); today.setHours(0,0,0,0);
    const filtered = bookings.filter(b => b.checkIn.startsWith(filterVal));

    // Stats
    let revenue = 0;
    let occupancyNights = 0;
    let sources = { "Facebook": 0, "Zalo": 0, "Booking.com": 0, "Khách quen": 0 };

    filtered.forEach(b => {
        revenue += b.totalPrice;
        sources[b.source]++;
        occupancyNights += Math.ceil((new Date(b.checkOut) - new Date(b.checkIn)) / 86400000);
    });

    document.getElementById('stat-revenue').innerText = formatVND(revenue);
    const totalPossible = (type==='month'?30 : type==='day'?1 : 365) * roomsCount;
    document.getElementById('stat-occupancy').innerText = Math.round((occupancyNights/totalPossible)*100) + "%";
    
    const top = Object.keys(sources).reduce((a,b) => sources[a] > sources[b] ? a : b);
    document.getElementById('stat-top-source').innerText = sources[top] > 0 ? top : '---';

    // Báo cáo 7 ngày & Cảnh báo
    const r7 = document.getElementById('rpt-7days'); r7.innerHTML = '';
    const warn = document.getElementById('warning-list'); warn.innerHTML = '';
    const next7 = new Date(); next7.setDate(today.getDate() + 7);
    const next3 = new Date(); next3.setDate(today.getDate() + 3);

    bookings.forEach(b => {
        const bIn = new Date(b.checkIn);
        if(bIn >= today && bIn <= next7) {
            r7.innerHTML += `<tr><td class="p-4 font-bold">${b.name}</td><td>${b.phone}</td><td>${b.roomId}</td><td>${b.checkIn}</td><td>${Math.ceil((new Date(b.checkOut)-bIn)/86400000)}</td><td class="font-bold text-blue-600">${formatVND(b.totalPrice)}</td></tr>`;
        }
        if(bIn >= today && bIn <= next3) {
            warn.innerHTML += `<div class="p-3 bg-red-50 border-l-4 border-red-500 rounded text-xs font-bold text-red-700">🚨 ${b.checkIn}: ${b.name} (${b.roomId})</div>`;
        }
    });

    updateChart(sources);
}

function updateChart(data) {
    if(myChart) myChart.destroy();
    const total = Object.values(data).reduce((a,b) => a+b, 0);
    myChart = new Chart(document.getElementById('sourceChart'), {
        type: 'pie',
        data: {
            labels: Object.keys(data),
            datasets: [{ data: Object.values(data), backgroundColor: ['#6366f1', '#10b981', '#f59e0b', '#ef4444'] }]
        },
        options: {
            plugins: {
                tooltip: { callbacks: { label: (i) => `${i.label}: ${i.raw} khách (${total?((i.raw/total)*100).toFixed(1):0}%)` } }
            }
        }
    });
}

// --- INIT ---
function init() {
    const now = new Date();
    const m = document.getElementById('filter-month');
    const y = document.getElementById('filter-year');
    for(let i=0; i<12; i++) {
        let d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        m.innerHTML += `<option value="${d.toISOString().substring(0,7)}">Tháng ${d.getMonth()+1}/${d.getFullYear()}</option>`;
    }
    for(let i=0; i<3; i++) y.innerHTML += `<option value="${now.getFullYear()-i}">${now.getFullYear()-i}</option>`;
    document.getElementById('filter-date').value = now.toISOString().split('T')[0];
    
    switchTab('booking');
}

function switchTab(tab) {
    ['sec-booking', 'sec-rooms', 'sec-reports'].forEach(s => document.getElementById(s).classList.add('hidden'));
    ['btn-booking', 'btn-rooms', 'btn-reports'].forEach(b => document.getElementById(b).className = 'flex-1 py-4 text-center text-slate-500');
    document.getElementById(`sec-${tab}`).classList.remove('hidden');
    document.getElementById(`btn-${tab}`).className = 'flex-1 py-4 text-center tab-active';
    if(tab === 'rooms') renderRooms();
    if(tab === 'reports') renderReports();
}

setInterval(() => document.getElementById('current-time').innerText = new Date().toLocaleString('vi-VN'), 1000);
init();