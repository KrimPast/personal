(() => {
  const form = document.getElementById("connect-form");
  const connectButton = document.getElementById("connect-button");
  const status = document.getElementById("game-status");
  const gameShell = document.getElementById("game-shell");
  const canvas = document.getElementById("canvas");
  const canvasWrap = document.getElementById("canvas-wrap");
  const fullscreenButton = document.getElementById("fullscreen-button");
  const reloadButton = document.getElementById("reload-button");

  if (!form) return;

  let clientStarted = false;

  const setStatus = (message) => {
    status.textContent = message;
  };

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (clientStarted) return;

    const username = document.getElementById("player-name").value.trim();
    const host = document.getElementById("server-host").value.trim();
    const port = Number(document.getElementById("server-port").value);

    if (!/^[A-Za-z0-9_]{1,16}$/.test(username)) {
      setStatus("Никнейм: от 1 до 16 символов, только латиница, цифры и _.");
      return;
    }
    if (!/^[A-Za-z0-9.-]{1,253}$/.test(host) || host.startsWith(".") || host.endsWith(".")) {
      setStatus("Проверь адрес: нужен домен или IPv4 без схемы и пути.");
      return;
    }
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      setStatus("Порт должен быть числом от 1 до 65535.");
      return;
    }

    clientStarted = true;
    connectButton.disabled = true;
    form.querySelectorAll("input").forEach((input) => { input.readOnly = true; });
    gameShell.hidden = false;
    canvas.focus();
    setStatus(`Подключаем ${username} к ${host}:${port}… Если сервер не поддерживает web client, подключение не состоится.`);

    // ClassiCube's Emscripten client reads this global before the script executes.
    window.Module = {
      preRun: [],
      postRun: [],
      arguments: [username, "", host, String(port)],
      print: (...args) => console.log("[ClassiCube]", ...args),
      printErr: (...args) => console.error("[ClassiCube]", ...args),
      canvas,
      setStatus: (message) => {
        if (message) setStatus(message);
      },
      totalDependencies: 0,
      monitorRunDependencies(left) {
        this.totalDependencies = Math.max(this.totalDependencies, left);
        this.setStatus(left
          ? `Загрузка клиента… (${this.totalDependencies - left}/${this.totalDependencies})`
          : "Клиент загружен. Устанавливаем соединение…");
      },
    };

    const clientScript = document.createElement("script");
    clientScript.async = true;
    clientScript.src = window.CLASSICUBE_CLIENT_URL;
    clientScript.onerror = () => {
      setStatus("Не удалось загрузить ClassiCube. Обнови страницу или проверь наличие static/classicube.js.");
      connectButton.disabled = false;
      clientStarted = false;
    };
    document.body.appendChild(clientScript);
  });

  fullscreenButton.addEventListener("click", async () => {
    try {
      if (!document.fullscreenElement) {
        await (canvasWrap.requestFullscreen || canvasWrap.webkitRequestFullscreen).call(canvasWrap);
      } else {
        await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      }
    } catch (error) {
      console.error("Fullscreen request failed:", error);
      setStatus("Браузер не разрешил полноэкранный режим.");
    }
  });

  reloadButton.addEventListener("click", () => window.location.reload());
})();
