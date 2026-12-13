# 클래식마블

친구들과 브라우저에서 하는 보드게임. 원작(모두의 마블) 규칙을 따르되 턴 수·화폐 규모·승리 조건·카드 구성을 방 설정에서 바꿀 수 있다.

## 구조

| 경로 | 내용 |
|---|---|
| `packages/rules` | 규칙 엔진·맵 데이터·방 설정 (순수 TypeScript, 서버·클라이언트 공용) |
| `apps/client` | Vite + React 클라이언트 |
| `apps/server` | Colyseus 게임 서버 |

## 실행

```bash
npm install
npm run dev          # 클라이언트 http://localhost:5173
npm run dev:server   # 서버 ws://localhost:2567
npm test             # 규칙 테스트
npm run typecheck
```
