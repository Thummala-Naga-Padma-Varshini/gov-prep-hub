/* Friends Arena: real data for the dashboard and study rooms */
(function () {
  "use strict";

  // Set this to your backend address if the page is served separately,
  // e.g. "http://localhost:5000"
  const API_BASE = "";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const token = localStorage.getItem("token");
  if (!token) return window.location.replace("auth.html");

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  const empty = text => el("p", "font-body text-body-sm text-on-surface-variant", text);

  let toastTimer;
  function toast(message) {
    $("#arena-toast-msg").textContent = message;
    $("#arena-toast").hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ($("#arena-toast").hidden = true), 3000);
  }

  async function api(path, body) {
    const res = await fetch(`${API_BASE}/api/arena${path}`, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body && { "Content-Type": "application/json" })
      },
      body: body && JSON.stringify(body)
    });
    if (res.status === 401) {
      localStorage.removeItem("token");
      window.location.replace("auth.html");
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || "Request failed.");
    return data;
  }

  const main = $("main");
  const [hero, metrics] = $$(":scope > section", main);
  const [left, right] = Array.from($(":scope > div", main).children);
  const [roomSection, contests] = left.children;
  const roomGrid = roomSection.children[1];
  let rooms = [];

  function clearSampleData() {
    $$("aside nav a > span.rounded-full").forEach(n => n.remove());
    const profile = $("aside").lastElementChild;
    $("img", profile)?.remove();
    profile.firstElementChild.remove(); // online dot and its wrapper
    const [name, rank] = $$("span", profile);
    name.id = "arenaProfileName";
    name.textContent = "";
    rank.textContent = "";

    $("header .rounded-full.hidden")?.remove(); // "12 Friends Online"
    $("#notif-toggle-btn > span.absolute")?.remove();
    const popover = $("#notif-popover");
    popover.replaceChildren(empty("No notifications yet."));

    hero.querySelector("h1 + p").textContent =
      "Create a study room or join one with a code.";
    hero.children[2].lastElementChild.remove(); // friends stack
    $('[data-toast="Opening Squad Messages..."] span.text-body-sm').textContent =
      "No unread messages";

    Array.from(metrics.children).forEach(card => {
      const [value, note] = $$(".tabular-nums", card);
      value.textContent = "0";
      note?.remove();
    });

    $$(":scope > div", contests).forEach((card, i) => {
      card.children[0].lastElementChild.remove(); // "2 Live" / "1 Invite"
      card.children[1].replaceChildren(
        empty(i === 0 ? "No competitions yet." : "No challenges yet.")
      );
    });

    const [activity, recent] = right.children;
    activity.children[0].lastElementChild.remove(); // accuracy
    $$(":scope > div", activity).slice(1).forEach(n => n.remove());
    activity.append(empty("No study activity yet."));
    recent.children[1].replaceChildren(empty("Nothing has happened yet."));

    // Features that are not built yet say so
    $$("[data-toast]").forEach(b => (b.dataset.toast = "This feature is coming soon."));
  }

  function renderRooms() {
    metrics.children[1].querySelector(".tabular-nums").textContent = rooms.length;
    roomGrid.replaceChildren(
      ...(rooms.length
        ? rooms.map(room => {
            const card = el("article",
              "p-gutter-md rounded-lg bg-surface-container/75 border border-outline-variant/70 flex flex-col gap-2");
            const copy = el("button",
              "self-start font-label text-label-md text-primary", `Copy code ${room.code}`);
            copy.type = "button";
            copy.onclick = () =>
              navigator.clipboard.writeText(room.code)
                .then(() => toast("Room code copied."))
                .catch(() => toast(`Room code: ${room.code}`));
            card.append(
              el("h3", "font-title text-title-md", room.name),
              empty(`${room.subject}, ${room.memberCount}/${room.maxMembers} members`),
              copy
            );
            return card;
          })
        : [empty("You have no study rooms yet.")])
    );
  }

  function saveRoom(room) {
    rooms = [room, ...rooms.filter(r => r.id !== room.id)];
    renderRooms();
  }

  async function withButton(button, task) {
    button.disabled = true;
    try { await task(); }
    catch (error) { toast(error.message); }
    finally { button.disabled = false; }
  }

  function addJoinBox() {
    $(":scope > div > button", roomSection)?.remove(); // "View All Rooms"
    const row = el("div", "flex gap-2");
    const input = el("input",
      "rounded bg-surface-container-low border border-outline-variant text-on-surface");
    input.placeholder = "Room code";
    input.setAttribute("aria-label", "Room code");
    const button = el("button",
      "px-4 py-2 rounded-full bg-primary text-on-primary font-label text-label-md", "Join room");
    button.type = "button";
    button.onclick = () => withButton(button, async () => {
      const { room } = await api("/rooms/join", { code: input.value });
      saveRoom(room);
      input.value = "";
      toast(`Joined "${room.name}".`);
    });
    row.append(input, button);
    roomSection.insertBefore(row, roomGrid);
  }

  function setupModal() {
    const modal = $("#create-room-modal");
    const nameInput = $("#room-name-input");
    const menu = $("#custom-subject-menu");
    const trigger = $("#custom-subject-trigger");
    const popover = $("#notif-popover");
    const bell = $("#notif-toggle-btn");
    nameInput.value = "";
    nameInput.placeholder = "Name your room";

    const setMenu = open => {
      menu.hidden = !open;
      trigger.setAttribute("aria-expanded", String(open));
    };
    const close = () => { modal.hidden = true; setMenu(false); };

    ["#open-create-room-btn", "#quick-create-room-btn"].forEach(id =>
      $(id).addEventListener("click", () => { modal.hidden = false; nameInput.focus(); }));
    $("#close-room-modal-btn").onclick = close;
    $("#cancel-room-modal-btn").onclick = close;
    modal.onclick = e => { if (e.target === modal) close(); };
    trigger.onclick = () => setMenu(menu.hidden);
    $$(".subject-opt").forEach(option => (option.onclick = () => {
      $("#custom-subject-value").textContent = option.textContent.trim();
      setMenu(false);
    }));
    bell.onclick = () => {
      popover.hidden = !popover.hidden;
      bell.setAttribute("aria-expanded", String(!popover.hidden));
    };
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") { close(); popover.hidden = true; }
    });
    document.addEventListener("click", e => {
      const button = e.target.closest(".action-toast-btn");
      if (button) toast(button.dataset.toast);
    });

    const launch = $("#launch-room-confirm-btn");
    launch.onclick = () => withButton(launch, async () => {
      const name = nameInput.value.trim();
      if (!name) throw new Error("Enter a room name.");
      const { room } = await api("/rooms", {
        name,
        subject: $("#custom-subject-value").textContent.trim()
      });
      saveRoom(room);
      nameInput.value = "";
      close();
      toast(`Created "${room.name}".`);
    });
  }

  clearSampleData();
  addJoinBox();
  setupModal();

  api("/dashboard")
    .then(data => {
      $("#arenaUserName").textContent = data.name;
      $("#arenaProfileName").textContent = data.name;
      rooms = data.rooms;
      renderRooms();
    })
    .catch(error => {
      roomGrid.replaceChildren(empty("Could not load your rooms. Refresh to try again."));
      toast(error.message);
    });
})();