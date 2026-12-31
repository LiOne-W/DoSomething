# 墨卷修仙录

## 视觉方向

沉浸卡沿用原封面。墨底白字纵题，女修单手持剑，与云中鹿角雪豹相望。冷灰山色间，朱绸与金瞳相映。点「择道入卷」后，浅赭旧绢上展开青绿峡谷。进入战斗，镜头俯瞰淡灰宣纸上的水墨地图。

- 选道页以峡谷溪流托起三张 2:3 立绘。浓墨勾线、半厚涂设色，剑修白袖负双剑，毒修碧衣持扇，尸修紫衣佩银饰。左滑或轻点将顶牌送至末尾，右滑回到上一张。出牌 210ms，归位 285ms。选定道统后，点「入卷 · 小次山」或「无尽试炼」开局。
- 界面沿用战场的淡灰宣纸和青绿矿色。选道页保留立绘切牌，参考浅纸山水图，用细线、退晕和小印区分入口。标题与按钮用毛笔字，正文用楷体，战场数字清楚易读。按下时墨色加深。
- 旧账、图鉴、突破、调息与结算如同展开一轴《山海经》彩绘图谱。浅宣纸上用细赭双线与四隅卷云收边，下缘衬极淡青绿山色，中央留给文字。矮屏长文只滚动正文。
- 对战时，宿主导航下露出地图。以细墨圈刻画肖像，朱砂和石青两笔表示气血与修为。右上角为计时、斩妖和双竖暂停，战斗目标右对齐，首领血条用朱青渐变。气血过低时另显数值，调息页可查当前气血与修为。下方的半透明短笺提示下一步行动，暂停键之外可直接拖动战场。
- 战场按修士身量安排房屋、桥梁与树木的大小。村落、树林和山丘各自成组，散布在纸面上，组与组之间留出交战空间。修士始终居中，镜头只显示身边一段地图。纸纹和景物共用世界坐标，随修士位移反向等量移动。景物与修士或异兽重叠时淡出，离开后恢复。
- 画布铺满全屏，顶部操作避开导航区。按下战场时在触点固定摇杆圆心，推杆选择八向，推得越远飞得越快。保持偏移会持续飞行，回中或松手悬停。妖兽、掉落物和固定法阵随镜头反向移动。选择功法、暂停与结算时冻结战场并释放输入。
- 每个道统采用正、斜前、侧、斜后、背面五组凌空姿态，另外三个方向由左右对称获取。衣摆与发带随风起伏，停下悬空并保留朝向。轻身符加速期间，剑修踏长剑，毒修驭雾，尸修乘紫金幡毯。飞剑带出较短的半透明青白墨痕，阵中各剑的拖尾保持间隙，青元剑诀为外向旋剑逐级增添金电。毒雾以亮绿色雾团聚散、萤星漂浮标出伤害范围，幽魂迸发成紫黑烟焰，持刀小鬼由烟中凝成再散去。五类妖兽都能八向追击、蓄力、扑击，受击后弹并爆开墨点，落败时逐层化为墨痕。
- 飞剑保留青白剑身与透明拖尾，在亮色地面上用深墨青细线衬出剑锋。战场宝物用悬起的实物轮廓、落影和金色星芒引导拾取。护身符以朱砂黄纸为主，轻身符以蓝纸金纹为主。突破界面共用纸张底色，线装书、羊皮古图和缀绳玉简随功法显示剑青、毒绿、魂紫和赤金。小幅中优先辨识轮廓和材质，器物纹样为原创。

## 山海行迹

首卷《七文灯油》从小次山井台起笔。山上多白玉，山下多赤铜。第 66 秒，三篓赤铜砂足秤，笼底传来三响。第 70 秒，井水映出东海流波山，夔影挟风雨而来。击退夔影，水中重现小次山的白玉峰。回到井台过秤，玩家可交砂领牌，或用一篓砂作配重，守住绞盘救许伯。

无尽试炼从玉山起行。第 20、36、52 秒依次转入太华山、小次山、章莪山，此后每 16 秒按这四山的顺序轮换。夔在场时显示流波山，退场后恢复当前战斗时间对应的地图。

玉山狡、太华山肥遗、小次山朱厌、章莪山毕方取材于[《西山经》](https://zh.wikisource.org/zh-hans/山海經/西山經)，东海流波山与夔取材于[《大荒东经》](https://zh.wikisource.org/zh-hans/山海經/大荒東經)。井中倒影、游历路线与战斗招式为游戏改编。选道与调息时可翻阅《山海异兽志》，查阅形貌、出处与招式。

## 素材计划

选道与卷页素材见[山海绢本](../墨卷修仙录-美术与验收/山海绢本/)，战斗地表与独立景物图集见[山海舆图](../墨卷修仙录-美术与验收/山海舆图/)。

| ID | 用途 | 制作与预期尺寸 | 透明与位置 | 状态 | 资源映射 |
| --- | --- | --- | --- | --- | --- |
| mountain-leaf | 宣纸底金线四角如意云纹内页、左下小青绿山水 | 竖幅 2:3，768×1152 | 透明外沿，弹窗底层 | 可用 | src/pages/index/ScrollArt.tsx |
| mojuan-script | 故事正文、提示与战场信息，霞鹜文楷 | Google Fonts 游戏内常用字子集 | 文字 | 可用 | src/app.css |
| mojuan-type | 卷名、道统与主按钮，马善政毛笔楷书 | Google Fonts 项目用字子集 | 标题文字 | 可用 | src/app.css |
| atlas | 三种修士、五只妖兽和飞剑，战斗基础图集 | 原创透明 3×3 图集，576×576 | 透明，单格居中 | 可用 | src/game/art.ts |
| flight-sword | 剑修青衣红带，飞行、施法、受击与倒地 | 原创五向八帧图集，1280×800 | 透明，重心一致 | 可用 | src/game/art.ts |
| flight-poison | 毒修碧衣灵扇，飞行、施法、受击与倒地 | 原创五向八帧图集，1280×800 | 透明，重心一致 | 可用 | src/game/art.ts |
| flight-corpse | 尸修紫衣黑发，飞行、施法、受击与倒地 | 原创五向八帧图集，1280×800 | 透明，重心一致 | 可用 | src/game/art.ts |
| bestiary | 四种小怪、四种精英与流波夔，追击、蓄势、扑击、受击与倒地 | 原创 270 格，1920×2032 | 透明，每格依次为 96、128、144 像素，按朝向翻转 | 可用 | src/game/art.ts |
| beast-portraits | 山海异兽志的九幅图 | 3×3，1056×1056 | 透明，翻卷时载入 | 可用 | src/pages/index/BeastBook.tsx |
| mist | 参照图一的绿雾聚散及轻身符状态的鬼罗幡飞毯 | 原创 4×3，768×576 | 透明，动态叠加 | 可用 | src/game/art.ts |
| nether | 图二紫焰和图三持刀小鬼 | 创作者提供的动图，各取 24 帧，1152×912 | 透明，按原有次序播放 | 可用 | src/game/art.ts |
| treasure | 丹瓶、两色丹丸、两种符箓、灵石和三种道统宝物 | 原创 3×3，384×384 | 透明，落物中心定位 | 可用 | src/game/art.ts 与 src/game/new-effects.ts |
| manuals | 三道与通用功法，线装书、羊皮图、玉简与玉牌 | 原创 4×4，576×576 | 透明，单格居中 | 可用 | src/game/art.ts 与 src/pages/index/index.tsx |
| ink-front | 题字画报，修士与鹿角雪豹 | 9:16 | 不透明 | 可用 | opencard/src/pages/index/index.tsx |
| silk-valley | 选道页的青绿峡谷 | 800×1200 | 不透明，居中铺满 | 可用 | src/game/art.ts |
| ink-portraits | 三张人物立绘兼头像 | 2:3 竖幅 | 不透明 | 可用 | src/game/art.ts |
| map-paper | 淡灰宣纸地表 | 1536×1536 | 不透明，按世界坐标平铺 | 可用 | src/game/art.ts 与 src/game/terrain.ts |
| map-landmarks | 山丘、树林、村落、矿井、油铺、矿架、桥、庙与码头 | 6×6，2016×2016 | 透明，单格 336×336，按人物比例独立摆放 | 可用 | src/game/art.ts 与 src/game/terrain.ts |
| mountains | 保留原有松鹤山景和配乐 | 原工程 9:16 | 不透明，铺满宿主 | 可用 | feed/feed-card.json |

## OpenCard 主题

采用 CardRenderMode 1，满屏无外壳，唯一 FMP 在 widget-body。根据宿主安全区调整题字和按钮，避开顶栏、右侧互动栏和底部说明。仅通过原生 Button 进入游戏，摇杆和选道手势限定在游戏内。
墨灰底色 #181b20，浅金题签 #e8dfc9，朱砂主操作配象牙白文字。

## MicroApp

一屏无滚动。对局顶部收拢境界、生命、经验、计时、斩妖与暂停。临时状态置于次行。升级显示可选功法的作用，暂停和结算均能回到道统选择。开局与战斗中可分辨人物、敌人、拾取物、受击。窄屏优先保留热区和对战空间。验收包含卡面两档、选道、三路战斗、暂停恢复与重新选择。

## 视觉交接契约

```json
{
  "surface": "both",
  "mode": "image",
  "nativeReason": null,
  "basis": "青袍剑修、三位可选角色和可辨识的妖兽是本作玩法的核心。",
  "visualFocus": "卷首持剑女修与鹿角雪豹相望，青绿峡谷衬托选道立绘。战斗中俯瞰淡灰宣纸地图，修士穿行于水墨村落、树林与山丘之间。",
  "assets": [
    {"id":"silk-valley","role":"scene","observation":"选道页两岸青峰夹溪，谷中云雾托起三张道统牌。","status":"ready","resourceFile":"src/game/art.ts"},
    {"id":"ink-portraits","role":"subject","observation":"冷灰宣纸，剑、扇、双符。淡墨竹影与卷云。","status":"ready","resourceFile":"src/game/art.ts"},
    {"id":"mountain-leaf","role":"scene","observation":"暖白宣纸边缘收以细金线与四角如意云，浅色山水自左下角向右延伸。","status":"ready","resourceFile":"src/pages/index/ScrollArt.tsx"},
    {
      "id": "ink-front",
      "role": "subject",
      "observation": "竖题五字完整，雪豹金瞳与红绸形成对比，女修仅持一剑，剑锋斜向右下，肩背处留出飞发与云雾。",
      "status": "ready",
      "resourceFile": "opencard/src/pages/index/index.tsx"
    },
    {
      "id": "atlas",
      "role": "subject",
      "observation": "三名修士与狼、蛛、尸、幽魂、妖王及飞剑分属九格，透明间距清楚。",
      "status": "ready",
      "resourceFile": "src/game/art.ts"
    },
    {
      "id": "map-paper",
      "role": "scene",
      "observation": "淡灰宣纸地表与景物共用世界坐标。镜头只显示修士身边的地图，纸纹与景物随修士位移反向等量移动。",
      "status": "ready",
      "resourceFile": "src/game/art.ts"
    },
    {
      "id": "map-landmarks",
      "role": "scene",
      "observation": "透明六行六列图集。山丘、树林、村落、矿井、油铺、矿架、桥、庙和码头按人物比例散布，遇到修士或异兽遮挡时淡出。",
      "status": "ready",
      "resourceFile": "src/game/art.ts"
    },
    {
      "id": "flight-sword",
      "role": "subject",
      "observation": "剑修背负双剑，白袖与朱带随飞行舒展。",
      "status": "ready",
      "resourceFile": "src/game/art.ts"
    },
    {
      "id": "flight-poison",
      "role": "subject",
      "observation": "毒修执扇凌空，绿纱披帛随飞行扬起。",
      "status": "ready",
      "resourceFile": "src/game/art.ts"
    },
    {
      "id": "flight-corpse",
      "role": "subject",
      "observation": "尸修黑发紫衣，银饰与金符强调手势。",
      "status": "ready",
      "resourceFile": "src/game/art.ts"
    },
    {
      "id": "bestiary",
      "role": "subject",
      "observation": "四种小怪、四种精英和流波夔共九种形态，每种三十格。蓄势和进攻动作能看清爪牙方向。",
      "status": "ready",
      "resourceFile": "src/game/art.ts"
    },
    {
      "id": "mist",
      "role": "subject",
      "observation": "前八格为萤星出没的毒雾，最后四格为金星紫幡飞毯。",
      "status": "ready",
      "resourceFile": "src/game/art.ts"
    },
    {
      "id": "treasure",
      "role": "subject",
      "observation": "朱红葫芦、青金丹丸、护身和轻身符、灵石、剑意石、毒囊与魂晶共九格，透明边缘完整。",
      "status": "ready",
      "resourceFile": "src/game/art.ts"
    },
    {
      "id": "manuals",
      "role": "subject",
      "observation": "按青、绿、紫、赤金排列，阵法图、线装书、玉简和佩玉随功法图案变化。",
      "status": "ready",
      "resourceFile": "src/game/art.ts"
    },
    {
      "id": "nether",
      "role": "subject",
      "observation": "上部为紫黑烟焰，下部为弯刀小鬼由烟凝聚再消散。",
      "status": "ready",
      "resourceFile": "src/game/art.ts"
    }
  ],
  "states": [
    {
      "surface": "OpenCard",
      "state": "initial",
      "focalContent": "全幅修士、题名与选择道统按钮",
      "assetIds": [
        "ink-front"
      ],
      "small": "375×667 保留题名与双方视线，裁去下方山石。",
      "larger": "375×812 展开山门与云海，底部避让宿主说明。"
    },
    {
      "surface": "OpenCard",
      "state": "result",
      "focalContent": "点击启卷，失败保留原图和重试入口",
      "assetIds": [
        "ink-front"
      ],
      "small": "375×667 保留题名与双方视线，裁去下方山石。",
      "larger": "375×812 展开山门与云海，底部避让宿主说明。"
    },
    {
      "surface": "MicroApp",
      "state": "initial",
      "focalContent": "青绿峡谷前的三道立绘叠牌，下方可入卷前往小次山或开启无尽试炼。",
      "assetIds": [
        "silk-valley",
        "ink-portraits"
      ],
      "small": "保留左右切牌和确认按钮与战场操作，背景等比居中。",
      "larger": "画幅接收余高，战斗视野与切牌交互无滚动。"
    },
    {
      "surface": "MicroApp",
      "state": "result",
      "focalContent": "首卷小次山井水映出东海流波山，击退夔影后回井过秤。无尽试炼轮游四山，夔在场时显示流波山。",
      "assetIds": [
        "atlas",
        "ink-portraits",
        "mountain-leaf",
        "map-paper",
        "map-landmarks",
        "flight-sword",
        "flight-poison",
        "flight-corpse",
        "bestiary",
        "mist",
        "nether",
        "treasure",
        "manuals"
      ],
      "small": "角色始终居中，景物淡出让位，顶部按钮可用。",
      "larger": "房屋、树木与修士的比例保持一致。八向飞行时，地表与景物同步向反方向移动。"
    }
  ]
}
```
