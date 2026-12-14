# Project memory

## Product intent & audience

- '가능충 케이크': 케이크 꾸미기 웹사이트. 원래 Lovable에서 제작, 기존 디자인·코드 최대한 유지하는 것이 사용자의 명시적 방침.
- 핵심 흐름: 사진 업로드 → AI 누끼 제거 → 케이스 토퍼 꾸미기 → 저장/공유, 2인 실시간 협업.

## Brand personality & voice

- 설명 문구를 최소화하는 방향 선호 — 사용자가 "쓸데없는 설명글" 삭제를 명시적으로 요청. 꼭 필요한 안내(파일 형식·용량 등)만 유지.

## Visual design & UX direction

- 화면 구성: 소개+모달 첫 화면과 작업실(툴 패널 / 케이크 캔버스 / 가이드 패널)이 한 컴포넌트(`src/components/cake-studio.tsx`)에 있음.
- 케이크 비주얼은 에셋 JSON 2종(심플/휘핑 스타일), UI는 shadcn/ui + `src/styles.css` 기반.
- UX 패턴: 드래그앤드롭 업로드, 슬라이더(크기/회전), 키보드 화살표 이동, 줌/팬, 모바일 공유 시트, 초대 코드 기반 협업 UX.
- 홈 하단 안내 카드 중 1개, "이용 방법" 도움말, 업로드 패널 부가 설명, 우하단 메시지 카드와 관련 스타일(`.little-message` 등)을 제거함 — 유사한 장식용 설명 UI 추가는 지양.

## Decisions, constraints & rationale

- 스택: Vite + React (TanStack Start/Router), Supabase 백엔드, `@imgly/background-removal` (AGPL → 소스 고지 의무).
- 누끼 기능 불능의 직접 원인은 실행 엔진 `onnxruntime-web` 미설치였음 → 설치로 해결. 저사양 기기 대비 45초 타임아웃 시 원본 사진으로 자동 업로드하는 안전장치 보강 완료.
- 백엔드 세팅 완료: 마이그레이션 `0000_cake_collaboration.sql` 적용, DB 함수 `cake_enter`/`cake_state`/`cake_edit`/`cake_leave`, 스토리지 버킷 `cake-toppers` 구축. 방 생성 → 저장 → 불러오기 → 나가기 흐름 DB 수준 테스트 통과.
- 사진 읽기 방식 변경: Supabase 호스팅의 알려진 제한(다운로드 요청에 커스텀 헤더가 RLS에 전달되지 않음) 때문에 기존 "토큰 헤더로 읽기" 대신, 추측 불가능한 무작위 경로 + 공개 URL 읽기로 전환. 업로드는 여전히 방 참여 토큰 필요 (토큰 값은 메모리에 보관하지 않음).
- 업로드 제약: PNG/JPG/WEBP, 10MB 제한, 닉네임 입력 후 자동 업로드 흐름.
- 검증: 테스트 7개 + 프로덕션 빌드 통과.

## Open questions & assumptions

- 2인 동시 편집 동기화는 브라우저 미리보기에서 실제 테스트가 아직 남아 있음.
- 자동 저장의 낙관적 병합이 드래그 중 꼬이면 토퍼 유실/겹침 가능성 — 동시 편집 테스트로 확인 필요.
- AGPL 소스 고지가 roadmap에 미완료 항목으로 남아 있음.
- 공개 URL 읽기 방식으로 전환한 것에 대한 사용자 확인/승인은 아직 명시적으론 없음 (보안상 무작위 경로로 완화).