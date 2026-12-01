// ==UserScript==
// @name         1000亿分之一 · 卡包面板
// @name:en      One in 100 Billion – Pack Panel
// @name:zh-TW   1000億分之一 · 卡包面板
// @namespace    urn:100bcards:community:pack-panel
// @version      1.2.0
// @description  自定义每种卡包的五档概率，领取卡包，或连续自动开包。
// @description:en Set five rarity chances per pack, claim packs and open them automatically.
// @description:zh-TW 自訂每種卡包的五檔機率、領取卡包或連續自動開包。
// @homepageURL  https://github.com/mesakas/100bcards-panel
// @downloadURL  https://raw.githubusercontent.com/mesakas/100bcards-panel/main/100bcards-panel.user.js
// @updateURL    https://raw.githubusercontent.com/mesakas/100bcards-panel/main/100bcards-panel.user.js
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
    if (existingPanel?.dataset.localized === 'true') { mountCredit(existingPanel); return; }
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

  function panelLanguage(tag) {
    const parts = String(tag || '').toLowerCase().split(/[-_]/);
    if (parts[0] !== 'zh') return 'en';
    if (parts.includes('hans')) return 'zh-Hans';
    return parts.some(p => ['hant','tw','hk','mo'].includes(p)) ? 'zh-Hant' : 'zh-Hans';
  }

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
    let preferred = navigator.languages?.[0] || navigator.language;
    try { preferred = localStorage.getItem('archive-lang') || preferred; } catch {}
    const lang = panelLanguage(preferred);
    const text = (cn, tw, en) => lang === 'en' ? en : lang === 'zh-Hant' ? tw : cn;
    document.documentElement.lang = lang;
    document.title = text('正在加载卡包面板','正在載入卡包面板','Loading Pack Panel');
    status.textContent = text('正在加载游戏和卡包面板…','正在載入遊戲和卡包面板…','Loading the game and Pack Panel…');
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
      message.textContent = text('卡包面板未能加载。可以重试，或继续玩原版。','卡包面板未能載入。可以重試，或繼續玩原版。','Pack Panel could not load. Try again or play the original game.');
      const retry = document.createElement('button');
      retry.textContent = text('重试','重試','Retry');
      retry.onclick = () => location.reload();
      const original = document.createElement('button');
      original.textContent = text('进入原版','進入原版','Play original');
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
    const panelSource = mountPackPanel.toString() + '\nmountPackPanel(' + panelLanguage.toString() + ');';
    const start = match.index + match[0].indexOf('>') + 1;
    const assembled = () => html.slice(0, start) + game + html.slice(start + match[1].length);
    const customOddsLabel = '(LANG === "zh" ? "本包使用自定义概率" : LANG === "zh-Hant" ? "本包使用自訂機率" : "Custom odds for this pack")';
    if (game.includes("host.id = 'pack-config'") && game.includes("id=\"autoStatus\"")) {
      const legacyPanel = /function mountPackPanel\(\)\s*\{[\s\S]*?\n[ \t]*\}\s*\n[ \t]*mountPackPanel\(\);/;
      if (!legacyPanel.test(game)) throw new Error('Unrecognized local panel version');
      game = game.replace(legacyPanel, () => panelSource).replace('custom?"本包使用自定义概率"', () => 'custom?' + customOddsLabel);
      return assembled();
    }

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
      '<p class="odds-sub">${custom?' + customOddsLabel + ':"升级后提升"}</p>');
    const ready = 'window.requestIdleCallback?.(prepareCardBackArt);';
    edit(ready, ready + '\n' + panelSource);
    return assembled();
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
  function mountPackPanel(panelLanguage) {
    const host = document.createElement('aside');
    host.id = 'pack-config';
    host.dataset.localized = 'true';
    const words = {
      controls: ['卡包控制','卡包控制','Pack controls'],
      panel: ['卡包面板','卡包面板','Pack Panel'],
      auto: ['自动开包','自動開包','Auto-open'],
      stop: ['停止开包','停止開包','Stop opening'],
      kind: ['卡包种类','卡包種類','Pack type'],
      size: ['每包张数','每包張數','Cards per pack'],
      odds: ['单张稀有度概率','單張稀有度機率','Rarity odds per card'],
      reset: ['恢复原版','恢復原版','Reset to default'],
      refill: ['自动开包时，库存用完后补领所选包','自動開包時，庫存用完後補領所選包','Refill with the selected pack when inventory is empty'],
      hint: ['点击稀有度可设为 100%。自定义概率随领取保存到该包种；主题缺少对应人物时，从同稀有度补选。','點選稀有度可設為 100%。領取時儲存該包種的自訂機率。主題缺少對應人物時，從相同稀有度補選。','Click a rarity to set it to 100%. Claim a pack to save its odds. If its theme has no matching character, another of the same rarity is chosen.'],
      only: ['只抽 {0}','只抽 {0}','Draw only {0}'],
      chance: ['{0} 概率','{0} 機率','{0} chance'],
      cards: ['{0} 张','{0} 張','{0}'],
      custom: ['自定义','自訂','Custom'],
      original: ['原版规则','原版規則','Default'],
      total: ['合计 {0}%','合計 {0}%','Total {0}%'],
      required: ['，需要合计 100%','，合計須為 100%',' (must total 100%)'],
      claim: ['领取 1 包','領取 1 包','Claim 1 pack'],
      apply: ['应用概率并领取 1 包','套用機率並領取 1 包','Apply odds and claim 1 pack'],
      storage: ['保存失败，请检查浏览器存储空间。','儲存失敗，請檢查瀏覽器儲存空間。','Could not save. Check your browser storage.'],
      restored: ['已恢复该包的原版抽卡规则。','已恢復該包的原版抽卡規則。','Default odds restored for this pack type.'],
      claimed: ['已领取{0}，库存 {1} 包。','已領取{0}，庫存 {1} 包。','Claimed {0}. In stock: {1}.'],
      pending: ['已预抽的包开完后使用新概率。','已預抽的包開完後使用新機率。','The new odds apply after the pre-drawn pack.'],
      busy: ['请先完成当前开包或弹窗。','請先完成目前的開包或關閉彈窗。','Finish opening the current pack or close the dialog first.'],
      stopped: ['已停止','已停止','Stopped'],
      running: ['自动开包中','自動開包中','Auto-opening'],
      opened: ['本次已开 {0} 包','本次已開 {0} 包','Packs opened this run: {0}'],
      name: ['输入一次名字，本轮同类卡包会沿用。','輸入一次名字，本輪同類卡包會沿用。','Enter a name once to reuse it for this run.'],
      dialog: ['等待关闭弹窗。','等待關閉彈窗。','Waiting for the dialog to close.'],
      home: ['回到主页后继续自动开包。','回到首頁後繼續自動開包。','Return to Home to resume auto-opening.'],
      empty: ['库存已开完','庫存已開完','No packs left'],
      refillFailed: ['无法补包，请检查面板中的概率和存储提示','無法補包，請檢查面板中的機率和儲存提示','Could not refill. Check the odds and storage message in the panel.'],
      cancelled: ['已取消名字输入','已取消名字輸入','Name entry cancelled']
    };
    let language = panelLanguage(document.documentElement.lang);
    function t(key, ...args) {
      const index = language === 'en' ? 2 : language === 'zh-Hant' ? 1 : 0;
      return words[key][index].replace(/\{(\d+)\}/g, (_, i) => args[i]);
    }
    const gameText = value => tr(value, language === 'zh-Hans' ? 'zh' : language);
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
      <nav id="controls"><button id="auto" type="button" aria-pressed="false"></button><button id="toggle" type="button" data-copy="panel" aria-expanded="false" aria-controls="body"></button></nav>
      <section id="body" aria-labelledby="toggle" hidden>
        <div class="selectors"><label><span data-copy="kind"></span><select id="kind"></select></label><label><span data-copy="size"></span><select id="size"></select></label></div>
        <header><b data-copy="odds"></b><button id="reset" type="button" data-copy="reset"></button></header>
        <div id="rows"></div><span id="total" aria-live="polite"></span>
        <button id="claim" type="button"></button><p id="message" role="status"></p>
        <label class="refill"><input id="refill" type="checkbox" checked><span data-copy="refill"></span></label>
        <small id="autoStatus" role="status"></small>
        <small data-copy="hint"></small>
      </section>`;
    const el = id => root.getElementById(id);
    const kind = el('kind'), size = el('size'), claim = el('claim'), total = el('total'), msg = el('message');
    const colors = ['#d1cfdb','#91bcff','#c7a0ff','#f7cf76','#ffa2bc'];
    const englishRarity = {N:'Common', R:'Rare', SR:'Super Rare', SSR:'Extremely Rare', UR:'Ultra Rare'};
    const inputs = RARITIES.map((r, i) => {
      const row = document.createElement('div');
      row.className = 'row'; row.style.setProperty('--c', colors[i]);
      row.innerHTML = `<button type="button">${r.key}</button><label for="p${i}"></label><div class="value"><input id="p${i}" type="number" min="0" max="100" step="any"><span>%</span></div>`;
      el('rows').append(row);
      row.querySelector('button').onclick = () => { inputs.forEach((v, j) => v.value = i === j ? 100 : 0); change(); };
      const input = row.querySelector('input'); input.oninput = change; return input;
    });
    for (const [key, pack] of Object.entries(PACK_KINDS)) kind.add(new Option(pack.name, key));
    let custom = false;
    const draft = () => inputs.map(i => i.value === '' ? NaN : Number(i.value));
    let notice = null;
    function showNotice(key = '', pack = '', count = 0, parked = false) {
      notice = {key, pack, count, parked};
      msg.textContent = key ? t(key, pack && gameText(PACK_KINDS[pack].name), count) + (parked ? ' ' + t('pending') : '') : '';
    }
    function change() { custom = true; showNotice(); validate(); }
    function validate() {
      const v = draft(), sum = v.reduce((a,b) => a+b,0), ok = validPercentages(v);
      total.textContent = t(custom ? 'custom' : 'original') + ' · ' + t('total', Number.isFinite(sum) ? +sum.toFixed(6) : '—') + (ok ? '' : t('required'));
      total.classList.toggle('bad', !ok); claim.disabled = !ok;
      claim.textContent = t(custom ? 'apply' : 'claim');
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
      size.replaceChildren(...counts.map(n=>new Option(t('cards',n),String(n))));
      size.value = String(k==='mega' ? 10 : pack.shelf==='normal' || pack.shelf==='blue' ? 3 : 1);
      const values = panelOdds[k] || nativePercents(pack);
      inputs.forEach((input,i) => input.value=values[i]); custom = !!panelOdds[k]; showNotice(); validate();
    }
    function persist() { localStorage.setItem(panelStore, JSON.stringify(panelOdds)); }
    function busy() { return opening || grip || progress>0 || swapping || chestBusy || dialog.open || !levelDialog.hidden; }
    el('reset').onclick = () => {
      const previous = panelOdds[kind.value];
      delete panelOdds[kind.value];
      try { persist(); } catch { if (previous) panelOdds[kind.value]=previous; showNotice('storage'); return; }
      const count = size.value; loadKind(); size.value=count; showNotice('restored');
    };
    function grantSelectedPack() {
      const k = kind.value, key = k + ':' + size.value, values = draft();
      if (!validPackKey(key) || !validPercentages(values)) return false;
      const previous = panelOdds[k];
      if (custom) panelOdds[k] = values;
      try { persist(); } catch { if(previous) panelOdds[k]=previous; else delete panelOdds[k]; showNotice('storage'); return; }
      if (pending && save.currentPack !== key) parkPending();
      save.packs[key] = (save.packs[key] || 0) + 1; save.currentPack=key;
      storeSave(); syncCurrentPack(); counters();
      showNotice('claimed',k,save.packs[key],!!(pending || save.parked?.[key]));
      return true;
    }
    claim.onclick = () => {
      if (busy()) { showNotice('busy'); return; }
      grantSelectedPack();
    };
    const autoButton = el('auto'), autoStatus = el('autoStatus');
    let autoTimer = null, autoStart = 0, autoName = '', waitingForName = false;
    let lastAuto = null;
    function reportAuto(key, count) {
      lastAuto = {key, count};
      const text = t(key) + (count === undefined ? '' : ' · ' + t('opened', count));
      if (autoStatus.textContent !== text) autoStatus.textContent = text;
    }
    function labelAuto() {
      const label = t(autoTimer === null ? 'auto' : 'stop');
      autoButton.textContent = label;
      autoButton.setAttribute('aria-label',label);
      autoButton.setAttribute('aria-pressed',String(autoTimer !== null));
    }
    function stopAuto(reason = 'stopped') {
      clearInterval(autoTimer); autoTimer = null; autoName = ''; waitingForName = false;
      labelAuto();
      reportAuto(reason, save.draws - autoStart);
    }
    function stepAuto() {
      if (autoTimer === null) return;
      if (dialog.open) {
        reportAuto(waitingForName ? 'name' : 'dialog');
        return;
      }
      if (opening || swapping || grip || chestBusy) return;
      reportAuto('running', save.draws - autoStart);
      if (!levelDialog.hidden) { byId('levelDialogOk')?.click(); return; }
      if (screen === 'result' && resultSource === 'home') {
        if (canAdvanceResult()) byId('againButton').click();
        return;
      }
      if (screen !== 'home') { reportAuto('home'); return; }
      if (progress > 0) return;
      if (!hasPack()) {
        if (ownedPacks().length) syncCurrentPack();
        else if (!el('refill').checked) { stopAuto('empty'); return; }
        else if (!grantSelectedPack()) { stopAuto('refillFailed'); return; }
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
      else stopAuto('cancelled');
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && autoTimer !== null) stopAuto();
    });
    window.addEventListener('pagehide', () => { if (autoTimer !== null) stopAuto(); });
    autoButton.onclick = () => {
      if (autoTimer !== null) { stopAuto(); return; }
      if (screen !== 'home' && !(screen === 'result' && resultSource === 'home') && !busy()) prepareNext();
      autoStart = save.draws;
      autoTimer = setInterval(stepAuto, 450);
      labelAuto();
      stepAuto();
    };
    el('toggle').onclick = () => {
      const body=el('body'); body.hidden=!body.hidden; el('toggle').setAttribute('aria-expanded',String(!body.hidden));
    };
    kind.value=save.currentPack.split(':')[0]; kind.onchange=loadKind;
    function renderLanguage() {
      language = panelLanguage(document.documentElement.lang);
      host.lang = language;
      root.querySelectorAll('[data-copy]').forEach(node => node.textContent = t(node.dataset.copy));
      el('controls').setAttribute('aria-label', t('controls'));
      el('toggle').setAttribute('aria-label', t('panel'));
      for (const option of kind.options) option.textContent = gameText(PACK_KINDS[option.value].name);
      for (const option of size.options) option.textContent = t('cards', option.value);
      RARITIES.forEach((r, i) => {
        const row = inputs[i].closest('.row');
        const only = row.querySelector('button');
        only.title = t('only', r.key);
        only.setAttribute('aria-label', only.title);
        inputs[i].setAttribute('aria-label', t('chance', r.key));
        row.querySelector('label').textContent = language === 'en' ? englishRarity[r.key] : gameText(r.label);
      });
      labelAuto();
      validate();
      if (notice) showNotice(notice.key, notice.pack, notice.count, notice.parked);
      if (lastAuto) reportAuto(lastAuto.key, lastAuto.count);
    }
    loadKind(); renderLanguage(); document.body.append(host);
    new MutationObserver(renderLanguage).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
  }
})();
