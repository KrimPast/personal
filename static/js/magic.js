(() => {
  const form = document.getElementById("connect-form");
  const connectButton = document.getElementById("connect-button");
  const status = document.getElementById("game-status");
  const gameShell = document.getElementById("game-shell");
  const canvas = document.getElementById("canvas");
  const canvasWrap = document.getElementById("canvas-wrap");
  const fullscreenButton = document.getElementById("fullscreen-button");
  const reloadButton = document.getElementById("reload-button");
  const logPanel = document.getElementById("client-diagnostics");
  const logOutput = document.getElementById("client-log");

  if (!form || !canvas) return;

  let clientStarted = false;

  // Match the official ClassiCube website's proxy-mode arguments exactly.
  // Its current integration passes the proxy hostname and target destination
  // together as argument 3, with 443 as argument 4, for example:
  //   [username, mppass, "ws.classicube.net/142.93.199.238:25599", "443"]
  // ClassiCube.js splits argument 3 at '/', then builds:
  //   wss://ws.classicube.net:443/<target-ip>:<target-port>
  // Do not substitute the proxy IP: the hostname is required for the proxy
  // endpoint/TLS host routing. Do not use Module.websocket.url; this runtime
  // does not consume that setting.
  const CLASSICUBE_HTTPS_PROXY = "ws.classicube.net";
  const CLASSICUBE_HTTPS_PROXY_PORT = "443";
  const getWebSocketEndpoint = (serverHost, serverPort) => {
    if (window.location.protocol !== "https:") return null;
    return `wss://${CLASSICUBE_HTTPS_PROXY}/${serverHost}:${serverPort}`;
  };

  const setStatus = (message) => {
    if (status && message) status.textContent = String(message);
  };

  const addLog = (kind, message) => {
    const safeMessage = String(message ?? "").slice(0, 1000);
    if (!safeMessage || !logOutput) return;
    const line = `[${kind}] ${safeMessage}`;
    logOutput.textContent = `${logOutput.textContent}\n${line}`.trim().slice(-12000);
    if (logPanel) logPanel.hidden = false;
  };

  // ClassiCube needs an actual drawing buffer, not only CSS dimensions.
  // Match the official web-client sample's preRun canvas resize step.
  const resizeCanvas = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(2, Math.floor(rect.width * dpr));
    const height = Math.max(2, Math.floor((width * 9) / 16));
    canvas.width = width - (width % 2);
    canvas.height = height - (height % 2);
  };

  const parseDirectUrl = (value) => {
    const directUrl = new URL(value);
    if (directUrl.protocol !== "mc:" || !directUrl.hostname || !directUrl.port) {
      throw new Error("Expected mc://IP:PORT/USERNAME/MPPASS");
    }

    const parts = directUrl.pathname.split("/").filter(Boolean);
    if (parts.length !== 2) {
      throw new Error("Expected mc://IP:PORT/USERNAME/MPPASS");
    }

    return {
      host: directUrl.hostname,
      port: Number(directUrl.port),
      username: decodeURIComponent(parts[0]),
      mppass: decodeURIComponent(parts[1]),
    };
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

    // Accept the signed Direct URL as an alternative to entering each field.
    if (/^mc:\/\//i.test(mppass)) {
      try {
        const direct = parseDirectUrl(mppass);
        ({ host, port, username, mppass } = direct);
        usernameInput.value = username;
        hostInput.value = host;
        portInput.value = String(port);
        mppassInput.value = mppass;
      } catch (error) {
        setStatus(`Не удалось прочитать Direct URL: ${error.message}`);
        return;
      }
    }

    if (!/^[A-Za-z0-9_]{1,16}$/.test(username)) {
      setStatus("Никнейм должен содержать 1–16 латинских букв, цифр или _.");
      return;
    }
    if (!/^[A-Za-z0-9.-]{1,253}$/.test(host) || host.startsWith(".") || host.endsWith(".")) {
      setStatus("Укажи домен или IPv4-адрес без http:// и пути.");
      return;
    }
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      setStatus("Порт должен быть числом от 1 до 65535.");
      return;
    }
    if (!window.CLASSICUBE_CLIENT_URL) {
      setStatus("Не задан URL файла ClassiCube.js. Проверь Render Build Command.");
      return;
    }

    clientStarted = true;
    connectButton.disabled = true;
    form.querySelectorAll("input").forEach((input) => { input.readOnly = true; });
    gameShell.hidden = false;

    // Let the browser lay out the newly visible canvas before initialising WebGL.
    requestAnimationFrame(() => {
      resizeCanvas();
      canvas.focus();
    });

    logOutput.textContent = "";
    if (logPanel) logPanel.hidden = true;
    const websocketEndpoint = getWebSocketEndpoint(host, port)
      || `ws://${host}:${port}/`;
    const clientAddress = window.location.protocol === "https:"
      ? `${CLASSICUBE_HTTPS_PROXY}/${host}:${port}`
      : host;
    const clientPort = window.location.protocol === "https:"
      ? CLASSICUBE_HTTPS_PROXY_PORT
      : String(port);

    setStatus(mppass
      ? `Запуск ClassiCube: ${username} → ${host}:${port}…`
      : `Запуск ${username} → ${host}:${port} без mppass. Сервер должен разрешать вход без проверки аккаунта.`);
    addLog("network", `WebSocket endpoint: ${websocketEndpoint}`);
    if (window.location.protocol === "https:") {
      addLog("network", `Маршрут: официальный прокси ClassiCube → ${host}:${port}`);
    }

    // Exact official-site argument layout: [username, mppass, address, port].
    // On HTTPS, address is "ws.classicube.net/<game-ip>:<game-port>" and the
    // separate port argument is "443". ClassiCube.js builds the WSS URL from
    // those two arguments itself. On local HTTP, retain direct host + game port.
    // Never log or send mppass to the Flask application.
    window.Module = {
      preRun: [resizeCanvas],
      postRun: [],
      arguments: [username, mppass, clientAddress, clientPort],
      print: (...args) => {
        const message = args.map((item) => String(item)).join(" ");
        console.log("[ClassiCube]", message);
        addLog("client", message);
      },
      printErr: (...args) => {
        const message = args.map((item) => String(item)).join(" ");
        console.error("[ClassiCube]", message);
        addLog("error", message);
      },
      canvas,
      setStatus: (message) => {
        if (message) {
          setStatus(message);
          addLog("status", message);
        }
      },
      totalDependencies: 0,
      monitorRunDependencies(left) {
        this.totalDependencies = Math.max(this.totalDependencies, left);
        this.setStatus(left
          ? `Подготовка клиента… (${this.totalDependencies - left}/${this.totalDependencies})`
          : "Файлы клиента загружены. Подключение к серверу…");
      },
      onRuntimeInitialized() {
        setStatus("Клиент запущен. Ожидаем ответ сервера…");
      },
      onAbort(reason) {
        addLog("abort", reason || "ClassiCube runtime aborted");
        setStatus("Клиент ClassiCube завершился с ошибкой. Открой диагностику ниже.");
      },
    };

    window.onerror = (message, source, line, column, error) => {
      const details = error && error.stack
        ? error.stack
        : `${message} (${source || "unknown"}:${line || 0}:${column || 0})`;
      addLog("browser", details);
      setStatus("Ошибка браузера при запуске клиента. Открой диагностику ниже.");
      return false;
    };

    window.addEventListener("unhandledrejection", (event) => {
      addLog("promise", event.reason && (event.reason.stack || event.reason.message) || event.reason);
    }, { once: true });

    const clientScript = document.createElement("script");
    clientScript.async = true;
    clientScript.src = window.CLASSICUBE_CLIENT_URL;
    clientScript.onload = () => {
      addLog("loader", "ClassiCube.js загружен браузером.");
    };
    clientScript.onerror = () => {
      addLog("loader", `Не удалось загрузить ${clientScript.src}`);
      setStatus("Не удалось загрузить ClassiCube.js. Проверь Render Build Command и путь static/classicube.js.");
      connectButton.disabled = false;
      clientStarted = false;
    };
    document.body.appendChild(clientScript);

    setStatus(window.location.protocol === "https:"
      ? "Клиент загружен. Подключение выполняется через официальный WebSocket-прокси ClassiCube."
      : "Клиент загружен. Подключение выполняется напрямую по WebSocket.");
  });

  fullscreenButton.addEventListener("click", async () => {
    try {
      if (!document.fullscreenElement) {
        const requestFullscreen = canvasWrap.requestFullscreen || canvasWrap.webkitRequestFullscreen;
        if (requestFullscreen) await requestFullscreen.call(canvasWrap);
      } else {
        const exitFullscreen = document.exitFullscreen || document.webkitExitFullscreen;
        if (exitFullscreen) await exitFullscreen.call(document);
      }
      resizeCanvas();
    } catch (error) {
      console.error("Fullscreen request failed:", error);
      setStatus("Браузер не разрешил полноэкранный режим.");
    }
  });

  reloadButton.addEventListener("click", () => window.location.reload());
})();
