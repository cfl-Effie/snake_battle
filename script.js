const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const scoreValue = document.getElementById("scoreValue");
const levelValue = document.getElementById("levelValue");
const modeLabel = document.getElementById("modeLabel");
const comboValue = document.getElementById("comboValue");
const buffBar = document.getElementById("buffBar");
const startButton = document.getElementById("startButton");
const pauseButton = document.getElementById("pauseButton");
const resetButton = document.getElementById("resetButton");
const rulesButton = document.getElementById("rulesButton");
const modeDesc = document.getElementById("modeDesc");
const rulesModal = document.getElementById("rulesModal");
const closeRules = document.getElementById("closeRules");
const modeButtons = document.querySelectorAll(".mode-btn");

const gridCount = 20;
const baseSize = canvas.width / gridCount;
const comboWindow = 4000;

const modes = {
  classic: { label: "经典", speed: 210, walls: false, rainbow: false, desc: "边界即墙壁，撞墙或撞到自己都会结束。" },
  maze: { label: "迷宫", speed: 190, walls: true, rainbow: false, desc: "地图随机生成墙体，需要小心规划路线。" },
  rainbow: { label: "彩虹", speed: 210, walls: false, rainbow: true, desc: "蛇身随时间流转出多彩颜色，规则与经典相同。" },
  speed: { label: "极速", speed: 140, walls: false, rainbow: false, desc: "移动节奏更快，更考验反应与预判。" }
};

let currentMode = "classic";
let snake = [];
let direction = { x: 1, y: 0 };
let nextDirection = { x: 1, y: 0 };
let food = null;
let score = 0;
let level = 1;
let paused = false;
let gameOver = false;
let gameLoop = null;
let maze = [];
let rainbowIndex = 0;
let combo = 0;
let lastEat = 0;
let shield = false;
let revive = false;
let wallPassSteps = 0;

function resetGame() {
  snake = [
    { x: 9, y: 10 },
    { x: 8, y: 10 },
    { x: 7, y: 10 }
  ];
  direction = { x: 1, y: 0 };
  nextDirection = { x: 1, y: 0 };
  score = 0;
  level = 1;
  paused = false;
  gameOver = false;
  rainbowIndex = 0;
  combo = 0;
  lastEat = 0;
  shield = false;
  revive = false;
  wallPassSteps = 0;
  maze = currentMode === "maze" ? buildMaze() : [];
  placeFood();
  updateStatus();
  drawScene();
}

function updateStatus() {
  scoreValue.textContent = score;
  levelValue.textContent = level;
  modeLabel.textContent = modes[currentMode].label;
  modeDesc.textContent = modes[currentMode].desc;
  comboValue.textContent = "x" + comboMultiplier();
  let buffs = [];
  if (shield) buffs.push("护盾");
  if (wallPassSteps > 0) buffs.push("穿墙 x" + wallPassSteps);
  if (revive) buffs.push("复活");
  buffBar.textContent = buffs.length ? "增益: " + buffs.join("  ") : "";
}

function comboMultiplier() {
  if (combo >= 6) return 5;
  if (combo >= 4) return 3;
  if (combo >= 2) return 2;
  return 1;
}

function placeFood() {
  const blocked = new Set(snake.map(pos => `${pos.x},${pos.y}`));
  if (maze.length) maze.forEach(w => blocked.add(`${w.x},${w.y}`));

  const roll = Math.random();
  let type = "normal";
  if (roll > 0.94) type = "revive";
  else if (roll > 0.86) type = "wallpass";
  else if (roll > 0.78) type = "shield";

  do {
    const x = Math.floor(Math.random() * gridCount);
    const y = Math.floor(Math.random() * gridCount);
    if (!blocked.has(`${x},${y}`)) {
      food = { x, y, type, bonus: false };
      return;
    }
  } while (true);
}

function buildMaze() {
  const walls = [];
  for (let i = 0; i < 6; i++) {
    const x = Math.floor(Math.random() * (gridCount - 6)) + 3;
    const y = Math.floor(Math.random() * (gridCount - 6)) + 3;
    const horizontal = i % 2 === 0;
    for (let j = 0; j < 6; j++) {
      walls.push({ x: horizontal ? x + j : x, y: horizontal ? y : y + j });
    }
  }
  return walls;
}

function drawScene() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawBackground();
  if (maze.length) drawMaze();
  drawFood();
  drawSnake();
  if (gameOver) drawGameOver();
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, "#fff0f8");
  gradient.addColorStop(1, "#ffe4f5");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function drawMaze() {
  ctx.fillStyle = "#9d6e8b";
  maze.forEach(cell => {
    ctx.fillRect(cell.x * baseSize + 1, cell.y * baseSize + 1, baseSize - 2, baseSize - 2);
  });
}

function drawFood() {
  const cx = food.x * baseSize + baseSize / 2;
  const cy = food.y * baseSize + baseSize / 2;
  const radius = baseSize * 0.42;

  if (food.type === "shield") ctx.fillStyle = "#4f9bff";
  else if (food.type === "wallpass") ctx.fillStyle = "#3fc77a";
  else if (food.type === "revive") ctx.fillStyle = "#ffc83d";
  else ctx.fillStyle = "#ff4f97";

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(255,255,255,0.85)";
  if (food.type === "shield") {
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#fff";
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.55, 0, Math.PI * 2);
    ctx.stroke();
  } else if (food.type === "wallpass") {
    ctx.fillRect(cx - radius * 0.5, cy - radius * 0.12, radius, radius * 0.24);
    ctx.fillRect(cx - radius * 0.12, cy - radius * 0.5, radius * 0.24, radius);
  } else if (food.type === "revive") {
    ctx.fillRect(cx - radius * 0.1, cy - radius * 0.5, radius * 0.2, radius);
    ctx.fillRect(cx - radius * 0.5, cy - radius * 0.1, radius, radius * 0.2);
  } else {
    ctx.fillRect(cx + baseSize * 0.02, cy - baseSize * 0.18, baseSize * 0.08, baseSize * 0.28);
  }
}

function drawSnake() {
  snake.forEach((segment, index) => {
    const x = segment.x * baseSize;
    const y = segment.y * baseSize;
    const hue = modes[currentMode].rainbow ? (rainbowIndex + index * 12) % 360 : 330;
    ctx.fillStyle = `hsl(${hue}, 90%, ${index === 0 ? "52%" : "66%"})`;
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 3;
    ctx.fillRect(x + 4, y + 4, baseSize - 8, baseSize - 8);
    ctx.strokeRect(x + 4, y + 4, baseSize - 8, baseSize - 8);

    if (index === 0 && shield) {
      ctx.strokeStyle = "#4f9bff";
      ctx.lineWidth = 4;
      ctx.strokeRect(x, y, baseSize, baseSize);
    }
  });
}

function drawGameOver() {
  ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#cc4b92";
  ctx.font = "bold 44px 'Segoe UI'";
  ctx.textAlign = "center";
  ctx.fillText("游戏结束！", canvas.width / 2, canvas.height / 2 - 20);
  ctx.font = "22px 'Segoe UI'";
  ctx.fillText("点击重新开始或按 Start", canvas.width / 2, canvas.height / 2 + 24);
}

function advanceGame() {
  if (paused || gameOver) return;

  if (combo > 0 && Date.now() - lastEat > comboWindow) {
    combo = 0;
    updateStatus();
  }

  direction = nextDirection;
  let head = { x: snake[0].x + direction.x, y: snake[0].y + direction.y };
  const wrapping = currentMode === "maze" || wallPassSteps > 0;

  if (head.x < 0 || head.x >= gridCount || head.y < 0 || head.y >= gridCount) {
    if (wrapping) {
      head.x = (head.x + gridCount) % gridCount;
      head.y = (head.y + gridCount) % gridCount;
      if (wallPassSteps > 0) wallPassSteps--;
    } else {
      if (shield) { shield = false; updateStatus(); return; }
      endGame();
      return;
    }
  }

  if (maze.length && maze.some(cell => cell.x === head.x && cell.y === head.y)) {
    if (wallPassSteps > 0) {
      wallPassSteps--;
    } else {
      if (shield) { shield = false; updateStatus(); return; }
      endGame();
      return;
    }
  }

  if (snake.some(part => part.x === head.x && part.y === head.y)) {
    if (shield) { shield = false; updateStatus(); return; }
    endGame();
    return;
  }

  snake.unshift(head);

  if (head.x === food.x && head.y === food.y) {
    eatFood();
  } else {
    snake.pop();
  }

  if (modes[currentMode].rainbow) rainbowIndex += 3;
  if (wallPassSteps > 0) wallPassSteps--;

  updateStatus();
  drawScene();
}

function eatFood() {
  if (food.type === "normal") {
    combo++;
    lastEat = Date.now();
    score += (food.bonus ? 20 : 10) * comboMultiplier();
    if (score % 50 === 0) level += 1;
    placeFood();
  } else if (food.type === "shield") {
    shield = true;
    placeFood();
  } else if (food.type === "wallpass") {
    wallPassSteps = 18;
    placeFood();
  } else if (food.type === "revive") {
    revive = true;
    placeFood();
  }
}

function dropTail() {
  if (paused || gameOver || snake.length <= 3) return;
  const tail = snake.pop();
  food = { x: tail.x, y: tail.y, type: "normal", bonus: true };
  updateStatus();
  drawScene();
}

function respawn() {
  snake = [
    { x: 9, y: 10 },
    { x: 8, y: 10 },
    { x: 7, y: 10 }
  ];
  direction = { x: 1, y: 0 };
  nextDirection = { x: 1, y: 0 };
  paused = false;
  placeFood();
  updateStatus();
}

function endGame() {
  if (revive) {
    revive = false;
    respawn();
    drawScene();
    return;
  }
  gameOver = true;
  clearInterval(gameLoop);
  gameLoop = null;
  drawScene();
}

function startGame() {
  if (gameLoop) return;
  if (gameOver) resetGame();
  paused = false;
  const interval = modes[currentMode].speed;
  gameLoop = setInterval(advanceGame, interval);
}

function pauseGame() {
  if (!gameLoop) return;
  paused = !paused;
  if (paused) {
    clearInterval(gameLoop);
    gameLoop = null;
  } else {
    startGame();
  }
}

function changeDirection(event) {
  const key = event.key;
  const mapping = {
    ArrowUp: { x: 0, y: -1 },
    ArrowDown: { x: 0, y: 1 },
    ArrowLeft: { x: -1, y: 0 },
    ArrowRight: { x: 1, y: 0 }
  };
  if (!mapping[key]) return;
  const newDir = mapping[key];
  if (newDir.x === -direction.x && newDir.y === -direction.y) return;
  nextDirection = newDir;
}

modeButtons.forEach(button => {
  button.addEventListener("click", () => {
    modeButtons.forEach(btn => btn.classList.remove("active"));
    button.classList.add("active");
    currentMode = button.dataset.mode;
    modeLabel.textContent = modes[currentMode].label;
    resetGame();
  });
});

startButton.addEventListener("click", startGame);
pauseButton.addEventListener("click", pauseGame);
resetButton.addEventListener("click", () => {
  clearInterval(gameLoop);
  gameLoop = null;
  resetGame();
});
rulesButton.addEventListener("click", () => { rulesModal.hidden = false; });
closeRules.addEventListener("click", () => { rulesModal.hidden = true; });
rulesModal.addEventListener("click", event => {
  if (event.target === rulesModal) rulesModal.hidden = true;
});

document.addEventListener("keydown", event => {
  if (event.key === "p" || event.key === "P") {
    pauseGame();
    return;
  }
  if (event.key === "c" || event.key === "C") {
    dropTail();
    return;
  }
  changeDirection(event);
  if (event.key === "Enter") {
    startGame();
  }
});

resetGame();
