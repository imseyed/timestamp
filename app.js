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
// Which month-display triggered the picker: 'j' or 'g'
let pickerTarget = 'j';

// ─── DOM refs ─────────────────────────────────
const tsInput       = document.getElementById('ts-input');
const inpHour       = document.getElementById('inp-hour');
const inpMin        = document.getElementById('inp-min');
const inpSec        = document.getElementById('inp-sec');
const inpJY         = document.getElementById('inp-jy');
const inpJD         = document.getElementById('inp-jd');
const inpGY         = document.getElementById('inp-gy');
const inpGD         = document.getElementById('inp-gd');
const monthDisplayJ = document.getElementById('month-display-j');
const monthDisplayG = document.getElementById('month-display-g');
const liveBadge     = document.getElementById('live-badge');
const liveText      = document.getElementById('live-text');
const calGrid       = document.getElementById('calendar-grid');
const calToggle     = document.getElementById('cal-toggle');
const calMonthBtn   = document.getElementById('cal-month-btn');
const calYearInput  = document.getElementById('cal-year-input');
const monthPicker   = document.getElementById('month-picker');
const mpGrid        = document.getElementById('month-picker-grid');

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
// skipCalJump: don't change calViewYear/calViewMonth (used by live tick & nav)
function applyTs(ts, skipCalJump) {
  selectedTs = ts;
  const loc = tsToLocal(ts);
  const [jy,jm,jd] = gregorianToJalali(loc.y, loc.m, loc.d);

  inpHour.value = pad2(loc.h);
  inpMin.value  = pad2(loc.min);
  inpSec.value  = pad2(loc.sec);
  tsInput.value = ts;

  // Jalali date inputs
  inpJY.value = jy;
  monthDisplayJ.textContent = JALALI_MONTHS[jm-1];
  monthDisplayJ.dataset.month = jm;
  inpJD.value = pad2(jd);

  // Gregorian date inputs
  inpGY.value = loc.y;
  monthDisplayG.textContent = GREG_MONTHS_S[loc.m-1];
  monthDisplayG.dataset.month = loc.m;
  inpGD.value = pad2(loc.d);

  if (!skipCalJump) {
    if (calMode === 'jalali') { calViewYear=jy; calViewMonth=jm; }
    else                      { calViewYear=loc.y; calViewMonth=loc.m; }
  }

  renderCalendar();
}

// ─── Live tick ────────────────────────────────
// Always skipCalJump=true so user can freely browse months while live
function tick() {
  if (!isLive) return;
  applyTs(Math.floor(Date.now()/1000), true);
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
function openMonthPicker(anchorEl, target) {
  pickerTarget = target; // 'j' or 'g' or 'cal'
  const isGreg = (target === 'g') || (target === 'cal' && calMode === 'gregorian');
  const months = isGreg ? GREG_MONTHS_S : JALALI_MONTHS;
  const activeMo = target === 'cal'
    ? calViewMonth
    : parseInt((target === 'g' ? monthDisplayG : monthDisplayJ).dataset.month) || 1;

  mpGrid.innerHTML = '';
  months.forEach((name, i) => {
    const cell = document.createElement('div');
    cell.className = 'mp-cell' + (i+1 === activeMo ? ' active' : '');
    cell.textContent = name;
    cell.addEventListener('click', (e) => {
      e.stopPropagation();
      monthPicker.classList.remove('open');
      onMonthPicked(i+1, target);
    });
    mpGrid.appendChild(cell);
  });

  const rect = anchorEl.getBoundingClientRect();
  const pickerW = 230;
  let left = rect.left + rect.width/2 - pickerW/2;
  left = Math.max(8, Math.min(left, window.innerWidth - pickerW - 8));
  monthPicker.style.left = left + 'px';
  monthPicker.style.top  = (rect.bottom + 6) + 'px';
  monthPicker.classList.add('open');
}

function onMonthPicked(mo, target) {
  stopLive();
  const loc = tsToLocal(selectedTs);
  let gy, gm, gd, h=loc.h, min=loc.min, sec=loc.sec;

  if (target === 'j' || (target === 'cal' && calMode === 'jalali')) {
    const yr  = parseInt(inpJY.value) || loc.y;
    const day = Math.min(parseInt(inpJD.value)||1, jalaliDaysInMonth(yr, mo));
    [gy,gm,gd] = jalaliToGregorian(yr, mo, day);
    calViewYear = yr; calViewMonth = mo;
  } else {
    const yr     = parseInt(inpGY.value) || loc.y;
    const daysMax = new Date(yr, mo, 0).getDate();
    const day    = Math.min(parseInt(inpGD.value)||1, daysMax);
    [gy,gm,gd]  = [yr, mo, day];
    if (calMode === 'gregorian') { calViewYear=yr; calViewMonth=mo; }
    else {
      const [jy,jm] = gregorianToJalali(gy,gm,gd);
      calViewYear=jy; calViewMonth=jm;
    }
  }
  applyTs(localToTs(gy,gm,gd,h,min,sec), true);
}

// Month display clicks
monthDisplayJ.addEventListener('click', (e) => {
  e.stopPropagation();
  monthPicker.classList.contains('open') && pickerTarget==='j'
    ? monthPicker.classList.remove('open')
    : openMonthPicker(monthDisplayJ, 'j');
});
monthDisplayG.addEventListener('click', (e) => {
  e.stopPropagation();
  monthPicker.classList.contains('open') && pickerTarget==='g'
    ? monthPicker.classList.remove('open')
    : openMonthPicker(monthDisplayG, 'g');
});
calMonthBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  monthPicker.classList.contains('open') && pickerTarget==='cal'
    ? monthPicker.classList.remove('open')
    : openMonthPicker(calMonthBtn, 'cal');
});

document.addEventListener('click', () => monthPicker.classList.remove('open'));
monthPicker.addEventListener('click', e => e.stopPropagation());

// ─── Calendar year input ──────────────────────
calYearInput.addEventListener('change', () => {
  const y = parseInt(calYearInput.value);
  if (!y) return;
  calViewYear = y;
  stopLive();
  const loc = tsToLocal(selectedTs);
  let gy,gm,gd;
  if (calMode==='jalali') {
    const day = Math.min(parseInt(inpJD.value)||1, jalaliDaysInMonth(y, calViewMonth));
    [gy,gm,gd] = jalaliToGregorian(y, calViewMonth, day);
  } else {
    const daysMax = new Date(y, calViewMonth, 0).getDate();
    const day = Math.min(parseInt(inpGD.value)||1, daysMax);
    [gy,gm,gd] = [y, calViewMonth, day];
  }
  applyTs(localToTs(gy,gm,gd,loc.h,loc.min,loc.sec), true);
});

// ─── Calendar render ──────────────────────────
function renderCalendar() {
  calGrid.innerHTML = '';
  // selLoc: date of selectedTs (what the user picked / current live time)
  const selLoc = tsToLocal(selectedTs);
  const selJ   = gregorianToJalali(selLoc.y, selLoc.m, selLoc.d);
  // todayLoc: always the real wall-clock today for the "today" ring
  const nowTs  = Math.floor(Date.now()/1000);
  const nowLoc = tsToLocal(nowTs);
  const todayG = { y:nowLoc.y, m:nowLoc.m, d:nowLoc.d };
  const todayJ = gregorianToJalali(nowLoc.y, nowLoc.m, nowLoc.d);

  calYearInput.value = calViewYear;

  if (calMode === 'jalali') {
    calMonthBtn.textContent = JALALI_MONTHS[calViewMonth-1];
    JALALI_DAYS_HDR.forEach(n => appendDayName(n));
    const firstDow = jalaliDayOfWeek(calViewYear, calViewMonth, 1);
    const total    = jalaliDaysInMonth(calViewYear, calViewMonth);
    let prevM=calViewMonth-1, prevY=calViewYear;
    if (prevM<1){prevM=12;prevY--;}
    const prevTotal = jalaliDaysInMonth(prevY, prevM);
    for (let i=0;i<firstDow;i++) {
      const d = prevTotal-firstDow+i+1;
      calGrid.appendChild(makeDayCell(d,prevY,prevM,d,'jalali',todayJ,selJ,true));
    }
    for (let d=1;d<=total;d++)
      calGrid.appendChild(makeDayCell(d,calViewYear,calViewMonth,d,'jalali',todayJ,selJ,false));
    const remain=(7-(firstDow+total)%7)%7;
    let nextM=calViewMonth+1,nextY=calViewYear;
    if(nextM>12){nextM=1;nextY++;}
    for(let d=1;d<=remain;d++)
      calGrid.appendChild(makeDayCell(d,nextY,nextM,d,'jalali',todayJ,selJ,true));

  } else {
    calMonthBtn.textContent = GREG_MONTHS[calViewMonth-1];
    GREG_DAYS_HDR.forEach(n => appendDayName(n));
    const firstDow = new Date(calViewYear,calViewMonth-1,1).getDay();
    const total    = new Date(calViewYear,calViewMonth,0).getDate();
    for(let i=0;i<firstDow;i++){
      const pd=new Date(calViewYear,calViewMonth-1,-firstDow+i+1);
      calGrid.appendChild(makeDayCell(pd.getDate(),pd.getFullYear(),pd.getMonth()+1,pd.getDate(),'gregorian',todayG,selLoc,true));
    }
    for(let d=1;d<=total;d++)
      calGrid.appendChild(makeDayCell(d,calViewYear,calViewMonth,d,'gregorian',todayG,selLoc,false));
    const remain=(7-(firstDow+total)%7)%7;
    let nextM=calViewMonth+1,nextY=calViewYear;
    if(nextM>12){nextM=1;nextY++;}
    for(let d=1;d<=remain;d++)
      calGrid.appendChild(makeDayCell(d,nextY,nextM,d,'gregorian',todayG,selLoc,true));
  }
}

function appendDayName(n) {
  const el = document.createElement('div');
  el.className = 'cal-day-name';
  el.textContent = n;
  calGrid.appendChild(el);
}

// selRef: for jalali mode → [jy,jm,jd] array; for gregorian → {y,m,d} object
function makeDayCell(dayNum, cy, cm, cd, mode, todayRef, selRef, otherMonth) {
  const el = document.createElement('div');
  el.className = 'cal-day' + (otherMonth ? ' other-month' : '');

  if (!otherMonth) {
    const isToday =
      (mode==='jalali'    && cy===todayRef[0] && cm===todayRef[1] && cd===todayRef[2]) ||
      (mode==='gregorian' && cy===todayRef.y  && cm===todayRef.m  && cd===todayRef.d);

    const isSel =
      (mode==='jalali'    && cy===selRef[0] && cm===selRef[1] && cd===selRef[2]) ||
      (mode==='gregorian' && cy===selRef.y  && cm===selRef.m  && cd===selRef.d);

    if (isToday) el.classList.add('today');

    if (isSel) {
      el.classList.add('selected');
      // inline !important wins over any stylesheet rule
      el.style.setProperty('background', 'rgba(139,92,246,0.75)', 'important');
      el.style.setProperty('border',     '2px solid #c084fc',     'important');
      el.style.setProperty('box-shadow', '0 0 0 3px rgba(192,132,252,0.35), 0 0 18px rgba(139,92,246,0.55)', 'important');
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
      else                 { [gy,gm,gd]=[cy,cm,cd]; }
      const cur = tsToLocal(selectedTs);
      applyTs(localToTs(gy,gm,gd,cur.h,cur.min,cur.sec), true);
    });
  }
  return el;
}

// ─── Nav arrows (do NOT stop live, do NOT change selectedTs) ─────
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
    calMode='gregorian';
    document.body.className='gregorian';
    calToggle.textContent='تقویم شمسی';
    calViewYear=loc.y; calViewMonth=loc.m;
  } else {
    calMode='jalali';
    document.body.className='jalali';
    calToggle.textContent='تقویم میلادی';
    const [jy,jm]=gregorianToJalali(loc.y,loc.m,loc.d);
    calViewYear=jy; calViewMonth=jm;
  }
  applyTs(selectedTs, true);
});

// ─── Timestamp input ──────────────────────────
tsInput.addEventListener('input', () => {
  const v = parseInt(tsInput.value);
  if (!isNaN(v) && v > 0) {
    stopLive();
    applyTs(v); // jump calendar to this date
  }
});

// ─── Time inputs ──────────────────────────────
function timeChanged() {
  stopLive();
  const h=parseInt(inpHour.value)||0, min=parseInt(inpMin.value)||0, sec=parseInt(inpSec.value)||0;
  const jy=parseInt(inpJY.value), jm=parseInt(monthDisplayJ.dataset.month)||1, jd=parseInt(inpJD.value)||1;
  const [gy,gm,gd] = jalaliToGregorian(jy||1403, jm, jd);
  applyTs(localToTs(gy,gm,gd,h,min,sec), true);
}
[inpHour,inpMin,inpSec].forEach(el => el.addEventListener('change', timeChanged));

// ─── Jalali date inputs ───────────────────────
function jalaliDateChanged() {
  stopLive();
  const loc = tsToLocal(selectedTs);
  const yr=parseInt(inpJY.value)||loc.y;
  const mo=parseInt(monthDisplayJ.dataset.month)||1;
  const dy=parseInt(inpJD.value)||1;
  const [gy,gm,gd]=jalaliToGregorian(yr,mo,dy);
  calViewYear=yr; calViewMonth=mo;
  applyTs(localToTs(gy,gm,gd,loc.h,loc.min,loc.sec), true);
}
[inpJY,inpJD].forEach(el => el.addEventListener('change', jalaliDateChanged));

// ─── Gregorian date inputs ────────────────────
function gregorianDateChanged() {
  stopLive();
  const loc = tsToLocal(selectedTs);
  const yr=parseInt(inpGY.value)||loc.y;
  const mo=parseInt(monthDisplayG.dataset.month)||1;
  const dy=parseInt(inpGD.value)||1;
  if (calMode==='gregorian') { calViewYear=yr; calViewMonth=mo; }
  else { const [jy,jm]=gregorianToJalali(yr,mo,dy); calViewYear=jy; calViewMonth=jm; }
  applyTs(localToTs(yr,mo,dy,loc.h,loc.min,loc.sec), true);
}
[inpGY,inpGD].forEach(el => el.addEventListener('change', gregorianDateChanged));

// ─── Init ─────────────────────────────────────
const now = Math.floor(Date.now()/1000);
const initLoc = tsToLocal(now);
const [ijy,ijm] = gregorianToJalali(initLoc.y, initLoc.m, initLoc.d);
calViewYear=ijy; calViewMonth=ijm;
applyTs(now);
setInterval(tick, 1000);
