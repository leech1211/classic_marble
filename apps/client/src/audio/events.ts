// 엔진 사건 → 효과음
import { scaled, type GameEvent, type GameState } from '@classic-marble/rules';
import { play } from './sfx';

/**
 * 사건 하나에 맞는 효과음. 주사위·이동은 playEvents가 연출 박자에 맞춰 직접 부른다.
 * isMine: 이 화면의 사람 플레이어인지 (내 차례 알림용)
 */
export function eventSound(e: GameEvent, after: GameState, isMine: (id: string) => boolean) {
  const big = scaled(after.config, after.config.startMoney) * 0.2;
  switch (e.type) {
    case 'turnStart':
      play(isMine(e.player) ? 'myTurn' : 'turn');
      break;
    case 'dice':
      play('dice');
      break;
    case 'teleport':
      play('whoosh');
      break;
    case 'salary':
      play('coin');
      break;
    case 'buy':
      play(e.level >= 1 ? 'build' : 'buy', e.level);
      break;
    case 'build':
      play(e.level >= 4 ? 'landmark' : 'build', e.level);
      break;
    case 'toll':
      play(e.amount >= big ? 'bigPay' : 'pay');
      break;
    case 'tax':
    case 'sell':
    case 'forcedSale':
      play('pay');
      break;
    case 'takeover':
      play('takeover');
      break;
    case 'island':
      play('island');
      break;
    case 'islandEscape':
      play('escape');
      break;
    case 'olympic':
      play('olympic');
      break;
    case 'bonusGame':
      play(e.won ? 'bonusWin' : 'bonusLose');
      break;
    case 'card':
      play('card');
      break;
    case 'cardUse':
    case 'cityChange':
      play('cardUse');
      break;
    case 'cardMoney':
      play(e.amount >= 0 ? 'coin' : 'pay');
      break;
    case 'cardFizzle':
      play('fizzle');
      break;
    case 'demolish':
      play('demolish');
      break;
    case 'epidemic':
      play('epidemic');
      break;
    case 'bankrupt':
      play('bankrupt');
      break;
    case 'gameOver':
      play('win');
      break;
    default:
      break;
  }
}
