# 墨卷修仙录

## 视觉方向

画面以留白、墨线、花青与朱砂为主。卷首左侧纵题，右侧修士迎风，红日衬远峰。三道名录以半身立绘、印章和细线分行，战斗中用墨色顶栏与朱红气血条。山间浅滩铺底，楼阁、山峰、松竹错落，靠近修士或妖兽时景物淡出。突破、调息和结算以织锦镶边山水卷轴承载。

- 卡面为满幅画报，左侧题字是作品名，宿主说明玩法。只保留一个能进入道统选择的动作。点按时约 120ms 收起金线高光，显示启卷状态。
- 选择页上半幅延续画报，下部以三位修士的造型、修行方式和战法组成三行可点选的名录。剑修朱缨青衣、毒修碧衫、尸修紫衣白发。整行即入场。菜单不露对局数字。状态变化用 180ms 透明度和位移承接。重要文字用衬线、题签与黑金反差，战斗数据优先清晰。
- 画布覆盖整块可操作区，导航留出安全位置。按下战场时在触点固定摇杆圆心，推杆选择八向，推得越远飞得越快。保持偏移会持续飞行，回中或松手悬停。玩家位于整屏中心，地图、妖兽、掉落物和固定法阵随镜头反向移动。每个道统采用正、斜前、侧、斜后、背面五组凌空姿态，另外三个方向由左右对称获取。衣摆与发带随风起伏，停下悬空并保留朝向。轻身符加速期间，剑修踏长剑，毒修驭雾，尸修乘紫金幡毯。飞剑带出较短的半透明青白墨痕，阵中各剑的拖尾保持间隙，青元剑诀为外向旋剑逐级增添金电。毒雾以亮绿色雾团聚散、萤星漂浮标出伤害范围，幽魂迸发成紫黑烟焰，持刀小鬼由烟中凝成再散去。五类妖兽都能八向追击、蓄力、扑击，受击后弹并爆开墨点，落败时逐层化为墨痕。选择功法、暂停与结算时冻结战场并释放输入。保留原有三道、掉落和境界成长。

- 飞剑保留青白剑身与透明拖尾，在亮色地面上用深墨青细线衬出剑锋。战场宝物用悬起的实物轮廓、落影和金色星芒引导拾取。护身符以朱砂黄纸为主，轻身符以蓝纸金纹为主。突破界面共用纸张底色，线装书、羊皮古图和缀绳玉简随功法显示剑青、毒绿、魂紫和赤金。小幅中优先辨识轮廓和材质，器物纹样为原创。

- 新版以枯笔勾线、淡石青、烟山与暖白宣纸串联卷首、名录和战场。朱印只点题，墨色承载操作。保留银剑、三道技能色与既有的八向飞行。

## 素材计划

| ID | 用途 | 制作与预期尺寸 | 透明与位置 | 状态 | 资源映射 |
| --- | --- | --- | --- | --- | --- |
| atlas | 三种修士、五只妖兽和飞剑，战斗基础图集 | 原创透明 3×3 图集，576×576 | 透明，单格居中 | 可用 | src/game/art.ts |
| flight-sword | 剑修青衣红带，飞行和悬停 | 原创五向四帧图集，640×800 | 透明，重心一致 | 可用 | src/game/art.ts |
| flight-poison | 毒修碧衣灵扇，飞行和悬停 | 原创五向四帧图集，640×800 | 透明，重心一致 | 可用 | src/game/art.ts |
| flight-corpse | 尸修紫衣银发，飞行和悬停 | 原创五向四帧图集，640×800 | 透明，重心一致 | 可用 | src/game/art.ts |
| bestiary | 妖狼、妖蛛、僵尸、狐面怨灵、牛魔妖王，五向追击及攻击 | 原创 100 格，2000×500 | 透明，按朝向翻转 | 可用 | src/game/art.ts |
| mist | 参照图一的绿雾聚散及轻身符状态的鬼罗幡飞毯 | 原创 4×3，768×576 | 透明，动态叠加 | 可用 | src/game/art.ts |
| nether | 图二紫焰和图三持刀小鬼 | 创作者提供的动图，各取 24 帧，1152×912 | 透明，按原有次序播放 | 可用 | src/game/art.ts |
| treasure | 丹瓶、两色丹丸、两种符箓、灵石和三种道统宝物 | 原创 3×3，384×384 | 透明，落物中心定位 | 可用 | src/game/art.ts 与 src/game/new-effects.ts |
| manuals | 三道与通用功法，线装书、羊皮图、玉简与玉牌 | 原创 4×4，576×576 | 透明，单格居中 | 可用 | src/game/art.ts 与 src/pages/index/index.tsx |
| ink-panel | 山水卷轴弹窗 | 竖版 | 不透明 | 可用 | src/pages/index/index.tsx |
| ink-front | 题字画报，修士与红日 | 1:1 | 不透明 | 可用 | src/game/art.ts 与 opencard/src/pages/index/index.tsx |
| ink-portraits | 三道半身立绘及状态栏头像 | 3:1 横幅 | 透明三格 | 可用 | src/game/art.ts |
| ink-ridge | 石峰、林木、塔、亭、灯 | 3×3 | 透明九格 | 可用 | src/game/art.ts |
| ink-paper | 开阔山间浅滩地表，兼作选道宣纸 | 1:1 | 不透明 | 可用 | src/game/art.ts |
| mountains | 保留原有松鹤山景和配乐 | 原工程 9:16 | 不透明，铺满宿主 | 可用 | feed/feed-card.json |

## OpenCard 主题

采用 widget.md 满出血画报模式，12px 裁切，零内边距，唯一 FMP 在 widget-body。主图与卡面等宽，保持画幅比例，操作紧贴底部宣纸渐变。小档 343×300 收起辅助文字，保留完整题名、面部与主操作。中档 370×442 用余高展开剑光和动作提示。失败时保留画面，允许重试。无额外导航。
暖白纸色 #f3efe4 衬墨色 #323230 提示，金线 #bd985d。主操作以墨黑到花青的渐变托起象牙白文字。

## MicroApp

一屏无滚动。对局顶部收拢境界、生命、经验、计时、斩妖与暂停。临时状态置于次行。升级显示可选功法的作用，暂停和结算均能回到道统选择。开局与战斗中可分辨人物、敌人、拾取物、受击。窄屏优先保留热区和对战空间。验收包含卡面两档、选道、三路战斗、暂停恢复与重新选择。

## 视觉交接契约

```json
{
  "surface": "both",
  "mode": "image",
  "nativeReason": null,
  "basis": "青袍剑修、三位可选角色和可辨识的妖兽是本作玩法的核心。",
  "visualFocus": "青袍剑修立于朱日之下，剑锋向左延伸至墨书题名，战场以相同石青衣袍和血色发带识别人物。",
  "assets": [
    {"id":"ink-portraits","role":"subject","observation":"花青、碧绿、紫灰三组半身立绘。","status":"ready","resourceFile":"src/game/art.ts"},
    {"id":"ink-panel","role":"scene","observation":"云纹金角和织锦边框，底部松亭远山。","status":"ready","resourceFile":"src/game/art.ts"},
    {
      "id": "ink-front",
      "role": "subject",
      "observation": "竖题五字完整，朱日与青袍形成对比，剑锋斜向左下。",
      "status": "ready",
      "resourceFile": "src/game/art.ts"
    },
    {
      "id": "atlas",
      "role": "subject",
      "observation": "三名修士与狼、蛛、尸、幽魂、妖王及飞剑分属九格，透明间距清楚。",
      "status": "ready",
      "resourceFile": "src/game/art.ts"
    },
    {
      "id": "ink-paper",
      "role": "scene",
      "observation": "淡青浅滩与石影隐现于宣纸。",
      "status": "ready",
      "resourceFile": "src/game/art.ts"
    },
    {
      "id": "ink-ridge",
      "role": "scene",
      "observation": "九格透明景物，山松、亭阁、朱枫、青竹、剑碑、飞瀑、灯笼、残阶和山塔。",
      "status": "ready",
      "resourceFile": "src/game/art.ts"
    },
    {
      "id": "flight-sword",
      "role": "subject",
      "observation": "剑修双臂展开，衣摆与朱红发带迎风扬起，足尖并拢悬空。",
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
      "observation": "银发尸修身着紫袍，紫焰和金冠在背向时仍可见。",
      "status": "ready",
      "resourceFile": "src/game/art.ts"
    },
    {
      "id": "bestiary",
      "role": "subject",
      "observation": "五种妖兽依次排列，每种二十格。蓄势和进攻动作能看清爪牙方向。",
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
      "small": "343×300 收起提示，底部渐变上保留主操作，题名与人脸不裁切。",
      "larger": "370×442 展开画报与底部操作说明，保持题字宽度。"
    },
    {
      "surface": "OpenCard",
      "state": "result",
      "focalContent": "点击启卷，失败保留原图和重试入口",
      "assetIds": [
        "ink-front"
      ],
      "small": "343×300 收起提示，底部渐变上保留主操作，题名与人脸不裁切。",
      "larger": "370×442 展开画报与底部操作说明，保持题字宽度。"
    },
    {
      "surface": "MicroApp",
      "state": "initial",
      "focalContent": "同幅题字画报与三位道统人物名录",
      "assetIds": [
        "ink-front",
        "ink-portraits",
        "ink-paper"
      ],
      "small": "保留三个触控区与战场操作，背景等比居中。",
      "larger": "画幅接收余高，战斗视野与三行交互无滚动。"
    },
    {
      "surface": "MicroApp",
      "state": "result",
      "focalContent": "山间浅滩上修士与妖兽交手，宝物浮在水墨地表上，突破和结算显示功法图标。",
      "assetIds": [
        "atlas",
        "ink-portraits",
        "ink-panel",
        "ink-paper",
        "ink-ridge",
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
      "larger": "地图随八向飞行延展，角色、妖兽与掉落按同一比例呈现。"
    }
  ]
}
```
