// 칸 윗면 그림(이름·가격·소유자 테두리)을 캔버스로 그려 텍스처로 쓴다.
// 글꼴 파일을 따로 싣지 않고 브라우저 글꼴로 한글을 그리기 위해서.
import { CanvasTexture, SRGBColorSpace } from 'three';
import type { Tile } from '@classic-marble/rules';
import { GROUP_COLORS } from './layout';

const SIZE = 256;
const FONT = `'Pretendard', 'Noto Sans KR', 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif`;

const KIND_BG: Record<string, string> = {
  start: '#ffe9a8', island: '#ffe9a8', olympic: '#ffe9a8', worldTravel: '#ffe9a8',
  tourist: '#e3f4ff', fortune: '#fff1f6', bonusGame: '#fff1f6', tax: '#ececec',
};
const KIND_LABEL: Record<string, string> = { tourist: '관광지', fortune: '포츈카드', bonusGame: '미니게임', tax: '세금' };
const CORNER_ICON: Record<string, string> = { start: '🏁', island: '🏝️', olympic: '🏅', worldTravel: '✈️' };

export interface TileLook {
  tile: Tile;
  priceText: string | null;
  ownerColor: string | null;
  olympic: number | null;
  epidemic: boolean;
}

export const lookKey = (l: TileLook) =>
  [l.tile.index, l.priceText, l.ownerColor, l.olympic, l.epidemic].join('|');

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** 길면 글자 크기를 줄여 한 줄에 맞춘다 */
function fitText(ctx: CanvasRenderingContext2D, text: string, y: number, size: number, weight: number, maxW: number) {
  let s = size;
  do {
    ctx.font = `${weight} ${s}px ${FONT}`;
    s -= 2;
  } while (ctx.measureText(text).width > maxW && s > 14);
  ctx.fillText(text, SIZE / 2, y);
}

export function makeTileTexture(l: TileLook): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  const t = l.tile;
  const corner = t.line === null;

  ctx.fillStyle = KIND_BG[t.kind] ?? '#fffdf8';
  roundRect(ctx, 0, 0, SIZE, SIZE, 22);
  ctx.fill();

  if (t.group) {
    ctx.save();
    roundRect(ctx, 0, 0, SIZE, SIZE, 22);
    ctx.clip();
    ctx.fillStyle = GROUP_COLORS[t.group] ?? '#ccc';
    ctx.fillRect(0, 0, SIZE, 50);
    ctx.restore();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#2b2b2b';

  if (corner) {
    ctx.font = `80px ${FONT}`;
    ctx.fillText(CORNER_ICON[t.kind] ?? '', SIZE / 2, 100);
    fitText(ctx, t.name, 188, 44, 800, SIZE - 30);
  } else {
    // 땅을 가지면 아래쪽에 건물이 서므로 이름을 위로 올린다
    const owned = !!l.ownerColor;
    fitText(ctx, t.name, owned ? 74 : 112, owned ? 40 : 46, 800, SIZE - 28);
    const sub = owned ? null : KIND_LABEL[t.kind] ?? null;
    ctx.fillStyle = '#2b2b2b99';
    if (sub) fitText(ctx, sub, 166, 30, 600, SIZE - 30);
    if (l.priceText && !owned) fitText(ctx, l.priceText, sub ? 206 : 172, 30, 600, SIZE - 30);
  }

  if (l.ownerColor) {
    ctx.strokeStyle = l.ownerColor;
    ctx.lineWidth = 18;
    roundRect(ctx, 9, 9, SIZE - 18, SIZE - 18, 16);
    ctx.stroke();
  }
  if (l.olympic) {
    ctx.fillStyle = '#b8860b';
    ctx.font = `900 40px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`×${l.olympic}`, SIZE - 22, 78);
  }
  if (l.epidemic) {
    ctx.font = `44px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('🦠', 20, 214);
  }

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
