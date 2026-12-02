// ==UserScript==
// @name         1000亿分之一 · 卡包面板
// @name:en      One in 100 Billion – Pack Panel
// @name:zh-TW   1000億分之一 · 卡包面板
// @namespace    urn:100bcards:community:pack-panel
// @version      1.3.0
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
    if (existingPanel?.dataset.localized === 'true') { mountCoffeeFooter(existingPanel); return; }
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
      mountCoffeeFooter(panel);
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

  function mountCoffeeFooter(panel) {
    const root = panel.shadowRoot;
    const body = root?.getElementById('body');
    if (!body || root.getElementById('coffeeButton')) return;
    const footer = root.getElementById('panelCredit') || document.createElement('footer');
    footer.id = 'panelCredit';
    footer.removeAttribute('style');
    footer.removeAttribute('lang');
    footer.innerHTML = `<button id="coffeeButton" type="button" aria-haspopup="dialog" aria-controls="coffeeDialog" data-coffee="button"></button><span lang="en">Power By @XiaoMing</span>`;
    body.append(footer);

    const popup = document.createElement('dialog');
    popup.id = 'coffeeDialog';
    popup.setAttribute('aria-labelledby', 'coffeeTitle');
    popup.setAttribute('aria-describedby', 'coffeeAmount');
    popup.innerHTML = `
      <div class="coffee-heading"><h2 id="coffeeTitle" data-coffee="title"></h2>
        <button type="button" id="coffeeClose" autofocus data-coffee="close"></button></div>
      <p id="coffeeAmount" data-coffee="amount"></p>
      <div class="coffee-methods">
        <figure><figcaption data-coffee="alipay"></figcaption><img class="coffee-code" data-resource="alipay" alt=""></figure>
        <figure><figcaption data-coffee="wechatPay"></figcaption><img class="coffee-code" data-resource="wechatPay" alt=""></figure>
      </div>`;
    const css = document.createElement('style');
    css.textContent = `
      #panelCredit{display:grid;justify-items:center;gap:8px;margin-top:14px;padding-top:12px;border-top:1px solid #514859;color:#bfb5c9;font-size:11px}
      #coffeeButton,#coffeeClose{border:1px solid #716180;border-radius:8px;background:#30283d;color:#f6efff;cursor:pointer}
      #coffeeButton{padding:7px 14px;font-size:13px}#coffeeButton:hover,#coffeeClose:hover{background:#443550}
      #coffeeDialog{margin:auto;width:min(540px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;overscroll-behavior:contain;padding:20px;border:1px solid #776787;border-radius:16px;background:#211c2b;color:#f7f4ff;text-align:left}
      #coffeeDialog::backdrop{background:rgb(14 10 20 / 72%)}
      .coffee-heading{display:flex;align-items:center;justify-content:space-between;gap:12px}
      #coffeeTitle{margin:0;font-size:20px;line-height:1.25}#coffeeClose{padding:5px 10px;font-size:13px}
      #coffeeAmount{margin:8px 0 16px;color:#d4c9dd;font-size:14px}
      .coffee-methods{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
      .coffee-methods figure{margin:0}.coffee-methods figcaption{margin:0 0 6px;font-weight:600}
      .coffee-code{display:block;width:100%;height:auto;aspect-ratio:1;background:white;border-radius:8px}
      @media(max-width:480px){.coffee-methods{grid-template-columns:minmax(0,218px);justify-content:center}#coffeeDialog{width:min(300px,calc(100vw - 24px));padding:16px}}
    `;
    root.append(css, popup);
    const copy = {
      button: ['点这里请我喝咖啡~','點這裡請我喝咖啡~','Buy me a coffee'],
      title: ['请我喝一杯咖啡','請我喝一杯咖啡','Buy me a coffee'],
      amount: ['每杯 6 元。用支付宝或微信扫描对应的收款码。','每杯 6 元。用支付寶或微信掃描對應的收款碼。','CNY 6 per coffee. Scan a code with its matching payment app.'],
      close: ['关闭','關閉','Close'],
      alipay: ['支付宝','支付寶','Alipay'],
      wechatPay: ['微信支付','微信支付','WeChat Pay']
    };
    function translate() {
      const lang = panelLanguage(document.documentElement.lang);
      const index = lang === 'en' ? 2 : lang === 'zh-Hant' ? 1 : 0;
      for (const node of root.querySelectorAll('[data-coffee]')) node.textContent = copy[node.dataset.coffee][index];
    }
    translate();
    new MutationObserver(translate).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
    const button = root.getElementById('coffeeButton');
    button.onclick = () => {
      for (const img of popup.querySelectorAll('img:not([src])')) img.src = coffeeCodes()[img.dataset.resource];
      popup.showModal();
    };
    root.getElementById('coffeeClose').onclick = () => popup.close();
    popup.addEventListener('click', event => {
      if (event.target !== popup) return;
      const r = popup.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) popup.close();
    });
    popup.addEventListener('keydown', event => event.stopPropagation());
    popup.addEventListener('close', () => button.focus());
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
      if (el('coffeeDialog')?.open) { reportAuto('dialog'); return; }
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

  // Standalone QR previews from the original payment posters in assets/.
  function coffeeCodes() {
    return {
      alipay: 'data:image/webp;base64,UklGRhpcAABXRUJQVlA4WAoAAAAgAAAAZwEAZwEASUNDUMgBAAAAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADZWUDggLFoAAFAIAZ0BKmgBaAE+DQSBQIPHEgAAGJZ0v/e1hbwfS6mOqL4h7QZ9lNxzyf4tftH8ItgfsH433r+uPJj44/v35Df4z6Ff4v7QPmZ+Yf9z7g36ff2b+pftR/ce5r+uXqA/kv9o/1P+l91z/a/sV7pvpA+QD9VPV6/5Xsh/tx7AH7Hel1+1Pwc/s5/1/798Bv80/r/3ufIBvjHjT+RfhN+rn6+fkDxG+h/3j9Pv7d/af8X7n/jf1H9U/EH+5f3r/E/gfhP+N/sfNL+XfVb59/bf1L/tH+B/wP3x/kP8D+MX9v/ovsP/Hfv/+K/EL9UPoI/KP47/MvxO/tv+C/v339wJeUdAX4V/H/63/dP8f/Xv7v/uv7z/8fsb+u/xf40+6/1n/tn4ifQB/C/4t/Tf7N+tX9g/5H7//ofjr/SP/B7Av8T/mP9j/u/+m/vP+D/+P7//sN/Qf4z/Hfsn/g//t8dfzz/G/7X/Nf6X/L/63/w/gV/GP5R/a/7R/l/8f/dP+//n//f+U3r7/bL/3e5H+tH/g/P8D8umLXhulZA2bslV4XtAL4HZlAF8DsygC2AzEZDlYqPUWyiwdN9ujA0l7QgIi0UjI7tooPVz81GTBKZI7Sts3wBHORf+rb1H3Mt5SbTZDBMm+xJ+m9Wf610kMWDKEBi9elE74CmaWgQj3RRBJOu1oWT8vFg9E9n2NMUy4EMF6WM7SVGCf8888kTEiM9p7E/hzenI/OiSgowcXLl9/f4+2K2kOwOJiXHMRA1TCGufGlBA2yaRe23eEelwBXVk0uy2pl2BY6me8cfmE8YOHXxFfNcyD9P4rS/4jCScWZJV6vw293FN4cF0PuNRgEgPOGsPabH1q/46Ax/g5T2XaipQ4hMhMpKgM6thTvzDU9n6tqmTlxae0Agt47x/nf+aEnLWT1u6h7PbF/JMLDKHOfTAx9rz23qmqwvV9rJVjxWMLFMStQTW00RmJc2kzoB+CW+btzVQM/IJ9VH1xJHzRLIB9MOZ2mH07I1CJJh1Z/wLTjS5V3c1x/xM0+5DAOethfMfgYoeLpTWgJuImG43ILc7LePkdn3qmbZL5ZMSrrSCd7rQVtXF6oafgGON1DG0im9hr34d8nIOrNCuHhPVrOLta3ljzbQUVKDjw0FCfx9pM3nMPIgF/Fpi11AMNku3yuk3MIvNQqA9o7aAAkPxQgItpG8qTZcKtOzEf4BmEfeoyyAlBBlBWecPXt6s38bZGmzjMq7OQJ3U6BUJid/2CDgVVy1cMGrSvTLGKTEcGHwDTMf77O0kYg2HBLApY/ioUjk4tba1gBuC8srZY1Pc4pLLMWTZdMk2xVOFOPUXalh6DUBXxrs4BivgawIDvg+BknmZ5nSpHZVorU56s5h7s/4H8iNgHMSGOtg+OF9OUg2baBgn6E1c4Yu29gzhllwittokVL9tPI6oOrPZXl+DRgjQbt1kzZe+DY7AY9bs3UUBZRAFk/EKE5vf4lJqhGgzy0PeHzB1wejos28aVrIB29Su8guIpqLXfGeDjEcDetH2e4aU4qd24ObTfKFSPD4oHZcpEQz4m1ea+vxCTgfPKh62dqeOOdsHZFDmjKdJ8S5MLMWPGTN7zSrwnLSpnOz65QAodDzImnbYLd3MXl1jqOWy1kUWUgFRxoc3PaWbr3MCUQRRpY5PaN7hVKQBIzynzJWY5HJD9N2b9OQHD48dYDa0ABt/N3P+9TTSXhVmpMxQTeRn+DlgG7txKZBsO1xzxood/ZNLAebKmT0ZdyJnFg7yQBeyZqDMqCN36gKymSkbAFW7xsUeG9nlg0yNax6UjbE2UvbISHUqmkS4eOJr0lyA3a7qxjSCAQOFmNl551GQz8madLITPPt5u1NH8EMpgZvqYLrJyLWDu0kavWYrh0OJCyVH5MvIkM03tC/QA4VEykiJVj2AHUDeW2qxVWqjURpEzwyVS3APPpiwXvQjFSBZ+hXxdu9o4J4PwTUm90zVP5aGoqYDbCOoU4XYaZ9SwRTl1imuC0HbWZUroa97TN8DH7sFirwwAXbjAn0RnaoQ/URX2PekOBar4hs+ffPdj7vVy1jrNubwHBtmaeNCLRMlIU+aH3KsH/kEp1xPPUqzCgIvdWOuggvtsKtPUVM0B+l8+iegxdKxZlLxUuOVqaUKgfvQKcZQlj6eTHzgNDKZP0/9Jhlo0Eb4JvvEbyaqH/YoNoKGDsNa60qkDpMJWKU0VWs9xlJi0Cps21245h4+tM6lzh68QrEl4kbXj2aD976SQqNR8/SaXT2Gu5bRZAzFj++hbdEyyhj07M7XTc1F71Bc4sRXnhvjAQnnE14+cBCmyD7yRGXY5vIOX8cS/RNdUuDz65qIhrI5x1kJR0cmGu0TJ9kGttZGqP+r0a8zxAWXIIgpcfo3E5gF9hkz5eORaCv5FCRAruyklvJOV+dsMBblfvBChuGq/Dihnl7dJgaiXpSpLpiYcl/PCrgzDkPs94Em2wS6URt02RItbJjc2RA7h4+x0YUnlqMjzB2PWFLTEG458GAi90pXRGf4itLvYVyT6OpBWxZo5Zi27qVRVLCPVn6QRf7IyXHcTO8jGp3dXqRL3X5lG8eArS9qUtXf91HS1uQfFWX7uKUsMvMPc8XNRfLJa2RIFEecY+1eEcV6cPil6m0HST9XQH4Hb3oNvsz1LdsrsLdJTi4YuSC+tlkxl3P5FcPl+lpCuly7P8UPa+5h0eoFjtambQfMEQn13vzSdoZegBAWiuS8eo9t0NFcl49R7boDu1K5LxwxhWtVTn3T8j5lyPRzdZRilND5JHIMmBaAokkEo+jx4C4FisbHP4o9149R7bFAAPKJSwGeSJhiU3cml/Ag6nIvzzOs3JiZlWihSde9QnjLzi5sdIQ+WS+wqk690WuNiB3ZGElpcsNbUCybt5fMtIODvBT//PgYc8pOlExyzjVVJLpsN20xRlJeq50pUh3M8qcGYfrAqwf//9zVJt6Nptek01tFSsQ/88CuuDg1gJWDVGSdOZ3USCpCMHhJ16plUM1B904CGlR8JkMYdrBgReNs0mWLdEUDwDkv30gbb7OTfnLfprB4wDED5Apypg8qCJZyb85LLXtiorqt0QRy3+7Grx1KQHkw8ylMEKOT/iMZU8t9QfLy/t4riucDvVul3HMbZDfpJpwPanHOPVpNXAM0e+cl6ciTB2AQIjkfDTZTYB523RjNbnX4sqddDZuHwe2QnJ7KjJrBdEy0KDS6hxJoMgWkesuVK78olc8Pf/7ZY62Z3gazZl0GM8K2ZemY01HIcxvtLaj7hXAKKfX86e3pd4K4m4SRKCwNGvuLwqaJ0kY5AE9qicG7HpwdTE7vl171KrMnTDyV1ZRJSMFycioh8FiePxQ6UKl710q2waxovsm5HTiXifpjyGPWWUf8qcJHuvseIZBNn+72vam/cdT2DH2EDGONWcPQ2zmTPip498TViNp9OR6PkeMAoVbfe4G4eUsjy21fcLoHvdUGrU241xMjiBJWCAVWo7KyaLdu+eJXxF3V93WVFMDNCbgOlI9mbWPovc6cWtAVulgxx2b2n2K1RZ0kfJHrkfZYEZilHGWlTS8W+FDa4cjrjVt69V/1iOMx2cQH+PBagBW41I3p/d5KzdTMlYv1B0LHzs5sMRff8vGhT6b10fAkYB21wCC4SzxT08IH1p36OCD4x0Fx9JvH6sAS2n7ulu2sluL0fRiA3f/35eyC4CX/+yQ/j1Mu15O+CbVREjIEdxqN1Cp0PcDYvPoSPMLo44MGFtwopE7fainsyJLub81fw8EEKK66yE7Rk8vvqurZ6Wgfh0zG2iUanDT9P4wGdPWkJ2gn/h4inGLSoWPwCxCglnx+eP4LG22540r+ACf5vXSJCww8mlYvlwVwyGtzZVeFafRh6BUidcmdyux2DK/CquLspv34+dnHk2w/y1aMnvD1wJXMmD4ZdFaVuKipuG/zbMfjJ/0vn6MtV4K8En6+FYBfLGh/G9WLHeHYkyBWXGKQpYqF98ZHU7J3jdMU+0N5tH9uzyMHcDuPlblj0rx6CzhRG8Qw6PjGvikRdZwvbfalWHB9cei/J7zYP8uRTkjFhsq3C+GgY2A+FDWeut6YRU0lzjhHYjP0rChxbreqDHEBW7rkXDkb15axoRSjjrhnTc2Md1uE5rhTCJkeAqC9vgvtpc/A5wi8IGsXf5gfi/bh5Fum4uUkM036ApsSWvLol9mctuE1T5eml8eD3YKilkuZhq2Q7/ZTuRc8m8F07khTnqDzUSZbdM6M2+pyyOQ9yqTQj4rLYcthm4ARgvpTar+UqrkK9xVJDIrPtCobPBT95K7nVM8+41jCN7/vhi1LOWVhLY8EBRq+DyCMR8Y1FHOFkTw8aW13vgnH7otoZLqkZkkubHL/RAt25E1G1/dyN3C5HwGp/855Zg9IQsODfCqORCG/jTMG9m8eQbMPG1LXvsaNiIYmybx8dj1TjIPA/pu7FTCiMrFFpNwOVQLE9Dbj5sXBgRHGuSIwHZuB3U+1w/cZOI8M2mVFoijx8aW4QiAhnQv90efIzQ8HhxajxJ5v63AhbDH8GpMGOBFux5EFTkZ68W+ifJKX4xlgLvhUB8D2FVba2aZyYoQNGuB4PZBjdV64vngVLarxoP3w/oba0e1MdsHYM+QRcBZ9/yXXCB0VZMOSexPgY4Dm60jJzDFGJ1uVHAqcjXOBY3yBr6/Wy75qrOmaCJV9SYq/nM/y0dv6YfoKM1IgpuBzwXcJDRL0Y0Urk1uufuC+Bqtc/k+YSbnMAL96RTfndDhWj/oErnBVhVSt1QWJq/LUIsA4z/+KDCPoZAeMSc9vUjqyNhzhZTMixfVfLLQW5KzwzXtvlnCYQOucs6ywOZ4+0SA2+BZdfhIWJNUctKeLbmJTJBVMhpsoacmJcQFGOJ1RtaMRjP622CC2XPc3VTh+QLs1xtQrEOilS4bhDuYt1M7ZWcwtL0VejdEoHvzJzF8Gu1TisoYCHI8yDKgHDjfbTtoihkgF8zu5VysYITJmBWeJwwq+pfQnXvtlPuhBxzvETsltLeQsXoUgHXeewERBGSpA7VIgXrr7zjYlKRe2aXNI+FJh6g5BVeF36LeHzb8mFhZP2A3hm5UOolRrKGwVFJ3GZBXhGoLffiKXyactLN7u1sWJc9A3SOfQBP8fYV2poVoplSfM5J/yar+FK8DaayBgHvm1Lo2ejczYYUTnKyKpLPWi0O084dbHHKjpRbtulNUr2XZY0a5Drcj+aZPhzKcvlhgUOJUk+H3ma43mAZyZpXljRtlJGRBeLMIH35x2jLtSYf3fZFHlZqq1kQOGCisdKOOiTJl1K481Peq5wD4MJA4PlJR4U9dE/+roOaALlj2LuDKpe924tiKlqQbLDXtjoGYr/UKwV90IJqU/oiZDwbJ4LOAnycc1T9UUu4YHnN3k/dvPMbjzNVeprI+fpO9kNvLX9SMltsO7DsnCPhIyoykZ1o/1BaxT9an26QYoUHjAk+HgLfGYvIc9NAP2VjzI5a+b1FsNhLk9y+9Ah1BmgpQEJN0qio8lwp7mnSzaMXSbWksgJJWKh0nw2c7/MbJw3vRzn2F2/pbt+h26NMWc+6F7ltUljtwNX1BA2FyNfxHTtAIAglk3jNILKKNqsF9arvkzTDcBL8FCHHSvvOZrDjOw6VErEwrd5hxzigbA3PLi1wKX3l7Dya8VeD5NCmTyOleEUPynPw77iXGIOYvhETo7wlTswxsfiC7GsjSHBXgJP/nqZ7ZLt7VQXq/e4s3UQzt0FVRATa/EW/LWDlsKUISnRHd3ksGzhG5qXGuTdzH/99eWFkGsNk+RaOWr4MVyAtgAQIZ+/9DSZB/GkBcT/LVJCsG/c6Td6qtuj5qiv4QMwfnsCvasKeJcD9cTRHOlEolETNbQgHyFRPZcMlisSSgtkLNZefBCv/BfN7mvByMhao/zIInvIonK7w+ZFQc0j4QcUY+pMe1w45c0aE6Z2yZiT0OUl3lWbONBsIyNFCFkngdHyXwUEPOEA0DzFZTZ0tu4ltdNu0KN0EEVmc0OtWDEAXwnCq2fQRmRio4HQ8Ry1RR7ydMfeYbgiE0fhmKcL3xV7sQJ/9WtfqwYWVplmoy7IYnBRWqA0rW9ZzBH6Jua1MZBJZSI/7YEkNFRZIsJqMZ+sAFgc/19Ya0bCKZZg9XQcxGk5s5YIMNIOzNIfRtO6G0XUxJJUaYzt7ELaLS96pOR5nUq8tuk0aeBM4CANIrF2HWWSjA3RrGKpSmYP98i1ZZnqg36RIzuouZW67YK+pITa3G8gTDZP2CHtDvOuDKoT1lyJ4hGrOrElv2eOW0DmcDuQ/0l3of2Qw3m2g/IrVQkZSOupCHugihj4d7WLeNgJeRqiilJ0z9pnlwyndMqCQSSaHwPt9zzujANgjjq8xlBBThMOZ/eteRg49i023Eh2JyoLXanC6hrUK4FuVz0kUun8suVj0GSzIR/jWUloaPG2szhqGu7BSKG2q8cX2dhN7F+dUeoUCpCTLRa/BaWi20SPI3VWJCuy0YLNWIwyMJHCQImNFiFtJPKSVwmyRdrw5I0URvkn0iLnu6QdBV1RtrGp6ZNO0Z8vNOA6G+Y1OXHkRWxA2nVioKcngrL+P3IV/2khTBf9QZeWvNoHDbZNAnouIlrTITgyNLcoXJlUK/JnQ/4Onhf8bqB0aJmzqS7JiiFx/udXS0me+eVKzUs+Xbo628+7qak6ItPpLJmMm6pgQPxV7tQmfZd9a9OuhM2bz3PiSYCj0d7g3GM+80S+zC0EWX0uNZNAsllGb4zP1fY2iXfF5zCfrHBZQYs4XKOHYimFe7QE/Ml1OaXL2fje0uB62Jurs54dOAoEg+qWouFwuSV/B84GrC4jTaC91CuI4Wdv9LK0RzOVfdnGrje3zBLV6Dje/Wciof43hMI/WpJbw05q4z7mWXWrSTm81qSK8VBs43d20FckBrY2Gdtl0o7oD8jIOLZT7u0jlleZkZ1GZKmpub1gKIvcEl2AeMhI4r45ZGNxWogq29UMcoB4/xaoL14hbXWYU/TeSG06sUXRDpDMM61oGvFxivT5F/F+uQA97Z0JugWa8EAHibulTVzF05w1EAcA96WIEsh1js1oIdF83R9CTWruCOIiycJfw9dA4I73J2Ra9omMolpOrPYvN8yiP2j/HZ7OcpCrtqOQPFGpSvwS2qDS+c6Sq6wGSCiwv4yvNzRbYra4tBXqBJnNB8zGYjL0TI0+5W0T0u2jVnsa3GhSFCwt/aa4mrBk3AqjkAAN5AtR/YBBZOwa6u46SHf4SYV1CqUeQhtgBi0r4hR9uT5b7Rfc2tVSQQzDGaJIeC3qzZVoa78yByDEECdOmQr7iWCmu8TifD46t5SP0jB4+B9Y5GIdM/q2SN5+py4hmnyAjoN3YetCD9ExHwU6jJ6HS/Q2bzIOmgghuMSHIjRuGjEMYk2+DHg4bYi2cdHlGZIK++ndIcfsra4MC5zypeX2RfGIubucJgThRGWqDkgqJnc8QKtPCGOigozJzsEmQoP1lUeDhUTYURz/WW3EsHU6nyVJBvd3xUcy/qfm0GSAecFCSdNtOFlol4aW0VCCc4WJj9pK0sBrsT0rTObEXBn3XMjztUrdUEDHVzYV0NtuskQqygPLtDUQ/gXRG3cWJdeRMvqqBVt19G18KBhsZEEPNJ1rTFmBAK/sTrdWrLUM7/tnaxN8z2so79UzMxMc+rRBUAk6zRnnRMLaq0RME4ueptLJ9MdTwdL3riFF4NCwviuKkJ2W/LCptOsNI9ES3JAH5sy4Z2uAAOlQWCxm3lE7pxbtXhYQFB0dAuJlWBveM9iw4z6T0LYam1lzgYyhW6y5f9SvTITeOomUfWCbDa4X+vNGb1U7aNm0YuFPvLX5YFMnwgVeFLImv62eVci9RD9TlQTKNtWi+HKiL0+g6+mcddcrv3UyTAXwCmQkoJJsMo5lVfYaMR5k0aKikzPBDw4XCCmhESOvpYi+3QVwL0CSHyq6tfG86nIryywDSCsomXsUFnoijDsHrdZV+qA/5uOgarUkI7JIXU20VjQbEDMcrwGP2/k5o6LC+2psAnr98I3CI7vzbi6tdp+K/gaTVKr1F+1+AKhrB7WQE+KZDMWnaUCHVB/BYQGMRHTV/1M4Pki4pAZiYIGFukD9POedYzpf/oe7BmjtduBjMclJo/3Ez7YQrUCxuHS4Xo3/kvs/zRyCoeWm9L/dAB4out9OOz/8UgR0qRF+vyIPyWeGiYf8Z/kqCPduOMMkQ4kyyR+JMI+MBG73ZtzBzrIjce0Z5Lcs04G/8T45d7v9Udz7Rmz8/t6L7JZNgmoSahmQA+ysH9EDJLxwpHhJlBkcDFKI7C3XJbTefCNJI+VXsvb1mgSlfuf9bj4t9q+6zlkN13Kunb4ErWRfP4C9X/+3bIxuiLVwgc8O2S0xl6N1X8w43JNZvzXYcdkULmMJQj73uJaN/25XtWQznByHM1kyGfh+dfnWCDtu+F/UV6/huNYfWTdoFNrW7MxCzm3aqEfnvwUF4sEkVLUfi5jV1gSzaDHbQbDdaH6uE5JcHf02OYeCSbZIgp68qAN1M14SwUhYhTcMLnfIM2/56N71mUy555yUy2wE4x7nRdJYyq7GQDNh5zHaWqjeZDHCW0z9qF17VuN0DUu3hvDPNZsfEvUZowG1A6pyyZEFwwcAG4+TcAnuSy9EdbV6TGTaY01pKxy7UActb/WsyTWaMBpmtGPzLMvNNKtzhv3/doDxviX5snUyqSzTwjmcbUlIaUVbfF53npCQiEGFkHhG18sdvROUy2IqZlxX6UMx4nvjyKZP8FBXyctnK1Hrg90qj7XJvmOHdCevX2up05KIcxkFP8qHm8F6Yu0UsKnq+H6IykNns8z35CG7BwRoEpzZIDK6dtqr3esAXRdpYETY8rCzcfFMOQpHoPnJgFzWotTA77qArA/+RtnjG+Gl+0KSzB598rqtiE3w0s8YGETLrS/XgpUCKXgLazU92XxA/RlunDyAfhpPnL/va5oykGUkY69ztbzSZc2HWwgG285+RFBh1YgHqLhwJkp6yOHxL/rA1OfjHVU/YRkJyZcxJ+4gcLnQZmVLRJqHpYNApQcrQMFvILSi7PZ1m2jYR2hNcsvl+Ol4lIO63ADhefImlG/CYB2dx5e2h+wX0OnHrDFtW5+94e2GAx3uQY5PyTNVpbvJ5EUV11ueaw48IAvpv8J1TDNc+tzSRTNoraa406RcSpOxrzoTM9QFX7O2J7gDGgPxXdaqbPcE+wjqxB/5z0vZyZQYZeY/7UWPBlTq3h9qVcm/Y/nZ2jCDx4m/vohcvM+SkqjKiF4/w4O5aH+hpjosDgSaoEAsaQTigVh7DZugTG+fe4mSROGH4cQNWTJNOWjOxtNchqj+v+/QSJtx8Sj8mRfEMWwzDt7V2DPExUXLyRAURnG2oa31ursZfE5wRrIEc06HVAvTZMjr92NI10M6DPZFe0MhnWYsjTGIQkU56KilT+uRW28S0bknpmUduyn2JsdRBfaOM7NmopneKoMSBrq6715u8Yc9PEMSrPTDFev1zdpplbjTgxpleXg6ekoieZF3gXhkVplI+RIDqLFTAcriff9EdCuzfwg+PnmJhnX6F3e+jT0Kp5h08Mhbih7xQ4vrX47FwTuA4sYrxveTzvpNj4yU1LK+GxEvjB3Nd6fRcebu2+P3jQw5or7+M0JEhh+pjCWsUFCPlSCJl9I4RJbiRueXB3AUxSgiB6iImT/w3o8jf2p4NjMGse/XOlt5OM50hkLY6Aq1rrbTdWKFlG2AtvGSiUvx9QyYw+N6FSvBKa+AbNgHi7qxwOMf7Nhm3oeCskRpi/bSxSIF4SMPPv1GrAZkqTRkyDEooqMFKj30D1TBsrXXyBHvVYH2oJzrmY8k3urFg6Dd4ClXCGRxDKm2U5CK/mdy3VpU92eoVPM1Vbzcfae5jfYLVSf+QQ90eaMgK02foPaHt6eIXDhrJ9FhQ3UGRh6NCrHfyuBxN+llMT+4mhlPJT2LoLS2FLZUXK/a3ZSUg5HFWX/IOJ1Xija7zFSQTypZioc3MRt8JKz9IovKyzQgQnVuq4a1N5lCTbtf9sckc5OBxH4AYqLW23eCUaqnYslCN+wNYZibnf0Atd9ZUG21KPRwhoqaBYL1HSwCZ3y4Y3qxme40VQrY53noQoe5TwBi0l8GIdBGbvhbV+NPB9akIz/EFpPki51qLcuHtRnj3yAo0wMmzu5vEepPew80VCD+4csq1u+gysGkgokVuiOJdDZwc91l+ogWQYS+25YG9ywNghM38+awG/RkLdvwxexbt2K0ilPCjfTnEUYez3SetFfzmY6XD+oNIIZJFzLdS8IfJjqKb+rvW8ecuJfJt7hDJsLUobwuX0NYG5s+bHN9WVH9UR0Kbeu0zGXxTPjEUHrda8nknn3zVCPGHCmMmZgOS4FpW7AwVqWG/7ttBidkSBP9u4J9lt7swbfrBw7AR4GBOcTpGlaDPBvJKT1B/XOBPB1jwvkw5fiD38sccMaCktRJYcSHOWkC1e7djZEWxEC0qw4dD6Vp8/IwSMq3B1X5TKDWua4S1zinJ13LbZwFihGsyr8OgT3B6pLfDXL/PEP7AXqI2uKvwxd0S9JcJaQNpwR3eyZ9et9Hfl7C9c9xCEpMfD4kZ7Xk5UJOs8pKqk4RRTEC9peQWNt7e4cp7BYxEnqRkJcY4ZfXyM/oNbPQ9Xm56zN91Q3j/nOKN7xuKVSHJrJDgnQXpL27IsNvzD+lvuBikcO+GWAGQV1WbFwKGwslOsKR4igF9nehuSXY/zpwDjats0fHlWU/F4kipaANql1UZJ/gGvxfUJxC1I/6Q3xkhuWuZwCfaGnY2vq4qyXYKS5KY1v1bqkUWgZys73jXSYK3Gs6/L5iu8z4fpWbn4VOZ8x9YODZfUdq00rf6bb4TvMW2OuxyQWXpY2YvyLlCclsM3JEL3oePLCGqK94MMBe/XTzjpzvtZVVkZddEX76fHDpmRZJRRGN04vR+uFxAJjD1uY6pp5jl/IOx0LEOCWpB0R6dDCATkOiWwj03ZC1tY5xJGQN+oTFCnYxB6mGr1CMxfKrJbVXnLMYFJAFySfSRE3WOp1nIPEjdB153wVx/38U0+gmf2kNGFE8Oka3AVUOPJJDO583et9pTkVzTaZCuLWvaycDGMzFkUjBo2vZt9u/zMmBC1P2phO1aqQc0eQA0TWsjRn/UJt78HH8VLneZdB5OpNo4GxKJkE9QikW/nfi8Vv+cVLDdeIWgZ/lGxVSZJV0VKJZy1JMHpwNk5/rznNxMnA0Qpxv50SValvo5BI3KRmVD4wPf/VNAzUNDmIMhnGWtDY6n2s+g6K9t/fMeRkUogOTDQKlg9LecOdYA5iZOLblvGwpbsrS+xcHY5bToJbYNWyuIsLVTXc2e5SIbebwH3wluJ0V7+B524X9QxjLcKUcR8/iCdGf1Mclk/NsXvvg6kYb7KQFoh9nuVaaFQkZ6Az8xpyUzcPipHon8Es/AITK1mF5D9edvVQQh3/3GdY64Qx73wFWVZSz1VSh40E8XiC2TyTRmwM4aBaXq5D8jZO+SnBlKL1m+MmJK0mdJcXTkytGKFXfwq/dI8tuwR4MG8w5JxTFlQhGN8wZqohtzICFsIhqblhDzy1xoabST9C4hNSjoadUvp3Z25X9qMKNVocCIEpXXOY9Zyd0cAJtXhLnfaKlqXaFhiKDQzb3nMskXH//8YHFPbiShmpPIeas135sNDotD54cU8Ydv6oNFliFmub/+vS0O5VMW33wjasL/8y6BsXrAl3o2npSYzo0qGDKQ8y87NEPQzYGKDKCuSWzZm3H1AOFe2aaWw0ogr1OmEbfXT/4dvTRFuh1q9itCV6wwLqhQ9u78PFZeo9Bg8nQCoWXpDNehKXNX2dqBdkWFdGyhJy/CwHPIBUHdc/QJhEvx0Ddt+7Vq9gQKE4T2AN5O+p7jFKzfrHx1JS0cpaJqNIu9OwsgLp9YBRojoa0ZZ7Q2fAVtxHpZfAyJ1FxiTuK1n83g3ULlSEqnLJaoQoRn+7X6t9zUmDKbC9EvtnYdgu1nlfiqad+bt4ZnTOgBm18i2uUIKscGt2eVgR7VaMrJcHV1dATAvLtewkPbFRicVn4AoZN94bCvvMAkfwTpkjsZn2fQUU0ronkUpwMrfQR+I2SOYl9GH+qaoDRdDopDGVMWSjO1nOw1cvj5ABd9ItiIe+eIpBclLeWxV3ndPt46wSniK711bQGiinfejnABoa3rFQSPs9IJpxpF4dXPvOV0G96+5oOUuXjSNUhi1o5bwPJnTjBOg7YL0uWhIrxoCgTI4VWgNA8HOf14ku0iZ5hJiQRH75kvu2hZuQzwRVbUbVTiyFmxr2EvwBNrM38zRzIRXIS3bGakxFR1bbbs5ssoOlOR3l2QWztbk5Zl+bN4Iq1p0DlHQJpxoJjcZviWwedDyR9kLuYR2xWk+rvKwRZuPd67Bv6YOm0awzTw7CCrv2eBwDbjztKA3EwUjJ3dV0dapYpLpkN1zCxfGfEVMjowdM3rG9BytOqaVAqspoX4XwX3afCxxdAjLdl8juOS7kgLxkKVPiZFOD4gqvpzOU4FiC6+TW3Ebenu2myIZVR7ahP+YZj35gr58de3bc//wgrrM1yYNufBY3Lxhaj+JkcCjcWphZCibFpuVBwfgTRG4ztNI0y1eIHdb8osohH8nszmHjgFAoCQKXkqf1GXAcZBAaeVs/qOOMMIkr0rUB2W6MbHn8DyWS4qeU0GIWDVyeLcef5G15TUQqr+aWWsesfcp1kJ0fs9bEViwacxFZfUXtErjdKYC+jAyh9AAWHdvXC2t7IlnyCzH3P2rl2CoiSAsuXENc3JdffZl+95eyj01hEMMZRboBmDIXMI8KNbu9SCqsQDkAZoHyF1w2ZhKiJmQqTolBeTF8nIKWLu38DWk82sZvUIQFkos9+52Jdh6+luZ8VJdbVHNHdfUfGVzrdQu47aQsXLCRJbNTrKq2HcJ7/p6Rfta/ZTV1kHyiMv4QIerzM5V3nfL93mrMZsC0pnhVwg1h7rIITktwJ2QgTL7GGCgjAp9Qj/vBjofopLMXLATbFTQzOFIasTiLkfWPEz5z7AwQz3UyE/V0//2A1jAx4OUt+oCDNuYDbN9G6pLfbti8mZcoTlnj4nUizF6qNxiXZI023bJ7n/SHHpUPjCGjUaYmgsLYQALHjKCFY/fS9aORdWy/RjhEsLPyr5f7qUHBSwr7ZKJGh1l8hmYT1yhQOHyEyBhvCr+NNS6UuTPAcl+1nzXM/5V0zTixmCR35g6qAF6Scy/Xoxvy+Dzw2dKpctXfFK29a2T0KC8jsgXc0PcmpxwZ6vjMpEyOgJEb3t2afCaPLrNXcqfMZ9zIg78Fcm+ZOocHdqOhjfzagwwR6ztWaTErE4jMn26BaJQis79x2tByVXX+A+PgbVLStjA14HhoKtjnEFPn1D/gDqlVVURdzizMFq4m3HUGS00hrhav/7H6C1gIQLxmYDmr7lOZNh82rNzF+z/kP6O8hppynH31T9Uiz4qYC7P7VRRF56wUHmJXbIU9+1GwJbMvmdMdrkUNKyrsXP6o3YOa4p4wPMcrTK9H0/dfeVzw/J1KpacK9vtlHx453yqRVtPKfcqFuwpi3rHjK/wcLm+jvRUIPPbfTt9FDbz+S85gJQlO+RNjZQ25QOQOrCHQS2EfiQwqu9aiZzG60KbDqsHf9GicAcG9WnWdbWR/VeV6TTZhazhVW3yWd7BE73Dp/xVyWfwu/CGP9tXJxqenyzsDvBVZ861DfX3rwZbaQWxuLgdQcMEUHUkxA7Tnf4Zy6mb0QiBGv59zbOVO3RwKIbhW3/oC+whE3+v35uF28+xW4xFpNNmR9SOl+hSFwOrSQfiqq/ydY6iRQG0hUFwmULSKOS+x5q4a1m+jbvekKXpv/JxjMmKyASFFGylgqzFfVawy84BoEQ2sZFQPK2hYtZU4qjXCnr6++4Q+ItL66xOOIz+O4brCtpampVIY/BvacEnHEV69zHgzEESuxHXadl5M4V9VyVbnBKV9Sgkvie1qVBDYkzXWkb/FTX9XSWgNd4IDRoefKXzphicRj8DKu42Lj2nYLUbubwKlTnn+iBhMzlxlKv/kOuXxWmakaq0zgllGTg51tEYMLgRzIjUF34j2stVO6Mq2bK1S3WjoJ/8jiW/AnbXM/2Lji0+i8A0mjtmEPQI1HNvXrIhyH9TvRkAQae24XOMBNOPqSITQKHL7DGSIIXRDiX0nZ6ZMLFri5AATagij2YUegm0w03afq62GJzJ0i3rymXIyt9z/EAsK8WTW2nmg3Qcy0OBlU9akjL670EC1Qh+7KKzQjIy2WH2WGciCZRKUVLNX6wM4YnKkPxnO6riMNTM2OcXSdU3Eou7NKrCVeIgVixkil1xtRr1qNvGoGVGaROJOdzeYyxYfWOCfZhW9OxjBNOZS7lZz562Cub7a6BZkCAl+OXdLB15oWzvmBsVHoBhS1dmxz6j8QqndPLH8bhhDhgcJPFIHliPXLpuanNU9XTVsKJTbb8HpivvahjJijqNjjOFgXfFK79hhT6lyq9Eda1w5lXERBMBHnz0OnRSTVnickHU4Plrue87EdoDDTsW7BOusSYyBhWXc4W0eG5Auo+4hmVN06l9nodWIEwTBkZ5ZZZbUCkw+IAMBxJdYa/ROyQWpqU93eH4G7QFVsuVO9R37/ySknd/QXCrMcHlTtsCDidmLFoWRpSVTcAV2T95J/DywDSNboKM8t8zwllJFyjI5CkdBzLMxAQrmBd+5EtJwu72DV3NiBBrUfAVjuLY2DbsHglKfO5qsB6aucr8zAnIAiYNYvq0jpkoS0095XbUKtSDnUbZbzzB1vB56YYtApfeEN8z99zVnnHtEpHwvG1NlZZNkZnl4Z+/5KragA/LZsH8eoyINYpqXQW6ITqZp+o72wqrO40ydZeXvlkRj/eUvHcEjG7uvJh3gBCW8WDehPuFdTyLauOI+n0KEhVR9YzeqVSEDUKCrAPpYf8vuuDiW2DN0oIuD3fny3JRZPPn/kM9OGqe545FaYFAY/gawIGcqi3sBc9GIcicpbsnaIeSBfeZMK0YpEwgiY1/z6QK7yKAHNFse/d1LOjFX0W/KJgKfK7Z5W8cL2iNpk40XZLYhSpQ8pfGsE3npNSDwLY33qN21+4BJSxSiENFHcbAS6LJd0rb5U+zWdFWebX7tumhxEPP4l362CZx4K2T51cj+OY4DRhEE7ku57bXI2IEkoeDEg4lxSsHfbguTP7KO/OFQ5hWs42C1U9MSIvWPddSgNsSqx7fURHP1LXT/jGvsICzCE90N3xI0+oy2rtVLhAWVtB6BV/UKPWRRyy2vc8X+bFpeoXuQ/4YINvl7D41Oq9DTzytUfY+HQBo+StJsedW9lV9H7vZU8K8v0JrUhE1lZU5gKIcple9M9eNmQB+/QgQ9HO2A0YuX56sCoPY3oj3qJfv4GEZDiHnIhjdvoS+uoScZ9XV4lNs7XrfGqC6lC/gDHQZRgPtL+HRekmBDk2DlxnObm5pMUbKUkyF4uw3gY5kzGY2dK/hMEvZAOmGJ4Y9VBjEhreyzQU99iSqpRuWfmzUT40ywUfdkec8A8MkzrDQ4AHuBNd0455Wx0FHBjsX76G5xdNXnEjrZTC+q0IV6UlXWp2t3aMuwGGIRx+M8I/qGnoPFCAGxa0ktMUiLZJKrIGjeoa4Ivo7jVS4Y0RuKK+R8HJhRrvIEQtYbCo1b8BtcvF+KYyPJJupdoeAtwHl5E3eYM59Zo5jt43v9HjrAppXUSQjqalrOBRyPtmefeIRh/AqoVFENO7cnZqR6qf6ItmmK1diHwUwsxUA3VP1YTB8AhUAJ7tmm/qNkHpHwiyF/PKLbf110y1MmWRTUEbwDhPDP9dfgPB+hpAK0FGNtn7KFj8EeK5Mh12UP+smMHHkF6sXJqjriQPkIwKyffKpxqwuAAy6o1ybDsBF/+OAcy64msUOKM2xaK7uLNjs05PV2hxGNlkmTxtuEcl7CJ9ApABOXY++xBU5bQnylwcyIpHu5941Kx0lYqfSaY86cSwvv48/7SRP97+a34Xuw+neRUIVQHov1piUbobDQsAy2dobia09n/P+/4IQw+dYiS1o/WLTZi4A2eRj1wC8xqYpqODPJy8U4G2X/SgV64IP7kDwDfruPTQKHIa+JNdvkOKVVU2VWkVNabssZ6ScRgkFjCQJ+rIA80kH/WNW3DfQIWK16r8tGJYj4ATLJIoO4QZO32+QFnRX0BwjpsZ7kZnEkzSCICU6BWIT093z/BYXAl2GVXcn68okjf+ABUcw1urY1OJ3q/h/l+rNpSz3/6ko2B91+HYpmrCAvqVE9BAiJmo5OASoE8+16Sd0ReBiv2sYw+eH64RP3zaZV6AMFFX9hame+bg0F/AEoirLUuG8xfwE/uaYsvv8hCTbHtjo42C/kvQo4fu5OkPH3GKaAhP/gi2QgmQ5/nwRTYLrxzuBbwCm7qwXhOkk7YHqYx62fvdZPEYI1YOz2TahZho13Lxfj26XpzG5xB053K5JcSPOB/ZlVWGIHea5GouB/OaDV+7kcrf96HuNP05shW0fs7GNa8Vtaq1pM7tbODCDNtp3wMekHZ5MynVXJKnczw5leL495zfdkyVIk8anVHxD6dI/HmAJepLKsEzAzBqQoMooN3p8gUb4ewDp+tquTm0JDgW0esRxM2YDYFkD/RrQwUE46J8epGq98qv5Dz/irdIWjloF5ULRS4fYz0RB7+gXDDOi+sEK7gnGEBQ7b7fTGNOLv9Z0AOolmsg4Zu4AY3YmJO8FU3SLMdsHTjT3P5L7xHuJuyp0V36MFqrSb0p3CdrHZePzxsCn4+9xDdnZG73+GSSRwcgIgsfdvot0DoDFoTutj3EQU0/NZSP/hSAvPSm3oOiGl5Zg6/GJGbNaEMp+6AHUSRBf5TIXHgiHzNDcD5cCTfqPuy3/FXIO5ERs/bxH/WARLhelgVNnNkJlXqrDXQqVNiIfJMdkujFxAGipsoNeytnn+gvcgkU+C59PNz/SZs6p98QQkChH8gmpglZydDnE1ZPVGvJQp+ffsWtwgD29hblhOqf3NXzcBQSAv03SQiEqZ1B8l6uaiX2gCZgZ4eVbAx8skuJRfA0av5jMuZ/T3rwfn6dismrIFb3frIKj5Y1sgsmaCiy48QI8eoAoiHA8Zu6U4bqS+ouoHdVHN7JN/vyjo61OMNFf2vGFt+hnXhDyp2FcS6e3dzOTCCp848eFROerPFndNZSbBwsv7zN/kmcaUD/mcwO5O6sjk8KZxu0CY6q2yBcT6M3Gd3Mm5RAhfOoBTxKWZYCpDaRr5m8o2oBDDUTHl5KUFR/ja7Ry6DDrknw3vIHgEG1YUvL22LMwfCRAmr7YMyOpFq4o8Za3tHalCro/3z7dgAqoRXUDoYaG/uv9j6ObMB2p8q4eT2G/yL3CTx7Z/YyFAWSaPXoRgfU1CgeTXlZkw0fNCSRaV2nssSy+DYQkCI61u82GnkMBahMGOVR5Y1J9kpRw4r9CnNMr9dmKM7IRHTHTdGGyi7NjuXKGq9jVXJBj3SntrdCZSYvfH60Cm07/IHom4m1aUSTqbQRTkb2mMmt2tDBVlM8QPWyfgrLI2o01s3pFyid6aDFOsUczuDJQuHjgcaJj/VrUgY26DeHW7sHyQ7/KKP95r/xYVd6//6klTTycupOATNQzVC3gHW+obvMZdKrnBVN9u4laIj/7lCRUBp563g4Z8pAjg/uMnR66G+g7yTKxmn8DnTmfFnYLFdL6+iIHfGZRB5UZ9pnDvpnAWYAKGlzYsY90J0Du+OpoSfLKpf7PWPXfYx7kgDhF+1/X8dbDwzHeJA641jo7mdJG+Ud9fsJKznUnjUSj+vG7WdM743agMqFZhRDr8soBO/uULAMIOHqSPHBt62pwiyAiwgUZnPsXkfATAcRBStcAfca5psTthTKm7LP2ioKk/mjJ2w/gsS49M/L9gvoQ23FDZL44asXs/dVZ2Pq753kC+Bj19t1iLOXhyTEsszuQ6zp/nqk4Q+hAKUT4iKkqdVme+KQuuNln4Ish6aFTl8tcZD94PjmwXtg8zyJw1On0rRHDn+TjpVhjCW10StjN4aBir3wRc4z/yqRk7uZ7FLXmu+9yiUxp4rhXPxJuWuQES7Hoj4Y5P+rGsi9wDcQmvb1jEexMXN5btNMIF8Od6MPqJCYLxgkv1EPuFwqJx3FhlGwEz6VlbuQ7R+3VDG3EAUzb5Qa62GfYDgef8vxYBxYXhl9fx4Z96WG6vEVuh14MHJdEH8McSBOtvt+MHk/OKRO3dwMVNJa1aakdc0zZ0jWC9gaFbdNml3GgkZjZxhVa5SSzUHc4evap+SrayFcEbv7k7mCJj9WZx58iCJwQbb8j5uSr0sVjyUotMipFbCytvDRFeia3HF10HEAf6zoSUoPufyKGLD9N/iyH/6g8bzVPXUNj52ZfNmfGIU9boNltPUgs0gd1n+7cqYPByhfh+aWG817UXmVQyor9uW9A4wsyG8wqYn+B4ecaZ07EDZPD25WEwMZkmqBCos8pNB0DCLb40FY1su81alL7fA2+7lMIEC3Dz6FLprpReFme6znjOi9g/BNzqzMWSzDsQQcFBHErcQHoPzBRU9mWnfC4OVD7LBdV/8UIwZBoh4csXkFJ//zb5BzcuT3f14MSbvgmFO89MuSDbub0G8xMJhYffJGiJZUD6nuoz8SD1avEkoRQF9hzdaGSUEGTZ72KAzV0I7Mz0sfeeYUB2ld+n0RFtbbZjrfmtYDNjGQbccKQcXbvQK4hCZLH/tiMuhI1BoWWlEJ7obJlV4KM0cGblY1YpH4jiwTnPGO7qc+P2nd+yVhmIY/3Df+pC06PCCXrbsbq2tR4kkVmLxym3tNZ7Ap1ksi8kOXAxqAd8DPjZpBOdUYwb/ZFaphDPbzhbD9r6reD1nc8e7y7B4S/hSoxtJrWtC+ZyPRa96RVUHeNXi5NinpMiXUjmpzwKOavdHkiufbr51x2YZ6EUH7CP8Ck60luEapn49g5/CQYtdY18//1+aE+jgfkq36Dy+jW1KJFVcD3LipmJira/B8X6FrPqA7Xv4hFwdjGNpoh2f90245Zu7rn3sCCx9kMwA2AqResiYxx8J7PMWyZrV9DXPds03yon1eK0mCS0sLqqFKWDGCFUsqcE9BK+r7CjxZcEOJLSKLZePFQTPZDYhMtM7grKsHaWj8RyaNSn8GY5j7e2zKboftmB/KpsHFn8hRSS0QCuNWNQMsFZijCoM+EnceIi42mCkW+ZGgmI/LbVDGXEa0/6fdF618vYtjbUsxMsCtzkLgUVdmYrovqVFJUWZ+Sk+U85nimLBGXhXIY7/JVj71M7UNH+S5Mr5+kxTJ6W34tDj+j1oof73kFi8HS80v+ngxi9HQNQqJvKsoSFrFiWQ+WWFhwxnkiUVisqKTRccvUhgOAV9Rp9HmTfMC0P4zx4gothCz6tYcc45SY/SZBTY9ZTeYgeMLgaFYW6oMrT0JVH1cE3SHeZ1TYXptixdX3DUqZAik26iZtBlSLs0xAkzcNt1QcAI9Ci+tBg6HvkwRxa4bG+fU1tuKu+svLn1g1UP8LO5c6Ove2Fhw9k+bFagCnnb43c/RFlakSqc4LzFyZ2/88J4uV6fyp2+CAfJ4/0lpkqeqRpJpl/n3PuuDrTFM2SB/+o0JjpwkjkBfgsFOoHbNRpszuF20+Bytb9kPe3m0kzEfgbDRNZaP0Ziaishw9WpR2N9dIKGBo7GGvqqaKCzMhiVy727RW0cq9PYT/TPLPxWRv0Z/xZkGPZERcGe1sQyCXE3/5miZtgfuziY7l0C2A2RQDTgZNou0E9RvLkmiTPyI3lE/0SwKYQOBV9l7DGaE8qMX06fJMZDBl6Y5YxQDUgaXS/UGkEjYDZXEIeCu04XUJ/XPNR+L8/h6+z4nrICGfw18yKPcFVrbYhszGSC6OH+FzndJM6MdPnmjqK8F/U2RPTRPxCTRHRxn9wZwp4dRnibAfRxh2pfQ0z+3XHg4n9oN1IdMfS1BKCW+l3ocPniet6Cp95FWeg3114zVGJ7rzonQbina7O7/jEDP3em/UNVucIIhUEzU/iHygmb9ywadoPBZ5M/d1ZSjtIPTckxUrrKcLJFmzyQBtHabJy94cKtRqUzsd6G082vJGxh/zhXX2rKqIpFx74QRWFOaJyNXHO68EC5uN+nUIU83JcvOz6HuOODjuEpoUJIP3/Ew0qLrrAv+G2i4s3eqQ8BSmzrHb7erxJQtN4cUx7B3E4I6MPLwlO3TMvD7uPUrBuxQPhhzFg+8njOZCKLRmMsWUy7KJrYESnaT2mjHw/m9KVY5fWIEZa85fTndKtZekzHiEM+//fiRCrOLSXmfgXEMXBqcC+9fcKqMhVQPcbIDpwJYx5tx5RHFryG/nsbpqYcaxfZdiSTU8JeBCjVZkGIX+4kl9bNrcDZadkGaT//mH36ukfj+0wKOCWXvTzFwKwvZ8xziIIrrC6ZLALIZaHH8QbnlgHmKY3emUqOl4DE8e3nFlhUFLfCOBlFlREQuhtCDqyp876jOZz5qYHDUKXz/NgLP3iPVHwNiWOMZvLNx3fmjnsAkl45BxI7cz3A0j1MZxPCZ5qj4K6KWiV8dkje9ITveXu2RRb2fT7JOJoin668Kp3fFg6JgaSfhMobzs8jDGS2IUj8fHRnoJchXyrHyJ9ovvMGnEewa4u9A11sJSTJuxGLp71mMK5IPdewaLFDOTS6HWglMTvnGYkOmqdYoLCMLpbMaoD3V/g4lZWSoVH2fPz/8kz+0wHvprISP8X9XvJVOceh1uGt/47+unUnQccKpQWiBv5wvNS512q7EU3CXRrWB+Rn3/tCWx01vnuunSfUsPdP4RtWtUhLc0uSUFZALLnaoS74ekwL+YUM/Jx51yDm4/CA+QcVfCPLOA/+MxPZrNwibV5vdhGmv8Ar1pYJtgpIwKWugYYvnqBtmQfIGuOUferSrPVpck/dBjY9Fd/RKfV38kGpZu3TIC5dz+MQRyss6l1qg9mrRddybzFMex9sVsZi6Y1E7bCnJtJUxVyfWy+h2p3EDhpeQJ0SkDtea5DNdhnQ0K/bwvsD9umMUe6BloGZX1qUoFVP/yF43dXV+/TnsCwdS8uv9hngNV7xK9GgtiaKq8CT9Hnp8iqy0DkLssvXcrrXyoNo+Wkl18WEk0yezzdGuU+AXWktOIspXB7SvOIj3RaSP8+sU81eRCWmfBfXsv33JoUbBftSoKZ4G1tnKgrf8+HkOBXrFb1PQcpWQ6bdBG/gSV26Lrr0UZcAXJralPqtLGBhtm3BdTtDlu4y9Jl2jm8USHNvYr0L/nsynvJM594HAkbg/9AzgaQWEe16yDz9jwhRnOFz0l+b0MI99R4VOVoP+GTPmY9iOzo5B3xC4uQP+im5EVBruXIBXtWHP1vjlqHV7zlJof8KvNNm3vDN0hgVrkdNdTfVnpuSO/6VI6vgNKrmGHh0/YUYZse+M7jxZaTFf+HeRDkfYHFWdaKkeUZTbqBc9HM0x0CqzamHuc/UosAMh2q6+t2hrnbVRyGnpK2tFXTqf0+1bHTPDZXg1zs4KXfYWtfMB2GaxE3ZTsi3/l30/LpstCxo5fqdwdIrp5uOcu84Y9PhXzbY39XppEes535o5T3DQX4XSc7bx29Bi8vRxkkqtjYTe06wcNC7eGHhdBj8OHePMiBWp+nO9GGOLZW2GG9UAzuL2SK8lOhShpjqmdXC2+lV9Smz6rJSEpGQIHE397VhqD4ke1DM8KvLluTOwjG29HahbTXS2cH2uVT6iCgitJi/MIJ+QGXgrc+qX2sVSO52nPJLK5Zi2P2ND1m3aJuqmvrn65AgTDsTMxjfNwc3LG6pSsvEY2y19Czp0Q1Vi6xFKLucRAkwcOZnYuaFywjNGTt4COgJodOXS9Pn+cBIag2tR+lZcxO62UT03TxvFCgE13xoSgzjPf5ugIc61qf9KcoE5xWPZRrdd0WlyheP4haT5Aq0H+DIV1nH5gw8V36H8FtLeqg/u/S/wcYVi5kuiNNXuDyVrKUNBjVh/vWTwEhutwanZbO1e0Y9TLybGtrtIwPzLCM6MuMteyBPGltGB6rb3+Bidg0hCcyNArAWZW6orJK/h+QUG/DHl+JwHspoP0UzXkyl2jPiFJo92BEWbYEpFUAAdJ9/yk0I2NOpL7ffwrBN17+6a9nw31sS8RR5l4sMslG5aUZoMHIlmXuHilRq0rNq4TOZrBXEN94mQlm4Bokj28coEwWlwMUq9rTE3JzSh5lVkoGELPiPT8ohsaogZmxsoc3r+zUGGLyo+7UmYwoxZAEs4UdqmVyGjEHgXvTuOec44HJTlWv3C6CboGq/J71Myq/3peI82ewzh+4zpMCakM2Ks0wAWevie5TgbP1p9xIyvRU7UwcqSdW/qULgMK2UiiqZ8DxS3OeD3j7LLKLfiH3GrkfpNenkLh6nzJJc+a+garYfP0RF3Qria6D9KEjCGGlrkVWRN+wo2HaL1yEYqpbfQKI2iN16DRn4wIwcobqCmJpoPeZMycT9F/gfBpdSHfGSYbWCoba85OZHKglXiddMpgpuRAvqYillpRHplneGTc8q0kZw69RGnhEYuSoiaSbOcyDJVbOd+K0L0dvbuJqFP4+FdzKNi9P61AAp6T/pq/fPvrotw44j4N52MOhvHy3SuPfK+LY2N336WoWDPAc85sVwVyxXB9p/yvXCsh29tN0G6KNlEuQZeWuNxgYowQ8U4aulez4SHIopcRnIcmY1tv86MsCYw38pZS1MmdngVJ6AG0o3Pb/vx4MHKGpUNV30KcvZDPw3dQYKxNZFaLiCDvOGsb/1fuiUPLGyZX77WKUTaoxBiZLCwCJQWi5yg5cHCpIa9OeejtqBwZ0TGUMoindbKEg6Nzr6FhGGH+0JCUzM3me4oPBu3ndANtOHuxYbSJxHmLj9aS7kfx2Y+eyKsuP2HUyr7bFgjTdaqlhr82xbPWd+3AnjhnxrBD3l49rkcTdNobMttX+ZvrOSy0lRIjfh1mtGUdf6aH9Z1ttKx6PWeecj7BT2NEXy26wlndMKyHLltHdf2L2mvLinbl/Jq9ay0SdKKPVrH8tbIjxmlMYWjzE+tyn24zeJWJd8GXiHe8brhVYWRi7YVWFvjqrFeC7pqEVRm7Keyrqe5NWKKM55SPjDtxJaIcky3GPcsWV8JDaE6zzpqK73bb3b4c3sh/NVObXDF9VqFYaKiRDcRGqviKLVjqkBiJ2M/Al7CGawA6STcLlBarpzi2t46f72EQ7mysrRoI+1swndvHKw6a7792CcUGRMRlvqDd963U88VCRmuFT1T0rQmiifGCGDxyimaaXJVtkaod1MuHRt9VAEX4AqzRh22Jt3jrC9ZLFkl8bZ0lWUDIBSHPL1LLDu3HjFUICUuaPF5r2xEj5DUcGkRnOt7Hi5QtOOQ8d5XxxKNUrW7gvNBn36KeuoEGMWzR/szFj42X4Fi8t8Azr05BbCZI+vfJ4dF+Lgy6PK1NSqgVyN2Rcz90cYTV/H/+Kp/ApICKl2KxnpqJXro0IHN+unjIwoSDHCnRiCTMDoyYqQIAnicWCpaHF0zshXL946Qx+Obt2TNaSlewur+TfNIXywQqeUoZb/o629bimYiTiH1KOR2vfwSUntGJ3y+xA6vnSl7vC5NakdBIFTIAIwAJt0/EvXGoXEi88aiH0OwyDTvhD6b2hXH8ZHeRzF5o6bQ7dpyMY5MwisUQ5VOLSo+FE1j7ZO0N7meA4dt9sIBsG8tWB7TFmu+igzBQaUzdWAgx9V4l/jZTiee0Bxcp199HzbOC3n1PHsTOol2k4NJz2Fip/nJdAc0E0eG8YQMPkZI1re29zE24eL+ex+HXrxN1K/ePHkT3D4yBNy984ibxFRK9XjkagLR2xk/Vg91uY/bEgrm9n4p7CWBBsPOFeys4vffaB5UrCjTCTf5AVuLIvszxG0vqbF/Q6Q6+1cmKfRM4se0Rk+sXJ0peuZc8yiMdg4CzMGY/i1eQrFj9KBlDZ4TegsCKIt43pnQpwW4IOmtsuFqqBckMqp3yEd1iNlHQgtKippObddDxFGGRLbBWBOotLADn3jOgpoWaPBjxCYxP7fOU7oE9SKaYn7dW1lui1AAMKKZxSZHD4Z3IngiCrtO5cRz9ua4yXlI4KyvEMpiYqDdvaiQRzvIrkYgevhojauTtZhTbWHfWd0hjw+WFRYHpUK4+97n3SdwUGeP7pf9lTX5LAtHOGPP3MYQb9UHG/5FOZpTvP3z/jor7OCXmSvrCNa9nxwL/OxVsmt2LICKs41hfoJQCFvVOQ4NSSfpP4UmzG+E60X5k3rvt68kB8GJ/Yk4pD5pSB2unsg/xHUkvx/AuscgAhO7KCDX1Uk2hEdIUKBWh4d/BPR6GvBs+xT03GU9IV+/Ktop+KCInEDlZkdygppqTopckc5bsVrlerAoYzKtBb89UxcNsl4MMkiAbRL8NGFNTGJwF5A5m+ExlfP2/Tfyh3hDpj2BG1zoIXdQkPeYbmJKsdglLCdmoZiFdhSRWB9BIeM9yQO4KbhnrnFLTJWiSWO1LOLcpQDag32KRkrHcNvax9gk0OeC7c3k5cvPYkg1BZXYVMeCDXlZWitvaPrfeMLmiAEVxKymZUV40nIG7Td+CUcyZd2KgIET5GzlBom1aDdSPegmQLNLCeXwyHoXF8hXYgToTpzsgxQLqc+IGp+ct1n0M5gBOUC0hDKRulfvCtSy9sI7t2eata8iwKSnIKZF2yP2IQap13gieIwblNiul3EA3eVQ6g1o2eB7tTRHakiMgivKpqYn8A6elZlrCHaWDIqxHgQ8Tt4eEWhGLqZhUWkjI6fYbfd6StzUSs1perooH0Vaia397zwPodClAfqaVhVcOBdPzPH5sqpIQPidbyuHq6SI4M/M0EuK62saoB3etvlGVj0CccVriHtGqRQhgCOp63XOqTFX0PFvXsks1SX4RdGkVfFyLd2Q6Y4A97iK04CjFKUY3dil/bT/tovjdj+1tNDT8MvtQTohVvubOHle4zx4VQH/7L5GHyqDC351xy7tzDYfHtfgkVgFN9Q+RI+jM/TjTvcDzW9TnGVE5O9GIPB/MBRMNcqP8rsBlGDjzdHZL5IQBJE46iHhhmGd3yU8zjMP7LJ9SNI2Anjp4YZeWHtT1qX/1lTjaMndzhf11fascDla/PzDJWQ5nn5TJxJQ+WWYUKJ3N2iG4vsjP9deHJDgA+0lh0f1LwoYqzINsnCYZL5lH8//tOl0YITuC3SpR9w6tTpREEnbl7at5hSfGKuQlNkDyW0Dk7Ct/B6V/95ZWN1B4IKdi5uJWcmDP8fTrynbFXpwfcZcmm4GefJj+csELbnTap0ZTTlz59Ee2mSx66xQea2e/pJji3TgT74QeZGX/yCSUnnOqGEn9Sr5doxHcbr128DpJB8bpPCoq/KifM/MHuUkt6ZRb8oeNJqDbt8Yz2bV7ziSMQlWJoLe6GnxUwmGuZnoglqk2suANTTi/SweaJ7yD5PA3sjKEFiXQR77FDZG1FhVgiXzgWsgbNyQE715Z3HjBBWjF36IDNWIaq1PpEaq2R2HNpFFlz/YQE4kL/TmZoBgZ5zXdoYClg9rk35T8ks3dk/ItHHOerSy58Cv8tSh78r5uUQKR2Jx8zUXLHb3rj42gJArrPTfeQ+0S/0Rc5X1kNiDMoVn+ihJCkTaNC+Mpwpe7qho0v88GkKvqYzcaj2nBEXSDaGZpC9CqiS03HzIiO2VxLTQ49eI2nHBemErVaOhV9BDxzTl1w1G5fFQBRUrWCWhyaV1sbcM0xmL8hwZAwkuzPq2pG6iXfa3Hwnc90GWst5ov1sUvnFY6Ydrv1K3g6D8kSryyRrFgyN3TJ4qRw0M4jrSIK9mnQJLbx/FZEaLmxZ7bRFHT7acF76L81ogEhdeiT223c5JsKFQI7tyY+mJGrxwl0KJfKfGTEe8ORjIfjstypAnojtr4Ls4UJPBpL3/0esAzjdmbRptPAH9NxXRS8rAUCxIeFC41Wb2PZI8IWgnA3pxLFTQi/dRczlunXbx8FtD09mTuJW/eoDfr58Mp0m3dJmGZukDtSh1HFZXqMLh3qdgswLD+FOD3idB7Wh1e5pwWD1QmyMVnMP71JI5RZOplCJ3sZLV3Nb8E4kVyunnD3BE18O4PcH//hZfslnGu2GWgOjW3o+8CRre48vYACM4d88NCyYq3ZOlSV5HOelpFHeINXL5sH9JM0h65F6gsskrzslU9WorwQ+Z6SfUcHiRPuEFQc5v5p5BaBuAXr67k36VCsw2iVlHGyOdzrm+xdd6mWAwbjMXfcznimpjl30F88RUyUCz44cjXZY5OnO/a7Dz741/34rdiLRHYFirHl+a/KblFvi5eciy64/LUFbv1uoe8/D2IsnMVKFZf0mWhwFB8Kf/pQaxZSKL0CfzjqDGbnLhpMui1O8PvfJYabhh1podHMgVguCUDX6Vtg5dL6OAeumnUjZ/KRbCf2x5I4Q704XwzCihI91tWUYQxUV5vm58AxKvHA8F/FlqIYQcHCi+XepqTfgJl4cyeZi062DWHDiI0iJ/UqoQNy/b/Pxa3gqdHoczvTxFGei4qrEpyDmHXG/qMHgsjbXzdEjA3QPG3OrUpsO+4wVyz5NZfrJ/R+Fmn9bStt8o8Wwv+Cih/Ek45ne2mOxN0qfZHFTS3y1qrnPZrYeJgmcnd1Lrp+euMRsUyYYU+ZgOQMbG1wLcreXmvMOZfmuyzXplQmloh39nv98asQ/q+jSikHPlT3BaOzEMRi9JRa2AWSoT4JNyRT6Nd2kIhHI+k+zu1OsC4p/sDak+zR3nLH8juAD8TqwrMjwXl9CJhFdDaxqhYMji9V/KgKto//HOb/KILmbhyD7m97eKFBTzbkRK/A5MHlgirFR8K8Vjpzf0Ogp0/EJigUAlaUBGoz6nlOPongHHR43rOjlXbFSkIXzdSJSngRvhaooWo64ckBt2vN4VauQuNotk89M4WKxtoot52zZKbDnHYHcKWOCmiIOisKAjVtpwm+Bjxp6jmamd/14y7YYo2MPT9dj0WZRBj8vfzncS+3r33hqldvw4l2Btk9gT56clB+r79yzYxSFFJ3RzMX1Tf/yovYQYXASz6yNXpBhIrIh7Nz2PUiQNGRlbh7M1tiykVdgHcRc0AobteEBFuwAAZuN18xvl4sfSnrrYEM0B7nCX30bG+m+gEJwbO+x5MW+5AtdWjaH92/wjdHiY20aSFKtR2Vv5tpTjRdhUgq/Rr6XYCSH543zyT8ka+gjRZoLyh77yJafj6f/IbF3dg9gT1I1aG7mmil+ABbgMQZMU3p2dDuxpCNwvm4b1C/8PIYtAzHw7EABNg+Kn1dGBs/Ur+dqfarZcHtIb8sYxbJUT9cj7MA3MqUoKyiNFTmZz5x+e6i6jpgofcsumVzi9ocN64ZTQEMEtKryTC5hEY7dKuh/byFR7TPEONPQaZTSGSt4WlSqDttJqJt3454ihqfQ5va2eSa0D32muzW5Y72Il5IbDsIuzmIY3WRriMj+WLqsMw8oAHkmp29tf4q+khaYTjPRubsvspyGicxjeggodJ3q7lIwOXWqGDHGavtb2ClNqm+Scvls9/t5WvT/z3FdDLe/tw2/zBDQk7S4LeQx24raC7hlC24N8AMeFkxEoEUsxOWEOy+Q8pTGchveJIJr5YYh0OfJ94ertc+mxKBG5BtwjIZaMtIJm9OKRx+efTQ1G3bXBBXXlWvaTHrN0d3fmjqmKnq3LGHs1luRD4Q3jM5VXw/z32V/ydRYKQbkZgDuYplalIIyKh1OPjSmGP59K7qAB3UjvYv2/X7tq9V+JwoKI8byJe4+Ux8T1GdrFF3xv/o7WzD8TwspErFF+od8UdfP44NwH/qLju0JyG6hiKiiGels3YPmIXt/f6/2p6OOMTDqucSNfDkTwVyE4QXpMVL5teKO3501MVhqBsjREqAKzzbR/Z51V26aPCSY/OpyE7dIzGJSl/a7C24jwrbSATI25VIbsg0+MLrL/kGaPRbZKyj6wAU0d/UMF6vB9qhwDMUILqDp+HEfWFAGJjpSFcaGeh+qMBwTQ0eVDOwOWINNFC4ywBW8x/YB55znkJLfVNh2sGEK/ixG6mDJEf2UWVKpRO3CjUfWCarHjJHicM37/gZcVkNZGdN/nGsVU2uY3yJiaGQNhp5dJgpJX3d5kJPL0b+SSKkPNIYPBQo65BjNz1nIbl12+i69N18Gj7Bx56f7Q3UTc3tWOHSOCyQMKO1hT0cSQdRms3T/J27TJtt8KBgCIZXXnbkWXvhNE2N5cOKe7YlVAdl9JlbDGLN3K9El4k4khvmPkJYrye2Tv3IbZleQUFioYPsZ9E3A15XW5nLw/FmDUFXo9c0s9WMjnsZANCa6acaQsdxTgw78KwIP/G7l5TG/UIhxe0DU45Q+9DuY2gz7pxYNIoxBQ08halQbTwAISzZi/N5o4jZJrAD461X3Sc8tTwVVlToy2i1XfODRzQAd9vLh0tFH3uY4uJBIAgIBCntF3QV6zvUurJf1rTzjRJCTLBYcclNPmjnbDCeTQaAry9r+SvmmuhsHRwGI9ax9kZ6WZefkMl7IYrObTftPKlE+FdulXTX2ED/nE+cFk+RvBIxwkMtWH97nxiTKdvUKSWDgsqq5ur9dSjAbN1l2tOXgynFP7TTBSQ0ZGIcuYCvk+250WENJaQ4VouFGkcDcMGWUuaaVKGcw/j69D+bdEYmRaJawDStCmyraw0kj98K1rfpcJm+/Cwp3lbv4CFQ3CMocCffIApCY59vtFyHC3OcozFE5uC34OOLBRfjil72lieGLK7aPouOjk7ET4hl7dHuifExyB0VPi/jdAAgIeAbI/tQa+yKrFnRORLBxlp0fFXtsxjYXGsLXetSQAY//Fio7NJSFsKM+4AspTWFjspdbDAb9SiwrElvcNant9gRYnCUzsBTo70RkEJ70Y6m93vhE/6BidrIhjYU+AU9f/pxPBsKWen5vuM+fsNogKji5+UszcI1TAs5mDmSIR36VYDWJs2yqUonyHoEz36xRWOzcnwrcJSi56hDwb6XLwZ9YmZAYVRdHN9bbI0I7mRXlXmHykJMS/yB1qJEtVji/PXi8MZcs+lwW0cWOCESMVlBHKWLbCVHNzANYXpZ8rRIKMCEPAGszi3jJsL/C7bEkloZ5npfs2Pz0NouTettOK5oDyG5UQ2vyYkSltN3JRkemit0PuPsOi2ilwutSR2NfBy2VNJl75oNqe9R6oI6oN8SszAKp3TsxbM+bvmL6N6GlWnVdIYDrgmqjgOAeHXIPZ1MiiqHGYZ7eiUYFMYaCO0ATXRctb2waGoib8biBzZitC8f1cO/gApR8iLl1NkSNjFahFicQWWAa4gd8OlYNYVGs9gyoPPqnWqFox1wzGPryjmVrEXJfkPStRSv5zAT511XRcNMNJoCL4foIN9vvyeIw940frlsRWkhujlL5hjE6xTPCsR43T87xtO51E3mgWZoW7aVia5it3Ndo5kKNwWv5FoqEM3GLhbPzw0GcfaB3PzO2wAAAePGZytICefziJyhsrVXOpUZrKWzcrBbrYRvWKaXb0pRlRWvjHTa0SLvLZPvlKhIIs/otKmr7ERu5motSx3N0ddU5ZycNhMW0ahjM1575+Qj8cJ2DKIo0PuQIpw1NgkbGtEUGa5gqk3T0kUuNN1v8KTc3389NlWlJuWT8Z+vnt2ErOE9GEQT/WqxfE4pyvFF2bTH/Q1rC7XEiplUJlbvUe4QRRiX+e9wTYnSmbTaPPLviIXt4D9VFWr0yVMCd24T2AFqCjuxqTPYMANwbErp78eBtg9hYhZq4pKS33KCMX4Z6q6ttR8lvd3kQwB3JgX8TLRFwM3EHYJ5+nQqVp+tqQ7J4eI5xN3cNwO9r6rwd8Eqh09eQ4shL+yIylp6X4QszUEWsgh4ymr6ufZL+0E8l1T/bWHxTj/VQongyuE3DvpZxlaaUhSbr92G0ZLYdbhRLr5D456QcH4jeOpKBvL7utFIKZu/Ig5vhOFdE5r9usbr4Tp38S9K/vUQdqCdjU02+XAE3YTytuThcHrC3RXT5vrXGeeUd+JczCl7Ltdu4lu8nHLbnCn37DTmAUMsKmwTUm/hOSz2HGI7gAxboEzAigODp8JIQa9FmKEYOuFQWgtKQoB62VCfoWS7N3Iccg4ZnR+GSag+F2HXFbJOfK4XTbqwpmZaZ7pB+q96cvvC5f+In7cHYH0xJfrPAHgcO9MulQW+VCiZG0q2MqxOAkwUAs7s8IkKYvfkFx0EteDbmIwpaBwTGMLOOoobzI9ytwvKcTE4YkGCgQtbqW2OFv883TFVhRwRVGlzPVFWldwlYnQbrWZHBPZ24KqIJwzrYWlfPZK3z9J1A842JE5aNxR+GWaT+gENA1q+xhS/wMGHJRTDNwQM76qQSQK6oexE4PPLNpiZ8oVhYuUKsR+P4WoCxCb6nWO5O4+TPfd+oeFRcxcx0hEhAHagtKmpzcEyBsD5XbN7gcBZwciuGuMRSrgjiK2L7OcS9FSbtIEq6v+i+vHqVyuOjMRVKxs59fAnmTxRiYhpY59UjVKWMju2ELgBtg+vpw1haOfwm5FD4d16pYHe2JWCBlNQxZqjdtFI02HJlihmyNXRlUeeyeLWEqnKJreX8hqeAAAA',
      wechatPay: 'data:image/webp;base64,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'
    };
  }
})();
