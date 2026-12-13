// 칸을 누르면 뜨는 정보 창: 주인, 건물 단계, 지금 통행료, 인수 비용 (빈 땅이면 땅값·단계별 통행료)
import {
  canBeTakenOver,
  formatMoney,
  LEVEL_NAMES,
  olympicMultiplier,
  takeoverCost,
  tollFor,
  epidemicActive,
  type GameState,
  type Level,
} from '@classic-marble/rules';
import { colorOf } from '../players';

const KIND_TEXT: Record<string, string> = {
  start: '지나가면 월급, 도착하면 내 도시에 건설',
  island: '최대 3턴 갇힘 · 더블이나 탈출 비용으로 나감',
  olympic: '내 도시 하나의 통행료 배수를 올림',
  worldTravel: '다음 턴에 원하는 칸으로 이동',
  fortune: '포츈카드 한 장',
  bonusGame: '동전 던지기 미니게임',
  tax: '보유현금의 일부를 국세청에 냄',
};

export function TileInfo({ state: s, tile, onClose }: { state: GameState; tile: number; onClose: () => void }) {
  const t = s.board[tile]!;
  const ts = s.tiles[tile]!;
  const oi = ts.owner ? s.players.findIndex((p) => p.id === ts.owner) : -1;
  const owner = oi >= 0 ? s.players[oi]! : null;
  const buyable = t.kind === 'city' || t.kind === 'tourist';

  /** 가상의 주인·단계로 통행료 계산 (빈 땅 미리보기) */
  const tollAt = (lv: Level) => {
    const c = structuredClone(s);
    c.tiles[tile]!.owner = c.players[0]!.id;
    c.tiles[tile]!.level = lv;
    return tollFor(c, tile);
  };

  return (
    <div className="tile-info" onClick={onClose}>
      <div className="tile-info__box" onClick={(e) => e.stopPropagation()}>
        <div className="tile-info__head" style={{ background: owner ? colorOf(oi) : undefined }}>
          <b>{t.name}</b>
          <button aria-label="닫기" onClick={onClose}>✕</button>
        </div>
        {!buyable ? (
          <p className="tile-info__desc">{KIND_TEXT[t.kind] ?? ''}</p>
        ) : owner ? (
          <>
            <div className="tile-info__row"><span>주인</span><b style={{ color: colorOf(oi) }}>{owner.name}</b></div>
            <div className="tile-info__row"><span>건물</span><b>{t.kind === 'tourist' ? '관광지' : LEVEL_NAMES[ts.level]}</b></div>
            <div className="tile-info__row big"><span>통행료</span><b>{formatMoney(tollFor(s, tile))}</b></div>
            {ts.olympicCount > 0 && <div className="tile-info__tag">🏅 올림픽 ×{olympicMultiplier(s.config, ts.olympicCount)}</div>}
            {epidemicActive(s, tile) && <div className="tile-info__tag">🦠 전염병 · 통행료 반값</div>}
            <div className="tile-info__row">
              <span>인수 비용</span>
              <b>{canBeTakenOver(s, tile) ? formatMoney(takeoverCost(s, tile)) : '인수 불가'}</b>
            </div>
          </>
        ) : (
          <>
            <div className="tile-info__row"><span>땅값</span><b>{formatMoney(Math.round((t.price ?? 0) * s.config.moneyScale))}</b></div>
            {t.kind === 'tourist' ? (
              <div className="tile-info__row big"><span>통행료</span><b>{formatMoney(tollAt(0))}</b></div>
            ) : (
              <div className="tile-info__levels">
                {([0, 1, 2, 3, 4] as Level[]).map((lv) => (
                  <div key={lv}><span>{LEVEL_NAMES[lv]}</span><b>{formatMoney(tollAt(lv))}</b></div>
                ))}
              </div>
            )}
            <p className="tile-info__desc">아직 주인이 없는 땅 · 단계별 통행료</p>
          </>
        )}
      </div>
    </div>
  );
}
