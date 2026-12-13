// 포츈(보너스) 카드 정의. 효과 처리는 engine.ts, 이름·설명은 여기서 화면·로그가 같이 쓴다.
import type { CardId } from './config';

export type CardKind =
  /** 들고 있다가 쓰는 카드 (한 장만 보관, 새로 뽑으면 교체) */
  | 'keep'
  /** 뽑자마자 칸 이동 */
  | 'move'
  /** 보드에서 대상 칸을 골라 쓰는 카드 */
  | 'target'
  /** 뽑자마자 돈이 오감 */
  | 'money';

export interface CardInfo {
  name: string;
  icon: string;
  kind: CardKind;
  desc: string;
}

export const CARDS: Record<CardId, CardInfo> = {
  angel: { name: '천사', icon: '👼', kind: 'keep', desc: '통행료를 한 번 내지 않습니다' },
  discount: { name: '할인 쿠폰', icon: '🎟️', kind: 'keep', desc: '통행료를 한 번 반값만 냅니다' },
  islandEscape: { name: '무인도 탈출', icon: '🚤', kind: 'keep', desc: '무인도에서 바로 나갑니다' },
  goWorldTravel: { name: '세계여행 초대', icon: '✈️', kind: 'move', desc: '세계여행 칸으로 이동합니다' },
  goOlympic: { name: '올림픽 개최', icon: '🏟️', kind: 'move', desc: '올림픽 칸으로 이동합니다' },
  goStart: { name: '출발지 이동', icon: '🏁', kind: 'move', desc: '출발 칸으로 이동해 월급을 받고, 원하는 내 도시에 건설합니다' },
  forceMove: { name: '강제 이동', icon: '🌀', kind: 'target', desc: '앞뒤 3칸 안에서 원하는 칸으로 이동합니다' },
  cityChange: { name: '도시 체인지', icon: '🔄', kind: 'target', desc: '내 도시 하나와 상대 도시 하나를 건물째 맞바꿉니다' },
  halfPriceSale: { name: '반값 매각', icon: '🏷️', kind: 'target', desc: '상대 도시 하나를 반값에 은행으로 팔게 합니다' },
  earthquake: { name: '지진', icon: '🌋', kind: 'target', desc: '상대 도시의 건물을 한 단계 부숩니다' },
  epidemic: { name: '전염병', icon: '🦠', kind: 'target', desc: '상대 땅 하나의 통행료를 몇 턴 동안 반으로 줄입니다' },
  donate: { name: '기부', icon: '💝', kind: 'money', desc: '국세청 적립금에 돈을 냅니다' },
  bonus: { name: '보너스', icon: '💰', kind: 'money', desc: '은행에서 돈을 받습니다' },
  taxRefund: { name: '국세청 환급', icon: '🧾', kind: 'money', desc: '국세청 적립금을 모두 받습니다' },
};

export const CARD_IDS = Object.keys(CARDS) as CardId[];
