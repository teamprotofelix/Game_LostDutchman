// All drawing stays in the original art coordinates. Pointer input uses the
// inverse of the displayed rectangle, including the moving crop.
function gameCamera(stage, canvas) {
  let width, height, last, left, right;
  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    last = null;
  }
  resize();
  new ResizeObserver(resize).observe(stage);
  function frame(scene, focus) {
    const walk = ['town', 'world', 'outpost', 'cave', 'title', 'river'].includes(scene);
    let scale = Math.max(width / 1280, height / 720);
    if (!walk) scale = Math.min(scale, width / 1250, height / 685);

    const w = 1280 * scale,
      h = 720 * scale;
    function offset(size, span, center) {
      return size >= span
        ? (size - span) / 2
        : Math.min(0, Math.max(size - span, size / 2 - center * scale));
    }
    const x = offset(width, w, focus);
    const y = offset(height, h, ['town', 'river', 'cave'].includes(scene) ? 500 : 360);
    left = -x / scale;
    right = (width - x) / scale;
    const transform = 'translate(' + x + 'px,' + y + 'px)';
    if (transform === last) return;
    last = transform;
    Object.assign(canvas.style, { width: w + 'px', height: h + 'px', transform });
  }
  function point(e) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * 1280) / r.width, y: ((e.clientY - r.top) * 720) / r.height };
  }
  return { frame, point, fits: (x, w) => x - w/2 >= left+3 && x + w/2 <= right-3 };
}

function gamePanels(el) {
  const content = el('modalContent'),
    tabs = el('tabs'),
    title = el('panelTitle');
  let groups = [],
    active = 0,
    index = 0,
    pages = [],
    anchor = null;
  function show(i) {
    index = Math.max(0, Math.min(i, pages.length - 1));
    pages.forEach((p, n) => (p.hidden = n !== index));
    el('prevPage').disabled = index === 0;
    el('nextPage').disabled = index === pages.length - 1;
    el('pageCount').textContent = index + 1 + ' / ' + pages.length;
    anchor = pages[index].firstElementChild;
  }
  function paginate() {
    if (!groups.length || el('modal').hidden) return;
    const limit = content.clientHeight;
    const focused = document.activeElement;
    if (content.contains(focused)) anchor = focused;
    content.style.setProperty('--map-height', Math.max(100, limit - 4) + 'px');
    content.replaceChildren();
    pages = [];
    function addPage() {
      const p = document.createElement('div');
      p.className = 'page';
      pages.push(p);
      content.append(p);
      return p;
    }
    let p = addPage();
    for (const item of groups[active].items) {
      p.append(item);
      if (p.clientHeight > limit && p.childElementCount > 1) {
        p.removeChild(item);
        p.hidden = true;
        p = addPage();
        p.append(item);
      }
    }
    const found = pages.findIndex((page) => page.contains(anchor));
    show(found < 0 ? index : found);
    if (content.contains(focused)) focused.focus({ preventScroll: true });
  }
  function select(n) {
    active = n;
    index = 0;
    anchor = null;
    [...tabs.children].forEach((b, i) => b.setAttribute('aria-pressed', i === n));
    paginate();
  }
  function buildTabs() {
    tabs.replaceChildren();
    if (groups.length > 1)
      groups.forEach((g, i) => {
        const b = document.createElement('button');
        b.textContent = g.label;
        b.onclick = () => select(i);
        tabs.append(b);
      });
  }
  function snapshot() {
    const state = { heading: title.textContent, groups, active, index };
    return () => {
      title.textContent = state.heading;
      groups = state.groups;
      buildTabs();
      select(state.active);
      show(state.index);
    };
  }
  function open(html) {
    const root = document.createElement('div');
    root.innerHTML = html;
    const heading = root.querySelector('h2');
    const same = title.textContent === heading.textContent && !el('modal').hidden;
    const previous = same ? active : 0,
      oldPage = same ? index : 0;
    title.textContent = heading.textContent;
    heading.remove();
    groups = [];
    tabs.replaceChildren();
    const add = (label, items) => {
      if (items.length) groups.push({ label, items });
    };
    const list = root.querySelector('.dialog-grid,.clue-list');
    const hands = root.querySelectorAll('.card-hand');
    if (list) {
      const rows = [...list.children];
      const info = [...root.children].filter((n) => n !== list);
      if (list.classList.contains('clue-list')) {
        rows.forEach((r) => r.classList.add('entry'));
        add('기록', rows);
        add('안내', info);
      } else {
        const note = root.querySelector('.note');
        const summary = rows[0]?.classList.contains('shop-row') ? note : root.querySelector('p');
        add('물품', [summary, ...rows]);
        add(
          '안내',
          info.filter((n) => n !== summary),
        );
      }
    } else if (root.querySelector('h3') && !hands.length) {
      let section = [];
      for (const child of root.children) {
        if (child.tagName === 'H3') {
          if (section.length) add(groups.length ? '모험' : '조작', section);
          section = [];
        }
        if (section.length || child.tagName === 'H3') section.push(child);
      }
      add('생존', section);
      add('소개', [root.firstElementChild]);
    } else if (hands.length === 2) {
      const actions = root.querySelector('.choices');
      add('내 패', [hands[0].previousElementSibling, hands[0], root.querySelector('.note'), actions]);
      add('상대 패', [hands[1].previousElementSibling, hands[1], actions.cloneNode(true)]);
    } else if (hands.length) {
      const hand = hands[0];
      add('승부', [
        root.querySelector('.note'),
        hand,
        hand.nextElementSibling,
        root.querySelector('.choices'),
      ]);
      add('대화', [root.querySelector('.lead')]);
    } else if (root.querySelector('#mapSlot')) {
      add('지도', [root.querySelector('#mapSlot')]);
      const destinations = root.querySelector('#destinations');
      if (destinations) add('길 찾기', [...destinations.children]);
      add('범례 · 단서', [root.querySelector('p'), root.querySelector('.choices')]);
    } else add('', [...root.children]);
    buildTabs();
    el('modal').hidden = false;
    select(Math.min(previous, groups.length - 1));
    show(oldPage);
  }
  el('prevPage').onclick = () => show(index - 1);
  el('nextPage').onclick = () => show(index + 1);
  new ResizeObserver(paginate).observe(content);
  return { open, paginate, snapshot };
}

// A second contact or a drag invalidates the whole tap, even if it ends
// back at its starting position.
function bindStage(canvas, point, command) {
  let press = null;
  function cancel() {
    press = null;
  }
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) {
      cancel();
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    press = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  function moved(e) {
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) >= 10) cancel();
  }
  canvas.onpointermove = moved;
  canvas.onpointercancel = canvas.onlostpointercapture = cancel;
  canvas.onpointerup = (e) => {
    moved(e);
    if (!press || press.id !== e.pointerId) return;
    cancel();
    command(point(e));
  };
  window.addEventListener('resize', cancel);
  window.addEventListener('blur', cancel);
  document.addEventListener('visibilitychange', cancel);
  return cancel;
}
