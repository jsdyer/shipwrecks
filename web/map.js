const HOME = [-62.6, 44.8];
const LON_SCALE = .71;
const LABELS = [
  ["BAMFIELD", -125.138,48.834], ["PORT RENFREW",-124.425,48.554], ["VANCOUVER ISLAND",-124.78,48.76],
  ["TOBERMORY", -81.661, 45.249], ["GEORGIAN BAY", -81.53, 45.307],
  ["LAKE HURON", -81.78, 45.25], ["COVE ISLAND", -81.729, 45.324],
  ["NOVA SCOTIA", -63.3, 45.14], ["NEW BRUNSWICK", -66.45, 46.25],
  ["PRINCE EDWARD ISLAND", -63.12, 46.49], ["CAPE BRETON", -60.88, 46.08],
  ["HALIFAX", -63.50, 44.70], ["SABLE ISLAND", -59.90, 43.79],
  ["BAY OF FUNDY", -66.12, 44.88], ["ATLANTIC OCEAN", -62.56, 42.80]
];

function radius(count) {
  return count > 1 ? Math.min(18, 7 + Math.log2(count)) : 3.8;
}

// Neighbouring grid cells can have centres just a pixel apart. Merge only
// overlapping symbols and keep each group's position weighted by record count.
// Each pass that changes the layout reduces the number of symbols.
function separateMarkers(points) {
  while (true) {
    const placed = [];
    for (const point of points) {
      const other = placed.find(p => Math.hypot(p.x - point.x, p.y - point.y) < p.r + point.r + 3);
      if (!other) {
        placed.push(point);
        continue;
      }
      const n = other.rows.length + point.rows.length;
      const weight = point.rows.length / n;
      other.x += (point.x - other.x) * weight;
      other.y += (point.y - other.y) * weight;
      other.rows.push(...point.rows);
      other.r = radius(n);
    }
    if (placed.length === points.length) return placed;
    points = placed;
  }
}

export class WreckMap {
  constructor(canvas, onMove, onPick) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.onMove = onMove;
    this.onPick = onPick;
    this.rows = [];
    this.points = [];
    this.centre = [...HOME];
    this.zoom = 1;
    this.scale = 1;
    this.pressed = null;
    this.frame = 0;
    this.land = null;
    this.resize = this.resize.bind(this);
    if (!this.ctx) return;
    this.observer = new ResizeObserver(this.resize);
    this.observer.observe(canvas);
    this.resize();

    canvas.addEventListener("pointerdown", event => {
      if (!event.isPrimary || event.button !== 0) return;
      canvas.setPointerCapture(event.pointerId);
      this.pressed = { x: event.offsetX, y: event.offsetY, startX: event.offsetX, startY: event.offsetY };
    });
    canvas.addEventListener("pointermove", event => {
      if (!event.isPrimary) return;
      const p = this.pressed;
      if (!p) {
        const point = this.hit(event.offsetX, event.offsetY);
        canvas.title = !point ? "Drag the map to pan" : point.rows.length > 1 ? `${point.rows.length} nearby records` : point.rows[0].name;
        return;
      }
      if (!p.dragged && Math.hypot(event.offsetX - p.startX, event.offsetY - p.startY) < 4) return;
      p.dragged = true;
      this.pan(event.offsetX - p.x, event.offsetY - p.y, false);
      p.x = event.offsetX;
      p.y = event.offsetY;
    });
    canvas.addEventListener("pointerup", event => {
      const p = this.pressed;
      this.pressed = null;
      if (!event.isPrimary || !p) return;
      if (p.dragged) {
        this.onMove();
        return;
      }
      const point = this.hit(event.offsetX, event.offsetY);
      if (point) this.onPick(point.rows);
    });
    canvas.addEventListener("pointercancel", () => {
      if (this.pressed?.dragged) this.onMove();
      this.pressed = null;
    });
    canvas.addEventListener("keydown", event => {
      const deltas = { ArrowLeft: [36, 0], ArrowRight: [-36, 0], ArrowUp: [0, 36], ArrowDown: [0, -36] };
      if (event.key in deltas) {
        event.preventDefault();
        this.pan(...deltas[event.key]);
      } else if (["+", "=", "-"].includes(event.key)) {
        event.preventDefault();
        this.magnify(event.key === "-" ? 1 / 1.5 : 1.5);
      }
    });
  }

  resize() {
    const { width, height } = this.canvas.getBoundingClientRect();
    if (!width || !height) return;
    this.width = width;
    this.height = height;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.updateScale();
    this.drawSoon();
    this.onMove();
  }

  updateScale() {
    this.scale = Math.min(this.width / (11 * LON_SCALE), this.height / 5.7) * this.zoom;
  }

  landShape(polygons, lakeLand) {
    if (!this.ctx || !Array.isArray(polygons)) return;
    function outline(shapes) {
      const path = new Path2D();
      for (const polygon of shapes) {
        for (const ring of polygon) {
          ring.forEach(([lon, lat], i) => {
            if (i === 0) path.moveTo(lon, lat);
            else path.lineTo(lon, lat);
          });
          path.closePath();
        }
      }
      return path;
    }
    this.land=outline(polygons);
    this.huron=outline(lakeLand);
    this.drawSoon();
  }

  setRows(rows) {
    this.rows = rows;
    this.drawSoon();
  }

  pan(dx, dy, notify = true) {
    if (!this.ctx) return;
    this.centre[0] = Math.max(-131, Math.min(-45, this.centre[0] - dx / (this.scale * LON_SCALE)));
    this.centre[1] = Math.max(38, Math.min(56, this.centre[1] + dy / this.scale));
    this.drawSoon();
    if (notify) this.onMove();
  }

  magnify(factor) {
    if (!this.ctx) return;
    this.zoom = Math.max(.45, Math.min(180, this.zoom * factor));
    this.updateScale();
    this.drawSoon();
    this.onMove();
  }

  reset(region = "") {
    if (!this.ctx) return;
    this.centre = region === "BC" ? [-124.875,48.67] : region === "ON" ? [-81.661,45.275] : [...HOME];
    this.zoom = region === "BC" ? 11 : region === "ON" ? 45 : 1;
    this.updateScale();
    this.drawSoon();
    this.onMove();
  }

  focus(point) {
    if (!this.ctx || !point) return;
    this.centre = [...point];
    this.zoom = point[0] < -120 ? 17 : point[0] < -80 ? 85 : 3;
    this.updateScale();
    this.drawSoon();
    this.onMove();
  }

  project([longitude, latitude]) {
    return [
      this.width / 2 + (longitude - this.centre[0]) * this.scale * LON_SCALE,
      this.height / 2 - (latitude - this.centre[1]) * this.scale
    ];
  }

  visible(point) {
    if (!point || !this.width) return false;
    const [x, y] = this.project(point);
    return x >= 0 && x <= this.width && y >= 0 && y <= this.height;
  }

  hit(x, y) {
    let closest, gap = 5;
    for (const point of this.points) {
      const distance = Math.hypot(point.x - x, point.y - y) - point.r;
      if (distance <= gap) {
        closest = point;
        gap = distance;
      }
    }
    return closest;
  }

  drawSoon() {
    if (this.ctx && !this.frame) this.frame = requestAnimationFrame(() => { this.frame = 0; this.draw(); });
  }

  drawLabels(ctx) {
    // Keep place names close to their anchors without obscuring selectable clusters.
    const occupied = [];
    ctx.save();
    ctx.font = '600 11px ui-monospace, monospace';
    ctx.fillStyle = "#f1fbff";
    ctx.strokeStyle = "#06263b";
    ctx.lineJoin = "round";
    ctx.lineWidth = 3;
    for (const [label, lon, lat] of LABELS) {
      const [x, y] = this.project([lon, lat]);
      if (x < 0 || x > this.width || y < 0 || y > this.height) continue;
      const half = ctx.measureText(label).width / 2 + 4;
      for (const dy of [0, -17, 17, -32, 32]) {
        const cy = y + dy;
        if (x - half < 0 || x + half > this.width || cy < 10 || cy > this.height - 10) continue;
        if (this.points.some(p => Math.abs(p.x - x) < half + p.r && Math.abs(p.y - cy) < 10 + p.r)) continue;
        if (occupied.some(p => Math.abs(p.x - x) < half + p.half && Math.abs(p.y - cy) < 18)) continue;
        if (dy) {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, cy - Math.sign(dy) * 8);
          ctx.strokeStyle = "#d2e7ef";
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.restore();
        }
        ctx.strokeText(label, x, cy);
        ctx.fillText(label, x, cy);
        occupied.push({x, y:cy, half});
        break;
      }
    }
    ctx.restore();
  }

  draw() {
    const ctx = this.ctx;
    const { width, height, dpr, scale } = this;
    if (!width || !height) return;
    const [originX, originY] = this.project([0, 0]);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#062945";
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.transform(scale * LON_SCALE, 0, 0, -scale, originX, originY);
    if (this.land) {
      ctx.fillStyle = "#1d656d";
      ctx.fill(this.land, "evenodd");
      ctx.strokeStyle = "#93cdc2";
      ctx.lineWidth = 1 / scale;
      ctx.stroke(this.land);
      // The Atlantic land geometry includes inland water. Paint the Great Lakes inset independently.
      ctx.fillStyle = "#062945";
      ctx.fillRect(-84,43,5,4);
      ctx.fillStyle = "#1d656d";
      ctx.fill(this.huron, "evenodd");
      ctx.stroke(this.huron);
    }
    ctx.beginPath();
    const step = this.zoom < .85 ? 2 : this.zoom > 20 ? .05 : this.zoom > 4 ? .25 : 1;
    const west=this.centre[0] < -100 ? -131 : -84, east=west===-131 ? -120 : -42;
    for (let i = west; i <= east; i += step) { ctx.moveTo(i, 36); ctx.lineTo(i, 58); }
    for (let i = 36; i <= 58; i += step) { ctx.moveTo(west, i); ctx.lineTo(east, i); }
    ctx.strokeStyle = "#99d5df45";
    ctx.lineWidth = .7 / scale;
    ctx.stroke();
    ctx.restore();

    const cells = new Map();
    for (const row of this.rows) {
      if (!row.point) continue;
      const [x, y] = this.project(row.point);
      if (x < 0 || y < 0 || x > width || y > height) continue;
      const key = `${Math.floor(x / 27)}:${Math.floor(y / 27)}`;
      if (!cells.has(key)) cells.set(key, { x: 0, y: 0, rows: [] });
      const cell = cells.get(key);
      cell.x += x;
      cell.y += y;
      cell.rows.push(row);
    }

    this.points = separateMarkers([...cells.values()].map(cell => {
      const count = cell.rows.length;
      return { x: cell.x / count, y: cell.y / count, r: radius(count), rows: cell.rows };
    }));
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    this.drawLabels(ctx);
    for (const { x, y, r, rows } of this.points) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = rows.length > 1 ? "#ffce78" : "#f7fcff";
      ctx.fill();
      ctx.strokeStyle = "#041928";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (rows.length > 1) {
        ctx.fillStyle = "#061a29";
        ctx.font = '700 10px "IBM Plex Mono",monospace';
        ctx.fillText(rows.length, x, y + .3);
      }
    }
  }
}
