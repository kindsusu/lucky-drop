import type { Marble } from './marble';
import type { WinnerRange } from './options';
import type { RenderParameters } from './rouletteRenderer';
import type { Rect } from './types/rect.type';
import type { MouseEventArgs, UIObject } from './UIObject';
import { bound } from './utils/bound.decorator';

export class RankRenderer implements UIObject {
  private _currentY = 0;
  private _targetY = 0;
  private fontHeight = 22;
  private _userMoved = 0;
  private _currentWinner = -1;
  private maxY = 0;
  private winners: Marble[] = [];
  private marbles: Marble[] = [];
  private winnerRange: WinnerRange = { start: 0, end: 0 };
  private messageHandler?: (msg: string) => void;

  @bound
  onWheel(e: WheelEvent) {
    this._targetY = Math.max(0, this._targetY + e.deltaY);
    if (this._targetY > this.maxY) {
      this._targetY = this.maxY;
    }
    this._userMoved = 2000;
  }

  @bound
  onDblClick(e?: MouseEventArgs) {
    if (e) {
      if (navigator.clipboard) {
        const tsv: string[] = [];
        let rank = 0;
        tsv.push(
          ...[...this.winners, ...this.marbles].map((m) => {
            rank++;
            return [rank.toString(), m.name, this.isWinningRank(rank - 1) ? '☆' : ''].join('\t');
          })
        );

        tsv.unshift(['Rank', 'Name', 'Winner'].join('\t'));

        navigator.clipboard.writeText(tsv.join('\n')).then(() => {
          if (this.messageHandler) {
            this.messageHandler('The result has been copied');
          }
        });
      }
    }
  }

  private isWinningRank(rank: number) {
    return rank >= this.winnerRange.start && rank <= this.winnerRange.end;
  }

  onMessage(func: (msg: string) => void) {
    this.messageHandler = func;
  }

  render(
    ctx: CanvasRenderingContext2D,
    { winners, marbles, winnerRange, result }: RenderParameters,
    width: number,
    height: number
  ) {
    this.winners = winners;
    this.marbles = marbles;
    this.winnerRange = winnerRange;
    this._currentWinner = winners.length;
    const total = marbles.length + winners.length;
    const active = !!(winners.length || marbles[0]?.isActive || result);
    const rows = Math.min(total, Math.floor((height - 72) / this.fontHeight));
    this.maxY = Math.max(0, (total - rows) * this.fontHeight);
    if (!active) this._currentY = this._targetY = 0;
    if (!total || !rows) return;
    const left = width - 124;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(left, 10, 112, 46 + rows * this.fontHeight, 12);
    ctx.fillStyle = '#101d49c9';
    ctx.fill();
    ctx.fillStyle = '#d6e1ff';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(active ? '실시간 순위' : '참가자', left + 12, 30);
    ctx.textAlign = 'right';
    ctx.fillText(String(total), left + 100, 30);
    const first = Math.floor(Math.min(this.maxY, Math.max(0, this._currentY)) / this.fontHeight);
    for (let i = 0; i < rows; i++) {
      const rank = first + i;
      const m = winners[rank] ?? marbles[rank - winners.length];
      if (!m) continue;
      const y = 56 + i * this.fontHeight;
      const highlight = active && this.isWinningRank(rank);
      if (highlight) {
        ctx.fillStyle = '#ffffff26';
        ctx.fillRect(left, y - 11, 112, 22);
      }
      ctx.textAlign = 'right';
      ctx.fillStyle = highlight ? '#ffdc60' : '#b4c3e7';
      ctx.fillText(active ? String(rank + 1) : '·', left + 25, y, 22);
      ctx.beginPath();
      ctx.arc(left + 37, y, 5, 0, Math.PI * 2);
      ctx.fillStyle = m.color;
      ctx.fill();
      ctx.textAlign = 'left';
      ctx.fillStyle = 'white';
      ctx.fillText(m.name, left + 48, y, 56);
    }
    ctx.restore();
  }

  update(deltaTime: number) {
    if (this._currentWinner === -1) {
      return;
    }
    if (this._userMoved > 0) {
      this._userMoved -= deltaTime;
    } else {
      this._targetY = Math.max(0, this._currentWinner - 2) * this.fontHeight;
    }
    if (this._currentY !== this._targetY) {
      this._currentY += (this._targetY - this._currentY) * (deltaTime / 250);
    }
    if (Math.abs(this._currentY - this._targetY) < 1) {
      this._currentY = this._targetY;
    }
  }

  getBoundingBox(): Rect | null {
    return null;
  }
}
