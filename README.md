# 대한민국 암등록통계 대시보드

국가통계포털(KOSIS) 보건복지부 「암등록통계」를 시각화하는 오프라인 단일 페이지 웹 대시보드입니다. CRO(임상시험수탁기관) 시연을 위해 만들어졌으며, **BMW M 모터스포츠 디자인 시스템**으로 스타일링되어 있습니다.

## 🔴 라이브 데모

**https://hwangsi.github.io/CRO_lecture/**

## 개요

- **데이터**: KOSIS 「암등록통계」 (표 ID `DT_117N_A00025`), 1999–2023
- **목적**: 환자 풀 규모와 질환 부담을 한눈에 보여주기 (종양학 임상시험 feasibility·모집 규모 산정 참고)
- **설계 원칙**: 데이터·차트·폰트를 모두 로컬 벤더링하여 **인터넷 없이 100% 동작**

## 주요 기능

- **KPI 카드** — 2023년 전체 발생자수, 전년 대비 증감률, 20년 CAGR, 최다 발생 암종
- **암종별 발생자수 Top 15** — 가로 막대, 성별 토글(계·남자·여자)로 색상·데이터 전환
- **연도별 발생자수 추이** — 1999–2023 라인 차트, 암종 다중 선택(최대 5개) + CAGR 주석
- **성별 발생자수 비교** — 상위 10개 암종 남/여 그룹 막대
- **조발생률 vs 연령표준화발생률(ASR)** — 상위 12개 암종 비교 막대
- **차트별 CSV 내보내기** — 현재 필터가 적용된 데이터를 그대로 다운로드 (엑셀 호환 BOM)

## 기술 스택

- 순수 정적 웹앱: `index.html` + `app.js` + `styles.css` (빌드 스텝 없음)
- [Chart.js](https://www.chartjs.org/) 4.4.3 — 로컬 벤더링(`vendor/chart.umd.min.js`)
- CSV 파싱은 외부 라이브러리 없이 직접 구현 (BOM 제거, 쉼표 분리)
- 폰트: [Inter](https://rsms.me/inter/) (BMW Type Next 대체), 로컬 벤더링

## 로컬 실행

`fetch`가 `file://`에서 막히므로 로컬 서버로 여세요.

```bash
python -m http.server 8000
# 브라우저에서 http://localhost:8000 열기
```

## 디자인

BMW M 디자인 시스템(`DESIGN-bmw-m.md`)을 따릅니다.

- 순수 블랙 캔버스(#000) + 흰색 대문자 디스플레이 타이포
- M 트라이컬러 스트라이프(파랑 → 진파랑 → 빨강)를 브랜드 액센트로만 사용
- 0px 각진 모서리, 그림자 없음, Bold(700)/Light(300) 대비
- 차트 색상: 계=티타늄 실버, 남자=BMW 블루, 여자=M 레드

## 파일 구조

```
CRO_lecture/
├─ index.html                  # 마크업
├─ app.js                      # 데이터 로드 → 파싱 → state → 렌더
├─ styles.css                  # BMW M 스타일
├─ data/                       # 대시보드가 읽는 CSV
│  ├─ cancer_incidence_2023.csv
│  └─ cancer_incidence_trend.csv
├─ vendor/                     # 오프라인 벤더링 (Chart.js, Inter 폰트)
├─ CLAUDE_CODE_SPEC.md         # 개발 스펙 문서
└─ DESIGN-bmw-m.md             # 디자인 시스템 정의
```

## 데이터 출처

> 출처: 국가통계포털(KOSIS), 보건복지부 「암등록통계」 (DT_117N_A00025)
> https://kosis.kr/statHtml/statHtml.do?orgId=117&tblId=DT_117N_A00025

본 대시보드는 KOSIS 공개 통계 기반 데모입니다. 통계 해석은 참고용이며 공식 입장이 아닙니다.

## 라이선스

이 프로젝트의 코드는 [MIT License](LICENSE) 하에 배포됩니다. 원자료(암등록통계)의 권리는 KOSIS·보건복지부에 있습니다.
