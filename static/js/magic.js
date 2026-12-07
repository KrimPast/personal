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

  // HTTPS pages cannot open a plain TCP/WebSocket connection to a game server.
  // ClassiCube provides a public WSS proxy that forwards the socket to the
  // target IP. The bundled Emscripten client accepts "proxy-ip/target-ip"
  // as its server-address argument and uses the remainder as the URL path.
  const CLASSICUBE_HTTPS_PROXY = "34.223.5.250";
  const CLASSICUBE_HTTPS_PROXY_PORT = "443";
  const getClientConnection = (serverHost, serverPort) => {
    if (window.location.protocol === "https:") {
      // The target address and target port go in the proxy URL path; the
      // WebSocket itself connects to the proxy's standard HTTPS port (443).
      return {
        address: `${CLASSICUBE_HTTPS_PROXY}/${serverHost}:${serverPort}`,
        port: CLASSICUBE_HTTPS_PROXY_PORT,
      };
    }
    return { address: serverHost, port: String(serverPort) };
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
    const clientConnection = getClientConnection(host, port);
    const websocketEndpoint = window.location.protocol === "https:"
      ? `wss://${CLASSICUBE_HTTPS_PROXY}:${CLASSICUBE_HTTPS_PROXY_PORT}/${host}:${port}/`
      : `ws://${host}:${port}/`;

    setStatus(mppass
      ? `Запуск ClassiCube: ${username} → ${host}:${port}…`
      : `Запуск ${username} → ${host}:${port} без mppass. Сервер должен разрешать вход без проверки аккаунта.`);
    addLog("network", `WebSocket endpoint: ${websocketEndpoint}`);
    if (window.location.protocol === "https:") {
      addLog("network", `Маршрут: официальный прокси ClassiCube → ${host}:${port}`);
    }

    // This follows ClassiCube's documented Emscripten Module setup.
    // On HTTPS, the third argument is proxy-ip/target-ip:target-port and the
    // fourth argument is 443. The proxy forwards plain TCP to that destination.
    // Never log or send mppass to the Flask application.
    window.Module = {
      preRun: [resizeCanvas],
      postRun: [],
      arguments: [username, mppass, clientConnection.address, clientConnection.port],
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
