/** Combine "#rrggbb" and an alpha (0–255) into the unsigned 32-bit ARGB integer libanimate expects. */
export function toArgbUint32(hex: string, alpha: number): number {
  const clean = hex.replace('#', '');
  const rgb = Number.parseInt(clean.length === 6 ? clean : '000000', 16) >>> 0;
  const a = Math.max(0, Math.min(255, alpha)) >>> 0;
  return ((a << 24) | rgb) >>> 0;
}
