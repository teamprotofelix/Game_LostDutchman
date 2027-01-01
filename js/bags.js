// Original miniature portraits. Coat and bridle colours follow each animal.
function packPortrait(name) {
  const [coat, band] = [
    ['#8d7562', '#55bbae'],
    ['#c1834f', '#ea794e'],
    ['#6e6875', '#efbd5b'],
  ][GoldfieldCargo.names.indexOf(name)];
  return `<svg class="mule" viewBox="0 0 68 68" aria-hidden="true">
 <circle cx="34" cy="34" r="33" fill="#462b1c" stroke="#dbad65"/>
 <g stroke="#261812" stroke-width="2" stroke-linejoin="round">
 <path d="M24 29Q6 9 15 4Q23 5 29 24L38 24Q43 1 54 4Q59 16 43 31" fill="${coat}"/>
 <path d="M24 24L16 9M43 24L51 10" stroke="#f1bf98" stroke-width="3"/>
 <path d="M19 34Q16 23 31 20Q48 18 49 32L46 48Q34 68 22 48Z" fill="${coat}"/>
 <path d="M25 23L24 16L31 19L32 13L36 18L42 16L39 25L33 30L32 25Z" fill="#372322"/>
 <path d="M20 31L9 29L19 37M48 31L59 28L49 37" fill="${coat}"/>
 <ellipse cx="34" cy="50" rx="15" ry="11" fill="#f3d1a2"/>
 <path d="M19 36L22 46Q34 42 46 46L49 35" stroke="${band}" stroke-width="4" fill="none"/>
 <path d="M30 55Q34 58 38 55" fill="none"/></g>
 <g fill="#211813"><ellipse cx="25" cy="34" rx="3" ry="4"/><ellipse cx="43" cy="34" rx="3" ry="4"/>
 <ellipse cx="27" cy="49" rx="2" ry="2.6"/><ellipse cx="41" cy="49" rx="2" ry="2.6"/></g>
 <g fill="white"><circle cx="26" cy="33" r="1"/><circle cx="44" cy="33" r="1"/></g></svg>`;
}
function GoldfieldBags(root, s, items, shop, icon, safe, commit) {
  const C = GoldfieldCargo;
  let from = 'pack',
    to = (s.cargo.bags.find((b) => b.type === 'mule') || C.find(s, 'town')).id;
  let selected = null,
    qty = 1,
    prompt = null,
    receipt = 0,
    drag = null,
    cutoff = 0;
  const pages = {};
  const get = (id) => C.find(s, id);
  const buttons = (op, label, disabled = false, extra = '') =>
    `<button data-do="${op}" ${disabled ? 'disabled' : ''} ${extra}>${label}</button>`;
  const name = (i) =>
    i.kind === 'ore' ? safe(i.grade) : i.kind === 'ammo' ? '총알' : items[i.kind].name;
  const title = (b) => (b.type === 'field' ? '회수함 ' + b.id.slice(5) : safe(b.name));
  const chosen = () => get(from)?.items.find((i) => i.id === selected);
  const accessible = (b) => C.access(s, b) && !s.gameOver && !s.victory;
  const merchant = ['assay', 'store'].includes(shop);
  const sameShop = (i) => merchant && (i.kind === 'ore' ? 'assay' : 'store') === shop;
  function status(b) {
    if (b.type === 'pack') return '휴대 중';
    if (b.type === 'town') return C.access(s, b) ? '이용 가능' : '마을 전용';
    if (b.type === 'mule' && !b.place && ['cave', 'treasure'].includes(s.scene)) return '입구 대기';
    if (!b.place) return '동행 · 여유 ' + C.format(b.limit - C.weight(b));
    const d = C.distance(s, b);
    if (Number.isFinite(d))
      return (
        (b.type === 'mule' ? '대기 ' : '거리 ') +
        d +
        'm' +
        (d > 72 ? ' · ' + Math.round(b.place.x) + ',' + Math.round(b.place.y) : '')
      );
    if (b.place.area === 'town') return '마을 대기';
    if (b.place.area.startsWith('mine:')) {
      const [, c, l] = b.place.area.split(':');
      return +c + 1 + '번 갱도 ' + (+l + 1) + '층';
    }
    return '황야 ' + Math.round(b.place.x) + ',' + Math.round(b.place.y);
  }
  function amount(b) {
    return C.format(C.weight(b)) + (b.limit ? '/' + C.format(b.limit) : '');
  }
  function selector(key, id) {
    return `<label>${key === 'from' ? '출발' : '목적지'}<select id="bag-${key}" aria-label="${key === 'from' ? '출발 가방' : '목적지 가방'}">${s.cargo.bags.map((b) => `<option value="${b.id}" ${b.id === id ? 'selected' : ''}>${title(b)} · ${amount(b)}</option>`).join('')}</select></label>`;
  }
  function pane(id) {
    const b = get(id);
    const img =
      b.type === 'mule'
        ? packPortrait(b.name)
        : b.type === 'pack'
          ? '<img src="assets/portrait.webp" alt="">'
          : '<span class="crate">▤</span>';
    return `<section class="case" data-bag="${id}"><div class="case-head">${img}<div><b>${title(b)}</b> · ${amount(b)}
   <small>${status(b)}${accessible(b) ? '' : ' · 조회 전용'}</small></div>
   ${b.type === 'mule' ? buttons('park', b.place ? '동행' : '대기', !accessible(b), 'data-id="' + id + '"') : ''}</div>
   <div class="slots"></div><div class="case-foot"></div></section>`;
  }
  function grid(pane) {
    const id = pane.dataset.bag,
      b = get(id),
      slots = pane.querySelector('.slots');
    const cols = Math.max(2, Math.floor((slots.clientWidth + 5) / 99));
    const rows = Math.max(1, Math.floor((slots.clientHeight + 5) / 94));
    const size = cols * rows;
    const list = [...b.items].sort((a, b) => Number(b.favorite) - Number(a.favorite));
    const last = Math.max(0, Math.ceil(list.length / size) - 1);
    const sel = list.findIndex((i) => i.id === selected);
    if (sel >= 0) pages[id] = Math.floor(sel / size);
    const page = (pages[id] = Math.max(0, Math.min(pages[id] || 0, last)));
    slots.style.gridTemplateColumns = 'repeat(' + cols + ',minmax(0,1fr))';
    slots.style.gridTemplateRows = 'repeat(' + rows + ',minmax(0,1fr))';
    slots.innerHTML = list
      .slice(page * size, page * size + size)
      .map((i) => {
        const detail =
          i.kind === 'ore' ? ' $' + i.value : i.kind === 'canteen' ? (i.full ? ' ●' : ' ○') : '';
        const image =
          i.kind === 'ore'
            ? '<svg aria-hidden="true" class="nugget" viewBox="0 0 48 44"><path d="M2 28L9 14L16 13L20 5L32 7L34 17L41 16L46 28L38 37L19 40L6 35Z" fill="#cb7d17" stroke="#472407" stroke-width="2"/><path d="M3 28L9 14L17 14L20 6L31 8L33 17L25 23L20 20L13 27Z" fill="#ffdf6e"/><path d="M7 23L10 15L19 14L14 22ZM18 14L21 7L30 8L26 12Z" fill="#fff2bc"/><path fill="#f6bb36" d="M16 30L24 22L30 24L34 18L40 17L44 28L34 27L32 34L22 36Z"/><path fill="#8f4c0d" d="M6 30L13 30L20 37L32 35L21 40L7 35Z"/></svg>'
            : icon(i.kind);
        return buttons(
          'pick',
          `<em>${i.favorite ? '★' : ''}${i.locked ? '🔒' : ''}</em>${image}<strong>×${i.qty}</strong><span class="kind">${name(i)}${detail}</span>`,
          false,
          'data-item="' +
            i.id +
            '" data-kind="' +
            i.kind +
            '" aria-pressed="' +
            (i.id === selected) +
            '"',
        );
      })
      .join('');
    if (!list.length) slots.innerHTML = '<div class="empty">비어 있습니다</div>';
    else
      slots.insertAdjacentHTML(
        'beforeend',
        '<span class="vacant" aria-hidden="true"></span>'.repeat(size - slots.childElementCount),
      );
    pane.querySelector('.case-foot').innerHTML =
      buttons('prev', '‹', !page, 'aria-label="이전 물품"') +
      '<small>' +
      (page + 1) +
      ' / ' +
      (last + 1) +
      '</small>' +
      buttons('next', '›', page === last, 'aria-label="다음 물품"');
  }
  function receipts() {
    return s.cargo.receipts.filter((r) => r.shop === shop && r.day === s.day);
  }
  function actions() {
    const b = get(from),
      dest = get(to),
      i = chosen(),
      ready = accessible(b);
    const ok = i && !i.locked && ready;
    const canMove =
      ok && accessible(dest) && (!dest.limit || C.weight(dest) + qty * i.unit <= dest.limit);
    const canUse = ok && ['ration', 'canteen', 'antivenom'].includes(i.kind) && C.nearby(s).includes(b);
    let description = !ready
      ? '조회 전용 · ' + status(b)
      : !s.burros
        ? '마구간에서 나귀 구입 · $150'
        : '물품과 수량을 고르세요.';
    if (i)
      description =
        name(i) +
        (i.kind === 'canteen' ? (i.full ? ' · 물 1/1' : ' · 물 0/1') : '') +
        ' · 무게 ' +
        C.format(i.unit * qty) +
        ' · ' +
        (i.locked ? '잠김' : '$' + C.price(i) * qty);
    let msg = !ready
      ? '조회 전용 · ' + status(b)
      : !accessible(dest)
        ? title(dest) + ' · ' + status(dest)
        : i
          ? '이동 후 ' +
            title(dest) +
            ' ' +
            C.format(C.weight(dest) + qty * i.unit) +
            (dest.limit ? '/' + C.format(dest.limit) : '')
          : '목적지 · ' + title(dest);
    if (ok && accessible(dest) && !canMove) msg = '공간 부족 · ' + msg;
    const foot = merchant
      ? buttons('sell', '판매', !ok || !sameShop(i)) + buttons('receipts', '되사기', !receipts().length)
      : shop === 'stable'
        ? buttons('release', '매각', b.type !== 'mule' || !ready)
        : buttons('load', '광석 싣기', !ready || dest.type !== 'mule' || !accessible(dest));
    return `<section class="packing-tools">
    <div class="item-line"><b>${description}</b>${buttons('star', i?.favorite ? '★' : '☆', !ready || !i, 'aria-label="즐겨찾기"')}${buttons('lock', i?.locked ? '해제' : '잠금', !ready || !i)}</div>
    <div class="counter">${buttons('one', '1', !i)}${buttons('half', '절반', !i)}${buttons('max', '최대', !i)}${buttons('minus', '−', qty <= 1)}<output>${qty}</output>${buttons('plus', '+', !i || qty >= i.qty)}</div>
    <div id="cargo-msg" role="status">${msg}</div>
    <div class="packing-actions">${buttons('move', '이동', !canMove, 'class="btn-gold"')}${buttons('use', '사용', !canUse)}${foot}${buttons('clear', '취소', !i)}</div>
   </section>`;
  }
  function sheet() {
    if (prompt.op === 'redeem') {
      const list = receipts(),
        r = list[receipt];
      return (
        '<h3>오늘의 영수증 · ' +
        (receipt + 1) +
        ' / ' +
        list.length +
        '</h3><p>' +
        name(r.item) +
        ' × ' +
        r.item.qty +
        ' · $' +
        r.paid +
        '</p><p>되살 위치 · ' +
        title(get(from)) +
        '</p><div class="choices">' +
        buttons('older', '이전', !receipt) +
        buttons('newer', '다음', receipt >= list.length - 1) +
        buttons('confirm', '되사기 $' + r.paid, false, 'class="btn-gold"') +
        buttons('clear', '취소') +
        '</div>'
      );
    }
    const i = chosen();
    const line =
      prompt.op === 'sell'
        ? name(i) + ' · $' + C.price(i) + ' × ' + qty
        : title(get(from)) + ' 매각 · 짐을 ' + title(get(to)) + '에 모두 이전';
    return (
      '<h3>거래 명세 · ' +
      title(get(from)) +
      '</h3><p>' +
      line +
      '</p><b>받을 금액 $' +
      prompt.total +
      '</b><div class="choices">' +
      buttons('confirm', '판매 확정', false, 'class="btn-gold"') +
      buttons('clear', '취소') +
      '</div>'
    );
  }
  function feedback(msg) {
    const out = root.querySelector('#cargo-msg');
    if (out) out.textContent = msg;
  }
  function render(msg) {
    if (!get(from)) from = 'pack';
    root.closest('.dialog').querySelector('h2').textContent =
      (shop ? { stable: '마구간', store: '잡화점', assay: '감정소' }[shop] : '탐광인의 짐') +
      ' · $' +
      s.cash.toLocaleString('en-US');
    if (!get(to) || from === to) to = s.cargo.bags.find((b) => b.id !== from).id;
    if (!chosen()) {
      selected = null;
      qty = 1;
    }
    root.innerHTML = `<div class="bag-nav">${selector('from', from)}${buttons('swap', '⇄', false, 'aria-label="가방 바꾸기"')}${selector('to', to)}</div>
   <div class="bag-body">${pane(from)}${pane(to)}${actions()}</div>`;
    root.querySelectorAll('.case').forEach(grid);
    if (msg) feedback(msg);
    if (prompt) {
      [...root.children].forEach((n) => (n.inert = true));
      root.insertAdjacentHTML(
        'beforeend',
        '<div class="quote"><article>' +
          sheet() +
          '<div role="status" id="trade-error"></div></article></div>',
      );
      root.querySelector('[data-do=confirm]').focus({ preventScroll: true });
    }
  }
  function clear() {
    selected = null;
    prompt = null;
    qty = 1;
  }
  function choose(id, item) {
    if (id !== from) [from, to] = [to, from];
    selected = item;
    qty = 1;
  }
  function quote(op) {
    const i = chosen();
    if (op === 'sell' && (!i || !sameShop(i) || i.locked || !accessible(get(from)))) return;
    prompt = { op, from, to, qty, item: selected, id: s.cargo.revision + 1, confirmed: true };
    if (op === 'sell') prompt.total = C.price(i) * qty;
    if (op === 'release') prompt.total = 75;
    if (op === 'redeem') {
      const r = receipts()[receipt];
      Object.assign(prompt, { item: r.item.id, total: r.paid, to: from });
    }
    render();
  }
  function submit(cmd) {
    const msg = commit(cmd);
    if (!root.isConnected || !root.children.length) return;
    if (msg) {
      clear();
      render(msg);
    } else if (prompt)
      root.querySelector('#trade-error').textContent = root.querySelector('#cargo-msg').textContent;
  }
  function click(e) {
    const el = e.target.closest('[data-do]');
    if (!el || el.disabled || performance.now() < cutoff) return;
    const op = el.dataset.do,
      b = el.closest('[data-bag]')?.dataset.bag;
    const i = chosen();
    switch (op) {
      case 'pick':
        choose(b, el.dataset.item);
        break;
      case 'prev':
      case 'next':
        if (b === from) clear();
        pages[b] += op === 'prev' ? -1 : 1;
        break;
      case 'swap':
        [from, to] = [to, from];
        clear();
        break;
      case 'one':
        qty = 1;
        break;
      case 'half':
        qty = Math.max(1, Math.floor(i.qty / 2));
        break;
      case 'max':
        qty = i.qty;
        break;
      case 'minus':
        qty--;
        break;
      case 'plus':
        qty++;
        break;
      case 'clear':
        if (prompt) prompt = null;
        else clear();
        break;
      case 'sell':
      case 'release':
        return quote(op);
      case 'receipts':
        receipt = 0;
        return quote('redeem');
      case 'older':
      case 'newer':
        receipt += op === 'older' ? -1 : 1;
        return quote('redeem');
      case 'confirm':
        return submit(prompt);
      default:
        return submit({
          op,
          from: el.dataset.id || from,
          to,
          item: selected,
          qty: op === 'use' ? 1 : qty,
        });
    }
    render();
  }
  function select(e) {
    if (e.target.id === 'bag-from') {
      if (e.target.value === to) to = from;
      from = e.target.value;
    } else {
      if (e.target.value === from) from = to;
      to = e.target.value;
    }
    clear();
    render();
  }
  function cancel() {
    if (prompt) {
      prompt = null;
      render();
      return true;
    }
    return false;
  }
  function abort() {
    if (drag?.ghost) {
      drag.ghost.remove();
      root.querySelectorAll('.drop-ready').forEach((el) => el.classList.remove('drop-ready'));
      if (drag.message) drag.message.textContent = drag.previous;
    }
    drag = null;
  }
  function down(e) {
    const el = e.target.closest('[data-item]');
    if (!e.isPrimary || e.button !== 0) {
      abort();
      return;
    }
    if (!el || prompt) return;
    drag = {
      el,
      x: e.clientX,
      y: e.clientY,
      id: e.pointerId,
      bag: el.closest('[data-bag]').dataset.bag,
    };
  }
  function move(e) {
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 10) return;
      drag.el.setPointerCapture(e.pointerId);
      drag.ghost = drag.el.cloneNode(true);
      drag.ghost.className = 'parcel';
      document.body.append(drag.ghost);
      const source = get(drag.bag);
      const dest = get(drag.bag === from ? to : from);
      const item = source.items.find((i) => i.id === drag.el.dataset.item);
      const moving = selected === item.id ? qty : 1;
      drag.ghost.querySelector('strong').textContent = '×' + moving;
      const after = C.weight(dest) + item.unit * moving;
      const allowed = !item.locked && accessible(source);
      if (allowed && sameShop(item)) root.querySelector('[data-do=sell]')?.classList.add('drop-ready');
      if (allowed && accessible(dest) && (!dest.limit || after <= dest.limit)) {
        root.querySelector('[data-bag="' + dest.id + '"]')?.classList.add('drop-ready');
        if (dest.id === to) root.querySelector('#bag-to').classList.add('drop-ready');
        drag.message = root.querySelector('#cargo-msg');
        drag.previous = drag.message.textContent;
        drag.message.textContent =
          '이동 후 ' +
          dest.name +
          ' ' +
          C.format(after) +
          (dest.limit ? '/' + C.format(dest.limit) : '');
      }
    }
    drag.ghost.style.transform = 'translate(' + (e.clientX + 6) + 'px,' + (e.clientY - 40) + 'px)';
  }
  function up(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    abort();
    if (!d.ghost) return;
    cutoff = performance.now() + 250;
    const target = document.elementFromPoint(e.clientX, e.clientY);
    const dest = target?.closest('[data-bag]')?.dataset.bag || (target?.closest('#bag-to') ? to : null);
    const sale = target?.closest('[data-do=sell]');
    if (!sale && (!dest || dest === d.bag)) return;
    if (selected !== d.el.dataset.item) choose(d.bag, d.el.dataset.item);
    if (sale) {
      render();
      return quote('sell');
    }
    submit({ op: 'move', from, to, item: selected, qty });
  }
  const events = {
    click,
    change: select,
    pointerdown: down,
    pointermove: move,
    pointerup: up,
    pointercancel: abort,
    lostpointercapture: abort,
  };
  for (const [k, fn] of Object.entries(events)) root.addEventListener(k, fn);
  const ro = new ResizeObserver(() => {
    abort();
    root.querySelectorAll('.case').forEach(grid);
  });
  ro.observe(root);
  window.addEventListener('blur', abort);
  render();
  return {
    feedback,
    cancel,
    destroy() {
      ro.disconnect();
      abort();
      window.removeEventListener('blur', abort);
      for (const [k, fn] of Object.entries(events)) root.removeEventListener(k, fn);
      root.replaceChildren();
    },
  };
}
