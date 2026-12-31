import type { RenderResolution } from './rouletteRenderer';

export type WinnerRange = { start: number; end: number };

const RESOLUTIONS: readonly string[] = ['default', 'high', 'ultra'] satisfies RenderResolution[];

export function isRenderResolution(value: unknown): value is RenderResolution {
  return typeof value === 'string' && RESOLUTIONS.includes(value);
}

export function saveResolution(value: RenderResolution) {
  options.resolution = value;
}

class Options {
  useSkills: boolean = true;
  /** 0-based, 양끝 포함. 1명 추첨은 start === end */
  winnerRange: WinnerRange = { start: 0, end: 0 };
  autoRecording: boolean = true;
  /** 렌더링 해상도. 물리 시뮬레이션과는 무관하다 */
  resolution: RenderResolution = 'high';
}

const options = new Options();
export default options;
