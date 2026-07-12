/* 대한민국 암등록통계 대시보드
 * 흐름: 데이터 로드 → 파싱 → 상태(state) → 렌더
 * 데이터는 data/ 폴더의 실제 KOSIS CSV를 fetch로 읽는다 (하드코딩 금지).
 */

// ---------- 공통 팔레트/포맷 (BMW M) ----------
// 데이터 막대는 무채색(흰/그레이) 기본, M 트라이컬러(파랑·빨강)는
// 성별 등 의미 구분에만 절제해서 사용.
const COLORS = {
  total: "#9aa0a8",     // 계 — 티타늄 실버(무채색)
  male: "#1c69d4",      // BMW 헤리티지 블루
  female: "#e22718",    // M 레드
  crude: "#7e7e7e",     // 조발생률 — 뮤트 그레이
  asr: "#1c69d4",       // ASR — 블루
  palette: ["#ffffff", "#1c69d4", "#e22718", "#0066b1", "#7e7e7e"],
  grid: "#3c3c3c",
};

const fmtInt = (n) => Math.round(n).toLocaleString("ko-KR");
const fmt1 = (n) => Number(n).toLocaleString("ko-KR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

// ---------- 앱 상태 ----------
const state = {
  cross: [],   // 2023 단면 (모든암 포함)
  trend: [],   // 1999~2023 추이 (모든암 포함)
  charts: {},  // Chart 인스턴스 캐시
  rankSex: "total",
};

// ---------- CSV 파싱 (외부 라이브러리 없음) ----------
function parseCSV(text) {
  const clean = text.replace(/^﻿/, ""); // BOM 제거
  const lines = clean.split(/\r?\n/).filter((l) => l.trim() !== "");
  const headers = lines[0].split(",");
  return lines.slice(1).map((line) => {
    const cells = line.split(",");
    const row = {};
    headers.forEach((h, i) => {
      row[h.trim()] = cells[i] !== undefined ? cells[i].trim() : "";
    });
    return row;
  });
}

function toNum(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

// ---------- 데이터 로드 ----------
async function loadData() {
  const [crossText, trendText] = await Promise.all([
    fetch("data/cancer_incidence_2023.csv").then((r) => {
      if (!r.ok) throw new Error("2023 단면 데이터 로드 실패");
      return r.text();
    }),
    fetch("data/cancer_incidence_trend.csv").then((r) => {
      if (!r.ok) throw new Error("추이 데이터 로드 실패");
      return r.text();
    }),
  ]);

  state.cross = parseCSV(crossText).map((r) => ({
    cancer_type: r.cancer_type,
    icd10: r.icd10,
    year: toNum(r.year),
    total: toNum(r.incidence_total),
    male: toNum(r.incidence_male),
    female: toNum(r.incidence_female),
    relative_freq: toNum(r.relative_freq_pct),
    crude_rate: toNum(r.crude_rate_per_100k),
    asr: toNum(r.asr_per_100k),
  }));

  state.trend = parseCSV(trendText).map((r) => ({
    cancer_type: r.cancer_type,
    icd10: r.icd10,
    year: toNum(r.year),
    total: toNum(r.incidence_total),
  }));
}

// ---------- 헬퍼 ----------
const isAll = (t) => t === "모든암";
const crossExAll = () => state.cross.filter((r) => !isAll(r.cancer_type));

function trendFor(type) {
  return state.trend
    .filter((r) => r.cancer_type === type)
    .sort((a, b) => a.year - b.year);
}

// CAGR = (끝값/시작값)^(1/기간) - 1
function cagr(startVal, endVal, years) {
  if (startVal <= 0 || years <= 0) return null;
  return Math.pow(endVal / startVal, 1 / years) - 1;
}

// ---------- KPI ----------
function renderKPIs() {
  const allTrend = trendFor("모든암");
  const y2023 = allTrend.find((r) => r.year === 2023);
  const y2022 = allTrend.find((r) => r.year === 2022);
  const y2003 = allTrend.find((r) => r.year === 2003);

  document.getElementById("kpi-total").textContent = fmtInt(y2023.total);

  const yoy = ((y2023.total - y2022.total) / y2022.total) * 100;
  document.getElementById("kpi-yoy").textContent =
    (yoy >= 0 ? "+" : "") + fmt1(yoy) + "%";

  const c = cagr(y2003.total, y2023.total, 2023 - 2003) * 100;
  document.getElementById("kpi-cagr").textContent = "+" + fmt1(c) + "%";

  const top = crossExAll().slice().sort((a, b) => b.total - a.total)[0];
  document.getElementById("kpi-top-name").textContent = top.cancer_type;
  document.getElementById("kpi-top-value").textContent =
    fmtInt(top.total) + "명 (모든암 제외 1위)";
}

// ---------- 순위 차트 (Top 15, 성별 토글) ----------
function rankData() {
  const key = state.rankSex; // total | male | female
  return crossExAll()
    .filter((r) => r[key] > 0)
    .sort((a, b) => b[key] - a[key])
    .slice(0, 15);
}

function renderRank() {
  const rows = rankData();
  const key = state.rankSex;
  const ctx = document.getElementById("chart-rank");
  state.charts.rank?.destroy();
  state.charts.rank = new Chart(ctx, {
    type: "bar",
    data: {
      labels: rows.map((r) => r.cancer_type),
      datasets: [{
        label: "발생자수",
        data: rows.map((r) => r[key]),
        backgroundColor: COLORS[key], // 계=실버 / 남자=블루 / 여자=레드
        borderRadius: 0,
      }],
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: { label: (c) => fmtInt(c.parsed.x) + "명" },
        },
      },
      scales: {
        x: { ticks: { callback: (v) => fmtInt(v) } },
        y: { ticks: { autoSkip: false } },
      },
    },
  });
}

// ---------- 추이 차트 (다중 선택 최대 5개) ----------
function selectedTrendTypes() {
  const sel = document.getElementById("trend-select");
  const chosen = Array.from(sel.selectedOptions).map((o) => o.value);
  return chosen.length ? chosen.slice(0, 5) : ["위"];
}

function renderTrend() {
  const types = selectedTrendTypes();
  const ctx = document.getElementById("chart-trend");
  const years = trendFor("모든암").map((r) => r.year);

  const datasets = types.map((type, i) => {
    const series = trendFor(type);
    const byYear = new Map(series.map((r) => [r.year, r.total]));
    return {
      label: type,
      data: years.map((y) => byYear.get(y) ?? null),
      borderColor: COLORS.palette[i % COLORS.palette.length],
      backgroundColor: COLORS.palette[i % COLORS.palette.length],
      borderWidth: 2,
      tension: 0.25,
      pointRadius: 0,
      pointHoverRadius: 4,
    };
  });

  // CAGR 주석 (단일 선택 시)
  const anno = document.getElementById("trend-annotation");
  if (types.length === 1) {
    const s = trendFor(types[0]);
    const first = s[0], last = s[s.length - 1];
    const c = cagr(first.total, last.total, last.year - first.year);
    const mult = last.total / first.total;
    anno.textContent =
      `${types[0]}: ${first.year}년 ${fmtInt(first.total)}명 → ${last.year}년 ${fmtInt(last.total)}명 ` +
      `(약 ${fmt1(mult)}배, 연평균 ${c >= 0 ? "+" : ""}${fmt1(c * 100)}%)`;
  } else {
    anno.textContent = `${types.length}개 암종 비교 중`;
  }

  state.charts.trend?.destroy();
  state.charts.trend = new Chart(ctx, {
    type: "line",
    data: { labels: years, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { display: true, position: "top" },
        tooltip: {
          callbacks: {
            label: (c) => `${c.dataset.label}: ${fmtInt(c.parsed.y)}명`,
          },
        },
      },
      scales: {
        y: { beginAtZero: true, ticks: { callback: (v) => fmtInt(v) } },
      },
    },
  });
}

// ---------- 성별 그룹 막대 (Top 10) ----------
function sexData() {
  return crossExAll().slice().sort((a, b) => b.total - a.total).slice(0, 10);
}

function renderSex() {
  const rows = sexData();
  const ctx = document.getElementById("chart-sex");
  state.charts.sex?.destroy();
  state.charts.sex = new Chart(ctx, {
    type: "bar",
    data: {
      labels: rows.map((r) => r.cancer_type),
      datasets: [
        { label: "남자", data: rows.map((r) => r.male), backgroundColor: COLORS.male, borderRadius: 0 },
        { label: "여자", data: rows.map((r) => r.female), backgroundColor: COLORS.female, borderRadius: 0 },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: "top" },
        tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${fmtInt(c.parsed.y)}명` } },
      },
      scales: { y: { beginAtZero: true, ticks: { callback: (v) => fmtInt(v) } } },
    },
  });
}

// ---------- 발생률 (조발생률 vs ASR, Top 12) ----------
function rateData() {
  return crossExAll().slice().sort((a, b) => b.total - a.total).slice(0, 12);
}

function renderRate() {
  const rows = rateData();
  const ctx = document.getElementById("chart-rate");
  state.charts.rate?.destroy();
  state.charts.rate = new Chart(ctx, {
    type: "bar",
    data: {
      labels: rows.map((r) => r.cancer_type),
      datasets: [
        { label: "조발생률", data: rows.map((r) => r.crude_rate), backgroundColor: COLORS.crude, borderRadius: 0 },
        { label: "연령표준화발생률(ASR)", data: rows.map((r) => r.asr), backgroundColor: COLORS.asr, borderRadius: 0 },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: "top" },
        tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${fmt1(c.parsed.y)} /10만명` } },
      },
      scales: { y: { beginAtZero: true, ticks: { callback: (v) => fmt1(v) } } },
    },
  });
}

// ---------- CSV 내보내기 ----------
function downloadCSV(filename, headers, rows) {
  const esc = (v) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.join(",")].concat(
    rows.map((row) => row.map(esc).join(","))
  );
  const csv = "﻿" + lines.join("\r\n"); // BOM (엑셀 호환)
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const SEX_LABEL = { total: "계", male: "남자", female: "여자" };

function exportChart(which) {
  if (which === "rank") {
    const key = state.rankSex;
    downloadCSV(
      `암종별_발생자수_Top15_${SEX_LABEL[key]}_2023.csv`,
      ["순위", "암종", "ICD10", `발생자수(${SEX_LABEL[key]})`],
      rankData().map((r, i) => [i + 1, r.cancer_type, r.icd10, r[key]])
    );
  } else if (which === "trend") {
    const types = selectedTrendTypes();
    const rows = [];
    types.forEach((t) => trendFor(t).forEach((r) =>
      rows.push([r.cancer_type, r.icd10, r.year, r.total])));
    downloadCSV(
      `발생자수_추이_${types.join("-")}_1999-2023.csv`,
      ["암종", "ICD10", "연도", "발생자수"],
      rows
    );
  } else if (which === "sex") {
    downloadCSV(
      "성별_발생자수_Top10_2023.csv",
      ["암종", "ICD10", "남자", "여자", "계"],
      sexData().map((r) => [r.cancer_type, r.icd10, r.male, r.female, r.total])
    );
  } else if (which === "rate") {
    downloadCSV(
      "발생률_조발생률_vs_ASR_Top12_2023.csv",
      ["암종", "ICD10", "조발생률(명/10만명)", "연령표준화발생률(명/10만명)"],
      rateData().map((r) => [r.cancer_type, r.icd10, r.crude_rate, r.asr])
    );
  }
}

// ---------- 컨트롤 초기화 ----------
function initControls() {
  // 성별 토글
  const toggle = document.getElementById("sex-toggle");
  toggle.addEventListener("click", (e) => {
    const btn = e.target.closest(".toggle-btn");
    if (!btn) return;
    state.rankSex = btn.dataset.sex;
    toggle.querySelectorAll(".toggle-btn").forEach((b) =>
      b.classList.toggle("is-active", b === btn));
    renderRank();
  });

  // 추이 드롭다운 (모든암 제외, 발생자수 순)
  const sel = document.getElementById("trend-select");
  const options = crossExAll().slice().sort((a, b) => b.total - a.total);
  sel.innerHTML = options
    .map((r) => `<option value="${r.cancer_type}">${r.cancer_type}</option>`)
    .join("");
  // 기본: 위
  Array.from(sel.options).forEach((o) => { o.selected = o.value === "위"; });
  sel.addEventListener("change", renderTrend);

  // CSV 내보내기 버튼
  document.querySelectorAll("[data-export]").forEach((btn) =>
    btn.addEventListener("click", () => exportChart(btn.dataset.export)));
}

// ---------- 부트스트랩 ----------
async function main() {
  const status = document.getElementById("status");
  const dash = document.getElementById("dashboard");
  // 차트 다크 테마 기본값 (BMW M 캔버스에 맞춤)
  Chart.defaults.animation = false;
  Chart.defaults.color = "#bbbbbb";        // 눈금/범례 텍스트
  Chart.defaults.borderColor = COLORS.grid; // 그리드 헤어라인
  Chart.defaults.font.family =
    'Inter, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
  try {
    await loadData();
    initControls();
    renderKPIs();
    renderRank();
    renderTrend();
    renderSex();
    renderRate();
    status.hidden = true;
    dash.hidden = false;
  } catch (err) {
    status.textContent =
      "데이터를 불러오지 못했습니다. data/ 폴더의 CSV와 실행 방법(로컬 서버)을 확인하세요. (" +
      err.message + ")";
    status.classList.add("is-error");
    console.error(err);
  }
}

main();
