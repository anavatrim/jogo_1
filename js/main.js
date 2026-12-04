import { buildLevel, COLS, ROWS } from "./levels.js";
import { Engine } from "./engine.js";
import { Renderer } from "./renderer.js";
import { loadProgress, saveProgress } from "./storage.js";

const $ = (id) => document.getElementById(id);

const shell = document.querySelector(".app-shell");
const home = $("homeScreen");
const game = $("gameScreen");
const levels = $("levelsScreen");
const modal = $("modal");
const canvas = $("gameCanvas");
const introVideo = $("introVideo");
const gameMusic = $("gameMusic");
const soundButton = $("soundBtn");

let progress = loadProgress();
let engine = null;
const renderer = new Renderer(canvas);
let current = 1;
let raf = 0;
let lastFrame = 0;

const keys = { up: false, down: false, left: false, right: false };
let pointerTarget = null;

function persist() {
  saveProgress(progress);
  $("saveStatus").textContent = "● progresso salvo";
}

function playGameMusic(restart = false) {
  if (restart) gameMusic.currentTime = 0;

  gameMusic.play().catch((error) => {
    $("saveStatus").textContent = "⚠️ Não foi possível tocar a música";
    console.error("Falha ao reproduzir a música do jogo.", error);
  });
}

function updateSoundButton() {
  const isHome = !home.classList.contains("hidden");
  const muted = isHome ? introVideo.muted : gameMusic.muted;
  const sound = isHome ? "som do vídeo" : "música";

  soundButton.textContent = muted ? "🔇" : "🔊";
  soundButton.title = muted ? `Ativar ${sound}` : `Desativar ${sound}`;
  soundButton.setAttribute("aria-label", soundButton.title);
  soundButton.setAttribute("aria-pressed", String(!muted));
}

function show(screen) {
  [home, game, levels].forEach((currentScreen) => {
    currentScreen.classList.add("hidden");
  });

  screen.classList.remove("hidden");
  shell.classList.toggle("game-active", screen === game);

  if (screen === home) {
    gameMusic.pause();
    gameMusic.currentTime = 0;
  } else {
    introVideo.muted = true;
    introVideo.pause();

    if (screen !== game) {
      gameMusic.pause();
      gameMusic.currentTime = 0;
    }
  }

  updateSoundButton();
}

function returnHome() {
  clearControls();
  cancelAnimationFrame(raf);
  raf = 0;
  show(home);

  introVideo.play().catch((error) => {
    if (error.name !== "AbortError") {
      console.error("Falha ao reproduzir o vídeo inicial.", error);
    }
  });
}

function openModal(emoji, title, body, buttons) {
  $("modalEmoji").textContent = emoji;
  $("modalTitle").textContent = title;
  $("modalBody").innerHTML = body;
  $("modalActions").replaceChildren();

  buttons.forEach((button) => {
    const element = document.createElement("button");
    element.className = `btn ${button.primary ? "primary" : "secondary"}`;
    element.textContent = button.label;

    element.onclick = () => {
      closeModal();
      button.action?.();
    };

    $("modalActions").append(element);
  });

  modal.classList.remove("hidden");
}

function closeModal() {
  modal.classList.add("hidden");
}

function clearControls() {
  Object.keys(keys).forEach((key) => {
    keys[key] = false;
  });

  pointerTarget = null;
}

function startLevel(number) {
  if (number > progress.unlocked) return;

  clearControls();

  cancelAnimationFrame(raf);
  raf = 0;
  lastFrame = 0;

  current = number;

  engine = new Engine(buildLevel(number), handleEngineEvent);

  $("levelNumber").textContent = number;

  show(game);
  resizeCanvas();

  playGameMusic(true);

  drawLoop();
}

function handleEngineEvent(event) {
  if (event === "collision") {
    clearControls();
    engine.paused = true;
    gameMusic.pause();

    openModal(
      "💫",
      "Ops! Você encostou em um objeto!",
      "Não desanime! Tente novamente desde o início desta fase.",
      [
        {
          label: "🔄 REFAZER FASE",
          primary: true,
          action: () => {
            startLevel(current);
          },
        },
      ],
    );
  }

  if (event === "win") {
    clearControls();

    progress.completed = [
      ...new Set([...progress.completed, current]),
    ];

    progress.unlocked = Math.min(
      200,
      Math.max(progress.unlocked, current + 1),
    );

    persist();

    openModal(
      "🎉",
      "Você conseguiu!",
      "Parabéns! Você conseguiu pegar o pincel!",
      [
        {
          label: current === 200 ? "JOGAR NOVAMENTE" : "PRÓXIMA FASE",
          primary: true,
          action: () => {
            startLevel(current === 200 ? 200 : current + 1);
          },
        },
        {
          label: "VOLTAR AO MENU",
          action: returnHome,
        },
      ],
    );
  }
}

function drawLoop() {
  cancelAnimationFrame(raf);
  lastFrame = 0;

  const loop = (now) => {
    if (engine && !game.classList.contains("hidden")) {
      const deltaTime = lastFrame
        ? Math.min((now - lastFrame) / 1000, 0.04)
        : 0;

      lastFrame = now;

      engine.update(deltaTime, {
        ...keys,
        target: pointerTarget,
      });

      renderer.draw(engine);

      raf = requestAnimationFrame(loop);
    }
  };

  raf = requestAnimationFrame(loop);
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();

  if (!rect.width || !rect.height) return;

  const ratio = window.devicePixelRatio || 1;
  const width = Math.round(rect.width * ratio);
  const height = Math.round(rect.height * ratio);

  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;

    renderer.ctx.imageSmoothingEnabled = true;

    if (engine) renderer.draw(engine);
  }
}

function canvasTarget(event) {
  const rect = canvas.getBoundingClientRect();

  return {
    x: ((event.clientX - rect.left) / rect.width) * COLS,
    y: ((event.clientY - rect.top) / rect.height) * ROWS,
  };
}

function togglePause() {
  if (!engine || !game.classList.contains("hidden") === false) return;

  engine.paused = !engine.paused;

  if (engine.paused) {
    clearControls();
    gameMusic.pause();

    openModal(
      "⏸️",
      "Jogo pausado",
      "Seu progresso nesta fase está seguro. Quando estiver pronto, continue de onde parou.",
      [
        {
          label: "CONTINUAR",
          primary: true,
          action: () => {
            engine.paused = false;
            playGameMusic();
          },
        },
      ],
    );
  }
}

function renderLevels() {
  const grid = $("levelGrid");

  grid.replaceChildren();

  $("unlockedCount").textContent = `${progress.unlocked} / 200 liberadas`;

  for (let number = 1; number <= 200; number++) {
    const completed = progress.completed.includes(number);
    const locked = number > progress.unlocked;

    const button = document.createElement("button");

    button.className = [
      "level-cell",
      completed ? "done" : "",
      number === progress.unlocked ? "current" : "",
      locked ? "locked" : "",
    ]
      .filter(Boolean)
      .join(" ");

    button.disabled = locked;

    button.innerHTML = `${number}${
      completed
        ? "<span>✓ concluída</span>"
        : locked
          ? "<span>🔒 bloqueada</span>"
          : ""
    }`;

    button.onclick = () => startLevel(number);

    grid.append(button);
  }
}

const keyMap = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  w: "up",
  s: "down",
  a: "left",
  d: "right",
};

window.addEventListener("resize", resizeCanvas);

if ("ResizeObserver" in window) {
  const canvasResizeObserver = new ResizeObserver(resizeCanvas);

  canvasResizeObserver.observe(game.querySelector(".game-layout"));
}

window.addEventListener("keydown", (event) => {
  const key = keyMap[event.key];

  if (key) {
    event.preventDefault();
    keys[key] = true;
  }

  if (
    event.key === "Escape" &&
    engine &&
    !game.classList.contains("hidden")
  ) {
    togglePause();
  }
});

window.addEventListener("keyup", (event) => {
  const key = keyMap[event.key];

  if (key) keys[key] = false;
});

window.addEventListener("blur", clearControls);

canvas.addEventListener("pointerdown", (event) => {
  if (!engine || engine.paused) return;

  canvas.setPointerCapture(event.pointerId);
  pointerTarget = canvasTarget(event);
});

canvas.addEventListener("pointermove", (event) => {
  if (pointerTarget) {
    pointerTarget = canvasTarget(event);
  }
});

canvas.addEventListener("pointerup", () => {
  pointerTarget = null;
});

canvas.addEventListener("pointercancel", () => {
  pointerTarget = null;
});

$("playBtn").onclick = () => {
  const firstAvailableLevel = progress.completed.length
    ? progress.unlocked
    : 1;

  startLevel(
    Math.min(progress.unlocked, Math.max(1, firstAvailableLevel))
  );
};

$("levelsBtn").onclick = () => {
  renderLevels();
  show(levels);
};

$("levelsBackBtn").onclick = returnHome;
$("menuBtn").onclick = returnHome;

$("howBtn").onclick = () => {
  openModal(
    "🧭",
    "Como jogar",
    "<b>1.</b> Use as setas ou W A S D para caminhar.<br><b>2.</b> No celular, arraste o dedo pelo labirinto para mover a personagem.<br><b>3.</b> Desvie dos objetos e alcance o pincel para vencer.",
    [{ label: "ENTENDI", primary: true }],
  );
};

introVideo.addEventListener("volumechange", updateSoundButton);
gameMusic.addEventListener("volumechange", updateSoundButton);

soundButton.onclick = () => {
  if (!home.classList.contains("hidden")) {
    introVideo.muted = !introVideo.muted;
  } else {
    gameMusic.muted = !gameMusic.muted;
  }

  updateSoundButton();
};

updateSoundButton();
show(home);
