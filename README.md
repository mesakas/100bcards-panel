# 1000亿分之一 · 卡包面板

在游戏右上角选择卡包、调整每张卡的稀有度概率，或一键连续开包。面板跟随游戏语言：简体中文和繁體中文分别显示对应字形，其余语言显示英文。切换语言时，已选卡包和正在编辑的概率会保留。

[安装脚本](https://raw.githubusercontent.com/mesakas/100bcards-panel/main/100bcards-panel.user.js) · [打开游戏](https://100bcards.com/) · [English](#english)

喜欢这个面板的话，可以点面板底部的「点这里请我喝咖啡~」，用支付宝或微信请我喝一杯 6 元的咖啡。也可以直接扫描[文末的收款码](#coffee)。

## 安装

1. 安装 [Tampermonkey（篡改猴）](https://www.tampermonkey.net/)，再点击上方的「安装脚本」，在扩展中确认安装。
2. 打开或刷新游戏。看到右上角的「自动开包」和「卡包面板」就可以使用了。

如果已有下载好的 `.user.js` 文件，也可以从 Tampermonkey 的「管理面板 → 实用工具 → 从文件导入」安装。浏览器提示缺少用户脚本权限时，请参阅 [Tampermonkey 官方权限说明](https://www.tampermonkey.net/faq.php?locale=zh&q=Q209)。

## 使用

| 想做什么 | 怎么操作 |
| --- | --- |
| 领一个指定卡包 | 在「卡包面板」选择包种和每包张数，再点「领取 1 包」。特殊卡包沿用游戏的单张限制。 |
| 调整稀有度 | 填写 N、R、SR、SSR、UR 五档概率，合计须为 100%。点稀有度标签可直接设为 100%。点「应用概率并领取 1 包」保存该包种的设置。「恢复原版」只还原当前包种。 |
| 连续开包 | 点「自动开包」开始，再点「停止开包」或按 Esc 停止。默认先开库存，用尽后补领面板选中的包。取消勾选补领选项即可只开库存。姓名包每轮只需输入一次名字。 |

已预抽的包会开出原定结果。主题内缺少所选稀有度的人物时，面板会从同稀有度补选。游戏进度和概率设置保存在当前浏览器的游戏站点下，刷新后自动开包默认为关闭。如果游戏更新后面板无法加载，可点「重试」或「进入原版」。要长期使用原版，可停用脚本并刷新；用过 Edge 本地替换版时也请关闭对应替换。

## 界面截图

游戏主页和右上角的面板：

![游戏主页、卡包库存和展开的卡包面板](assets/game-overview.png)

卡包种类、张数和五档概率：

![卡包面板特写，包含领取和自动补包选项](assets/pack-panel.png)

## English

**One in 100 Billion – Pack Panel** adds pack selection, custom rarity odds and automatic opening to the top-right corner of the game. The panel uses Simplified or Traditional Chinese when the game uses that language, and English for every other game language. Changing the language preserves the selected pack and any odds you are editing.

[Install the userscript](https://raw.githubusercontent.com/mesakas/100bcards-panel/main/100bcards-panel.user.js) · [Open the game](https://100bcards.com/) · [Screenshots](#界面截图)

If you enjoy the panel, click **Buy me a coffee** at the bottom of the panel to send CNY 6 via Alipay or WeChat Pay. You can also [scan the codes below](#coffee).

### Installation

1. Install [Tampermonkey](https://www.tampermonkey.net/), open the userscript link above and confirm installation.
2. Open or refresh the game. Look for **Auto-open** and **Pack Panel** in the top-right corner.

You can also install a downloaded `.user.js` file from **Dashboard → Utilities → Import from file**. If your browser prompts for userscript permission, see [Tampermonkey’s permission guide](https://www.tampermonkey.net/faq.php?locale=en&q=Q209).

### Using the panel

| To | What to do |
| --- | --- |
| Claim a pack | Choose a pack type and the number of cards, then click **Claim 1 pack**. Special single-card packs keep their original limit. |
| Set rarity odds | Enter percentages for N, R, SR, SSR and UR that add up to 100%. Click a rarity to set it to 100% in one step. **Apply odds and claim 1 pack** saves the settings for that pack type. **Reset to default** restores just that type. |
| Open packs continuously | Click **Auto-open** to start. Click **Stop opening** or press Esc to stop. It opens existing inventory first, then refills with the selected pack. Uncheck the refill option to stop when inventory runs out. Name-based packs reuse the name you enter for that run. |

Packs drawn in advance keep their original results. If a pack’s theme has no character of the selected rarity, the panel picks another character of the same rarity. Progress and settings stay in your browser’s game storage. Auto-open starts off after a refresh. If a game update prevents the panel from loading, choose **Retry** or **Play original**. To keep playing the original version, disable the userscript and refresh. If you previously used an Edge local override, also turn off that override.

Power By @XiaoMing

<a id="coffee"></a>

## 请我喝一杯咖啡 · Buy me a coffee

每杯 6 元。请用对应的支付应用扫码，点击图片可查看原图。

Each coffee is CNY 6. Scan with the matching payment app, or click an image to open it at full size.

**支付宝 · Alipay**

<a href="assets/alipay.jpg"><img src="assets/alipay.jpg" width="360" alt="支付宝 6 元收款码 · Alipay QR code for CNY 6"></a>

**微信支付 · WeChat Pay**

<a href="assets/wechat-pay.jpg"><img src="assets/wechat-pay.jpg" width="360" alt="微信支付 6 元收款码 · WeChat Pay QR code for CNY 6"></a>
