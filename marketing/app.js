/* Rite standalone marketing site interactions */

const DEFAULT_APP_URL = "http://127.0.0.1:4242/";

const INSTALL_COMMANDS = {
  cli: "curl -fsSL https://blood-rite.org/install.sh | sh",
  quickstart: "rite init my-rite && cd my-rite && rite open",
  build: "git clone https://github.com/jrmd/rite && cd rite/academy_cli && blood build academy.main -o ~/.local/bin/rite",
};

const RITUAL_STEPS = {
  init: {
    status: "step 01 · init",
    title: "zsh · ~/work/blood-type",
    stage: "init workspace",
    files: "01-core-setup-workflow · .rite-workspace.json",
    toast: false,
    lines: [
      { type: "cmd", text: "rite init my-rite", delay: 220 },
      { type: "ok", text: "  RITE  workspace ready  my-rite", delay: 180 },
      { type: "dim", text: "  01 · Setup, Store & Workflow  (core · +100 XP)", delay: 170 },
      { type: "dim", text: "  wrote my-rite/.rite-workspace.json", delay: 170 },
      { type: "code", text: "  Edit     my-rite/01-core-setup-workflow/src/core_setup_workflow.blood", delay: 190 },
      { type: "code", text: "  Next     cd my-rite && rite check", delay: 170 },
      { type: "crimson", text: "  Advance  rite next", delay: 220 },
    ],
  },
  next: {
    status: "step 02 · next",
    title: "zsh · ~/work/blood-type/my-rite",
    stage: "open next ritual",
    files: "01-core-setup-workflow/src/core_setup_workflow.blood",
    toast: false,
    lines: [
      { type: "cmd", text: "rite next", delay: 220 },
      { type: "dim", text: "  RITE  01/90 · core · +100 XP · synced", delay: 180 },
      { type: "ok", text: "  Setup, Store & Workflow", delay: 170 },
      { type: "dim", text: "  Create a Blood project and pass blood test, check, and lint.", delay: 170 },
      { type: "code", text: "  Edit  01-core-setup-workflow/src/core_setup_workflow.blood", delay: 190 },
      { type: "crimson", text: "  Next  rite check  (or: rite watch)", delay: 220 },
    ],
  },
  check: {
    status: "synced",
    title: "zsh · my-rite/01-core-setup-workflow",
    stage: "verify & sync XP",
    files: "blood 0.0.25 · /api/events",
    toast: true,
    lines: [
      { type: "cmd", text: "rite check", delay: 220 },
      { type: "ok", text: "  load   214ms   parsed 1 package, 1 module", delay: 210 },
      { type: "ok", text: "  test   892ms   passed", delay: 260 },
      { type: "ok", text: "  check  7ms     0 errors", delay: 190 },
      { type: "ok", text: "  lint   64ms    0 warnings", delay: 190 },
      { type: "crimson", text: "  RITUAL COMPLETE  core-setup-workflow  (+100 XP)", delay: 240, triggerToast: true },
      { type: "dim", text: "  Progress: #-------------------  1/90", delay: 170 },
      { type: "dim", text: "  Synced live to browser", delay: 160 },
      { type: "code", text: "  Next ritual: rite next", delay: 190 },
    ],
  },
};

function resolveAppUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const override = params.get("app");
    if (!override) return DEFAULT_APP_URL;
    const parsed = new URL(override, window.location.href);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
  } catch {
    return DEFAULT_APP_URL;
  }
  return DEFAULT_APP_URL;
}

let riteLocalOnline = false;

function applyRiteOnlineState(online) {
  riteLocalOnline = online;
  document.querySelectorAll("[data-rite-online]").forEach((el) => {
    el.hidden = !online;
  });
  document.querySelectorAll("[data-rite-offline]").forEach((el) => {
    el.hidden = online;
  });
}

async function probeLocalRite() {
  const baseUrl = resolveAppUrl();
  let pingUrl = "http://127.0.0.1:4242/api/ping";
  try {
    pingUrl = new URL("/api/ping", baseUrl).href;
  } catch {
    return;
  }

  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), 1200) : null;

  try {
    const res = await fetch(pingUrl, {
      method: "GET",
      mode: "cors",
      cache: "no-store",
      signal: controller ? controller.signal : undefined,
    });
    if (res.ok) {
      const data = await res.json().catch(() => null);
      applyRiteOnlineState(Boolean(data && data.ok === true));
      return;
    }
    applyRiteOnlineState(false);
  } catch {
    applyRiteOnlineState(false);
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}

function setupLocalRiteDetection() {
  applyRiteOnlineState(false);
  probeLocalRite();

  // Re-check when returning to the tab (e.g. after running `rite open`)
  window.addEventListener("focus", () => {
    probeLocalRite();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") probeLocalRite();
  });

  // If Rite isn't running yet, track cards smoothly scroll to the install bar
  document.querySelectorAll(".track-card[data-app-link]").forEach((card) => {
    card.addEventListener("click", (event) => {
      if (riteLocalOnline) return;
      event.preventDefault();
      const installEl = document.getElementById("install-panel");
      if (installEl) {
        installEl.scrollIntoView({ behavior: "smooth", block: "center" });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  });
}

function hydrateAppLinks() {
  const baseUrl = resolveAppUrl();
  const links = document.querySelectorAll("[data-app-link]");
  links.forEach((link) => {
    const query = link.getAttribute("data-app-query");
    if (!query) {
      link.setAttribute("href", baseUrl);
      return;
    }
    try {
      const target = new URL(baseUrl);
      const extra = new URLSearchParams(query);
      extra.forEach((value, key) => {
        target.searchParams.set(key, value);
      });
      link.setAttribute("href", target.href);
    } catch {
      link.setAttribute("href", baseUrl);
    }
  });
}

function setupHeaderScroll() {
  const header = document.getElementById("site-header");
  if (!header) return;

  const sync = () => {
    header.classList.toggle("is-scrolled", window.scrollY > 18);
  };

  sync();
  window.addEventListener("scroll", sync, { passive: true });
}

function wireTablist(tabs, onSelect) {
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => onSelect(tab));
    tab.addEventListener("keydown", (event) => {
      const list = Array.from(tabs);
      const idx = list.indexOf(tab);
      if (idx === -1) return;
      let nextIdx = -1;
      if (event.key === "ArrowRight") nextIdx = (idx + 1) % list.length;
      if (event.key === "ArrowLeft") nextIdx = (idx - 1 + list.length) % list.length;
      if (nextIdx !== -1) {
        event.preventDefault();
        list[nextIdx].focus();
        onSelect(list[nextIdx]);
      }
    });
  });
}

function setupInstallTabs() {
  const tabs = document.querySelectorAll("[data-install-tab]");
  const panel = document.getElementById("install-panel");
  const textEl = document.getElementById("install-text");
  const copyBtn = document.getElementById("copy-install-btn");
  const copyLabel = document.getElementById("copy-label");
  if (!tabs.length || !panel || !textEl || !copyBtn || !copyLabel) return;

  let activeKey = "cli";
  let copyTimer = null;

  const setTab = (key) => {
    if (!Object.prototype.hasOwnProperty.call(INSTALL_COMMANDS, key)) return;
    activeKey = key;
    tabs.forEach((tab) => {
      const isSelected = tab.getAttribute("data-install-tab") === key;
      tab.classList.toggle("is-active", isSelected);
      tab.setAttribute("aria-selected", isSelected ? "true" : "false");
      if (isSelected) panel.setAttribute("aria-labelledby", tab.id);
    });
    textEl.textContent = INSTALL_COMMANDS[key];
    copyBtn.classList.remove("is-copied");
    copyLabel.textContent = "Copy";
  };

  wireTablist(tabs, (tab) => setTab(tab.getAttribute("data-install-tab")));

  copyBtn.addEventListener("click", async () => {
    const cmd = INSTALL_COMMANDS[activeKey];
    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(cmd);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      const area = document.createElement("textarea");
      area.value = cmd;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      try {
        copied = document.execCommand("copy");
      } catch {
        copied = false;
      }
      document.body.removeChild(area);
    }

    if (copyTimer) window.clearTimeout(copyTimer);
    copyBtn.classList.add("is-copied");
    copyLabel.textContent = copied ? "Copied" : "Ready";
    copyTimer = window.setTimeout(() => {
      copyBtn.classList.remove("is-copied");
      copyLabel.textContent = "Copy";
    }, 1700);
  });
}

function createTerminalLine(entry) {
  const line = document.createElement("span");
  line.className = "t-line";

  if (entry.type === "cmd") {
    const prompt = document.createElement("span");
    prompt.className = "t-prompt";
    prompt.textContent = "$ ";
    const cmd = document.createElement("span");
    cmd.className = "t-cmd";
    cmd.textContent = entry.text;
    line.append(prompt, cmd);
    return line;
  }

  const span = document.createElement("span");
  if (entry.type === "dim") span.className = "t-dim";
  if (entry.type === "ok") span.className = "t-ok";
  if (entry.type === "crimson") span.className = "t-crimson";
  if (entry.type === "code") span.className = "t-code";
  span.textContent = entry.text;
  line.appendChild(span);
  return line;
}

function setupRitualStepper() {
  const stepTabs = document.querySelectorAll("[data-ritual-step]");
  const panel = document.getElementById("terminal-panel");
  const titleEl = document.getElementById("terminal-title");
  const statusEl = document.getElementById("terminal-status");
  const body = document.getElementById("terminal-body");
  const toast = document.getElementById("sync-toast");
  const replayBtn = document.getElementById("replay-demo-btn");
  const factStage = document.getElementById("fact-stage");
  const factFiles = document.getElementById("fact-files");

  if (!stepTabs.length || !panel || !body || !toast || !statusEl || !replayBtn) return;

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let timers = [];
  let hasAutoStarted = false;

  const clearTimers = () => {
    timers.forEach((id) => window.clearTimeout(id));
    timers = [];
  };

  const setActiveStepUI = (key) => {
    const step = RITUAL_STEPS[key];
    stepTabs.forEach((tab) => {
      const selected = tab.getAttribute("data-ritual-step") === key;
      tab.classList.toggle("is-active", selected);
      tab.setAttribute("aria-selected", selected ? "true" : "false");
      if (selected) panel.setAttribute("aria-labelledby", tab.id);
    });
    if (titleEl) titleEl.textContent = step.title;
    if (factStage) factStage.textContent = step.stage;
    if (factFiles) factFiles.textContent = step.files;
  };

  const showStep = (key, instant) => {
    if (!Object.prototype.hasOwnProperty.call(RITUAL_STEPS, key)) return;
    clearTimers();
    const step = RITUAL_STEPS[key];
    setActiveStepUI(key);
    body.textContent = "";
    toast.classList.toggle("is-visible", Boolean(instant && step.toast));
    statusEl.textContent = instant ? step.status : "running";

    if (instant || prefersReduced) {
      step.lines.forEach((entry) => body.appendChild(createTerminalLine(entry)));
      statusEl.textContent = step.status;
      toast.classList.toggle("is-visible", Boolean(step.toast));
      return;
    }

    let elapsed = 80;
    step.lines.forEach((entry, index) => {
      elapsed += entry.delay;
      const id = window.setTimeout(() => {
        const prev = body.querySelector(".t-cursor");
        if (prev) prev.remove();
        const lineEl = createTerminalLine(entry);
        if (index < step.lines.length - 1) {
          const cursor = document.createElement("span");
          cursor.className = "t-cursor";
          cursor.setAttribute("aria-hidden", "true");
          lineEl.appendChild(cursor);
        }
        body.appendChild(lineEl);
        if (entry.triggerToast) {
          toast.classList.add("is-visible");
          statusEl.textContent = step.status;
        } else if (index === step.lines.length - 1) {
          statusEl.textContent = step.status;
        }
      }, elapsed);
      timers.push(id);
    });
  };

  const playFullLoop = () => {
    clearTimers();
    if (prefersReduced) {
      showStep("check", true);
      return;
    }
    const order = ["init", "next", "check"];
    let offset = 0;
    order.forEach((key) => {
      const step = RITUAL_STEPS[key];
      const startId = window.setTimeout(() => {
        setActiveStepUI(key);
        body.textContent = "";
        if (key !== "check") toast.classList.remove("is-visible");
        statusEl.textContent = "running";
      }, offset);
      timers.push(startId);

      let inner = 80;
      step.lines.forEach((entry, idx) => {
        inner += entry.delay;
        const lineId = window.setTimeout(() => {
          const prev = body.querySelector(".t-cursor");
          if (prev) prev.remove();
          const lineEl = createTerminalLine(entry);
          if (idx < step.lines.length - 1) {
            const cursor = document.createElement("span");
            cursor.className = "t-cursor";
            cursor.setAttribute("aria-hidden", "true");
            lineEl.appendChild(cursor);
          }
          body.appendChild(lineEl);
          if (entry.triggerToast) {
            toast.classList.add("is-visible");
            statusEl.textContent = step.status;
          } else if (idx === step.lines.length - 1) {
            statusEl.textContent = step.status;
          }
        }, offset + inner);
        timers.push(lineId);
      });

      offset += inner + 720;
    });
  };

  wireTablist(stepTabs, (tab) => {
    const key = tab.getAttribute("data-ritual-step");
    showStep(key, false);
  });

  replayBtn.addEventListener("click", () => {
    playFullLoop();
  });

  // Seed step 01 immediately so screen never flashes empty
  showStep("init", true);

  if (!prefersReduced && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        if (hasAutoStarted) return;
        if (entries.some((item) => item.isIntersecting)) {
          hasAutoStarted = true;
          playFullLoop();
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    observer.observe(body);
  }
}

/* ===========================
   Playground Tabs
   =========================== */
function setupPlaygroundTabs() {
  const tabs = document.querySelectorAll("[data-pg-tab]");
  const panels = document.querySelectorAll("[data-pg-panel]");
  if (!tabs.length || !panels.length) return;

  const activate = (key) => {
    tabs.forEach((tab) => {
      const selected = tab.getAttribute("data-pg-tab") === key;
      tab.classList.toggle("is-active", selected);
      tab.setAttribute("aria-selected", selected ? "true" : "false");
    });
    panels.forEach((panel) => {
      const selected = panel.getAttribute("data-pg-panel") === key;
      if (selected) {
        panel.removeAttribute("hidden");
        panel.classList.add("is-active");
      } else {
        panel.setAttribute("hidden", "");
        panel.classList.remove("is-active");
      }
    });
    if (key === "fluid") {
      window.dispatchEvent(new Event("rite:fluid-resize"));
    }
  };

  wireTablist(tabs, (tab) => activate(tab.getAttribute("data-pg-tab")));
}

/* ===========================
   Lab 1: Fluid WASM Canvas
   =========================== */
function setupFluidCanvas() {
  const canvas = document.getElementById("fluid-canvas");
  const msEl = document.getElementById("fluid-ms");
  const pauseBtn = document.getElementById("fluid-pause-btn");
  const resetBtn = document.getElementById("fluid-reset-btn");
  const modeBtns = document.querySelectorAll("[data-fluid-mode]");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const N = 512;
  const MAX_RIPPLES = 10;

  // Pre-allocated flat SoA Float32Arrays: 0 heap allocations in hot loop
  const px = new Float32Array(N);
  const py = new Float32Array(N);
  const vx = new Float32Array(N);
  const vy = new Float32Array(N);
  const sz = new Float32Array(N);
  const ripples = Array.from({ length: MAX_RIPPLES }, () => ({
    x: 0,
    y: 0,
    r: 0,
    maxR: 120,
    alpha: 0,
  }));
  let rippleHead = 0;

  let width = 560;
  let height = 290;
  let mode = "attract";
  let paused = prefersReduced;
  let emaMs = 0.16;
  let lastHud = 0;
  let lastTime = performance.now();

  const pointer = { x: 280, y: 145, active: false, down: false };

  const seed = () => {
    const cx = width * 0.5;
    const cy = height * 0.5;
    const maxR = Math.min(width, height) * 0.37;
    let rng = 0x9e3779b9;
    const next = () => {
      rng ^= rng << 13;
      rng ^= rng >>> 17;
      rng ^= rng << 5;
      return (rng >>> 0) / 4294967296;
    };
    for (let i = 0; i < N; i++) {
      const ang = next() * Math.PI * 2;
      const rad = Math.sqrt(next()) * maxR;
      px[i] = cx + Math.cos(ang) * rad;
      py[i] = cy + Math.sin(ang) * rad;
      vx[i] = (next() - 0.5) * 32;
      vy[i] = (next() - 0.5) * 32;
      sz[i] = 1.2 + next() * 2.1;
    }
  };

  const spawnRipple = (x, y, maxR) => {
    const r = ripples[rippleHead];
    r.x = x;
    r.y = y;
    r.r = 8;
    r.maxR = maxR || 125;
    r.alpha = 0.85;
    rippleHead = (rippleHead + 1) % MAX_RIPPLES;
  };

  const resize = () => {
    const frame = canvas.parentElement;
    if (!frame) return;
    const rect = frame.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  resize();
  seed();

  const drawFrame = (dt) => {
    const t0 = performance.now();
    const tx = pointer.active ? pointer.x : width * 0.5;
    const ty = pointer.active ? pointer.y : height * 0.5;

    if (!paused) {
      const strength = pointer.down ? 420 : pointer.active ? 220 : 95;
      for (let i = 0; i < N; i++) {
        const dx = tx - px[i];
        const dy = ty - py[i];
        const distSq = dx * dx + dy * dy + 64;
        const inv = 1 / Math.sqrt(distSq);

        if (mode === "attract") {
          vx[i] += dx * inv * strength * dt;
          vy[i] += dy * inv * strength * dt;
        } else if (mode === "repel") {
          const push = pointer.down ? -strength * 1.15 : pointer.active ? -strength * 0.8 : strength * 0.55;
          vx[i] += dx * inv * push * dt;
          vy[i] += dy * inv * push * dt;
        } else {
          // vortex
          vx[i] += (-dy * inv * strength * 0.95 + dx * inv * 60) * dt;
          vy[i] += (dx * inv * strength * 0.95 + dy * inv * 60) * dt;
        }

        vx[i] *= 0.985;
        vy[i] *= 0.985;
        px[i] += vx[i] * dt;
        py[i] += vy[i] * dt;

        if (px[i] < 4) {
          px[i] = 4;
          vx[i] = Math.abs(vx[i]) * 0.7;
        } else if (px[i] > width - 4) {
          px[i] = width - 4;
          vx[i] = -Math.abs(vx[i]) * 0.7;
        }

        if (py[i] < 4) {
          py[i] = 4;
          vy[i] = Math.abs(vy[i]) * 0.7;
        } else if (py[i] > height - 4) {
          py[i] = height - 4;
          vy[i] = -Math.abs(vy[i]) * 0.7;
        }
      }
    }

    ctx.fillStyle = "#080808";
    ctx.fillRect(0, 0, width, height);

    // Subtle coordinate grid
    ctx.strokeStyle = "rgba(255, 255, 255, 0.04)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = 40; gx < width; gx += 40) {
      ctx.moveTo(gx + 0.5, 0);
      ctx.lineTo(gx + 0.5, height);
    }
    for (let gy = 40; gy < height; gy += 40) {
      ctx.moveTo(0, gy + 0.5);
      ctx.lineTo(width, gy + 0.5);
    }
    ctx.stroke();

    // Soft crimson core halo
    const grad = ctx.createRadialGradient(
      tx,
      ty,
      8,
      tx,
      ty,
      Math.min(width, height) * 0.44
    );
    grad.addColorStop(0, "rgba(220, 31, 58, 0.16)");
    grad.addColorStop(0.55, "rgba(220, 31, 58, 0.04)");
    grad.addColorStop(1, "rgba(8, 8, 8, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Stippled ink droplets
    for (let i = 0; i < N; i++) {
      const speed = Math.abs(vx[i]) + Math.abs(vy[i]);
      const s = sz[i];
      if (speed > 210) {
        ctx.fillStyle = "#d1bc8c";
      } else if (speed > 105) {
        ctx.fillStyle = "#ff4057";
      } else if ((i & 3) === 0) {
        ctx.fillStyle = "rgba(220, 31, 58, 0.94)";
      } else {
        ctx.fillStyle = "rgba(182, 24, 48, 0.72)";
      }
      ctx.fillRect(px[i] - s * 0.5, py[i] - s * 0.5, s, s);
    }

    // Expanding dashed ripples
    for (let i = 0; i < MAX_RIPPLES; i++) {
      const r = ripples[i];
      if (r.alpha <= 0.02) continue;
      ctx.strokeStyle = "rgba(209, 188, 140, " + r.alpha.toFixed(3) + ")";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (!paused) {
        r.r += (r.maxR - r.r) * 0.1 + 1.8;
        r.alpha *= 0.92;
      }
    }

    // Pointer reticle
    if (pointer.active) {
      ctx.strokeStyle = pointer.down ? "#ff4057" : "rgba(209, 188, 140, 0.55)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, pointer.down ? 17 : 10, 0, Math.PI * 2);
      ctx.moveTo(pointer.x - 15, pointer.y);
      ctx.lineTo(pointer.x - 5, pointer.y);
      ctx.moveTo(pointer.x + 5, pointer.y);
      ctx.lineTo(pointer.x + 15, pointer.y);
      ctx.stroke();
    }

    const elapsed = performance.now() - t0;
    emaMs = emaMs * 0.9 + elapsed * 0.1;
    const now = performance.now();
    if (msEl && now - lastHud > 180) {
      lastHud = now;
      msEl.textContent = emaMs.toFixed(2);
    }
  };

  const localPos = (event) => {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  const splash = (x, y) => {
    spawnRipple(x, y, 130);
    for (let i = 0; i < N; i++) {
      const dx = px[i] - x;
      const dy = py[i] - y;
      const d2 = dx * dx + dy * dy + 28;
      if (d2 < 32000) {
        const inv = 1 / Math.sqrt(d2);
        const impulse = 190 * inv * 12;
        vx[i] += dx * inv * impulse;
        vy[i] += dy * inv * impulse;
      }
    }
    if (paused) drawFrame(0.016);
  };

  canvas.addEventListener("pointerenter", (event) => {
    const pos = localPos(event);
    pointer.x = pos.x;
    pointer.y = pos.y;
    pointer.active = true;
  });

  canvas.addEventListener("pointermove", (event) => {
    const pos = localPos(event);
    pointer.x = pos.x;
    pointer.y = pos.y;
    pointer.active = true;
  });

  canvas.addEventListener("pointerdown", (event) => {
    const pos = localPos(event);
    pointer.x = pos.x;
    pointer.y = pos.y;
    pointer.active = true;
    pointer.down = true;
    splash(pos.x, pos.y);
  });

  const endPointer = () => {
    pointer.down = false;
  };
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);
  canvas.addEventListener("pointerleave", () => {
    pointer.active = false;
    pointer.down = false;
  });

  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      mode = btn.getAttribute("data-fluid-mode") || "attract";
      modeBtns.forEach((other) => {
        other.classList.toggle("is-active", other === btn);
      });
    });
  });

  if (pauseBtn) {
    pauseBtn.textContent = paused ? "Resume" : "Pause";
    pauseBtn.addEventListener("click", () => {
      paused = !paused;
      pauseBtn.textContent = paused ? "Resume" : "Pause";
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      seed();
      spawnRipple(width * 0.5, height * 0.5, 110);
      if (paused) drawFrame(0.016);
    });
  }

  window.addEventListener("resize", () => {
    resize();
    if (paused) drawFrame(0.016);
  });
  window.addEventListener("rite:fluid-resize", () => {
    resize();
    if (paused) drawFrame(0.016);
  });

  drawFrame(0.016);

  const tick = (now) => {
    const dt = Math.min((now - lastTime) / 1000, 0.032);
    lastTime = now;
    if (!document.hidden) {
      drawFrame(dt);
    }
    window.requestAnimationFrame(tick);
  };
  window.requestAnimationFrame(tick);
}

/* ===========================
   Lab 2: Ownership Toggle
   =========================== */
const OWNERSHIP_MODES = {
  move: {
    file: "ownership_move.blood",
    tag: "compile error",
    verdict: "use_after_move",
    verdictOk: false,
    diag: "error[E0382]: use of moved value `a` after transfer to `b`.",
    lines: [
      { cls: "", text: 'let a: str = "rite-buffer-24B"' },
      { cls: "", text: "let b = a          // moves 24B header" },
      { cls: "is-err", text: "dbg(a)             // error: use_after_move" },
    ],
    stack: [
      {
        name: "a: str (24B)",
        badge: "MOVED",
        status: "moved",
        fields: ["ptr: 0x0", "len: 0", "cap: 0"],
      },
      {
        name: "b: str (24B)",
        badge: "OWNER",
        status: "owner",
        fields: ["ptr: 0x6001a0", "len: 15", "cap: 32"],
      },
    ],
    heap: [
      {
        name: "0x6001a0 · rite-buffer-24B",
        badge: "1 OWNER",
        status: "owner",
        fields: ["owner: b", "bytes: 32", "rc: 0"],
      },
    ],
  },
  clone: {
    file: "ownership_clone.blood",
    tag: "zero-rc certified",
    verdict: "certified",
    verdictOk: true,
    diag: "ok: explicit `.clone()` allocates a second buffer; both owners drop cleanly.",
    lines: [
      { cls: "", text: 'let a: str = "rite-buffer-24B"' },
      { cls: "is-ok", text: "let b = a.clone()  // explicit heap copy" },
      { cls: "is-ok", text: "dbg(a); dbg(b)     // 2 distinct owners" },
    ],
    stack: [
      {
        name: "a: str (24B)",
        badge: "OWNER",
        status: "owner",
        fields: ["ptr: 0x6001a0", "len: 15", "cap: 32"],
      },
      {
        name: "b: str (24B)",
        badge: "OWNER",
        status: "owner",
        fields: ["ptr: 0x6004c0", "len: 15", "cap: 32"],
      },
    ],
    heap: [
      {
        name: "0x6001a0 · rite-buffer-24B",
        badge: "LIVE",
        status: "owner",
        fields: ["owner: a", "bytes: 32", "rc: 0"],
      },
      {
        name: "0x6004c0 · rite-buffer-24B",
        badge: "CLONED",
        status: "owner",
        fields: ["owner: b", "bytes: 32", "rc: 0"],
      },
    ],
  },
  borrow: {
    file: "ownership_borrow.blood",
    tag: "zero-rc certified",
    verdict: "certified",
    verdictOk: true,
    diag: "ok: bare parameter `s: str` borrows lexically (0 refcount ops, 0 heap clones).",
    lines: [
      { cls: "", text: "fn inspect(s: str) -> u64 { s.len() }" },
      { cls: "", text: 'let a: str = "rite-buffer-24B"' },
      { cls: "is-ok", text: "let n = inspect(a) // lexical view borrow" },
      { cls: "is-ok", text: "dbg(a)" },
    ],
    stack: [
      {
        name: "a: str (24B)",
        badge: "OWNER",
        status: "owner",
        fields: ["ptr: 0x6001a0", "len: 15", "cap: 32"],
      },
      {
        name: "s: view str",
        badge: "BORROW",
        status: "borrow",
        fields: ["ptr: -> sp+0x00", "len: 15", "cap: read"],
      },
    ],
    heap: [
      {
        name: "0x6001a0 · rite-buffer-24B",
        badge: "1 OWNER",
        status: "owner",
        fields: ["owner: a", "bytes: 32", "rc: 0"],
      },
    ],
  },
};

function renderSlotList(container, items) {
  container.textContent = "";
  items.forEach((item) => {
    const card = document.createElement("div");
    card.className = "mem-slot is-" + item.status;

    const top = document.createElement("div");
    top.className = "mem-slot-top";

    const name = document.createElement("span");
    name.className = "mem-slot-name";
    name.textContent = item.name;

    const badge = document.createElement("span");
    badge.className = "mem-badge is-" + item.status;
    badge.textContent = item.badge;

    top.append(name, badge);

    const fields = document.createElement("div");
    fields.className = "mem-fields";
    item.fields.forEach((text) => {
      const el = document.createElement("code");
      el.textContent = text;
      fields.appendChild(el);
    });

    card.append(top, fields);
    container.appendChild(card);
  });
}

function setupOwnershipLab() {
  const btns = document.querySelectorAll("[data-own-mode]");
  const fileEl = document.getElementById("own-file");
  const tagEl = document.getElementById("own-tag");
  const verdictEl = document.getElementById("own-verdict");
  const codeEl = document.getElementById("own-code");
  const diagEl = document.getElementById("own-diag");
  const stackEl = document.getElementById("own-stack");
  const heapEl = document.getElementById("own-heap");
  if (!btns.length || !codeEl || !stackEl || !heapEl) return;

  const render = (key) => {
    const spec = OWNERSHIP_MODES[key];
    if (!spec) return;
    btns.forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-own-mode") === key);
    });
    if (fileEl) fileEl.textContent = spec.file;
    if (tagEl) tagEl.textContent = spec.tag;
    if (diagEl) diagEl.textContent = spec.diag;
    if (verdictEl) {
      verdictEl.textContent = spec.verdict;
      verdictEl.classList.toggle("is-ok", spec.verdictOk);
      verdictEl.classList.toggle("is-error", !spec.verdictOk);
    }

    codeEl.textContent = "";
    spec.lines.forEach((line) => {
      const row = document.createElement("span");
      row.className = "code-line" + (line.cls ? " " + line.cls : "");
      row.textContent = line.text;
      codeEl.appendChild(row);
    });

    renderSlotList(stackEl, spec.stack);
    renderSlotList(heapEl, spec.heap);
  };

  btns.forEach((btn) => {
    btn.addEventListener("click", () => render(btn.getAttribute("data-own-mode")));
  });
  render("move");
}

/* ===========================
   Lab 3: Refinements Prover
   =========================== */
function setupRefinementsLab() {
  const input = document.getElementById("month-input");
  const runtimeToggle = document.getElementById("month-runtime-toggle");
  const presets = document.querySelectorAll("[data-month-preset]");
  const stampEl = document.getElementById("refine-stamp");
  const reasonEl = document.getElementById("refine-reason");
  const tagEl = document.getElementById("refine-tag");
  const codeEl = document.getElementById("refine-code");
  const noteEl = document.getElementById("refine-note");
  if (!input || !runtimeToggle || !stampEl || !codeEl) return;

  const renderCodeLines = (lines) => {
    codeEl.textContent = "";
    lines.forEach((line) => {
      const row = document.createElement("span");
      row.className = "code-line" + (line.cls ? " " + line.cls : "");
      row.textContent = line.text;
      codeEl.appendChild(row);
    });
  };

  const evaluate = () => {
    const raw = input.value.trim();
    const num = raw === "" ? NaN : Number(raw);
    const isInt = Number.isInteger(num) && Number.isFinite(num);
    const isRuntime = runtimeToggle.checked;

    presets.forEach((btn) => {
      btn.classList.toggle("is-active", Number(btn.getAttribute("data-month-preset")) === num);
    });

    stampEl.classList.remove("is-error", "is-ok", "is-runtime");

    if (isRuntime) {
      const shown = isInt ? String(num) : "raw";
      stampEl.classList.add("is-runtime");
      stampEl.textContent = "Month.check(n)";
      if (tagEl) tagEl.textContent = "runtime guard";
      if (reasonEl) {
        reasonEl.textContent = "Value is unknown at compile time; narrow it with Month.check(n).";
      }
      if (noteEl) {
        noteEl.textContent = "The compiler requires a checked boundary before constructing Month.";
      }
      renderCodeLines([
        { cls: "", text: "let n: u8 = read_month()   // " + shown },
        { cls: "is-ok", text: "match Month.check(n) {" },
        { cls: "is-ok", text: "  .Some(m) => schedule(m)," },
        { cls: "", text: "  .None    => reject(n)," },
        { cls: "", text: "}" },
      ]);
      return;
    }

    if (!isInt || num < 1 || num > 12) {
      const label = isInt ? String(num) : "invalid";
      stampEl.classList.add("is-error");
      stampEl.textContent = "DOES NOT COMPILE";
      if (tagEl) tagEl.textContent = "solver rejected";
      if (reasonEl) {
        if (!isInt) {
          reasonEl.textContent = "Enter an integer to prove self >= 1 && self <= 12.";
        } else if (num < 1) {
          reasonEl.textContent = "Cannot prove " + label + " >= 1 at compile time.";
        } else {
          reasonEl.textContent = "Cannot prove " + label + " <= 12 at compile time.";
        }
      }
      if (noteEl) {
        noteEl.textContent = "Invalid months are rejected before your binary ever exists.";
      }
      renderCodeLines([
        { cls: "", text: "type Month = u8 where self >= 1 && self <= 12" },
        { cls: "is-err", text: "let m: Month = " + label + "  // refined predicate failed" },
      ]);
      return;
    }

    stampEl.classList.add("is-ok");
    stampEl.textContent = "PROVEN";
    if (tagEl) tagEl.textContent = "compile-time proof";
    if (reasonEl) {
      reasonEl.textContent = "Static solver proved " + num + " >= 1 && " + num + " <= 12.";
    }
    if (noteEl) {
      noteEl.textContent = "Zero runtime check emitted in the compiled machine code.";
    }
    renderCodeLines([
      { cls: "", text: "type Month = u8 where self >= 1 && self <= 12" },
      { cls: "is-ok", text: "let m: Month = " + num + "  // 0 runtime checks emitted" },
    ]);
  };

  input.addEventListener("input", evaluate);
  runtimeToggle.addEventListener("change", evaluate);
  presets.forEach((btn) => {
    btn.addEventListener("click", () => {
      input.value = btn.getAttribute("data-month-preset") || "12";
      runtimeToggle.checked = false;
      evaluate();
    });
  });

  evaluate();
}

/* ===========================
   Lab 4: APIs & Edge Tester
   =========================== */
const API_SNIPPETS = {
  native: {
    file: "src/server.blood",
    tag: "artery.Routes",
    badge: "bsqlite WAL · 0.28 ms",
    note: "Typed Blood service routes backed by a swappable store capability.",
    code: [
      "@derive(artery.Routes)",
      "pub service todos.App {",
      '  @artery.get("/todos")',
      "  fn list() -> Vec<Todo> needs { TodoStore }",
      "",
      '  @artery.post("/todos")',
      "  fn create(",
      "    @artery.from(json) body: NewTodo,",
      "  ) -> Todo needs { TodoStore }",
      "}",
    ].join("\n"),
  },
  wasm: {
    file: "worker/entry.blood",
    tag: "wasm32 · CF Worker",
    badge: "41 KB wasm.gz · 0.09 ms cold",
    note: "Non-generic @export handler compiled to wasm32-unknown-unknown for Workers.",
    code: [
      '@export("handle_fetch")',
      "pub fn handle_fetch(path: [u8], mut out: [u8]) -> u32 {",
      '  if path == b"/todos" {',
      "    write_todos_json(mut out)",
      "  } else {",
      "    write_not_found(mut out)",
      "  }",
      "}",
    ].join("\n"),
  },
};

function setupApiLab() {
  const targetBtns = document.querySelectorAll("[data-api-target]");
  const routeBtns = document.querySelectorAll("[data-api-route]");
  const postBar = document.getElementById("api-post-bar");
  const titleInput = document.getElementById("api-todo-title");
  const sendBtn = document.getElementById("api-send-btn");
  const badgeEl = document.getElementById("api-target-badge");
  const statusEl = document.getElementById("api-status");
  const metricsEl = document.getElementById("api-metrics");
  const jsonEl = document.getElementById("api-json");
  const codeFileEl = document.getElementById("api-code-file");
  const codeTagEl = document.getElementById("api-code-tag");
  const codeNoteEl = document.getElementById("api-code-note");
  const codeEl = document.getElementById("api-code");

  if (!targetBtns.length || !routeBtns.length || !jsonEl || !codeEl) return;

  let target = "native";
  let route = "get";
  let nextId = 4;
  const todos = [
    { id: 1, title: "Ship pkg/http router", done: true },
    { id: 2, title: "Bind bsqlite WAL store", done: true },
    { id: 3, title: "Compile worker.wasm edge", done: false },
  ];

  const syncCode = () => {
    const spec = API_SNIPPETS[target];
    if (badgeEl) badgeEl.textContent = spec.badge;
    if (codeFileEl) codeFileEl.textContent = spec.file;
    if (codeTagEl) codeTagEl.textContent = spec.tag;
    if (codeNoteEl) codeNoteEl.textContent = spec.note;
    codeEl.textContent = spec.code;
  };

  const runRequest = (doInsert) => {
    if (postBar) {
      if (route === "post") {
        postBar.removeAttribute("hidden");
      } else {
        postBar.setAttribute("hidden", "");
      }
    }

    const baseMs = target === "native" ? 0.28 : 0.14;
    if (route === "get") {
      statusEl.textContent = "200 OK";
      statusEl.className = "api-status is-ok";
      metricsEl.textContent = baseMs.toFixed(2) + " ms · 0 heap leaks";
      jsonEl.textContent = JSON.stringify({ target, todos }, null, 2);
      return;
    }

    if (route === "post") {
      const cleanTitle = (titleInput && titleInput.value.trim()) || "Ship Blood API";
      let created = todos[todos.length - 1];
      if (doInsert) {
        created = { id: nextId++, title: cleanTitle, done: false };
        todos.push(created);
      }
      statusEl.textContent = "201 Created";
      statusEl.className = "api-status is-ok";
      metricsEl.textContent = (baseMs + 0.09).toFixed(2) + " ms · persisted";
      jsonEl.textContent = JSON.stringify(
        {
          target,
          created: doInsert ? created : { preview: cleanTitle },
          count: todos.length,
        },
        null,
        2
      );
      return;
    }

    statusEl.textContent = "404 NotFound";
    statusEl.className = "api-status is-err";
    metricsEl.textContent = (baseMs * 0.6).toFixed(2) + " ms · typed err";
    jsonEl.textContent = JSON.stringify(
      {
        error: "NotFound",
        path: "/missing",
        target,
      },
      null,
      2
    );
  };

  targetBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      target = btn.getAttribute("data-api-target") || "native";
      targetBtns.forEach((other) => other.classList.toggle("is-active", other === btn));
      syncCode();
      runRequest(false);
    });
  });

  routeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      route = btn.getAttribute("data-api-route") || "get";
      routeBtns.forEach((other) => other.classList.toggle("is-active", other === btn));
      runRequest(false);
    });
  });

  if (sendBtn) {
    sendBtn.addEventListener("click", () => runRequest(true));
  }

  syncCode();
  runRequest(false);
}

function setupTrackSpotlights() {
  const cards = document.querySelectorAll("[data-spotlight]");
  if (!cards.length) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  cards.forEach((card) => {
    card.addEventListener("pointermove", (event) => {
      const rect = card.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * 100;
      const y = ((event.clientY - rect.top) / rect.height) * 100;
      card.style.setProperty("--spot-x", x.toFixed(1) + "%");
      card.style.setProperty("--spot-y", y.toFixed(1) + "%");
    });
  });
}

hydrateAppLinks();
setupLocalRiteDetection();
setupHeaderScroll();
setupInstallTabs();
setupRitualStepper();
setupPlaygroundTabs();
setupFluidCanvas();
setupOwnershipLab();
setupRefinementsLab();
setupApiLab();
setupTrackSpotlights();
