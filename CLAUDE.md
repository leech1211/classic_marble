# 클래식마블 (브라우저 보드게임, Unity 아님)

기획·작업 기록은 Notion 「모두의 마블 - 유니티 아님」 페이지에 있다 (규칙, 방 설정, 기술 구성, 개발 단계, 개발 일지).

## 원칙

- 규칙은 원작 모두의 마블 그대로. 이름·로고·캐릭터·그림·음악은 직접 만든다 (원작 에셋 사용 금지).
- 숫자는 코드에 박지 않고 `packages/rules/src/config.ts`의 `GameConfig`에서 읽는다.
- 주사위·판정은 서버가 한다. 규칙 엔진은 `reduce(state, action, rng)` 형태의 순수 함수로 만든다.
- 맵은 `packages/rules/src/board.ts` 데이터로 관리한다.
- 모바일 브라우저도 지원한다.

## Git (https://github.com/leech1211/classic_marble)

- 변경점이 생기면 묻지 않고 commit + push. 브랜치는 `main` 하나.
- 메시지 형식: `[TYPE] 내용` (한국어), 본문에 바뀐 점 요약.
  - TYPE: FIX · ADD · FEAT · DEL · REMOVE · REFACTOR · CHORE · DESIGN · COMMENT · DOCS · TEST
- 바이너리(모델·이미지·오디오·폰트)는 Git LFS (`.gitattributes`).

## 리소스

- 3D 리소스는 **Sculta로 먼저** 만든다. Higgsfield는 보류 (2026-12-13 결정, 다시 쓰자고 할 때까지).
- 생성 비용이 드는 작업은 먼저 비용을 알린다.
- GLB는 meshopt 압축, 텍스처 512~1024. 처음엔 임시 도형으로 개발하고 규칙이 다 돌아간 뒤 리소스를 넣는다.

## 작업 기록

작업이 끝나면 Notion 페이지 「7. 개발 일지」에 세팅·개발 내용·검증 결과를 추가한다.
