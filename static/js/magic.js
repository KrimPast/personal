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

    const usernameInput = document.getElementById("player-name");
    const hostInput = document.getElementById("server-host");
    const portInput = document.getElementById("server-port");
    const mppassInput = document.getElementById("server-mppass");

    let username = usernameInput.value.trim();
    let host = hostInput.value.trim();
    let port = Number(portInput.value);
    let mppass = mppassInput.value.trim();

    // ClassiCube's server list can expose a signed direct-connect URI:
    // mc://<ip>:<port>/<username>/<mppass>. Parse it locally in the browser.
    if (/^mc:\/\//i.test(mppass)) {
      try {
        const directUrl = new URL(mppass);
        const [directUsername, directMppass] = directUrl.pathname
          .split("/")
          .filter(Boolean)
          .map((part) => decodeURIComponent(part));

        if (directUrl.protocol !== "mc:" || !directUrl.hostname || !directUrl.port || !directUsername || !directMppass) {
          throw new Error("Direct URL must look like mc://IP:PORT/USERNAME/MPPASS");
        }

        host = directUrl.hostname;
        port = Number(directUrl.port);
        username = directUsername;
        mppass = directMppass;
        usernameInput.value = username;
        hostInput.value = host;
        portInput.value = String(port);
        mppassInput.value = mppass;
      } catch (error) {
        setStatus("Не удалось прочитать Direct URL. Ожидается mc://IP:PORT/НИК/MPPASS.");
        return;
      }
    }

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
    setStatus(mppass
      ? `Подключаем ${username} к ${host}:${port}…`
      : `Подключаем ${username} к ${host}:${port} без mppass. Это сработает только на серверах без проверки аккаунта.`);

    // ClassiCube's Emscripten client reads this global before the script executes.
    window.Module = {
      preRun: [],
      postRun: [],
      // The order is username, mppass, server IP/host, server port.
      // An empty mppass only works on servers that disable name verification.
      arguments: [username, mppass, host, String(port)],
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
