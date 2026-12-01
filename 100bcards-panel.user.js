// ==UserScript==
// @name         1000亿分之一 · 卡包面板
// @namespace    urn:100bcards:community:pack-panel
// @version      1.1.1
// @description  自定义每种卡包的五档概率，领取卡包，或连续自动开包。
// @match        https://100bcards.com/
// @match        https://100bcards.com/?*
// @match        https://100bcards.com/privacy
// @run-at       document-start
// @noframes
// @grant        none
// ==/UserScript==

(() => {
  'use strict';

  const origin = 'https://100bcards.com';
  const launchHash = '#100bcards-pack-panel=';
  const bypassKey = '100bcards-pack-panel-original-once';
  const bootFlag = Symbol.for('100bcards.pack-panel.boot.v1');
  if (window.top !== window.self || location.origin !== origin || window[bootFlag]) return;

  if (location.pathname === '/') {
    // On failure the player can choose the unmodified game for this visit.
    try {
      if (sessionStorage.getItem(bypassKey) === '1') {
        sessionStorage.removeItem(bypassKey);
        return;
      }
    } catch { return; }
    const existingPanel = document.getElementById('pack-config');
    if (existingPanel) { mountCredit(existingPanel); return; }
    window[bootFlag] = true;
    // A real navigation retires any already-running game, even if the extension
    // was injected late. Ordinary visits to the site's privacy page are untouched.
    location.replace('/privacy' + launchHash + encodeURIComponent('/' + location.search + location.hash));
    return;
  }

  if (location.pathname !== '/privacy' || !location.hash.startsWith(launchHash)) return;
  let gameURL;
  try {
    gameURL = new URL(decodeURIComponent(location.hash.slice(launchHash.length)), origin);
    if (gameURL.origin !== origin || gameURL.pathname !== '/' || gameURL.username || gameURL.password) return;
  } catch { return; }
  window[bootFlag] = true;
  startGame(gameURL);

  function openOriginal(url) {
    sessionStorage.setItem(bypassKey, '1');
    if (location.href === url.href) location.reload();
    else location.replace(url.href);
  }

  async function startGame(url) {
    if (document.readyState === 'loading') {
      await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, {once:true}));
    }
    if (document.getElementById('pouch') || document.getElementById('pack-config')) {
      // If the site ever routes this static page to the game, keep a single game instance.
      openOriginal(url);
      return;
    }
    const status = document.createElement('p');
    document.title = '正在加载卡包面板';
    status.textContent = '正在加载游戏和卡包面板…';
    document.body.replaceChildren(status);
    try {
      const response = await fetch(url, {mode:'same-origin', credentials:'same-origin', redirect:'error'});
      if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) {
        throw new Error('无法读取游戏首页');
      }
      const page = buildGamePage(await response.text());
      history.replaceState(history.state, '', url);
      // The helper document has finished parsing and contains no game instance.
      // Let the browser parse the game in its original order with its original URL.
      document.open();
      document.write(page);
      document.close();
      const panel = document.getElementById('pack-config');
      if (!panel) throw new Error('游戏未能初始化卡包面板');
      mountCredit(panel);
    } catch (error) {
      console.warn('[100bcards 卡包面板]', error);
      const message = document.createElement('p');
      message.textContent = '卡包面板未能加载。可以重试，或继续玩原版。';
      const retry = document.createElement('button');
      retry.textContent = '重试';
      retry.onclick = () => location.reload();
      const original = document.createElement('button');
      original.textContent = '进入原版';
      original.onclick = () => openOriginal(url);
      document.body.replaceChildren(message, retry, document.createTextNode(' '), original);
    }
  }

  function mountCredit(panel) {
    const body = panel.shadowRoot?.getElementById('body');
    if (!body || body.querySelector('#panelCredit')) return;
    const footer = document.createElement('footer');
    footer.id = 'panelCredit';
    footer.lang = 'en';
    footer.style.cssText = 'margin-top:14px;padding-top:10px;border-top:1px solid #514859;text-align:center;color:#bfb5c9;font-size:11px';
    footer.textContent = 'Power By @XiaoMing';
    body.append(footer);
  }

  function buildGamePage(html) {
    // Apply edits to exactly one inline game script. Everything is checked in
    // memory before rendering. A changed game signature leaves the save untouched.
    const gameScripts = Array.from(html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi))
      .filter(match => match[1].includes('function drawFromPack('));
    if (gameScripts.length !== 1) throw new Error('游戏脚本结构已变化');
    const match = gameScripts[0];
    let game = match[1].replace(/\r\n?/g, '\n');
    // A player can keep their existing Edge local override during migration.
    if (game.includes("host.id = 'pack-config'") && game.includes("id=\"autoStatus\"")) return html;

    function edit(anchor, replacement) {
      const start = game.indexOf(anchor);
      if (start < 0 || start !== game.lastIndexOf(anchor)) {
        throw new Error('游戏版本不兼容：' + anchor.slice(0, 65));
      }
      game = game.slice(0, start) + replacement + game.slice(start + anchor.length);
    }

    const tiers = 'function packTiers(key){';
    edit(tiers, 'const {panelStore, panelOdds, validPercentages, customPerson} = (' +
      createPackTools.toString() + ')();\n' + tiers + '\n' +
      "  const configured=panelOdds[key.split(':')[0]];\n" +
      '  if (configured) return RARITIES.filter((_,i)=>configured[i]>0).map(r=>r.key);');
    const draw = 'function drawFromPack(key,state=save.drama,lv=save.level.lv){';
    edit(draw, draw + '\n' +
      "  const kindKey=key.split(':')[0], configured=panelOdds[kindKey];\n" +
      '  if (configured) return {person:availableWish(customPerson(kindKey,configured),new Set(save.wishHistory)),queue:state.queue.slice()};');
    edit('const r=randomFor(a,b),tier=rollCardTier(NAME_PACK_WEIGHTS,r);',
      "const r=randomFor(a,b);\n  if (panelOdds.past) return customPerson('past',panelOdds.past,r);\n  const tier=rollCardTier(NAME_PACK_WEIGHTS,r);");
    const namesake = 'function namesake(name){';
    edit(namesake, namesake + "\n  if (panelOdds.namesake) return customPerson('namesake',panelOdds.namesake,Math.random,nameProfiles(name));");
    const firstCard = 'if(!save.draws&&!save.keys.length&&pending&&pending.tier>0';
    edit(firstCard, "if(!panelOdds[save.currentPack.split(':')[0]]&&" + firstCard.slice(3));
    const odds = 'function showOdds(){\n  const weights=levelWeights(save.level.lv);';
    edit(odds, "function showOdds(){\n  const custom=panelOdds[save.currentPack.split(':')[0]];\n  const weights=custom||levelWeights(save.level.lv);");
    edit('<p class="odds-sub">升级后提升</p>',
      '<p class="odds-sub">${custom?"本包使用自定义概率":"升级后提升"}</p>');
    const ready = 'window.requestIdleCallback?.(prepareCardBackArt);';
    edit(ready, ready + '\n' + mountPackPanel.toString() + '\nmountPackPanel();');
    const start = match.index + match[0].indexOf('>') + 1;
    return html.slice(0, start) + game + html.slice(start + match[1].length);
  }

  // These two functions run inside the game's own closure.
  function createPackTools() {
    // Per-pack settings belong to this browser's local copy of the game.
    const panelStore = '100bcards-pack-panel-v1';
    function validPercentages(values) {
      return Array.isArray(values) && values.length === 5 &&
        values.every(n => Number.isFinite(n) && n >= 0 && n <= 100) &&
        Math.abs(values.reduce((a, b) => a + b, 0) - 100) < 0.000001;
    }
    function readPanelSettings() {
      try {
        const data = JSON.parse(localStorage.getItem(panelStore)) || {};
        return Object.fromEntries(Object.entries(data).filter(([k, v]) =>
          Object.hasOwn(PACK_KINDS, k) && validPercentages(v)));
      } catch { return {}; }
    }
    const panelOdds = readPanelSettings();
    const panelReserves = new Map();
    function customPerson(kindKey, weights, rng = Math.random, profiles = null) {
      const kind = PACK_KINDS[kindKey], tier = rollCardTier(weights, rng);
      const filter = kind.filter || {};
      const allowedProfiles = profiles && new Set(profiles);
      function acceptsIdentity(id) {
        if (retiredHistoricalIds.has(id.id)) return false;
        if (kind.groups && !kind.groups.includes(birthGroup(id))) return false;
        if (allowedProfiles && !allowedProfiles.has(id.profile)) return false;
        if (id.historical && filter.countries) return filter.countries.includes(historicalById.get(id.id)?.[11]);
        return filterAccepts(filter, id);
      }
      function acceptsCard(card) {
        return card.tier === tier && (!filter.age || (card.age >= filter.age[0] && card.age <= filter.age[1])) &&
          (!filter.test || filter.test(card));
      }
      function historicalMatch() {
        const pool = HISTORICAL_TIERS[tier], start = Math.floor(rng() * pool.length);
        for (let i = 0; i < pool.length; i++) {
          const {identity, start: age, span} = pool[(start + i) % pool.length][1];
          if (!acceptsIdentity(identity)) continue;
          const lo = Math.max(age, filter.age?.[0] ?? 0), hi = Math.min(age + span - 1, filter.age?.[1] ?? Infinity);
          if (hi < lo) continue;
          const card = snapshot(identity, lo + Math.floor(rng() * (hi - lo + 1)));
          if (acceptsCard(card)) return card;
        }
        return null;
      }
      if (kind.famous || tier === 4) {
        const card = historicalMatch();
        if (card) return card;
      }
      for (let i = 0; i < 500; i++) {
        const id = tier ? giftId(giftSlotAt(tier, rng())) : 1 + Math.floor(rng() * TOTAL);
        const identity = identityOf(id);
        if (!acceptsIdentity(identity)) continue;
        const low = filter.age?.[0] ?? 0, high = Math.min(filter.age?.[1] ?? Infinity, identity.maxAge);
        if (high < low) continue;
        const card = snapshot(identity, low + Math.floor(rng() * (high - low + 1)));
        if (acceptsCard(card)) return card;
      }
      const named = historicalMatch();
      if (named) return named;
      // Some combinations have no matching person. Keep the selected rarity using a native, reloadable card.
      if (!panelReserves.has(tier)) {
        panelReserves.set(tier, [...new Set(REGIONAL_RESERVES[tier].flat(2))].filter(k => validKey(k) && keyTier(k) === tier));
      }
      const keys = panelReserves.get(tier);
      const start = Math.floor(rng() * keys.length);
      for (let i = 0; i < keys.length; i++) {
        const card = loadPerson(keys[(start + i) % keys.length]);
        if (acceptsIdentity(card) && acceptsCard(card)) return card;
      }
      if (keys.length) return loadPerson(keys[start]);
      const stage = HISTORICAL_TIERS[tier][0][1];
      return snapshot(stage.identity, stage.start);
    }
    return {panelStore, panelOdds, validPercentages, customPerson};
  }
  function mountPackPanel() {
    const host = document.createElement('aside');
    host.id = 'pack-config';
    host.style.cssText = 'position:fixed;inset:max(12px,env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) auto auto;z-index:1500;max-width:calc(100vw - 28px);';
    const root = host.attachShadow({mode:'open'});
    root.innerHTML = `
      <style>
      :host{color-scheme:dark;font:14px/1.45 "Segoe UI","Microsoft YaHei",sans-serif;color:#f7f4ff;text-align:left}
      *{box-sizing:border-box}button,input,select{font:inherit}button,select{cursor:pointer}button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid #cdb2ff;outline-offset:3px}
      nav{display:flex;justify-content:flex-end;gap:6px}nav button{display:flex;align-items:center;gap:8px;border:1px solid #706781;border-radius:22px;padding:7px 13px;background:#211c31;color:#f4eeff;font-weight:650;box-shadow:0 4px 18px #0004}
      #auto[aria-pressed=true]{border-color:#bea3eb;background:#513963;color:#fff}#auto::before{content:'▶';font-size:10px;color:#ceb3ff}#auto[aria-pressed=true]::before{content:'■'}
      .refill{display:flex;align-items:center;gap:7px;margin-top:10px;font-size:12px}.refill input{width:auto;accent-color:#c7a8f8}
      #toggle::before{content:'⚙';color:#ceb3ff;font-size:17px}section{width:292px;max-width:calc(100vw - 28px);max-height:calc(100dvh - 72px);overflow:auto;margin-top:7px;padding:16px;border:1px solid #655971;border-radius:16px;background:#201c2b;box-shadow:0 12px 36px #0008}
      [hidden]{display:none!important}label,small{color:#cec5da}.selectors{display:grid;grid-template-columns:1fr 75px;gap:9px}.selectors label{display:grid;gap:4px;font-size:12px}
      select,input{border:1px solid #5b5267;color:#f8f4ff;background:#16131e;border-radius:7px;padding:5px 7px;min-width:0;width:100%}
      header{display:flex;align-items:center;justify-content:space-between;margin:15px 0 7px}header b{font-size:14px}header button{border:0;background:transparent;color:#cab4eb;font-size:12px;padding:3px}
      .row{display:grid;grid-template-columns:48px 1fr 85px;align-items:center;gap:8px;margin:5px 0}.row button{border:1px solid color-mix(in srgb,var(--c) 48%,transparent);border-radius:6px;background:color-mix(in srgb,var(--c) 13%,#191722);color:var(--c);font:bold 13px/1.4 "Segoe UI",sans-serif;padding:4px}
      .row label{font-size:13px}.value{position:relative}.value span{position:absolute;right:8px;top:5px;color:#ada3ba;pointer-events:none}.value input{padding:4px 21px 4px 6px;text-align:right;font-variant-numeric:tabular-nums;appearance:textfield}.value input::-webkit-inner-spin-button{display:none}
      #total{font-size:12px;color:#bcb1c9;display:block;margin:8px 0}#total.bad{color:#ffaaa6}#claim{display:block;width:100%;border:0;border-radius:9px;padding:9px;background:#d9c1ff;color:#27163e;font-weight:700}
      #claim:disabled{background:#51475c;color:#c5bdcc;cursor:default}#message{color:#c4e7cf;font-size:12px;margin:7px 0 0}#message:empty{display:none}small{display:block;font-size:11px;line-height:1.5;margin:8px 0 0;color:#b5aabd}
      </style>
      <nav aria-label="卡包控制"><button id="auto" type="button" aria-label="自动开包" aria-pressed="false">自动开包</button><button id="toggle" type="button" aria-label="卡包面板" aria-expanded="false" aria-controls="body">卡包面板</button></nav>
      <section id="body" aria-label="卡包面板" hidden>
        <div class="selectors"><label>卡包种类<select id="kind"></select></label><label>每包张数<select id="size"></select></label></div>
        <header><b>单张稀有度概率</b><button id="reset" type="button">恢复原版</button></header>
        <div id="rows"></div><span id="total" aria-live="polite"></span>
        <button id="claim" type="button">领取 1 包</button><p id="message" role="status"></p>
        <label class="refill"><input id="refill" type="checkbox" checked>自动开包时，库存用完后补领所选包</label>
        <small id="autoStatus" role="status"></small>
        <small>点击稀有度可设为 100%。自定义概率随领取保存到该包种；主题缺少对应人物时，从同稀有度补选。</small>
      </section>`;
    const el = id => root.getElementById(id);
    const kind = el('kind'), size = el('size'), claim = el('claim'), total = el('total'), msg = el('message');
    const colors = ['#d1cfdb','#91bcff','#c7a0ff','#f7cf76','#ffa2bc'];
    const inputs = RARITIES.map((r, i) => {
      const row = document.createElement('div');
      row.className = 'row'; row.style.setProperty('--c', colors[i]);
      row.innerHTML = `<button type="button" title="只抽 ${r.key}" aria-label="只抽 ${r.key}">${r.key}</button><label for="p${i}">${r.label}</label><div class="value"><input id="p${i}" aria-label="${r.key} 概率" type="number" min="0" max="100" step="any"><span>%</span></div>`;
      el('rows').append(row);
      row.querySelector('button').onclick = () => { inputs.forEach((v, j) => v.value = i === j ? 100 : 0); change(); };
      const input = row.querySelector('input'); input.oninput = change; return input;
    });
    for (const [key, pack] of Object.entries(PACK_KINDS)) kind.add(new Option(pack.name, key));
    let custom = false;
    const draft = () => inputs.map(i => i.value === '' ? NaN : Number(i.value));
    function change() { custom = true; msg.textContent = ''; validate(); }
    function validate() {
      const v = draft(), sum = v.reduce((a,b) => a+b,0), ok = validPercentages(v);
      total.textContent = (custom ? '自定义' : '原版规则') + ' · 合计 ' + (Number.isFinite(sum) ? +sum.toFixed(6) : '—') + '%' + (ok ? '' : '，需要合计 100%');
      total.classList.toggle('bad', !ok); claim.disabled = !ok;
      claim.textContent = custom ? '应用概率并领取 1 包' : '领取 1 包';
    }
    function nativePercents(pack) {
      let weights = pack.weights;
      if (pack.famous) {
        const {urChance, regularTiers} = pack.famous;
        weights = [0,0,0,0,urChance];
        const people = famousPackPool(regularTiers, pack.groups);
        for (const p of people) for (const age of p.ages) weights[snapshot(p.identity,age.start).tier] += (1-urChance)*age.span/(p.months*people.length);
      }
      const sum = weights.reduce((a,b) => a+b,0);
      const parts = weights.map(w => w/sum*10000);
      const result = parts.map(Math.floor);
      const order = parts.map((v,i) => [v-result[i],i]).sort((a,b) => b[0]-a[0]);
      for (let i=0, left=10000-result.reduce((a,b)=>a+b,0); i<left; i++) result[order[i][1]] += 1;
      return result.map(v => v/100);
    }
    function loadKind() {
      const k = kind.value, pack = PACK_KINDS[k];
      const counts = pack.famous || k==='past' || k==='namesake' ? [1] : [1,3,5,10];
      size.replaceChildren(...counts.map(n=>new Option(n+' 张',String(n))));
      size.value = String(k==='mega' ? 10 : pack.shelf==='normal' || pack.shelf==='blue' ? 3 : 1);
      const values = panelOdds[k] || nativePercents(pack);
      inputs.forEach((input,i) => input.value=values[i]); custom = !!panelOdds[k]; msg.textContent=''; validate();
    }
    function persist() { localStorage.setItem(panelStore, JSON.stringify(panelOdds)); }
    function busy() { return opening || grip || progress>0 || swapping || chestBusy || dialog.open || !levelDialog.hidden; }
    el('reset').onclick = () => {
      const previous = panelOdds[kind.value];
      delete panelOdds[kind.value];
      try { persist(); } catch { if (previous) panelOdds[kind.value]=previous; msg.textContent='保存失败，请检查浏览器存储空间。'; return; }
      const count = size.value; loadKind(); size.value=count; msg.textContent='已恢复该包的原版抽卡规则。';
    };
    function grantSelectedPack() {
      const k = kind.value, key = k + ':' + size.value, values = draft();
      if (!validPackKey(key) || !validPercentages(values)) return false;
      const previous = panelOdds[k];
      if (custom) panelOdds[k] = values;
      try { persist(); } catch { if(previous) panelOdds[k]=previous; else delete panelOdds[k]; msg.textContent='保存失败，请检查浏览器存储空间。'; return; }
      if (pending && save.currentPack !== key) parkPending();
      save.packs[key] = (save.packs[key] || 0) + 1; save.currentPack=key;
      storeSave(); syncCurrentPack(); counters();
      msg.textContent='已领取'+PACK_KINDS[k].name+'，库存 '+save.packs[key]+' 包。';
      if (pending || save.parked?.[key]) msg.textContent+=' 已预抽的包开完后使用新概率。';
      return true;
    }
    claim.onclick = () => {
      if (busy()) { msg.textContent='请先完成当前开包或弹窗。'; return; }
      grantSelectedPack();
    };
    const autoButton = el('auto'), autoStatus = el('autoStatus');
    let autoTimer = null, autoStart = 0, autoName = '', waitingForName = false;
    function reportAuto(text) {
      if (autoStatus.textContent !== text) autoStatus.textContent = text;
    }
    function stopAuto(reason = '已停止') {
      clearInterval(autoTimer); autoTimer = null; autoName = ''; waitingForName = false;
      autoButton.textContent = '自动开包'; autoButton.setAttribute('aria-label','自动开包');
      autoButton.setAttribute('aria-pressed','false');
      reportAuto(reason + ' · 本次已开 ' + (save.draws - autoStart) + ' 包');
    }
    function stepAuto() {
      if (autoTimer === null) return;
      if (dialog.open) {
        reportAuto(waitingForName ? '输入一次名字，本轮同类卡包会沿用。' : '等待关闭弹窗。');
        return;
      }
      if (opening || swapping || grip || chestBusy) return;
      reportAuto('自动开包中 · 本次已开 ' + (save.draws - autoStart) + ' 包');
      if (!levelDialog.hidden) { byId('levelDialogOk')?.click(); return; }
      if (screen === 'result' && resultSource === 'home') {
        if (canAdvanceResult()) byId('againButton').click();
        return;
      }
      if (screen !== 'home') { reportAuto('回到主页后继续自动开包。'); return; }
      if (progress > 0) return;
      if (!hasPack()) {
        if (ownedPacks().length) syncCurrentPack();
        else if (!el('refill').checked) { stopAuto('库存已开完'); return; }
        else if (!grantSelectedPack()) { stopAuto('无法补包，请检查面板中的概率和存储提示'); return; }
      }
      if (namePackKind() && !pastName && autoName) pastName = autoName;
      if (namePackKind() && pastName) autoName = pastName;
      pouch.click();
      waitingForName = dialog.open && !!byId('pastInput');
    }
    dialog.addEventListener('close', () => {
      if (autoTimer === null || !waitingForName) return;
      waitingForName = false;
      if (pastName) autoName = pastName;
      else stopAuto('已取消名字输入');
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && autoTimer !== null) stopAuto();
    });
    window.addEventListener('pagehide', () => { if (autoTimer !== null) stopAuto(); });
    autoButton.onclick = () => {
      if (autoTimer !== null) { stopAuto(); return; }
      if (screen !== 'home' && !(screen === 'result' && resultSource === 'home') && !busy()) prepareNext();
      autoStart = save.draws;
      autoButton.textContent = '停止开包'; autoButton.setAttribute('aria-label','停止开包');
      autoButton.setAttribute('aria-pressed','true');
      autoTimer = setInterval(stepAuto, 450);
      stepAuto();
    };
    el('toggle').onclick = () => {
      const body=el('body'); body.hidden=!body.hidden; el('toggle').setAttribute('aria-expanded',String(!body.hidden));
    };
    kind.value=save.currentPack.split(':')[0]; kind.onchange=loadKind;
    loadKind(); document.body.append(host);
  }
})();
