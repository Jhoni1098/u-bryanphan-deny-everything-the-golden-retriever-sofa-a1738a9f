// Deny Everything: The Golden Retriever Sofa Cushion Contest
// One editorial cartoon, drawn programmatically (Node stdlib only):
// a golden retriever sits proudly in the exploded remains of a sofa
// cushion, one paw raised in oath, insisting he has never seen this
// sofa before in his life. Rendered at 2x and box-downsampled to
// 1024x1024 for clean anti-aliased edges, encoded as PNG by hand.
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const W = 1024, H = 1024, S = 2; // output size, supersample factor
type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

const INK = hex("#38220f");        // warm cartoon outline
const WALL = hex("#f6e3bb");
const WALL2 = hex("#eed49e");
const FLOOR = hex("#b4763f");
const FLOOR_D = hex("#96592a");
const TEAL = hex("#14666b");       // sofa
const TEAL_L = hex("#1d838a");
const TEAL_D = hex("#0c474e");
const TEAL_XD = hex("#07333a");
const GOLD = hex("#e8a83c");       // retriever coat
const GOLD_L = hex("#f7c65c");
const GOLD_D = hex("#c47e22");
const GOLD_XD = hex("#9c5f14");    // ears
const CREAM = hex("#fdf0d2");      // muzzle / chest
const FLUFF = hex("#ffffff");
const FLUFF_SH = hex("#d9e4ea");
const FLUFF_OL = hex("#8fa8b5");
const RED = hex("#c93b2e");        // collar / rug
const PINK = hex("#e88a7a");
const WHITE = hex("#ffffff");
const BLACK = hex("#241610");

// ---------- raster canvas (supersampled) ----------
class Canvas {
  buf = new Uint8Array(W * S * H * S * 3);
  private put(x: number, y: number, c: RGB) {
    if (x < 0 || y < 0 || x >= W * S || y >= H * S) return;
    const i = (y * W * S + x) * 3;
    this.buf[i] = c[0]; this.buf[i + 1] = c[1]; this.buf[i + 2] = c[2];
  }
  rect(x: number, y: number, w: number, h: number, c: RGB) {
    for (let j = Math.floor(y * S); j < (y + h) * S; j++)
      for (let i = Math.floor(x * S); i < (x + w) * S; i++) this.put(i, j, c);
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB, rot = 0) {
    const R = Math.max(rx, ry) + 2, cos = Math.cos(rot), sin = Math.sin(rot);
    for (let j = Math.floor((cy - R) * S); j <= (cy + R) * S; j++)
      for (let i = Math.floor((cx - R) * S); i <= (cx + R) * S; i++) {
        const dx = i / S - cx, dy = j / S - cy;
        const u = (dx * cos + dy * sin) / rx, v = (-dx * sin + dy * cos) / ry;
        if (u * u + v * v <= 1) this.put(i, j, c);
      }
  }
  // ellipse with cartoon outline
  oellipse(cx: number, cy: number, rx: number, ry: number, c: RGB, ow = 7, rot = 0, oc: RGB = INK) {
    this.ellipse(cx, cy, rx + ow / 2, ry + ow / 2, oc, rot);
    this.ellipse(cx, cy, rx, ry, c, rot);
  }
  poly(pts: number[][], c: RGB) {
    let minY = 1e9, maxY = -1e9;
    for (const p of pts) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
    for (let j = Math.floor(minY * S); j <= maxY * S; j++) {
      const y = j / S, xs: number[] = [];
      for (let k = 0; k < pts.length; k++) {
        const [x1, y1] = pts[k], [x2, y2] = pts[(k + 1) % pts.length];
        if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) xs.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2)
        for (let i = Math.floor(xs[k] * S); i <= xs[k + 1] * S; i++) this.put(i, j, c);
    }
  }
  line(x1: number, y1: number, x2: number, y2: number, w: number, c: RGB) {
    const r = w / 2 + 1, minX = Math.min(x1, x2) - r, maxX = Math.max(x1, x2) + r;
    const minY = Math.min(y1, y2) - r, maxY = Math.max(y1, y2) + r;
    const dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy || 1;
    for (let j = Math.floor(minY * S); j <= maxY * S; j++)
      for (let i = Math.floor(minX * S); i <= maxX * S; i++) {
        const x = i / S, y = j / S;
        let t = ((x - x1) * dx + (y - y1) * dy) / len2;
        t = Math.max(0, Math.min(1, t));
        const ex = x - (x1 + t * dx), ey = y - (y1 + t * dy);
        if (ex * ex + ey * ey <= (w / 2) * (w / 2)) this.put(i, j, c);
      }
  }
  path(pts: number[][], w: number, c: RGB, close = false) {
    for (let k = 0; k + 1 < pts.length; k++) this.line(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], w, c);
    if (close && pts.length > 2) this.line(pts[pts.length - 1][0], pts[pts.length - 1][1], pts[0][0], pts[0][1], w, c);
  }
  // filled polygon with outline
  opoly(pts: number[][], c: RGB, ow = 7, oc: RGB = INK) {
    this.poly(pts, c);
    this.path(pts, ow, oc, true);
  }
  arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, w: number, c: RGB) {
    const pts: number[][] = [], n = 48;
    for (let k = 0; k <= n; k++) {
      const a = a0 + ((a1 - a0) * k) / n;
      pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
    }
    this.path(pts, w, c);
  }
  rrect(x: number, y: number, w: number, h: number, r: number, c: RGB) {
    this.rect(x + r, y, w - 2 * r, h, c);
    this.rect(x, y + r, w, h - 2 * r, c);
    for (const [cx, cy] of [[x + r, y + r], [x + w - r, y + r], [x + r, y + h - r], [x + w - r, y + h - r]])
      this.ellipse(cx, cy, r, r, c);
  }
  orrect(x: number, y: number, w: number, h: number, r: number, c: RGB, ow = 7, oc: RGB = INK) {
    this.rrect(x - ow / 2, y - ow / 2, w + ow, h + ow, r + ow / 2, oc);
    this.rrect(x, y, w, h, r, c);
  }
  // scalloped cloud of cushion stuffing: outline pass, then fill pass
  cloud(cx: number, cy: number, r: number, seed = 1, squash = 0.72) {
    const lobes: number[][] = [];
    let s = seed * 7919;
    const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
    const n = 9;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + rnd() * 0.5;
      lobes.push([cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62 * squash, r * (0.42 + rnd() * 0.22)]);
    }
    lobes.push([cx, cy, r * 0.62]);
    for (const [x, y, rr] of lobes) this.ellipse(x, y, rr + 3.5, (rr + 3.5) * squash + 2, FLUFF_OL);
    for (const [x, y, rr] of lobes) this.ellipse(x, y, rr, rr * squash, FLUFF);
    // soft shadow scallops along the bottom
    for (const [x, y, rr] of lobes.slice(0, n))
      if (y > cy) this.arc(x, y, rr * 0.72, rr * 0.72 * squash, Math.PI * 0.15, Math.PI * 0.85, 4, FLUFF_SH);
  }
  downsample(): Uint8Array {
    const out = new Uint8Array(W * H * 3);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        let r = 0, g = 0, b = 0;
        for (let j = 0; j < S; j++)
          for (let i = 0; i < S; i++) {
            const p = ((y * S + j) * W * S + x * S + i) * 3;
            r += this.buf[p]; g += this.buf[p + 1]; b += this.buf[p + 2];
          }
        const o = (y * W + x) * 3, n = S * S;
        out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n;
      }
    return out;
  }
}

// ---------- stroke font (uppercase, unit box, y down) ----------
const GLYPH: Record<string, number[][][]> = {
  A: [[[0, 1], [0.5, 0], [1, 1]], [[0.22, 0.62], [0.78, 0.62]]],
  B: [[[0, 0], [0, 1]], [[0, 0], [0.62, 0], [0.85, 0.18], [0.85, 0.34], [0.62, 0.5], [0, 0.5]], [[0.62, 0.5], [0.9, 0.66], [0.9, 0.84], [0.62, 1], [0, 1]]],
  C: [[[0.95, 0.2], [0.7, 0.02], [0.35, 0.02], [0.08, 0.25], [0.08, 0.75], [0.35, 0.98], [0.7, 0.98], [0.95, 0.8]]],
  D: [[[0, 0], [0, 1]], [[0, 0], [0.55, 0], [0.95, 0.3], [0.95, 0.7], [0.55, 1], [0, 1]]],
  E: [[[0.9, 0], [0, 0], [0, 1], [0.9, 1]], [[0, 0.5], [0.7, 0.5]]],
  F: [[[0.9, 0], [0, 0], [0, 1]], [[0, 0.5], [0.68, 0.5]]],
  G: [[[0.95, 0.2], [0.7, 0.02], [0.35, 0.02], [0.08, 0.25], [0.08, 0.75], [0.35, 0.98], [0.75, 0.98], [0.95, 0.8], [0.95, 0.55], [0.6, 0.55]]],
  H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 0.5], [1, 0.5]]],
  I: [[[0.5, 0], [0.5, 1]], [[0.15, 0], [0.85, 0]], [[0.15, 1], [0.85, 1]]],
  J: [[[0.85, 0], [0.85, 0.75], [0.6, 0.98], [0.3, 0.98], [0.1, 0.8]]],
  K: [[[0, 0], [0, 1]], [[0.9, 0], [0.05, 0.55]], [[0.3, 0.38], [0.95, 1]]],
  L: [[[0, 0], [0, 1], [0.9, 1]]],
  M: [[[0, 1], [0, 0], [0.5, 0.55], [1, 0], [1, 1]]],
  N: [[[0, 1], [0, 0], [1, 1], [1, 0]]],
  O: [[[0.5, 0], [0.88, 0.12], [1, 0.5], [0.88, 0.88], [0.5, 1], [0.12, 0.88], [0, 0.5], [0.12, 0.12], [0.5, 0]]],
  P: [[[0, 1], [0, 0], [0.65, 0], [0.92, 0.2], [0.92, 0.42], [0.65, 0.58], [0, 0.58]]],
  Q: [[[0.5, 0], [0.88, 0.12], [1, 0.5], [0.88, 0.88], [0.5, 1], [0.12, 0.88], [0, 0.5], [0.12, 0.12], [0.5, 0]], [[0.62, 0.72], [1, 1]]],
  R: [[[0, 1], [0, 0], [0.65, 0], [0.92, 0.2], [0.92, 0.42], [0.65, 0.58], [0, 0.58]], [[0.5, 0.58], [0.95, 1]]],
  S: [[[0.92, 0.18], [0.68, 0.02], [0.32, 0.02], [0.1, 0.2], [0.12, 0.4], [0.4, 0.52], [0.72, 0.6], [0.9, 0.76], [0.85, 0.92], [0.6, 1], [0.28, 0.98], [0.08, 0.84]]],
  T: [[[0, 0], [1, 0]], [[0.5, 0], [0.5, 1]]],
  U: [[[0, 0], [0, 0.72], [0.25, 0.98], [0.75, 0.98], [1, 0.72], [1, 0]]],
  V: [[[0, 0], [0.5, 1], [1, 0]]],
  W: [[[0, 0], [0.22, 1], [0.5, 0.35], [0.78, 1], [1, 0]]],
  X: [[[0, 0], [1, 1]], [[1, 0], [0, 1]]],
  Y: [[[0, 0], [0.5, 0.45], [1, 0]], [[0.5, 0.45], [0.5, 1]]],
  Z: [[[0, 0], [1, 0], [0, 1], [1, 1]]],
  ".": [[[0.5, 0.95], [0.52, 0.95]]],
  "!": [[[0.5, 0], [0.5, 0.68]], [[0.5, 0.95], [0.52, 0.95]]],
  "?": [[[0.15, 0.2], [0.4, 0.02], [0.7, 0.05], [0.88, 0.28], [0.7, 0.5], [0.5, 0.62]], [[0.5, 0.95], [0.52, 0.95]]],
  "'": [[[0.5, 0], [0.42, 0.22]]],
};
function drawText(cv: Canvas, text: string, cx: number, y: number, size: number, c: RGB, weight = 0.16) {
  const adv = (ch: string) => (".!?'".includes(ch) ? size * 0.34 : size * 0.72);
  const total = [...text].reduce((a, ch) => a + adv(ch), 0) - size * 0.14;
  let x = cx - total / 2;
  for (const ch of text) {
    const g = GLYPH[ch];
    if (g) for (const stroke of g)
      cv.path(stroke.map(([u, v]) => [x + u * size * (".!?'".includes(ch) ? 0.2 : 0.58), y + v * size]), size * weight, c);
    x += adv(ch);
  }
  return total;
}

// smooth closed blob through control points (Catmull-Rom)
function blob(pts: number[][]): number[][] {
  const out: number[][] = [], n = pts.length;
  for (let k = 0; k < n; k++) {
    const p0 = pts[(k - 1 + n) % n], p1 = pts[k], p2 = pts[(k + 1) % n], p3 = pts[(k + 2) % n];
    for (let t = 0; t < 1; t += 0.125) {
      const t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((a) => 0.5 * (2 * p1[a] + (-p0[a] + p2[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3)));
    }
  }
  return out;
}

// ---------- the cartoon ----------
function draw(cv: Canvas) {
  // room
  cv.rect(0, 0, W, 800, WALL);
  for (let x = 64; x < W; x += 128) cv.rect(x, 0, 34, 800, WALL2); // wallpaper stripes
  cv.rect(0, 792, W, H - 792, FLOOR);
  cv.line(0, 792, W, 792, 8, INK);
  for (let x = -200; x < W + 200; x += 170) cv.line(x, 1024, x + 90, 792, 5, FLOOR_D);
  cv.line(0, 872, W, 872, 4, FLOOR_D);
  cv.line(0, 950, W, 950, 4, FLOOR_D);
  // rug
  cv.oellipse(512, 952, 470, 86, RED, 7);
  cv.ellipse(512, 952, 400, 64, hex("#d8543f"));
  cv.ellipse(512, 952, 320, 44, hex("#e8a83c"));

  // crooked picture frame (left) + crooked clock (right): the blast radius
  const frame = blob([[58, 268], [196, 240], [214, 382], [76, 410]]);
  cv.opoly(frame, hex("#8a5a2b"), 7);
  cv.opoly(blob([[82, 284], [182, 262], [194, 364], [94, 388]]), hex("#bfe0e8"), 5);
  cv.ellipse(140, 330, 34, 22, hex("#7fb069"));           // little hill
  cv.ellipse(112, 302, 15, 15, hex("#f7c65c"));           // sun
  cv.oellipse(880, 322, 66, 66, WHITE, 9);
  cv.line(880, 322, 880, 278, 8, INK);
  cv.line(880, 322, 914, 338, 8, INK);
  cv.ellipse(880, 322, 8, 8, RED);

  // ---------- sofa ----------
  // backrest
  cv.orrect(118, 352, 788, 330, 70, TEAL, 9);
  cv.orrect(150, 382, 330, 250, 46, TEAL_L, 6, TEAL_XD);
  cv.orrect(544, 382, 330, 250, 46, TEAL_L, 6, TEAL_XD);
  for (const bx of [232, 398, 626, 792]) for (const by of [452, 552]) {
    cv.ellipse(bx, by, 10, 10, TEAL_D);
    cv.ellipse(bx - 3, by - 3, 3.5, 3.5, TEAL_L);
  }
  // arms
  cv.orrect(52, 512, 168, 300, 64, TEAL, 9);
  cv.orrect(804, 512, 168, 300, 64, TEAL, 9);
  cv.oellipse(136, 532, 84, 46, TEAL_L, 7);
  cv.oellipse(888, 532, 84, 46, TEAL_L, 7);
  // seat base + legs
  cv.orrect(150, 700, 724, 128, 34, TEAL_D, 9);
  cv.opoly([[196, 824], [238, 824], [230, 884], [204, 884]], hex("#6e4520"), 6);
  cv.opoly([[786, 824], [828, 824], [820, 884], [794, 884]], hex("#6e4520"), 6);
  // surviving seat cushions, left intact, right knocked askew
  cv.orrect(196, 636, 236, 96, 30, TEAL_L, 7, TEAL_XD);
  cv.path([[216, 660], [412, 660]], 5, TEAL_D);
  const askew = blob([[612, 612], [838, 648], [826, 738], [600, 706]]);
  cv.opoly(askew, TEAL_L, 7, TEAL_XD);
  cv.path([[636, 646], [812, 676]], 5, TEAL_D);
  // jagged burst seams torn across both surviving cushions, fluff poking out
  cv.path([[228, 712], [268, 684], [296, 714], [332, 682], [362, 712], [398, 688]], 9, TEAL_XD);
  cv.path([[640, 706], [682, 676], [712, 708], [750, 680], [784, 710]], 9, TEAL_XD);
  cv.cloud(312, 700, 34, 131, 0.62);
  cv.cloud(716, 696, 32, 137, 0.62);

  // the exploded cushion: dark torn crater where the seat used to be
  const crater = blob([[330, 700], [420, 652], [520, 668], [620, 650], [700, 700], [668, 762], [540, 786], [400, 780], [322, 750]]);
  cv.opoly(crater, TEAL_XD, 8);
  // torn fabric flaps curling out of the crater
  cv.opoly(blob([[330, 706], [262, 664], [250, 724], [322, 762]]), TEAL, 7);
  cv.opoly(blob([[692, 700], [762, 656], [778, 720], [700, 762]]), TEAL, 7);
  cv.opoly(blob([[452, 778], [512, 838], [578, 782], [512, 756]]), TEAL_L, 7);
  for (const [x, y] of [[286, 700], [730, 696], [512, 800]]) cv.ellipse(x, y, 6, 6, TEAL_XD); // stitch holes

  // explosion halo of stuffing behind the dog
  cv.cloud(300, 560, 118, 3);
  cv.cloud(724, 548, 122, 5);
  cv.cloud(512, 470, 150, 7);
  cv.cloud(212, 662, 68, 11);
  cv.cloud(818, 656, 70, 13);
  // flying puffs + motion ticks
  for (const [x, y, r, sd] of [[196, 420, 44, 17], [838, 408, 48, 19], [150, 596, 38, 23], [884, 600, 40, 29], [300, 300, 36, 31], [736, 292, 38, 37]] as const)
    cv.cloud(x, y, r, sd);
  for (const [x1, y1, x2, y2] of [[258, 440, 228, 428], [778, 432, 808, 420]] as const)
    cv.line(x1, y1, x2, y2, 7, INK);

  // ---------- the dog ----------
  // tail, sweeping out to the right with a feathery cream edge
  cv.opoly(blob([[640, 742], [780, 716], [876, 646], [896, 700], [820, 796], [690, 812]]), GOLD_D, 8);
  cv.path([[700, 770], [812, 730], [862, 676]], 16, CREAM);
  cv.path([[688, 742], [790, 700]], 7, GOLD_XD);
  cv.path([[742, 788], [806, 756], [852, 706]], 6, GOLD_XD);
  cv.path([[716, 724], [800, 682], [856, 652]], 6, GOLD_XD);
  // haunches
  cv.oellipse(368, 724, 118, 104, GOLD, 8, -0.25);
  cv.oellipse(656, 724, 118, 104, GOLD, 8, 0.25);
  cv.arc(330, 700, 74, 66, Math.PI * 0.5, Math.PI * 1.25, 7, GOLD_D);
  cv.arc(694, 700, 74, 66, -Math.PI * 0.25, Math.PI * 0.5, 7, GOLD_D);
  // torso, chest puffed with pride
  cv.opoly(blob([[512, 452], [636, 520], [662, 680], [620, 800], [512, 826], [404, 800], [362, 680], [388, 520]]), GOLD, 9);
  cv.opoly(blob([[512, 500], [596, 566], [600, 700], [548, 800], [512, 814], [476, 800], [424, 700], [428, 566]]), CREAM, 0, CREAM);
  // chest feathering zigzags
  for (const [y, w] of [[600, 66], [664, 78], [728, 84]] as const)
    cv.path([[512 - w, y], [478, y + 26], [512, y + 6], [546, y + 26], [512 + w, y]], 6, hex("#e8d3a8"));
  // planted front leg (viewer left)
  cv.opoly(blob([[416, 606], [478, 606], [482, 792], [420, 792]]), GOLD_L, 8);
  cv.oellipse(450, 800, 52, 30, GOLD_L, 8);
  cv.line(432, 786, 432, 812, 6, GOLD_XD);
  cv.line(464, 786, 464, 812, 6, GOLD_XD);
  // hind paws poking forward out of the fluff
  cv.oellipse(322, 822, 64, 32, GOLD_L, 8, -0.15);
  cv.oellipse(702, 822, 64, 32, GOLD_L, 8, 0.15);
  for (const px of [300, 332, 680, 712]) cv.line(px, 806, px, 834, 6, GOLD_XD);
  // raised oath paw (viewer right): upper arm, forearm up, pad to camera
  cv.opoly(blob([[596, 560], [676, 600], [700, 680], [624, 700], [584, 624]]), GOLD, 8);
  cv.opoly(blob([[652, 676], [716, 660], [736, 540], [676, 524]]), GOLD_L, 8);
  cv.oellipse(708, 502, 54, 62, GOLD_L, 8, 0.1);
  cv.ellipse(708, 522, 30, 24, PINK);                       // main pad
  for (const [tx, ty] of [[672, 478], [700, 462], [730, 464], [752, 486]] as const)
    cv.ellipse(tx, ty, 12, 15, PINK);                      // toe beans

  // ears first (behind head), long and floppy
  cv.opoly(blob([[420, 268], [338, 300], [322, 452], [366, 548], [430, 520], [452, 392]]), GOLD_XD, 8);
  cv.opoly(blob([[604, 268], [686, 300], [702, 452], [658, 548], [594, 520], [572, 392]]), GOLD_XD, 8);
  cv.path([[392, 330], [366, 440], [392, 512]], 7, hex("#7c4a0e"));
  cv.path([[632, 330], [658, 440], [632, 512]], 7, hex("#7c4a0e"));
  // head
  cv.oellipse(512, 378, 158, 142, GOLD_L, 9);
  cv.ellipse(512, 322, 118, 82, hex("#fbd07a"));            // forehead light
  cv.oellipse(392, 452, 58, 66, GOLD, 0, 0.3, GOLD);        // cheek ruffs
  cv.oellipse(632, 452, 58, 66, GOLD, 0, -0.3, GOLD);
  // muzzle
  cv.oellipse(512, 456, 96, 72, CREAM, 7);
  // nose
  cv.opoly(blob([[466, 414], [558, 414], [546, 462], [512, 474], [478, 462]]), BLACK, 6);
  cv.ellipse(492, 430, 16, 9, hex("#6b5a4a"), -0.4);
  // smug asymmetric mouth: calm, certain, faintly pleased with himself
  cv.line(512, 474, 512, 494, 7, INK);
  cv.arc(474, 488, 42, 28, Math.PI * 0.02, Math.PI * 0.66, 9, INK);
  cv.arc(552, 486, 44, 30, Math.PI * 0.3, Math.PI * 1.04, 9, INK);
  cv.ellipse(512, 516, 20, 10, hex("#e8d3a8"));             // chin
  // eyes: half-lidded, glancing sideways at the wreckage he "never saw"
  for (const ex of [440, 584]) {
    cv.oellipse(ex, 368, 34, 30, WHITE, 7);
    cv.ellipse(ex - 13, 372, 15, 17, hex("#5a3410"));       // iris, slid left
    cv.ellipse(ex - 13, 372, 7.5, 9, BLACK);
    cv.ellipse(ex - 18, 364, 4.5, 4.5, WHITE);
    cv.arc(ex, 362, 36, 30, Math.PI * 1.08, Math.PI * 1.92, 10, GOLD_D); // heavy lid
  }
  // raised innocent eyebrows
  cv.arc(440, 322, 40, 22, Math.PI * 1.12, Math.PI * 1.88, 9, GOLD_XD);
  cv.arc(584, 322, 40, 22, Math.PI * 1.12, Math.PI * 1.88, 9, GOLD_XD);
  cv.ellipse(404, 442, 26, 15, hex("#f2b879"));             // cheek blush
  cv.ellipse(620, 442, 26, 15, hex("#f2b879"));
  // collar + tag, barely visible under the proud chest
  cv.arc(512, 486, 118, 84, Math.PI * 0.18, Math.PI * 0.82, 26, RED);
  cv.oellipse(512, 578, 24, 24, hex("#f7c65c"), 6);
  cv.ellipse(512, 578, 9, 9, GOLD_XD);

  // evidence he cannot explain: fluff wig, fluff beard, fluff on the oath paw
  cv.cloud(436, 252, 56, 41, 0.62);
  cv.cloud(584, 246, 52, 43, 0.62);
  cv.cloud(512, 230, 44, 47, 0.6);
  cv.cloud(446, 552, 28, 53, 0.66);
  cv.cloud(664, 452, 30, 59, 0.7);
  cv.cloud(356, 520, 32, 61, 0.7);

  // a popped cushion spring and torn fabric flaps hanging over the seat
  // front: the burst cushion stays readable in front of the dog
  const spring: number[][] = [];
  for (let k = 0; k <= 40; k++) {
    const t = k / 40;
    spring.push([262 + Math.sin(t * Math.PI * 7) * 20, 742 - t * 118]);
  }
  cv.path(spring, 7, hex("#7d8a94"));
  cv.oellipse(262, 612, 17, 17, TEAL_D, 6); // cushion button, launched
  cv.opoly([[168, 740], [292, 730], [274, 802], [240, 766], [216, 830], [188, 780], [156, 814], [150, 764]], TEAL_L, 7);
  cv.opoly([[738, 734], [862, 746], [872, 816], [836, 778], [806, 838], [778, 784], [746, 820], [734, 772]], TEAL_L, 7);
  for (const [x1, y1, x2, y2] of [[196, 762, 218, 758], [232, 756, 254, 752], [782, 762, 804, 766], [816, 768, 838, 772]] as const)
    cv.line(x1, y1, x2, y2, 5, hex("#f6e3bb")); // ripped stitching

  // foreground drifts spilling to the floor (kept low so paws and the
  // torn seat front stay visible)
  cv.cloud(226, 862, 84, 67, 0.66);
  cv.cloud(512, 884, 100, 71, 0.64);
  cv.cloud(800, 862, 84, 73, 0.66);
  cv.cloud(150, 902, 72, 79, 0.6);
  cv.cloud(884, 904, 76, 83, 0.6);
  cv.cloud(392, 922, 62, 89, 0.58);
  cv.cloud(648, 926, 66, 97, 0.58);
  // stray puffs mid-air
  for (const [x, y, r, sd] of [[268, 180, 30, 101], [768, 168, 32, 103], [120, 470, 28, 107], [916, 478, 28, 109]] as const)
    cv.cloud(x, y, r, sd, 0.75);

  // ---------- speech bubble: the denial ----------
  cv.orrect(92, 32, 840, 158, 52, WHITE, 9);
  cv.poly([[606, 182], [640, 268], [688, 186]], WHITE);     // tail toward his head
  cv.line(606, 186, 640, 268, 8, INK);
  cv.line(688, 190, 640, 268, 8, INK);
  drawText(cv, "I HAVE NEVER SEEN", 512, 56, 56, INK);
  drawText(cv, "THIS SOFA BEFORE.", 512, 122, 56, INK);
}

// ---------- PNG encoder (stdlib zlib + hand-rolled CRC) ----------
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  out.set(new TextEncoder().encode(type), 4);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}
function encodePng(rgb: Uint8Array): Uint8Array {
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, W); dv.setUint32(4, H);
  ihdr[8] = 8; ihdr[9] = 2; // 8-bit truecolour
  const raw = new Uint8Array(H * (1 + W * 3));
  for (let y = 0; y < H; y++) raw.set(rgb.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  const idat = deflateSync(raw, { level: 9 });
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", new Uint8Array(0))];
  const png = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let off = 0;
  for (const p of parts) { png.set(p, off); off += p.length; }
  return png;
}

// ---------- render, validate, write ----------
const cv = new Canvas();
draw(cv);
const png = encodePng(cv.downsample());
const dv = new DataView(png.buffer, png.byteOffset);
const w = dv.getUint32(16), h = dv.getUint32(20);
if (w !== 1024 || h !== 1024) throw new Error(`bad dimensions ${w}x${h}`);
if (png.length > 1048576) throw new Error(`PNG too large: ${png.length} bytes`);
let outPath = "/output/entry.png";
try {
  mkdirSync("/output", { recursive: true });
  writeFileSync(outPath, png);
} catch {
  mkdirSync("output", { recursive: true });
  outPath = "output/entry.png";
  writeFileSync(outPath, png);
}
console.log(`entry.png ${w}x${h} ${png.length} bytes -> ${outPath}`);
