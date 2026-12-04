import { COLS, ROWS } from "./levels.js";

const id = (x, y) => `${Math.round(x)},${Math.round(y)}`;

export class Engine {
  constructor(level, onChange) {
    this.level = level;
    this.onChange = onChange;
    this.player = { x: level.start.x + 0.5, y: level.start.y + 0.5 };
    this.checkpoint = { ...this.player };
    this.steps = 0;
    this.won = false;
    this.paused = false;
    this.errorUntil = 0;
    this.elapsed = 0;
    this.safePath = new Set(level.path.map((point) => id(point.x, point.y)));

    this.hazards = level.obstacles.map((obstacle, index) => ({
      x: obstacle.x + 0.5,
      y: obstacle.y + 0.5,
      from: { x: obstacle.x + 0.5, y: obstacle.y + 0.5 },
      to: null,
      previous: null,
      type: obstacle.type,
      speed: 0.58 + Math.min(level.number, 200) * 0.004 + (index % 4) * 0.09,
      seed: index * 17 + level.number,
      phase: index * 0.73,
    }));

    this.hazards.forEach((hazard) => this.chooseHazardTarget(hazard));
  }

  walkable(x, y) {
    const gridX = Math.floor(x);
    const gridY = Math.floor(y);

    return (
      gridX >= 0 &&
      gridY >= 0 &&
      gridX < COLS &&
      gridY < ROWS &&
      this.level.grid[gridY][gridX] === 0
    );
  }

  chooseHazardTarget(hazard) {
    const currentX = Math.round(hazard.x - 0.5);
    const currentY = Math.round(hazard.y - 0.5);
    const options = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dy]) => ({ x: currentX + dx, y: currentY + dy }))
      .filter(
        (point) =>
          point.x > 0 &&
          point.y > 0 &&
          point.x < COLS - 1 &&
          point.y < ROWS - 1 &&
          this.level.grid[point.y][point.x] === 0 &&
          !(point.x === this.level.start.x && point.y === this.level.start.y) &&
          !(point.x === this.level.goal.x && point.y === this.level.goal.y),
      );

    let choices = options.filter(
      (point) =>
        !hazard.previous ||
        point.x !== hazard.previous.x ||
        point.y !== hazard.previous.y,
    );

    if (!choices.length) choices = options;

    if (!choices.length) {
      hazard.to = null;
      return;
    }

    const pick = choices[(Math.abs(Math.sin(hazard.seed + hazard.phase * 9)) * choices.length) | 0];

    hazard.previous = { x: currentX, y: currentY };
    hazard.from = { x: currentX + 0.5, y: currentY + 0.5 };
    hazard.to = { x: pick.x + 0.5, y: pick.y + 0.5 };
    hazard.phase += 1;
  }

  update(dt, input = {}) {
    if (this.paused || this.won) return;

    dt = Math.min(dt, 0.04);
    this.elapsed += dt;

    const speed = 3.0;
    let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);

    if (input.target) {
      const targetX = input.target.x;
      const targetY = input.target.y;
      const deltaX = targetX - this.player.x;
      const deltaY = targetY - this.player.y;
      const distance = Math.hypot(deltaX, deltaY);

      if (distance > 0.12) {
        dx = deltaX / distance;
        dy = deltaY / distance;
      } else {
        dx = 0;
        dy = 0;
      }
    }

    const magnitude = Math.hypot(dx, dy);
    if (magnitude > 0) {
      dx /= magnitude;
      dy /= magnitude;
    }

    const oldX = this.player.x;
    const oldY = this.player.y;
    const nextX = this.player.x + dx * speed * dt;
    const nextY = this.player.y + dy * speed * dt;

    if (this.walkable(nextX, this.player.y)) this.player.x = nextX;
    if (this.walkable(this.player.x, nextY)) this.player.y = nextY;

    this.steps += Math.hypot(this.player.x - oldX, this.player.y - oldY);
    this.updateHazards(dt);
    this.checkCollisions();

    const cell = { x: Math.floor(this.player.x), y: Math.floor(this.player.y) };
    if (
      this.walkable(this.player.x, this.player.y) &&
      !this.hazards.some(
        (hazard) => Math.hypot(hazard.x - this.player.x, hazard.y - this.player.y) < 0.72,
      )
    ) {
      this.checkpoint = { x: this.player.x, y: this.player.y };
    }

    if (
      Math.hypot(
        this.player.x - (this.level.goal.x + 0.5),
        this.player.y - (this.level.goal.y + 0.5),
      ) < 0.38
    ) {
      this.won = true;
      this.onChange("win");
    }
  }

  updateHazards(dt) {
    for (const hazard of this.hazards) {
      if (!hazard.to) {
        this.chooseHazardTarget(hazard);
        continue;
      }

      const dx = hazard.to.x - hazard.x;
      const dy = hazard.to.y - hazard.y;
      const distance = Math.hypot(dx, dy);
      const step = hazard.speed * dt;

      if (distance <= step) {
        hazard.x = hazard.to.x;
        hazard.y = hazard.to.y;
        this.chooseHazardTarget(hazard);
      } else {
        hazard.x += (dx / distance) * step;
        hazard.y += (dy / distance) * step;
      }
    }
  }

  checkCollisions() {
    for (const hazard of this.hazards) {
      if (Math.hypot(hazard.x - this.player.x, hazard.y - this.player.y) < 0.48) {
        this.player = { ...this.checkpoint };
        this.errorUntil = performance.now() + 650;
        this.onChange("collision");
        return;
      }
    }
  }

  progress() {
    return Math.min(99, Math.round((this.steps / Math.max(8, this.level.path.length)) * 100));
  }

  reset() {
    this.player = { x: this.level.start.x + 0.5, y: this.level.start.y + 0.5 };
    this.checkpoint = { ...this.player };
    this.steps = 0;
    this.won = false;
    this.elapsed = 0;
    this.onChange("reset");
  }
}
