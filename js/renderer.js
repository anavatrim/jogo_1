import { COLS, ROWS } from "./levels.js";

const icons = {
  broom: "🧹",
  shoe: "👟",
  plant: "🌻",
  pot: "🪣",
  watering: "🪴",
  flower: "🌸",
  bucket: "🪣",
};

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.ctx.imageSmoothingEnabled = true;
    this.playerImage = new Image();
    this.playerImage.addEventListener("error", () => {
      console.error("Não foi possível carregar personagemPrincipal.png.");
    });
    this.playerImage.src = new URL("../personagemPrincipal.png", import.meta.url).href;
  }

  draw(engine) {
    const context = this.ctx;
    const width = this.canvas.width;
    const height = this.canvas.height;
    const cellWidth = width / COLS;
    const cellHeight = height / ROWS;
    const size = Math.min(cellWidth, cellHeight);

    context.clearRect(0, 0, width, height);
    context.fillStyle = "#dcebd3";
    context.fillRect(0, 0, width, height);

    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const pixelX = x * cellWidth;
        const pixelY = y * cellHeight;

        if (engine.level.grid[y][x] === 1) {
          context.fillStyle = (x + y) % 2 ? "#9dbb8d" : "#a8c597";
          context.fillRect(pixelX, pixelY, cellWidth + 0.5, cellHeight + 0.5);
          context.fillStyle = "#b9cda9";
          context.beginPath();
          context.arc(pixelX + cellWidth * 0.25, pixelY + cellHeight * 0.25, size * 0.055, 0, Math.PI * 2);
          context.fill();
        } else {
          context.fillStyle = "#f5e9ce";
          context.fillRect(pixelX + cellWidth * 0.04, pixelY + cellHeight * 0.04, cellWidth * 0.92, cellHeight * 0.92);
          context.fillStyle = "#efe1c2";
          context.fillRect(pixelX + cellWidth * 0.12, pixelY + cellHeight * 0.12, cellWidth * 0.76, cellHeight * 0.76);
        }
      }
    }

    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (engine.level.grid[y][x] === 1 && (x * 7 + y * 11) % 19 === 0) {
          context.font = `${size * 0.48}px serif`;
          context.fillText("🌼", x * cellWidth + cellWidth * 0.28, y * cellHeight + cellHeight * 0.68);
        }
      }
    }

    context.fillStyle = "#74a77b55";
    context.beginPath();
    context.arc(engine.checkpoint.x * cellWidth, engine.checkpoint.y * cellHeight, size * 0.22, 0, Math.PI * 2);
    context.fill();

    const goal = engine.level.goal;
    this.drawEmoji("🖌️", (goal.x + 0.5) * cellWidth, (goal.y + 0.5) * cellHeight, size * 0.76);

    for (const hazard of engine.hazards) {
      const pulse = 1 + Math.sin(engine.elapsed * 7 + hazard.phase) * 0.07;
      this.drawEmoji(
        icons[hazard.type] || "🌸",
        hazard.x * cellWidth,
        hazard.y * cellHeight,
        size * 0.7 * pulse,
      );
    }

    const player = engine.player;
    const hasError = performance.now() < engine.errorUntil;

    context.save();
    if (hasError) context.translate((Math.random() - 0.5) * 3, 0);
    this.drawPlayer(player, cellWidth, cellHeight);
    context.restore();

    context.strokeStyle = "#6f9b70";
    context.lineWidth = Math.max(2, size * 0.06);
    context.beginPath();
    context.arc(
      (engine.level.start.x + 0.5) * cellWidth,
      (engine.level.start.y + 0.5) * cellHeight,
      size * 0.42,
      0,
      Math.PI * 2,
    );
    context.stroke();
  }

  drawPlayer(player, cellWidth, cellHeight) {
    if (!this.playerImage.complete || !this.playerImage.naturalWidth) {
      this.drawEmoji("👩🏻‍🎨", player.x * cellWidth, player.y * cellHeight, Math.min(cellWidth, cellHeight) * 0.82);
      return;
    }

    const aspectRatio = this.playerImage.naturalWidth / this.playerImage.naturalHeight;
    let width = cellWidth * 0.9;
    let height = width / aspectRatio;

    if (height > cellHeight * 0.9) {
      height = cellHeight * 0.9;
      width = height * aspectRatio;
    }

    this.ctx.drawImage(
      this.playerImage,
      player.x * cellWidth - width / 2,
      player.y * cellHeight - height / 2,
      width,
      height,
    );
  }

  drawEmoji(emoji, x, y, size) {
    const context = this.ctx;

    context.save();
    context.font = `${size}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.shadowColor = "#344b3730";
    context.shadowBlur = 4;
    context.fillText(emoji, x, y);
    context.restore();
  }
}
