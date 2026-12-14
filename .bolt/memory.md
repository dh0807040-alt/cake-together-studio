# Project memory

## Product intent & audience

- '가능충 케이크': 케이크 꾸미기 웹사이트. 원래 Lovable에서 제작, 기존 디자인·코드 최대한 유지하며 개발 이어가는 것이 사용자의 명시적 방침.
- 핵심 사용자 흐름: 사진 업로드 → AI 누끼 제거 → 케이스 토퍼 꾸미기 → 저장/공유, 2인 실시간 협업.

## Brand personality & voice

- (아직 추론 재료 없음 — 분석 위주의 초기 단계)

## Visual design & UX direction

- 화면 구성: 소개+모달 첫 화면과 작업실(툴 패널 / 케이크 캔버스 / 가이드 패널)이 한 컴포넌트(`src/components/cake-studio.tsx`)에 있음.
- 케이크 비주얼은 에셋 JSON 2종(심플/휘핑 스타일), UI는 shadcn/ui + `src/styles.css` 기반.
- UX 패턴: 드래그앤드롭 업로드, 슬라이더(크기/회전), 키보드 화살표 이동, 줌/팬, 모바일 공유 시트, 초대 코드 기반 협업 UX.
- 기존 UI 변경은 지양 (사용자 요청).

## Decisions, constraints & rationale

- 스택: Vite + React (TanStack Start/Router), Supabase 백엔드, `@imgly/background-removal` (브라우저 내 AI 누끼, AGPL → 소스 고지 의무 있음).
- 코드 수정 금지 상태로 분석만 완료. 프론트 로직은 `src/lib/cake.ts`에 집중.
- 업로드 제약: PNG/JPG/WEBP, 10MB 제한, 닉네임 입력 후 자동 업로드 흐름.
- 백엔드 API 계약(프론트가 호출하므로 유지 필요): DB 함수 `cake_enter` / `cake_state` / `cake_edit` / `cake_leave`, 스토리지 버킷 `cake-toppers`, 참여 토큰 헤더 기반 스토리지 접근(→ 커스텀 토큰 검증이 필요해 별도 서버/엣지 함수 필수).
- 마이그레이션 파일 `0000_cake_collaboration.sql`에 테이블 설계 존재하나 연결된 Supabase 프로젝트에는 미적용(테이블·함수·버킷 모두 비어 있음).
- 동의된 다음 단계: 프론트 코드 유지, 백엔드만 새로 세팅(마이그레이션 적용 → 협업 함수 4종 → 스토리지 버킷 + 사진 읽기용 서버 함수).

## Open questions & assumptions

- 백엔드가 비어 있어 실시간 협업·자동 저장·사진 저장은 실제 동작 미검증 (프론트 코드는 완성된 것으로 추정).
- 누끼 제거 시 메모리 오류 → 원본 대체 안전장치가 실제로 사진 목록까지 정상 표시하는지 미검증.
- 자동 저장의 낙관적 병합이 드래그 중 꼬이면 토퍼 유실/겹침 가능성 — 2인 동시 편집 테스트 필요.
- AGPL 소스 고지가 roadmap에 미완료 항목으로 남아 있음.
- Supabase 프로젝트가 기존 Lovable 프로젝트와 동일 인스턴스인지, 아니면 새로 연결된 것인지 확인 필요.
- 협업 참여 토큰 관련: 안전한 저장 방식 요구 사항 존재, 실제 토큰·시크릿 값은 메모리에 보관하지 않음.