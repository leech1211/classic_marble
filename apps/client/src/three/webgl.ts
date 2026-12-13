/** WebGL을 쓸 수 있는지 (안 되면 2D 보드로). three를 불러오지 않고 확인 */
export function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') ?? c.getContext('webgl'));
  } catch {
    return false;
  }
}
