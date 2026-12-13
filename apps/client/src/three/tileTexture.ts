// 칸 윗면 그림(이름·가격·소유자 테두리)을 캔버스로 그려 텍스처로 쓴다.
// 글꼴 파일을 따로 싣지 않고 브라우저 글꼴로 한글을 그리기 위해서.
import { CanvasTexture, SRGBColorSpace } from 'three';
import type { Tile } from '@classic-marble/rules';
import { GROUP_COLORS } from './layout';

const SIZE = 256;
const FONT = `'Pretendard', 'Noto Sans KR', 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif`;

const KIND_BG: Record<string, string> = {
  start: '#7fd06b', island: '#46b9e3', olympic: '#ffcf4a', worldTravel: '#8fb3ff',
  tourist: '#e4f4ff', fortune: '#efe9ff', bonusGame: '#ffe6f3', tax: '#dcdcdc',
};
const KIND_LABEL: Record<string, string> = { tourist: '관광지', fortune: '포츈카드', bonusGame: '미니게임', tax: '세금' };
const KIND_ICON: Record<string, string> = { fortune: '❓', bonusGame: '🎁', tax: '💰', tourist: '⭐' };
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
  const owned = !!l.ownerColor;
  const BAND = 96;

  ctx.save();
  roundRect(ctx, 0, 0, SIZE, SIZE, 22);
  ctx.clip();
  ctx.fillStyle = KIND_BG[t.kind] ?? '#fffdf8';
  ctx.fillRect(0, 0, SIZE, SIZE);
  if (t.group) {
    // 도시: 위쪽은 그룹 색 띠 + 흰 이름, 아래는 가격(땅을 사면 건물이 서는 자리)
    ctx.fillStyle = GROUP_COLORS[t.group] ?? '#ccc';
    ctx.fillRect(0, 0, SIZE, BAND);
    ctx.fillStyle = owned ? tint(l.ownerColor!, 0.82) : '#fffdf8';
    ctx.fillRect(0, BAND, SIZE, SIZE - BAND);
  } else if (!corner) {
    ctx.fillStyle = '#ffffff55';
    ctx.fillRect(0, BAND, SIZE, SIZE - BAND);
  }
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (corner) {
    ctx.font = `86px ${FONT}`;
    ctx.fillText(CORNER_ICON[t.kind] ?? '', SIZE / 2, 98);
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#0006';
    ctx.shadowBlur = 6;
    fitText(ctx, t.name, 196, 50, 900, SIZE - 30);
    ctx.shadowBlur = 0;
  } else if (t.group) {
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#0005';
    ctx.shadowBlur = 5;
    fitText(ctx, t.name, BAND / 2 + 2, 48, 900, SIZE - 24);
    ctx.shadowBlur = 0;
    if (l.priceText && !owned) {
      ctx.fillStyle = '#3a2a1f';
      fitText(ctx, l.priceText, 176, 40, 800, SIZE - 30);
    }
  } else {
    // 관광지·포츈카드·미니게임·세금: 이름 + 큰 아이콘
    ctx.fillStyle = '#3a2a1f';
    fitText(ctx, t.name, BAND / 2 + 2, 44, 900, SIZE - 24);
    if (!owned) {
      ctx.font = `72px ${FONT}`;
      ctx.fillText(KIND_ICON[t.kind] ?? '', SIZE / 2, 162);
      ctx.fillStyle = '#3a2a1f99';
      const sub = l.priceText ?? KIND_LABEL[t.kind];
      if (sub) fitText(ctx, sub, 226, 26, 700, SIZE - 30);
    }
  }

  if (owned) {
    ctx.strokeStyle = l.ownerColor!;
    ctx.lineWidth = 20;
    roundRect(ctx, 10, 10, SIZE - 20, SIZE - 20, 16);
    ctx.stroke();
  }
  if (l.olympic) {
    ctx.fillStyle = '#ffd84a';
    ctx.strokeStyle = '#7a4b00';
    ctx.lineWidth = 6;
    ctx.font = `900 44px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.strokeText(`×${l.olympic}`, SIZE - 20, BAND + 34);
    ctx.fillText(`×${l.olympic}`, SIZE - 20, BAND + 34);
  }
  if (l.epidemic) {
    ctx.font = `44px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('🦠', 20, BAND + 34);
  }

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** 색을 흰색 쪽으로 섞는다 (amount 0 = 원래 색, 1 = 흰색) */
function tint(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * amount);
  return `rgb(${mix((n >> 16) & 255)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`;
}
