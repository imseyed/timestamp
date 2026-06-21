// ═══════════════════════════════════════════════
//  Jalali ↔ Gregorian conversion
// ═══════════════════════════════════════════════
const TEHRAN_OFFSET = 3.5 * 3600;

function jalaliToGregorian(jy, jm, jd) {
  jy = parseInt(jy); jm = parseInt(jm); jd = parseInt(jd);
  let gy = (jy <= 979) ? 621 : 1600;
  jy -= (jy <= 979) ? 0 : 979;
  let days = 365 * jy + Math.floor(jy / 33) * 8 + Math.floor((jy % 33 + 3) / 4);
  for (let i = 1; i < jm; i++) days += (i <= 6) ? 31 : 30;
  days += jd - 1;
  days -= 78;
  gy += 400 * Math.floor(days / 146097);
  days %= 146097;
  if (days > 36524) { gy++; days--; gy += 100 * Math.floor(days / 36524); days %= 36524; if (days >= 365) days++; }
  gy += 4 * Math.floor(days / 1461); days %= 1461;
  if (days > 365) { gy += Math.floor((days - 1) / 365); days = (days - 1) % 365; }
  let gd = days + 1;
  const sal_a = [0,31,(gy%4===0&&gy%100!==0||gy%400===0)?29:28,31,30,31,30,31,31,30,31,30,31];
  let gm = 0;
  for (gm = 0; gm < 13 && gd > sal_a[gm]; gm++) gd -= sal_a[gm];
  return [gy, gm, gd];
}

function gregorianToJalali(gy, gm, gd) {
  gy = parseInt(gy); gm = parseInt(gm); gd = parseInt(gd);
  const g_d_no = [0,31,(gy%4===0&&gy%100!==0||gy%400===0)?29:28,31,30,31,30,31,31,30,31,30,31];
  let j_day_no, i;
  if (gy > 1600) {
    let jy = 979; gy -= 1600;
    let g_day_no = 365*gy + Math.floor((gy+3)/4) - Math.floor((gy+99)/100) + Math.floor((gy+399)/400);
    for (i = 0; i < gm-1; i++) g_day_no += g_d_no[i+1];
    g_day_no += gd - 1;
    j_day_no = g_day_no - 79;
    let j_np = Math.floor(j_day_no / 12053); j_day_no %= 12053;
    jy += 33*j_np + 4*Math.floor(j_day_no/1461);
    j_day_no %= 1461;
    if (j_day_no >= 366) { jy += Math.floor((j_day_no-1)/365); j_day_no = (j_day_no-1)%365; }
    for (i = 0; i < 11 && j_day_no >= (i<6?31:30); i++) j_day_no -= (i<6?31:30);
    return [jy, i+1, j_day_no+1];
  }
  return [gy-621, gm, gd];
}

// ─── Constants ────────────────────────────────
const JALALI_MONTHS   = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
const GREG_MONTHS     = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const GREG_MONTHS_S   = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const JALALI_DAYS_HDR = ['ش','ی','د','س','چ','پ','ج'];
const GREG_DAYS_HDR   = ['Su','Mo','Tu','We','Th','Fr','Sa'];

// ─── State ────────────────────────────────────
let isLive      = true;
let calMode     = 'jalali';
let calViewYear, calViewMonth;
let selectedTs  = Math.floor(Date.now()/1000);

// ─── DOM refs ─────────────────────────────────
const tsInput      = document.getElementById('ts-input');
const inpHour      = document.getElementById('inp-hour');
const inpMin       = document.getElementById('inp-min');
const inpSec       = document.getElementById('inp-sec');
const inpYear      = document.getElementById('inp-year');
const monthDisplay = document.getElementById('month-display');
const inpDay       = document.getElementById('inp-day');
const altDateLine  = document.getElementById('alt-date-line');
const liveBadge    = document.getElementById('live-badge');
const liveText     = document.getElementById('live-text');
const calGrid      = document.getElementById('calendar-grid');
const calToggle    = document.getElementById('cal-toggle');
const calMonthBtn  = document.getElementById('cal-month-btn');
const calYearInput = document.getElementById('cal-year-input');
const monthPicker  = document.getElementById('month-picker');
const mpGrid       = document.getElementById('month-picker-grid');

// ─── Helpers ──────────────────────────────────
function pad2(n){ return String(n).padStart(2,'0'); }

function tsToLocal(ts) {
  const d = new Date((ts + TEHRAN_OFFSET) * 1000);
  return { y:d.getUTCFullYear(), m:d.getUTCMonth()+1, d:d.getUTCDate(),
           h:d.getUTCHours(), min:d.getUTCMinutes(), sec:d.getUTCSeconds() };
}

function localToTs(y,m,d,h,min,sec) {
  return Math.floor((Date.UTC(y,m-1,d,h,min,sec) - TEHRAN_OFFSET*1000) / 1000);
}

function jalaliDaysInMonth(y,m) {
  if (m <= 6) return 31;
  if (m <= 11) return 30;
  const [gy] = jalaliToGregorian(y,12,29);
  return (gy%4===0&&gy%100!==0||gy%400===0) ? 30 : 29;
}

function jalaliDayOfWeek(y,m,d) {
  const [gy,gm,gd] = jalaliToGregorian(y,m,d);
  return (new Date(gy,gm-1,gd).getDay() + 1) % 7; // 0=Sat
}

// ─── Apply timestamp to all UI ────────────────
function applyTs(ts, skipCalJump) {
  selectedTs = ts;
  const loc = tsToLocal(ts);

  inpHour.value = pad2(loc.h);
  inpMin.value  = pad2(loc.min);
  inpSec.value  = pad2(loc.sec);
  tsInput.value = ts;

  if (calMode === 'jalali') {
    const [jy,jm,jd] = gregorianToJalali(loc.y, loc.m, loc.d);
    inpYear.value      = jy;
    monthDisplay.textContent = JALALI_MONTHS[jm-1];
    monthDisplay.dataset.month = jm;
    inpDay.value       = pad2(jd);
    // alt date (Gregorian)
    altDateLine.textContent = loc.y + '/' + pad2(loc.m) + '/' + pad2(loc.d);
    if (!skipCalJump) { calViewYear=jy; calViewMonth=jm; }
  } else {
    inpYear.value      = loc.y;
    monthDisplay.textContent = GREG_MONTHS_S[loc.m-1];
    monthDisplay.dataset.month = loc.m;
    inpDay.value       = pad2(loc.d);
    // alt date (Jalali)
    const [jy,jm,jd] = gregorianToJalali(loc.y, loc.m, loc.d);
    altDateLine.textContent = jy + '/' + pad2(jm) + '/' + pad2(jd);
    if (!skipCalJump) { calViewYear=loc.y; calViewMonth=loc.m; }
  }

  renderCalendar();
}

// ─── Live tick ────────────────────────────────
function tick() {
  if (!isLive) return;
  applyTs(Math.floor(Date.now()/1000));
}

function stopLive() {
  isLive = false;
  liveBadge.classList.add('paused');
  liveText.textContent = 'متوقف';
}

window.toggleLive = function() {
  isLive = !isLive;
  if (isLive) {
    liveBadge.classList.remove('paused');
    liveText.textContent = 'زنده';
    tick();
  } else {
    liveBadge.classList.add('paused');
    liveText.textContent = 'متوقف';
  }
};

// ─── Month picker ─────────────────────────────
function openMonthPicker(anchorEl) {
  const months = calMode === 'jalali' ? JALALI_MONTHS : GREG_MONTHS_S;
  const activeMo = parseInt(monthDisplay.dataset.month) || calViewMonth;

  mpGrid.innerHTML = '';
  months.forEach((name, i) => {
    const cell = document.createElement('div');
    cell.className = 'mp-cell' + (i+1 === activeMo ? ' active' : '');
    cell.textContent = name;
    cell.addEventListener('click', (e) => {
      e.stopPropagation();
      calViewMonth = i+1;
      // update selected date
      stopLive();
      const loc = tsToLocal(selectedTs);
      let gy,gm,gd;
      if (calMode==='jalali') {
        const day = Math.min(parseInt(inpDay.value)||1, jalaliDaysInMonth(calViewYear, calViewMonth));
        [gy,gm,gd] = jalaliToGregorian(calViewYear, calViewMonth, day);
      } else {
        const daysMax = new Date(calViewYear, calViewMonth, 0).getDate();
        const day = Math.min(parseInt(inpDay.value)||1, daysMax);
        [gy,gm,gd] = [calViewYear, calViewMonth, day];
      }
      const ts = localToTs(gy,gm,gd, loc.h, loc.min, loc.sec);
      monthPicker.classList.remove('open');
      applyTs(ts, true);
    });
    mpGrid.appendChild(cell);
  });

  // position picker near anchor
  const rect = anchorEl.getBoundingClientRect();
  const pickerW = 240;
  let left = rect.left + rect.width/2 - pickerW/2;
  left = Math.max(8, Math.min(left, window.innerWidth - pickerW - 8));
  monthPicker.style.left = left + 'px';
  monthPicker.style.top  = (rect.bottom + 6) + 'px';
  monthPicker.classList.add('open');
}

monthDisplay.addEventListener('click', (e) => {
  e.stopPropagation();
  if (monthPicker.classList.contains('open')) {
    monthPicker.classList.remove('open');
  } else {
    openMonthPicker(monthDisplay);
  }
});

document.addEventListener('click', () => monthPicker.classList.remove('open'));
monthPicker.addEventListener('click', e => e.stopPropagation());

// Also open from calendar month button
calMonthBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  if (monthPicker.classList.contains('open')) {
    monthPicker.classList.remove('open');
  } else {
    openMonthPicker(calMonthBtn);
  }
});

// ─── Calendar year input (in header) ──────────
calYearInput.addEventListener('change', () => {
  const y = parseInt(calYearInput.value);
  if (!y) return;
  calViewYear = y;
  stopLive();
  const loc = tsToLocal(selectedTs);
  let gy,gm,gd;
  if (calMode==='jalali') {
    const day = Math.min(parseInt(inpDay.value)||1, jalaliDaysInMonth(y, calViewMonth));
    [gy,gm,gd] = jalaliToGregorian(y, calViewMonth, day);
  } else {
    const daysMax = new Date(y, calViewMonth, 0).getDate();
    const day = Math.min(parseInt(inpDay.value)||1, daysMax);
    [gy,gm,gd] = [y, calViewMonth, day];
  }
  const ts = localToTs(gy,gm,gd, loc.h, loc.min, loc.sec);
  applyTs(ts, true);
});

// ─── Calendar render ──────────────────────────
function renderCalendar() {
  calGrid.innerHTML = '';
  const loc   = tsToLocal(selectedTs);
  const todayG = {y:loc.y, m:loc.m, d:loc.d};
  const todayJ = gregorianToJalali(loc.y, loc.m, loc.d);

  // update header
  calYearInput.value = calViewYear;
  if (calMode === 'jalali') {
    calMonthBtn.textContent = JALALI_MONTHS[calViewMonth-1];
    JALALI_DAYS_HDR.forEach(n => appendDayName(n));
    const firstDow = jalaliDayOfWeek(calViewYear, calViewMonth, 1);
    const total    = jalaliDaysInMonth(calViewYear, calViewMonth);
    // prev fill
    let prevM=calViewMonth-1, prevY=calViewYear;
    if (prevM<1){prevM=12;prevY--;}
    const prevTotal = jalaliDaysInMonth(prevY, prevM);
    for (let i=0;i<firstDow;i++) {
      const d = prevTotal - firstDow + i + 1;
      calGrid.appendChild(makeDayCell(d, prevY, prevM, d, 'jalali', todayJ, null, true));
    }
    for (let d=1;d<=total;d++)
      calGrid.appendChild(makeDayCell(d, calViewYear, calViewMonth, d, 'jalali', todayJ, selectedTs));
    const remain = (7-(firstDow+total)%7)%7;
    let nextM=calViewMonth+1, nextY=calViewYear;
    if (nextM>12){nextM=1;nextY++;}
    for (let d=1;d<=remain;d++)
      calGrid.appendChild(makeDayCell(d, nextY, nextM, d, 'jalali', todayJ, null, true));

  } else {
    calMonthBtn.textContent = GREG_MONTHS[calViewMonth-1];
    GREG_DAYS_HDR.forEach(n => appendDayName(n));
    const firstDow = new Date(calViewYear, calViewMonth-1, 1).getDay();
    const total    = new Date(calViewYear, calViewMonth, 0).getDate();
    for (let i=0;i<firstDow;i++) {
      const pd = new Date(calViewYear, calViewMonth-1, -firstDow+i+1);
      calGrid.appendChild(makeDayCell(pd.getDate(), pd.getFullYear(), pd.getMonth()+1, pd.getDate(), 'gregorian', todayG, null, true));
    }
    for (let d=1;d<=total;d++)
      calGrid.appendChild(makeDayCell(d, calViewYear, calViewMonth, d, 'gregorian', todayG, selectedTs));
    const remain = (7-(firstDow+total)%7)%7;
    let nextM=calViewMonth+1, nextY=calViewYear;
    if (nextM>12){nextM=1;nextY++;}
    for (let d=1;d<=remain;d++)
      calGrid.appendChild(makeDayCell(d, nextY, nextM, d, 'gregorian', todayG, null, true));
  }
}

function appendDayName(n) {
  const el = document.createElement('div');
  el.className = 'cal-day-name';
  el.textContent = n;
  calGrid.appendChild(el);
}

function makeDayCell(dayNum, cy, cm, cd, mode, todayRef, selTs, otherMonth) {
  const el = document.createElement('div');
  el.className = 'cal-day' + (otherMonth ? ' other-month' : '');

  if (!otherMonth) {
    if (mode==='jalali' && cy===todayRef[0] && cm===todayRef[1] && cd===todayRef[2]) el.classList.add('today');
    if (mode==='gregorian' && cy===todayRef.y && cm===todayRef.m && cd===todayRef.d) el.classList.add('today');
  }

  if (selTs != null) {
    const loc = tsToLocal(selTs);
    if (mode==='jalali') {
      const [sy,sm,sd] = gregorianToJalali(loc.y,loc.m,loc.d);
      if (cy===sy && cm===sm && cd===sd) el.classList.add('selected');
    } else {
      if (cy===loc.y && cm===loc.m && cd===loc.d) el.classList.add('selected');
    }
  }

  const numEl = document.createElement('div');
  numEl.className = 'day-num';
  numEl.textContent = dayNum;
  el.appendChild(numEl);

  const altEl = document.createElement('div');
  altEl.className = 'day-alt';
  if (mode==='jalali') {
    const [gy,gm,gd] = jalaliToGregorian(cy,cm,cd);
    altEl.textContent = gd+'/'+gm;
  } else {
    const [jy,jm,jd] = gregorianToJalali(cy,cm,cd);
    altEl.textContent = jd+'/'+jm;
  }
  el.appendChild(altEl);

  if (!otherMonth) {
    el.addEventListener('click', () => {
      stopLive();
      let gy,gm,gd;
      if (mode==='jalali') { [gy,gm,gd]=jalaliToGregorian(cy,cm,cd); }
      else { [gy,gm,gd]=[cy,cm,cd]; }
      const loc = tsToLocal(selectedTs);
      applyTs(localToTs(gy,gm,gd,loc.h,loc.min,loc.sec), true);
    });
  }
  return el;
}

// ─── Nav arrows ───────────────────────────────
document.getElementById('prev-btn').addEventListener('click', () => {
  calViewMonth--;
  if (calViewMonth<1){calViewMonth=12;calViewYear--;}
  renderCalendar();
});
document.getElementById('next-btn').addEventListener('click', () => {
  calViewMonth++;
  if (calViewMonth>12){calViewMonth=1;calViewYear++;}
  renderCalendar();
});

// ─── Calendar mode toggle ─────────────────────
calToggle.addEventListener('click', () => {
  const loc = tsToLocal(selectedTs);
  if (calMode==='jalali') {
    calMode = 'gregorian';
    document.body.className = 'gregorian';
    calToggle.textContent = 'تقویم شمسی';
    document.getElementById('date-label').textContent = 'تاریخ میلادی';
    calViewYear=loc.y; calViewMonth=loc.m;
  } else {
    calMode = 'jalali';
    document.body.className = 'jalali';
    calToggle.textContent = 'تقویم میلادی';
    document.getElementById('date-label').textContent = 'تاریخ شمسی';
    const [jy,jm] = gregorianToJalali(loc.y,loc.m,loc.d);
    calViewYear=jy; calViewMonth=jm;
  }
  applyTs(selectedTs, true);
});

// ─── Input events ─────────────────────────────
tsInput.addEventListener('input', () => {
  const v = parseInt(tsInput.value);
  if (!isNaN(v) && v > 0) { stopLive(); applyTs(v); }
});

function timeChanged() {
  stopLive();
  const h=parseInt(inpHour.value)||0, min=parseInt(inpMin.value)||0, sec=parseInt(inpSec.value)||0;
  const loc = tsToLocal(selectedTs);
  let gy,gm,gd;
  if (calMode==='jalali') {
    [gy,gm,gd]=jalaliToGregorian(parseInt(inpYear.value)||loc.y, parseInt(monthDisplay.dataset.month)||1, parseInt(inpDay.value)||1);
  } else {
    [gy,gm,gd]=[parseInt(inpYear.value)||loc.y, parseInt(monthDisplay.dataset.month)||loc.m, parseInt(inpDay.value)||loc.d];
  }
  applyTs(localToTs(gy,gm,gd,h,min,sec), true);
}

function dateChanged() {
  stopLive();
  const h=parseInt(inpHour.value)||0, min=parseInt(inpMin.value)||0, sec=parseInt(inpSec.value)||0;
  const yr=parseInt(inpYear.value), mo=parseInt(monthDisplay.dataset.month)||calViewMonth, dy=parseInt(inpDay.value);
  if (!yr||!mo||!dy) return;
  let gy,gm,gd;
  if (calMode==='jalali') { [gy,gm,gd]=jalaliToGregorian(yr,mo,dy); }
  else { [gy,gm,gd]=[yr,mo,dy]; }
  calViewYear=yr; calViewMonth=mo;
  applyTs(localToTs(gy,gm,gd,h,min,sec), true);
}

[inpHour,inpMin,inpSec].forEach(el => el.addEventListener('change', timeChanged));
[inpYear,inpDay].forEach(el => el.addEventListener('change', dateChanged));

// ─── Init ─────────────────────────────────────
const now = Math.floor(Date.now()/1000);
const initLoc = tsToLocal(now);
const [ijy,ijm] = gregorianToJalali(initLoc.y, initLoc.m, initLoc.d);
calViewYear=ijy; calViewMonth=ijm;
applyTs(now);
setInterval(tick, 1000);
