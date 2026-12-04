export const COLS = 17;
export const ROWS = 13;

function rng(seed) {
  let state = seed >>> 0;

  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const key = (x, y) => `${x},${y}`;

export function buildLevel(number) {
  const random = rng(number * 7919 + 37);
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(1));

  if (number === 1) {
    for (let x = 1; x < COLS - 1; x++) grid[6][x] = 0;

    return finish(grid, number, { x: 1, y: 6 }, { x: 15, y: 6 }, [], [{ x: 8, y: 6 }]);
  }

  const start = { x: 1, y: 1 };
  const stack = [start];
  grid[1][1] = 0;

  while (stack.length) {
    const current = stack[stack.length - 1];
    const directions = [[0, -2], [2, 0], [0, 2], [-2, 0]].sort(() => random() - 0.5);
    let moved = false;

    for (const [dx, dy] of directions) {
      const nextX = current.x + dx;
      const nextY = current.y + dy;

      if (
        nextX > 0 &&
        nextY > 0 &&
        nextX < COLS - 1 &&
        nextY < ROWS - 1 &&
        grid[nextY][nextX] === 1
      ) {
        grid[current.y + dy / 2][current.x + dx / 2] = 0;
        grid[nextY][nextX] = 0;
        stack.push({ x: nextX, y: nextY });
        moved = true;
        break;
      }
    }

    if (!moved) stack.pop();
  }

  const goal = { x: COLS - 2, y: ROWS - 2 };
  grid[goal.y][goal.x] = 0;

  const path = findPath(grid, start, goal);
  const safe = new Set(path.map((point) => key(point.x, point.y)));

  const extraPassages = Math.min(13, Math.floor(number / 12));
  for (let index = 0; index < extraPassages; index++) {
    const x = 2 + Math.floor(random() * (COLS - 4));
    const y = 2 + Math.floor(random() * (ROWS - 4));

    if (grid[y][x] === 1 && (x % 2 === 0 || y % 2 === 0)) grid[y][x] = 0;
  }

  const types = ["flower", "shoe", "plant", "bucket", "broom", "pot", "watering"];
  const obstacles = [];
  const candidates = [];

  for (let y = 1; y < ROWS - 1; y++) {
    for (let x = 1; x < COLS - 1; x++) {
      if (
        grid[y][x] === 0 &&
        !safe.has(key(x, y)) &&
        !(x === 1 && y === 1) &&
        !(x === goal.x && y === goal.y)
      ) {
        candidates.push({ x, y });
      }
    }
  }

  const obstacleCount = Math.min(
    candidates.length,
    number <= 10
      ? Math.ceil((number - 1) * 0.35)
      : number <= 50
        ? 3 + Math.floor((number - 10) * 0.16)
        : number <= 100
          ? 10 + Math.floor((number - 50) * 0.12)
          : number <= 150
            ? 16 + Math.floor((number - 100) * 0.14)
            : 23 + Math.floor((number - 150) * 0.16),
  );

  for (let index = 0; index < obstacleCount; index++) {
    const candidateIndex = Math.floor(random() * candidates.length);
    const point = candidates.splice(candidateIndex, 1)[0];
    const availableTypes = Math.min(types.length, 2 + Math.floor(number / 25));

    obstacles.push({
      ...point,
      type: types[Math.floor(random() * availableTypes)],
      moving: number >= 101 && index % 4 === 0,
    });
  }

  if (number >= 51) {
    for (let index = 0; index < Math.floor((number - 50) / 20); index++) {
      const x = 2 + Math.floor(random() * (COLS - 4));
      const y = 2 + Math.floor(random() * (ROWS - 4));

      if (grid[y][x] === 1) grid[y][x] = 0;
    }
  }

  return finish(grid, number, start, goal, obstacles, path);
}

function findPath(grid, start, goal) {
  const queue = [start];
  const previous = new Map([[key(start.x, start.y), null]]);

  for (let index = 0; index < queue.length; index++) {
    const point = queue[index];

    if (point.x === goal.x && point.y === goal.y) break;

    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = point.x + dx;
      const y = point.y + dy;
      const pointKey = key(x, y);

      if (
        y >= 0 &&
        y < ROWS &&
        x >= 0 &&
        x < COLS &&
        grid[y][x] === 0 &&
        !previous.has(pointKey)
      ) {
        previous.set(pointKey, point);
        queue.push({ x, y });
      }
    }
  }

  const path = [];
  let point = goal;

  while (point) {
    path.push(point);
    point = previous.get(key(point.x, point.y));
  }

  return path.reverse();
}

function finish(grid, number, start, goal, obstacles, path) {
  const difficulty =
    number <= 10
      ? "Iniciante"
      : number <= 50
        ? "Explorador"
        : number <= 100
          ? "Aventureiro"
          : number <= 150
            ? "Desafiador"
            : "Expert";

  return { number, grid, start, goal, obstacles, path, difficulty };
}
