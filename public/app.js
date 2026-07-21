// ============================================================
// Main app - loads cities.json and initializes everything
// ============================================================

const REGIONS = [
  { id: 'huabei', name: '华北' }, { id: 'dongbei', name: '东北' },
  { id: 'huadong', name: '华东' }, { id: 'huazhong', name: '华中' },
  { id: 'huanan', name: '华南' }, { id: 'xinan', name: '西南' },
  { id: 'xibei', name: '西北' }, { id: 'gangaotai', name: '港澳台' },
];
const REGION_EMOJIS = ['','','','','','','',''];
const STORAGE_KEY = 'china_travel_visited';

// State
let CITIES = [];
let visitedSet = new Set();
let state = 'idle';
let selectedIndex = -1;
let currentDisplayIndex = 0;
let animTimer = null;
let autoStopTimer = null;
let currentRegion = 'all';
let currentTab = 'lottery';
let confettiPieces = [];
let panelJustOpened = false;

const $ = id => document.getElementById(id);

// ============================================================
// Load data
// ============================================================
async function init() {
  try {
    const r = await fetch('cities.json');
    CITIES = await r.json();
  } catch(e) {
    document.body.innerHTML = '<div style="text-align:center;padding:40px;color:var(--red);font-size:1.2rem">数据加载失败，请刷新重试</div>';
    return;
  }
  loadVisited();
  renderIdle();
  renderCityWall();
  renderMapView();
  bindEvents();
}

// ============================================================
// Visited management
// ============================================================
function loadVisited() {
  try {
    const d = localStorage.getItem(STORAGE_KEY);
    if (d) visitedSet = new Set(JSON.parse(d));
  } catch(e) { visitedSet = new Set(); }
}
function saveVisited() { localStorage.setItem(STORAGE_KEY, JSON.stringify([...visitedSet])); }
function toggleVisited(name) {
  if (visitedSet.has(name)) visitedSet.delete(name); else visitedSet.add(name);
  saveVisited(); renderMapView(); renderPoolInfo(); renderCityWall();
}
function isVisited(name) { return visitedSet.has(name); }
function getUnvisitedIndices() {
  return CITIES.reduce((a, c, i) => { if (!visitedSet.has(c.name)) a.push(i); return a; }, []);
}

// ============================================================
// Lottery
// ============================================================
function renderIdle() {
  state = 'idle';
  cityDisplay.textContent = ''; cityDisplay.className = 'lottery__city-name';
  provinceDisplay.textContent = ''; hint.textContent = '';
  actionBtn.textContent = '开始抽签'; actionBtn.disabled = false;
  wheel.className = 'lottery__wheel';
  resultCard.hidden = true;
  document.querySelectorAll('.city-wall__item').forEach(el => el.classList.remove('city-wall__item--active'));
  renderPoolInfo();
}

function renderPoolInfo() {
  const u = getUnvisitedIndices();
  const v = CITIES.length - u.length;
  poolInfo.textContent = v > 0 ? '剩余 ' + u.length + ' (已去过 ' + v + ')' : '共 ' + CITIES.length + ' 城';
}

function showCityOnWheel(idx) { cityDisplay.textContent = CITIES[idx].name; provinceDisplay.textContent = CITIES[idx].province; }

function beginSpin() {
  const uv = getUnvisitedIndices();
  if (uv.length === 0) { hint.textContent = '全部去过了！去地图重置标记吧'; return; }
  state = 'spinning';
  selectedIndex = uv[Math.floor(Math.random() * uv.length)];
  currentDisplayIndex = uv[Math.floor(Math.random() * uv.length)];
  actionBtn.textContent = '...'; actionBtn.disabled = true;
  wheel.className = 'lottery__wheel lottery__wheel--spinning';
  hint.textContent = '抽签中...';
  cityDisplay.className = 'lottery__city-name lottery__city-name--blur';
  function tick() {
    if (state !== 'spinning') return;
    const u = getUnvisitedIndices();
    if (u.length === 0) { renderIdle(); return; }
    currentDisplayIndex = u[Math.floor(Math.random() * u.length)];
    showCityOnWheel(currentDisplayIndex);
    animTimer = setTimeout(tick, 50);
  }
  tick();
  autoStopTimer = setTimeout(() => { if (state === 'spinning') decelerateAndStop(); }, 2500 + Math.random() * 1500);
}

function decelerateAndStop() {
  if (state !== 'spinning') return;
  state = 'decelerating';
  actionBtn.disabled = true; actionBtn.textContent = '...'; hint.textContent = '';
  let speed = 60, target = selectedIndex;
  function step() {
    if (state !== 'decelerating') return;
    const u = getUnvisitedIndices();
    if (u.length === 0) { renderIdle(); return; }
    currentDisplayIndex = u[Math.floor(Math.random() * u.length)];
    showCityOnWheel(currentDisplayIndex);
    speed *= 1.12;
    if (speed > 500) { showCityOnWheel(target); showResult(target); return; }
    setTimeout(step, Math.min(speed, 600));
  }
  step();
}

function showResult(idx) {
  const c = CITIES[idx];
  cityDisplay.className = 'lottery__city-name';
  provinceDisplay.textContent = c.province;
  hint.textContent = c.name + '!';
  actionBtn.textContent = '再抽一次';

  resultCard.hidden = false;
  resultEmoji.textContent = REGION_EMOJIS[c.region] || '';
  resultCity.textContent = c.name;
  resultProvince.textContent = c.province;
  resultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  let html = '';
  const content = c.content;

  if (content && content.foods && content.foods.length > 0) {
    html += '<div style="margin-bottom:14px"><h3 style="font-size:1rem;color:var(--lantern);margin-bottom:6px;letter-spacing:1px">美食推荐</h3>';
    content.foods.forEach(f => {
      html += '<div style="margin-bottom:4px;padding-left:12px;border-left:3px solid var(--gold);font-size:0.9rem;line-height:1.6">' +
        '<strong style="color:var(--text)">' + f.n + '</strong> — ' + f.d + '</div>';
    });
    html += '</div>';
  }
  if (content && content.attractions && content.attractions.length > 0) {
    html += '<div style="margin-bottom:14px"><h3 style="font-size:1rem;color:var(--jade);margin-bottom:6px;letter-spacing:1px">景点推荐</h3>';
    content.attractions.forEach(a => {
      html += '<div style="margin-bottom:4px;padding-left:12px;border-left:3px solid var(--jade);font-size:0.9rem;line-height:1.6">' +
        '<strong style="color:var(--text)">' + a.n + '</strong> — ' + a.d + '</div>';
    });
    html += '</div>';
  }
  if (content && content.culture && content.culture.length > 0) {
    html += '<div style="margin-bottom:14px"><h3 style="font-size:1rem;color:var(--red);margin-bottom:6px;letter-spacing:1px">文化特色</h3>';
    content.culture.forEach(cu => {
      html += '<div style="margin-bottom:4px;padding-left:12px;border-left:3px solid var(--red);font-size:0.9rem;line-height:1.6">' +
        '<strong style="color:var(--text)">' + cu.n + '</strong> — ' + cu.d + '</div>';
    });
    html += '</div>';
  }

  if (!html) {
    const encoded = encodeURIComponent(c.name + ' 旅游攻略');
    html = '<div style="text-align:center;padding:20px 0;color:var(--text-sub)">' +
      '<div style="margin-bottom:12px;font-size:0.95rem;line-height:1.6">暂无内置攻略，可搜索查看</div>' +
      '<div style="display:flex;flex-direction:column;gap:8px;align-items:center">' +
      '<a href="https://www.baidu.com/s?wd=' + encoded + '" target="_blank" style="display:flex;align-items:center;gap:8px;padding:10px 24px;min-width:200px;justify-content:center;background:linear-gradient(135deg,var(--red),var(--dark-red));color:#fff;border-radius:50px;text-decoration:none;font-size:0.9rem;letter-spacing:1px;box-shadow:0 4px 14px rgba(196,30,58,0.3)">百度 ' + c.name + ' 攻略</a>' +
      '<a href="https://www.xiaohongshu.com/search_result?keyword=' + encoded + '" target="_blank" style="display:flex;align-items:center;gap:8px;padding:10px 24px;min-width:200px;justify-content:center;background:#fff;color:var(--red);border:2px solid var(--red);border-radius:50px;text-decoration:none;font-size:0.9rem;letter-spacing:1px;">小红书 ' + c.name + ' 攻略</a>' +
      '</div></div>';
  }

  resultSummary.innerHTML = html;
  state = 'result';
  actionBtn.disabled = false;
  cityDisplay.className = 'lottery__city-name lottery__city-name--landing';
  highlightWall(idx);
  launchConfetti();
  renderPoolInfo();
}

// ============================================================
// City Wall
// ============================================================
function renderCityWall() {
  cityCount.textContent = CITIES.length;
  const visitedCount = CITIES.length - getUnvisitedIndices().length;
  visitedCountInLottery.textContent = visitedCount > 0 ? '已去过 ' + visitedCount : '';

  regionFilters.innerHTML = '<button class="region-filter region-filter--active" data-region="all">全部</button>';
  REGIONS.forEach((r, ri) => {
    const btn = document.createElement('button');
    btn.className = 'region-filter'; btn.dataset.region = r.id;
    btn.textContent = r.name;
    btn.addEventListener('click', () => { currentRegion = r.id; filterWall(); });
    regionFilters.appendChild(btn);
  });
  regionFilters.firstChild.addEventListener('click', () => { currentRegion = 'all'; filterWall(); });

  cityRegions.innerHTML = '';
  REGIONS.forEach((r, ri) => {
    const indices = CITIES.reduce((a, c, i) => { if (c.region === ri) a.push(i); return a; }, []);
    const section = document.createElement('div');
    section.className = 'city-wall__region'; section.dataset.region = r.id;
    section.innerHTML = '<div class="city-wall__region-header">' + r.name + '<span class="region-count">' + indices.length + '</span></div>';
    const grid = document.createElement('div'); grid.className = 'city-wall__grid';
    indices.forEach(i => {
      const c = CITIES[i];
      const el = document.createElement('span');
      el.className = 'city-wall__item' + (isVisited(c.name) ? ' city-wall__item--visited' : '');
      el.textContent = c.name; el.dataset.idx = i;
      el.addEventListener('click', function(e) { e.stopPropagation(); toggleVisited(c.name); });
      grid.appendChild(el);
    });
    section.appendChild(grid);
    cityRegions.appendChild(section);
  });
  filterWall();
}

function filterWall() {
  regionFilters.querySelectorAll('.region-filter').forEach(b => b.classList.toggle('region-filter--active', b.dataset.region === currentRegion));
  cityRegions.querySelectorAll('.city-wall__region').forEach(s => {
    s.classList.toggle('hidden-region', currentRegion !== 'all' && s.dataset.region !== currentRegion);
  });
}

function highlightWall(idx) {
  document.querySelectorAll('.city-wall__item').forEach(el => el.classList.remove('city-wall__item--active'));
  const t = document.querySelector('.city-wall__item[data-idx="' + idx + '"]');
  if (t) t.classList.add('city-wall__item--active');
}

// ============================================================
// Map
// ============================================================
const PROVINCE_DATA = [
  { name: '北京', region: 0 },{ name: '天津', region: 0 },{ name: '河北', region: 0 },
  { name: '山西', region: 0 },{ name: '内蒙古', region: 0 },{ name: '山东', region: 0 },
  { name: '辽宁', region: 1 },{ name: '吉林', region: 1 },{ name: '黑龙江', region: 1 },
  { name: '上海', region: 2 },{ name: '江苏', region: 2 },{ name: '浙江', region: 2 },
  { name: '安徽', region: 2 },{ name: '福建', region: 2 },{ name: '江西', region: 2 },
  { name: '河南', region: 3 },{ name: '湖北', region: 3 },{ name: '湖南', region: 3 },
  { name: '广东', region: 4 },{ name: '广西', region: 4 },{ name: '海南', region: 4 },
  { name: '重庆', region: 5 },{ name: '四川', region: 5 },{ name: '贵州', region: 5 },
  { name: '云南', region: 5 },{ name: '西藏', region: 5 },
  { name: '陕西', region: 6 },{ name: '甘肃', region: 6 },{ name: '青海', region: 6 },
  { name: '宁夏', region: 6 },{ name: '新疆', region: 6 },
  { name: '台湾', region: 7 },{ name: '香港', region: 7 },{ name: '澳门', region: 7 },
];

function getProvinceCities(provName) {
  const m = { '北京':'北京','天津':'天津','上海':'上海','重庆':'重庆','浙江':'浙江','安徽':'安徽', /*...*/ };
  const provMap = {
    '北京':'北京','天津':'天津','上海':'上海','重庆':'重庆',
    '河北':'河北','山西':'山西','内蒙古':'内蒙古','辽宁':'辽宁','吉林':'吉林','黑龙江':'黑龙江',
    '江苏':'江苏','浙江':'浙江','安徽':'安徽','福建':'福建','江西':'江西','山东':'山东',
    '河南':'河南','湖北':'湖北','湖南':'湖南',
    '广东':'广东','广西':'广西','海南':'海南',
    '四川':'四川','贵州':'贵州','云南':'云南','西藏':'西藏',
    '陕西':'陕西','甘肃':'甘肃','青海':'青海','宁夏':'宁夏','新疆':'新疆',
    '台湾':'台湾省','香港':'香港','澳门':'澳门',
  };
  const p = provMap[provName];
  if (!p) return [];
  if (['北京','天津','上海','重庆','香港','澳门'].includes(p)) return CITIES.filter(c => c.name === p);
  return CITIES.filter(c => c.province === p);
}

function renderMapView() {
  const total = CITIES.length, visited = [...visitedSet].filter(n => CITIES.some(c => c.name === n)).length;
  const pct = total > 0 ? Math.round(visited / total * 100) : 0;
  statTotal.textContent = total; statVisited.textContent = visited;
  statRemain.textContent = total - visited;
  progressPercent.textContent = pct + '%'; progressFill.style.width = pct + '%';

  const grid = document.getElementById('provinceGridView'); grid.innerHTML = '';
  REGIONS.forEach((r, ri) => {
    const provs = PROVINCE_DATA.filter(p => p.region === ri);
    const section = document.createElement('div');
    section.style.cssText = 'margin-bottom:14px;';
    const hdr = document.createElement('div');
    hdr.style.cssText = 'font-size:0.85rem;font-weight:600;color:var(--text-sub);padding:0 4px 6px;border-bottom:1px solid var(--border);margin-bottom:8px;display:flex;align-items:center;gap:4px;';
    hdr.innerHTML = r.name + '<span style="font-size:0.7rem;color:var(--gray-mid);font-weight:400;margin-left:auto;">' + provs.length + '</span>';
    section.appendChild(hdr);
    const pgrid = document.createElement('div');
    pgrid.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';
    provs.forEach(prov => {
      const cities = getProvinceCities(prov.name);
      const v = cities.filter(c => visitedSet.has(c.name)).length;
      const ratio = cities.length > 0 ? v / cities.length : 0;
      const bg = ratio > 0.75 ? '#D4A843' : ratio > 0.4 ? '#E8D5B7' : ratio > 0 ? '#F5F0E0' : '#F0EDE8';
      const card = document.createElement('div');
      card.style.cssText = 'padding:10px 14px;background:' + bg + ';border-radius:8px;cursor:pointer;border:1.5px solid transparent;transition:all 0.2s;flex:1;min-width:100px;max-width:140px;';
      card.onmouseover = function() { card.style.borderColor = 'var(--gold)'; };
      card.onmouseout = function() { card.style.borderColor = 'transparent'; };
      card.innerHTML = '<div style="font-size:0.85rem;font-weight:600;color:var(--text);margin-bottom:2px;">' + prov.name + '</div><div style="font-size:0.7rem;color:var(--text-sub);">' + v + '/' + cities.length + '</div>';
      card.onclick = function(e) { showProvinceCities(prov.name, cities, e); };
      card.oncontextmenu = function(e) {
        e.preventDefault();
        const allV = cities.every(c => visitedSet.has(c.name));
        cities.forEach(c => { allV ? visitedSet.delete(c.name) : visitedSet.add(c.name); });
        saveVisited(); renderMapView(); renderPoolInfo(); renderCityWall();
      };
      pgrid.appendChild(card);
    });
    section.appendChild(pgrid);
    grid.appendChild(section);
  });
}

function showProvinceCities(provName, cities, event) {
  const panel = document.getElementById('provincePanel');
  document.getElementById('panelProvinceName').textContent = provName;
  const v = cities.filter(c => visitedSet.has(c.name)).length;
  document.getElementById('panelVisited').textContent = v;
  document.getElementById('panelTotal').textContent = cities.length;
  const list = document.getElementById('panelCityList');
  list.innerHTML = '';
  cities.forEach(c => {
    const isV = visitedSet.has(c.name);
    const btn = document.createElement('button');
    btn.textContent = c.name;
    const cV = isV ? 'var(--jade)' : 'var(--border)';
    const cBg = isV ? 'rgba(47,141,126,0.1)' : '#fff';
    const cTx = isV ? 'var(--jade)' : 'var(--text)';
    btn.style.cssText = 'padding:4px 10px;font-size:0.8rem;font-family:inherit;border:1.5px solid ' + cV + ';border-radius:16px;cursor:pointer;background:' + cBg + ';color:' + cTx + ';';
    btn.addEventListener('click', () => { toggleVisited(c.name); showProvinceCities(provName, cities); });
    list.appendChild(btn);
  });
  if (event) {
    const rect = event.target.getBoundingClientRect();
    let left = rect.right + 8, top = rect.top;
    if (left + 280 > window.innerWidth) left = Math.max(8, rect.left - 288);
    if (top + 220 > window.innerHeight) top = Math.max(8, window.innerHeight - 230);
    panel.style.left = left + 'px'; panel.style.top = top + 'px'; panel.style.transform = 'none';
  }
  panel.style.display = 'block'; panelJustOpened = true;
}

function closeProvincePanel() { document.getElementById('provincePanel').style.display = 'none'; }

// ============================================================
// Confetti
// ============================================================
function launchConfetti() {
  confettiPieces.forEach(p => p.remove()); confettiPieces = [];
  const colors = ['#C41E3A','#D4A843','#E8731E','#2F8D7E','#F0D68A','#FF6B6B','#FFD93D'];
  const count = window.innerWidth < 480 ? 20 : 35;
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div'); el.className = 'confetti-piece';
    el.style.cssText = 'left:' + (Math.random()*100) + '%;width:' + (6+Math.random()*8) + 'px;height:' + (6+Math.random()*8) + 'px;background:' + colors[i%colors.length] + ';--duration:' + (1.5+Math.random()*2) + 's;--delay:' + (Math.random()*0.8) + 's';
    document.getElementById('confettiBox').appendChild(el);
    confettiPieces.push(el);
  }
  setTimeout(() => { confettiPieces.forEach(p => p.remove()); confettiPieces = []; }, 5000);
}

// ============================================================
// Events & Init
// ============================================================
function bindEvents() {
  actionBtn.addEventListener('click', () => { if (state === 'idle' || state === 'result') beginSpin(); });
  retryBtn.addEventListener('click', () => { renderIdle(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  resetMapBtn.addEventListener('click', () => {
    if (confirm('确定清除所有已去过的城市标记吗？')) {
      visitedSet = new Set(); saveVisited(); renderMapView(); renderPoolInfo(); renderCityWall();
    }
  });
  document.querySelectorAll('.tab-btn').forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
  document.addEventListener('keydown', (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && !actionBtn.disabled && currentTab === 'lottery') {
      if (document.activeElement && document.activeElement.tagName === 'BUTTON') return;
      actionBtn.click();
    }
    if (e.key === 'Escape') closeProvincePanel();
  });
  document.addEventListener('click', (e) => {
    const panel = document.getElementById('provincePanel');
    if (panel.style.display !== 'block') return;
    if (panelJustOpened) { panelJustOpened = false; return; }
    if (!panel.contains(e.target)) closeProvincePanel();
  });
}

function switchTab(tab) {
  currentTab = tab;
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('tab-btn--active', b.dataset.tab === tab));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.toggle('tab-content--active', c.id === 'tab' + (tab === 'lottery' ? 'Lottery' : 'Map')));
  if (tab === 'map') renderMapView();
}

// DOM refs
const cityDisplay = $('cityDisplay'), provinceDisplay = $('provinceDisplay'), hint = $('hint'), poolInfo = $('poolInfo');
const actionBtn = $('actionBtn'), retryBtn = $('retryBtn'), wheel = $('wheel'), resultCard = $('resultCard');
const resultEmoji = $('resultEmoji'), resultCity = $('resultCity'), resultProvince = $('resultProvince');
const resultSummary = $('resultSummary'), cityCount = $('cityCount');
const visitedCountInLottery = $('visitedCountInLottery'), regionFilters = $('regionFilters'), cityRegions = $('cityRegions');
const statTotal = $('statTotal'), statVisited = $('statVisited'), statRemain = $('statRemain');
const progressPercent = $('progressPercent'), progressFill = $('progressFill'), resetMapBtn = $('resetMapBtn');

// Start
init();
