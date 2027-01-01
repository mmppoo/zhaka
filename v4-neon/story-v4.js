/* 《这卡我炸定了》· 旧井盖边的零号选手。地图与人物沿用 V4World 的同一份资料。 */
(function (host) {
  'use strict';

  const BATTLE_NODE_IDS = ['lid', 'shade', 'slide', 'rain', 'court', 'school', 'alley', 'bridge', 'palace'];

  /* ==================== 独立高清单图立绘路径（零宫格缝隙、零拉伸） ==================== */
  const RIVAL_PORTRAITS = [
    'assets/rivals/r0.webp',
    'assets/rivals/r1.webp',
    'assets/rivals/r2.webp',
    'assets/rivals/r3.webp',
    'assets/rivals/r4.webp',
    'assets/rivals/r5.webp',
    'assets/rivals/r6.webp',
    'assets/rivals/r7.webp',
    'assets/rivals/r8.webp'
  ];
  const HERO_PORTRAIT = 'assets/hero-portrait.webp';
  const AUNT_PORTRAIT = 'assets/aunt-shen.webp';

  function getRivalPortrait(idx) {
    const n = Number(idx);
    if (!Number.isFinite(n) || n < 0) return RIVAL_PORTRAITS[0];
    const safe = Math.max(0, Math.min(RIVAL_PORTRAITS.length - 1, Math.floor(n)));
    return RIVAL_PORTRAITS[safe];
  }

  /* ==================== 彻底废弃旧 2x3 拉伸宫格图（保留兼容空表与 null 返回） ==================== */
  const SCENE_SHEETS = {};
  const SCENE_PANELS = {};

  function getScenePanel(_panelId) {
    return null;
  }

  /* ==================== 精炼电影独白幕间（已废弃 ch_prologue，开局前 30 秒直入夕阳老院子） ==================== */
  const CHAPTER_INTERLUDES = [
    {
      id: "ch_aunt_secret",
      act: 1,
      mode: "monologue",
      badge: "小卖部",
      title: "有张卡，等了三年",
      subtitle: "柜台边，一把生了锈的铁尺。",
      panels: [],
      lines: [
        "沈婆婆拿尺子轻轻敲了敲红塑料筐。听见没有？这个声儿，跟你刚才在井盖上拍出来的一样。",
        "“那张灰卡我搁了三年。每回有人翻到它，它都躲到筐底。偏偏今天，自己蹦到了你手里。”"
      ]
    },
    {
      id: "ch_wutong_king",
      act: 2,
      mode: "monologue",
      badge: "第一幕完",
      title: "北门开了",
      subtitle: "梧桐老院子 · 晚上六点半",
      panels: [],
      lines: [
        "过北门要走十七级台阶。以前我下到第十级，楼上准有人喊我回家吃饭。",
        "今天我走完了。回头一看，六栋楼的窗户都亮着，阿满趴在栏杆上，朝我比了个拱掌。"
      ]
    },
    {
      id: "ch_appraise_truth",
      act: 2,
      mode: "monologue",
      badge: "文具街",
      title: "第一个认识它的人",
      subtitle: "卡背上的零，比等级早印了整整一年。",
      panels: [],
      lines: [
        "“灰卡上有字？”白砚把放大镜往我这儿推。我把名字一个字一个字写在纸上。",
        "他转身翻开一本旧卡谱。那一页被人撕走了，只剩一行目录，和我写的一模一样。"
      ]
    },
    {
      id: "ch_palace_finale",
      act: 2,
      mode: "monologue",
      badge: "第二幕完",
      title: "江对岸的来信",
      subtitle: "收件人写的是“旧井盖边的零号选手”。",
      panels: [],
      lines: [
        "信封里装着一张旧票。正面的地方叫江城，背面印着一行小字。",
        "“到了国运赛场，你才能看到它最后的等级，SSR。”我把票夹进卡册。明天放学，还是先去找阿满。"
      ]
    }
  ];

  function getChapterInterlude(chapterId) {
    if (!chapterId || chapterId === 'ch_prologue') return null;
    const ch = CHAPTER_INTERLUDES.find((c) => c.id === chapterId);
    if (!ch) return null;
    return {
      ...ch,
      panels: [],
      panelObjs: []
    };
  }

  /* ==================== P5 预告战书样式表 & 9 大接地气登门战书事件 ==================== */
  const { PAPER_STYLES, DISPATCH_EVENTS, DISPATCH_MAP } = host.V4World;

  function getDispatchEvent(nodeIdOrId) {
    if (!nodeIdOrId) return null;
    const found = DISPATCH_MAP[nodeIdOrId] || DISPATCH_EVENTS.find((d) => d.nodeId === nodeIdOrId);
    if (!found) return null;
    return {
      ...found,
      portrait: found.portrait || getRivalPortrait(found.avatarIdx),
      paperMeta: { ...(PAPER_STYLES[found.paperStyle] || PAPER_STYLES.chalk) }
    };
  }

  /* ==================== 7 阶少年江湖位阶（与 V4World.REPUTATION_RANKS 100% 同步） ==================== */
  const RANKS = host.V4World.REPUTATION_RANKS;
  function getRankInfo(stateOrRep) {
    return host.V4World.getReputationInfo(typeof stateOrRep === 'number' ? stateOrRep : stateOrRep?.reputation || 0);
  }

  const TUTORIAL_STEPS = [
    {
      id: "tut_gap_cup",
      step: 1,
      view: "battle",
      nodeId: "lid",
      badge: "教学 1/2",
      title: "先找翘起的边",
      speaker: "阿满",
      role: "rival",
      avatarIdx: 0,
      portrait: "assets/rivals/r0.webp",
      mood: "smug",
      sfxWord: "",
      targetEvent: "gap_cup",
      highlight: "card_curl_edge",
      text: "按住金圈，再顺着箭头向外拖。",
      hint: "松手拍下，试着让风钻进翘起的卡边。",
      successLine: "翻过来了！换一张试试。"
    },
    {
      id: "tut_sweet_kill",
      step: 2,
      view: "battle",
      nodeId: "lid",
      badge: "教学 2/2",
      title: "在绿色区域松手",
      speaker: "阿满",
      role: "rival",
      avatarIdx: 0,
      portrait: "assets/rivals/r0.webp",
      mood: "shock",
      sfxWord: "",
      targetEvent: "sweet_or_flip",
      highlight: "gauge_sweet_band",
      text: "看下面的力度条，绿色的那一段最合适。",
      hint: "拖到绿色区域再松手，就能打出巧劲。",
      successLine: "这一拍正好。"
    },
    {
      id: "tut_shop_intro",
      step: 3,
      view: "shop",
      nodeId: "kiosk",
      badge: "小卖部",
      title: "沈婆婆的小卖部",
      speaker: "沈婆婆",
      role: "aunt",
      avatarIdx: -1,
      portrait: "assets/aunt-shen.webp",
      mood: "hype",
      sfxWord: "",
      panel: null,
      targetEvent: "shop_visit",
      highlight: "bin_and_pack",
      text: "可以整包拆，也可以在筐里挑一张。",
      hint: "重复的卡会攒成碎片，攒够就能升级。",
      successLine: "收好啦。卡册里能查看力道。"
    }
  ];

  function getTutorialStep(stepOrId) {
    if (typeof stepOrId === 'number') {
      const f = TUTORIAL_STEPS.find((t) => t.step === stepOrId) || TUTORIAL_STEPS[stepOrId - 1];
      return f ? { ...f } : null;
    }
    const f = TUTORIAL_STEPS.find((t) => t.id === stepOrId);
    return f ? { ...f } : null;
  }

  /* ==================== 全图 9 人活人烟火气漫画分镜（老院子 → 青藤街区 → 天外擂伏笔） ==================== */
  const DIALOGUE = {
    lid: {
      rankThreshold: 0,
      pre: "我爸说，路灯一亮就得回家。趁他还在楼上，咱们快点儿。",
      awake: "还是那张一毛钱的卡？上回可没瞧见这道金边。",
      me: "阿满把冰棍塞给我。井盖上摆着三张卡，有一张角都卷了。",
      ans: [
        [
          "卷角那张归我了。",
          "我就从这边拍，风能钻进去。",
          "眼真尖！按在卷角外面，往后拖就行。"
        ],
        [
          "你再教我一遍呗。",
          "暑假那么久，手都生了。",
          "先按住金圈，再顺着箭头往后拖，松手就拍下去了。"
        ]
      ],
      post: "咦？刚才那一下，井盖底下也跟着响了一声。",
      thought: "阿满蹲下来听。我低头一看，手里这张灰卡的“0”亮了一下。",
      retry: "冰棍吃完啦，正好腾出手来。再摆一回？",
      risky: "多压了一张厚卡，还是叫你翻过来了！",
      rem: "教我一招吧。下回换我请汽水。"
    },
    shade: {
      rankThreshold: 1,
      pre: "我妈拿字典压皱试卷。我也试了试，你瞧，连条缝都找不到。",
      awake: "你那张卡里，怎么像有只小东西在动？",
      me: "树叶落在卡面上，滑到边缘，停住了。",
      ans: [
        [
          "先把角撬起来。",
          "阿满刚教了我一招，叫扣角。",
          "试试看。别光顾着翘边，红框里的那张要先翻。"
        ],
        [
          "那我挑最厚的拍。",
          "越厚的卡撞起来越带劲儿。",
          "那就用铁系卡。撞得巧，还能带翻旁边那张。"
        ]
      ],
      post: "你低头。地上有个影子，长着角的那个……是你的？",
      thought: "我把灰卡收回书包，影子也跟着缩了进去。石头没再说话。",
      retry: "字典换成了两本。试一局？",
      risky: "这摞里还夹了一层硬纸，亏你找得到缝。",
      rem: "我在树底下练了好几天，这回你可得认真。",
      crown: {
        id: "crown_shade",
        nodeId: "shade",
        act: 1,
        badge: "梧桐老院子",
        title: "树下的新朋友",
        subtitle: "石头把字典搬开，给你腾了个位置。",
        unlockNote: "新手法 · 斜切",
        accent: "#ffba49",
        panel: null
      }
    },
    slide: {
      rankThreshold: 2,
      pre: "我给单车链子上油，滴了两滴在卡上。怪了，油印子还会跑。",
      awake: "你书包里那点火光，能借我试试吗？",
      me: "油印子一点点挪向我手里的卡，像在找什么。",
      ans: [
        [
          "拿火系卡试试。",
          "我拍油渍，你看旁边的卡。",
          "离近点的也会一起翻？那我可得蹲远点。"
        ],
        [
          "把它们摆近一点。",
          "就让这道油印连着两张卡。",
          "成！这样一拍能碰到好几张。"
        ]
      ],
      post: "刚才真有火苗！可你看，纸一点儿都没焦。",
      thought: "小漆拿铅笔把油印拓了下来。两片尖尖的，像鳞。",
      retry: "这次油渍在哪儿，我可不提醒了。",
      risky: "多摆一张，反倒让你借了力。",
      rem: "你慢一点，我得把纸上那道印子画全。"
    },
    rain: {
      rankThreshold: 2,
      pre: "这边是雨水，那边是我倒的汽水。你猜，哪一滩先亮？",
      awake: "你兜里那张卡刚才一亮，我本子上的墨也动了。",
      me: "雨桐的方格本上画满了细线，最后全绕回一个“0”。",
      ans: [
        [
          "原来水能把电引过去。",
          "我用雷系拍这边，你盯着另一头。",
          "好。只要在同一摊水里，别的卡也会翘。"
        ],
        [
          "你怎么也在画这个零？",
          "我这张卡，右下角就印了一个。",
          "这个可不能擦掉。我在旧卡谱的第一页见过。"
        ]
      ],
      post: "我记下来了。闪电绕了一圈，落到你的卡上才停。",
      thought: "雨桐把方格纸撕下一角塞给我。纸上只写了两个字，零号。",
      retry: "今天天晴，我特地带了瓶水。",
      risky: "多一张厚卡也拦不住这道闪电。",
      rem: "让我换支写得快的笔，再来一次。"
    },
    court: {
      rankThreshold: 3,
      pre: "楼上喊吃饭的都喊第二遍了。你看，还是没一个肯走。",
      awake: "你那张卡亮起来的时候，我看清了。那是一只麒麟。",
      me: "阿满抱着我的书包站在场边，书包带子被他攥得紧紧的。",
      ans: [
        [
          "给阿满留个好位置。",
          "他教我拍的第一张卡，得让他看清。",
          "早留了。记分的那个小板凳就是他的。"
        ],
        [
          "赢了真能去街区赛？",
          "我想带这张卡去问问懂行的人。",
          "能。北门出去，文具街有个叫白砚的。"
        ]
      ],
      post: "从今天起，这块参赛牌归你。背面还空着，填上咱们院的名字。",
      thought: "阿满抢过笔，在“梧桐老院子”底下，又小小地写了一行“旧井盖”。",
      retry: "热热身？场线还没擦。",
      risky: "这场比平常还少一拍。你把时间算得真准。",
      rem: "我来当陪练。这回咱们换个角度。",
      crown: {
        id: "crown_court",
        nodeId: "court",
        act: 1,
        badge: "梧桐老院子",
        title: "老院子的代表",
        subtitle: "参赛牌背面，多了一行歪歪扭扭的小字。",
        unlockNote: "新区域 · 青藤街区",
        accent: "#ff5533",
        panel: null
      }
    },
    school: {
      rankThreshold: 4,
      pre: "街赛有个规矩，先报卡号。怎么，你这张连号码都磨掉了？",
      me: "我把卡翻到背面。那个“0”还在，底下多了一道细细的横。",
      ans: [
        [
          "就写零号。",
          "号码小一点，报起来也快。",
          "报好了！我这几张隔得远，用飞卡能省几拍。"
        ],
        [
          "先拍完再登记？",
          "等你看清楚，再决定怎么记。",
          "也行。我当记分员那天，还没碰见过这样的。"
        ]
      ],
      post: "零号……我在少年宫那张老照片上见过。",
      thought: "照片上是第一支街区队。有个抱着卡盒的小姑娘，很像沈婆婆。",
      retry: "表归我看，卡归你拍。",
      risky: "只剩这么几拍，你居然一张也没漏。",
      rem: "你这一出场，校队的人都跑出来了。"
    },
    alley: {
      rankThreshold: 4,
      pre: "普通卡先印图，再印等级。你这张，先印的是一枚小小的钢印。",
      me: "放大镜下，我居然读得懂那些没人认得的细字。",
      ans: [
        [
          "上面写着“零号”。",
          "后面还有半行，好像是个名字。",
          "你能读出来？我换了三块镜片，只看见几条线。"
        ],
        [
          "你看得见那只麒麟吗？",
          "它在纸里走，走到边角又折回来。",
          "我只看见灰漆。你拍一下，我把灯关掉。"
        ]
      ],
      post: "别擦了！这一层底下是原版。你手里的是试印的第一张卡。",
      thought: "灯一关，柜台玻璃上倒映出一只小兽。它一呼一吸，和我一样快。",
      retry: "灯给你留着，还看得见那行字吗？",
      risky: "这么短的时间里，连两边的水纹都看清了？",
      rem: "今天换我来记你那张卡的变化。",
      crown: {
        id: "crown_alley",
        nodeId: "alley",
        act: 2,
        badge: "青藤街区",
        title: "试印的第一张",
        subtitle: "白砚将一张拓印夹进你的卡册。",
        unlockNote: "钢印编号 · 00",
        accent: "#b87cff",
        panel: null
      }
    },
    bridge: {
      rankThreshold: 4,
      pre: "这摞厚卡跟了我七年。每回桥上过车，它们就跟着响。",
      me: "桥下刚好有车驶过。高远伸出两根指头，按住两张想跳起来的卡。",
      ans: [
        [
          "我也能让它们响。",
          "用一张厚的，去撞另一张。",
          "找准角度，后排也能跟着翻。"
        ],
        [
          "七年前，有人翻过它们吗？",
          "那个人是不是也带着一张灰卡？",
          "她穿着件红围裙，拍完就回小卖部了。"
        ]
      ],
      post: "这个章给你。要是见着沈老师，替我问声好。",
      thought: "我头一次听人叫她老师。背着书包往回走，口袋里有什么东西在发热。",
      retry: "摊子还没收。再听听它们的响声？",
      risky: "七年了，我头一次看见这么多厚卡一起动。",
      rem: "别急着走，我还想再听一次。"
    },
    palace: {
      rankThreshold: 5,
      pre: "每回大赛前，记分牌都会列出双方的卡名。你带来的那张，留了一行空白。",
      me: "我知道它叫什么。这个名字，我在井盖上第一次听见它的心跳时就知道了。",
      ans: [
        [
          "把名字留到最后。",
          "我想先让它自己跟你打声招呼。",
          "好。两处红框，先留意快到时的那一张。"
        ],
        [
          "它叫烬世煌麟。",
          "从前我一念这个名字，只有我能听见它。",
          "那今天，就请全场一起听。"
        ]
      ],
      post: "记分牌亮了。零号，梧桐老院子……还有你的名字。",
      thought: "看台上，沈婆婆举起两瓶橘子汽水。阿满拧开了一瓶，冲我用力地摇。",
      retry: "等看台安静下来，咱俩再拍一场。",
      risky: "两处红框，九张还不够你拍的。下回我再添一张。",
      rem: "冠军，今天轮到我挑战你。",
      crown: {
        id: "crown_palace",
        nodeId: "palace",
        act: 2,
        badge: "青藤街区",
        title: "青藤街区冠军",
        subtitle: "整排看台的人都在念同一个卡名。",
        unlockNote: "第二幕完 · 江对岸的邀请",
        accent: "#ffd43b",
        panel: null
      }
    }
  };

  // 每场两句开场、一个可选的回应和两句赛后对话，复战只保留一句招呼。
  const SCENES = Object.fromEntries(DISPATCH_EVENTS.map(ev => {
    const { nodeId, act, triggerType, paperStyle, rival, avatarIdx, portrait, place } = ev;
    const d = DIALOGUE[nodeId];
    const opponent = text => ({ speaker: rival, role: 'rival', avatarIdx, text, mood: 'cool' });
    const player = text => ({ speaker: '我', role: 'player', avatarIdx: -1, text, mood: 'cool' });
    const opening = text => [opponent(text), {
      ...player(d.me),
      choices: d.ans.map(([label, reply, rivalReact]) => ({ label, reply, rivalReact, mood: 'cool' }))
    }];
    return [nodeId, {
      nodeId, act, triggerType, paperStyle, rival, avatarIdx, portrait, place,
      rankThreshold: d.rankThreshold, pre: opening(d.pre),
      preAwakened: d.awake ? opening(d.awake) : null, preRematch: [opponent(d.retry)],
      post: [opponent(d.post), player(d.thought)], postRiskyLine: d.risky,
      crushLine: d.rem, crown: d.crown
    }];
  }));

  const CROWN_EVENTS = Object.fromEntries(
    Object.values(SCENES)
      .filter((s) => s.crown)
      .map((s) => [s.nodeId, s.crown])
  );

  const CRUSH_LINES = Object.fromEntries(
    Object.values(SCENES).map((s) => [s.nodeId, s.crushLine])
  );

  function getCrushLine(nodeId, state) {
    if (CRUSH_LINES[nodeId]) return CRUSH_LINES[nodeId];
    const rank = getRankInfo(state);
    return `原来你就是大家说的${rank.title}。`;
  }

  /* ==================== 沈婆婆小卖部 13 类鲜活老江湖台词（每类 ≥3 句，≤28 字，点婆婆必换新词） ==================== */
  const SHOP_LINES = {
    shop_intro: ["零钱收好。五毛一包，散卡一毛一张。","架上的都能拆，挑一包喜欢的吧。","想挑一张试试手气？看看旁边的散卡筐。"],
    peel_ready: ["你带来的灰卡有点烫。去卡册里瞧瞧。","卡册里那道旧漆，可以擦开了。","慢点擦，底下还印着一层呢。"],
    star_up: ["又集齐一张了，看看力道涨了多少。","好卡越用越顺手，带它去试试吧。","同名卡凑齐了，已经帮你升好级了。"],
    bin_fake: ["这道裂纹，我好像在哪儿见过。","把它带去拍几局，看看灰漆下面有啥。","这张卡挺沉，收好，别给雨打湿了。"],
    bin_normal: ["薄的也好，风一吹就能借上劲。","新卡收进卡册了，记得换上试试。","瞧瞧边角，哪一边最容易翘起来？"],
    broke: ["先去玩两局吧，回头有了零钱再来。","散卡一毛一张，筐里还有。","赢了记得把奖金领回来。"],
    pot_ready: ["赢来的奖金，还在地图上等你领呢。","连胜奖金没领，下一场输了可就没了。","带着奖金回家，明天也能接着玩。"],
    after_palace: ["阿满托我留了两瓶冰汽水。","街区冠军也要记得回家吃饭呀。","往后路远了，铁皮盒借给你装卡。"],
    after_alley: ["白砚小时候，也爱蹲在我这儿翻卡。","看得见那行字的人，这么多年没几个。","卡面会褪色，认得它的人可不会忘。"],
    after_court: ["北门外那几条街，我小时候也常去。","新到的秘藏包装在最右边。","走远点也好，才知道谁喜欢哪种卡。"],
    after_shade: ["对付湿卡，试试石头教你的斜切。","小漆刚借了块抹布，手上全是油。","雨桐一下雨就来借伞，今天也来了。"],
    after_lid: ["有两张同名卡，先留着，能攒碎片。","石头那几张卡，得先把角撬起来。","阿满刚才跑回来，跟我学你怎么拍卡。"],
    default: ["一包拆完，记得把包装纸给我。","喜欢哪张，就放进下回上场的三张里。","我把散卡理过了，要不要挑一张？","碰上同名卡就攒碎片，攒够了自动升级。"]
  };
  const AUNT_SHEN_LINES = Object.fromEntries(Object.entries(SHOP_LINES).map(([key, lines]) => [
    key, lines.map(text => ({ text, mood: 'warm', panel: null, sfxWord: '' }))
  ]));

  let auntLastText = '';
  let auntCycleTick = 0;

  function resolveAuntBucket(state, ctx) {
    const cleared = Array.isArray(state?.clearedNodes) ? state.clearedNodes : [];
    if (ctx && ctx !== 'enter' && AUNT_SHEN_LINES[ctx]) {
      return AUNT_SHEN_LINES[ctx];
    }
    if (state && !state.shopIntroDone && cleared.includes('lid')) {
      return AUNT_SHEN_LINES.shop_intro;
    }
    if (host.V4World?.getReadyFakes && state && host.V4World.getReadyFakes(state).length > 0) {
      return AUNT_SHEN_LINES.peel_ready;
    }
    if (state && (Number(state.moneyMao) || 0) < 5 && (Number(state.freePacks) || 0) <= 0) {
      return AUNT_SHEN_LINES.broke;
    }
    if (state?.pot && state.pot.mao >= 10) {
      return AUNT_SHEN_LINES.pot_ready;
    }
    if (cleared.includes('palace')) return AUNT_SHEN_LINES.after_palace;
    if (cleared.includes('alley')) return AUNT_SHEN_LINES.after_alley;
    if (cleared.includes('court') || (Number(state?.act) || 1) >= 2) return AUNT_SHEN_LINES.after_court;
    if (cleared.includes('shade')) return AUNT_SHEN_LINES.after_shade;
    if (cleared.includes('lid')) return AUNT_SHEN_LINES.after_lid;
    return AUNT_SHEN_LINES.default;
  }

  function getAuntShenLine(state, contextOrOpts = 'enter', extraOpts = null) {
    const opts = (contextOrOpts && typeof contextOrOpts === 'object')
      ? contextOrOpts
      : (extraOpts && typeof extraOpts === 'object' ? extraOpts : {});
    const ctx = typeof contextOrOpts === 'string'
      ? contextOrOpts
      : (opts.context || opts.type || 'enter');
    const isCycle = !!opts.cycle;
    const excludeText = typeof opts.excludeText === 'string' ? opts.excludeText.trim() : '';

    const primaryBucket = resolveAuntBucket(state, ctx);
    const pool = primaryBucket.slice();

    if (isCycle || excludeText) {
      const seenTexts = new Set(pool.map((x) => x.text));
      for (const item of AUNT_SHEN_LINES.default) {
        if (!seenTexts.has(item.text)) {
          pool.push(item);
          seenTexts.add(item.text);
        }
      }
    }

    const baseSeed = (Number(state?.rumorIdx) || 0) + (Number(state?.stats?.totalWins) || 0) + (Number(state?.moneyMao) || 0);
    if (isCycle) auntCycleTick += 1;
    const seed = isCycle ? (baseSeed + auntCycleTick) : baseSeed;
    const startIdx = (!isCycle && !excludeText && primaryBucket === AUNT_SHEN_LINES.shop_intro)
      ? 0
      : (Math.abs(Math.round(seed)) % Math.max(1, pool.length));

    const avoid = excludeText || (isCycle ? auntLastText : '');
    let picked = pool[startIdx] || AUNT_SHEN_LINES.default[0];
    if (avoid && pool.length > 1 && picked.text === avoid) {
      for (let offset = 1; offset < pool.length; offset++) {
        const cand = pool[(startIdx + offset) % pool.length];
        if (cand && cand.text !== avoid) {
          picked = cand;
          break;
        }
      }
    }

    auntLastText = picked.text;
    return {
      speaker: '沈婆婆',
      role: 'aunt',
      avatarIdx: -1,
      portrait: AUNT_PORTRAIT,
      tag: '沈婆婆',
      mood: picked.mood || 'warm',
      sfxWord: picked.sfxWord || '叮铃—',
      panel: null,
      text: picked.text
    };
  }

  /* ==================== 新增：全城贴吧 / 院口热议弹幕 getHotComments(nodeId, meta) ==================== */
  const HOT_COMMENTS = {
    lid: [{"author":"院里来信","tag":"消息","text":"树底下那个背着球的，是石头。","likes":13},{"author":"记分员","tag":"技巧","text":"按在翘边外侧，向外拖动再松手。","likes":6},{"author":"阿满","tag":"对手","text":"冰棍吃完啦，正好腾出手来。再摆一回？","likes":3}],
    shade: [{"author":"院里来信","tag":"消息","text":"滑梯那头跟巷口都能去拍卡了。","likes":14},{"author":"记分员","tag":"技巧","text":"先扣角，再用拱掌掀翻它。","likes":7},{"author":"石头","tag":"对手","text":"字典换成了两本。试一局？","likes":4}],
    slide: [{"author":"院里来信","tag":"消息","text":"雨桐在巷口记下了刚才的动静。","likes":15},{"author":"记分员","tag":"技巧","text":"火系拍中油渍，附近的卡也会被掀起。","likes":8},{"author":"小漆","tag":"对手","text":"这次油渍在哪儿，我可不提醒了。","likes":5}],
    rain: [{"author":"院里来信","tag":"消息","text":"篮球场上的人都在等最后一局。","likes":16},{"author":"记分员","tag":"技巧","text":"雷系卡击中水洼，能震起别的湿卡。","likes":9},{"author":"雨桐","tag":"对手","text":"今天天晴，我特地带了瓶水。","likes":6}],
    court: [{"author":"院里来信","tag":"消息","text":"穿过北门，就到青藤街了。","likes":17},{"author":"记分员","tag":"技巧","text":"连翻攒够两格气势，就能加力或续拍。","likes":10},{"author":"夏燃","tag":"对手","text":"热热身？场线还没擦。","likes":7}],
    school: [{"author":"院里来信","tag":"消息","text":"可以去天桥夜市找高远了。","likes":18},{"author":"记分员","tag":"技巧","text":"用飞卡够到远处的目标。","likes":11},{"author":"飞仔","tag":"对手","text":"表归我看，卡归你拍。","likes":8}],
    alley: [{"author":"院里来信","tag":"消息","text":"那枚“0”是第一批试印卡的编号。","likes":19},{"author":"记分员","tag":"技巧","text":"观察水洼的位置，再换雷系卡。","likes":12},{"author":"白砚","tag":"对手","text":"灯给你留着，还看得见那行字吗？","likes":9}],
    bridge: [{"author":"院里来信","tag":"消息","text":"少年宫的签到处亮着灯。","likes":20},{"author":"记分员","tag":"技巧","text":"从侧面撞厚卡，让它滑向别的卡。","likes":13},{"author":"高远","tag":"对手","text":"摊子还没收。再听听它们的响声？","likes":10}],
    palace: [{"author":"院里来信","tag":"消息","text":"江对岸，下一场比赛的灯已经亮了。","likes":21},{"author":"记分员","tag":"技巧","text":"先翻倒计时短的红框卡。","likes":14},{"author":"陆峥","tag":"对手","text":"等看台安静下来，咱俩再拍一场。","likes":11}]
  };

  function makeCommentObj(id, author, tag, text, likes, hot = false) {
    const fullText = `${author}：${text}`;
    const obj = { id, author, tag, text, fullText, likes, hot };
    Object.defineProperty(obj, 'toString', {
      value: function () { return this.fullText; },
      enumerable: false,
      configurable: true
    });
    return obj;
  }

  function getHotComments(nodeId, meta = {}) {
    const baseList = HOT_COMMENTS[nodeId] || HOT_COMMENTS.lid;
    const rivalName = meta.rival || SCENES[nodeId]?.rival || '对手';
    const act = SCENES[nodeId]?.act || 1;
    const likeBoost = act >= 2 ? 420 : 65;

    const list = baseList.map((item, i) =>
      makeCommentObj(
        `hc_${nodeId || 'lid'}_${i}`,
        item.author,
        item.tag,
        item.text,
        item.likes + (meta.risky ? Math.round(likeBoost * 0.6) : 0),
        i === 0
      )
    );

    const records = Array.isArray(meta.newRecords) ? meta.newRecords : [];
    let remark = '';
    if (records.includes('bestShotDmg') && meta.maxShotDmg > 0) remark = `单拍伤害 ${Math.round(meta.maxShotDmg)}，刷新了纪录。`;
    else if (meta.maxSingleFlip >= 3) remark = `一拍翻了 ${Math.round(meta.maxSingleFlip)} 张。后排也看清了！`;
    else if (meta.grade === 'S+') remark = `这一场拿了 S+，${rivalName}都来问你怎么拍。`;
    else if (meta.risky) remark = '多加了一张厚卡，也没难住你。';
    if (remark) list[1] = makeCommentObj(`hc_${nodeId}_record`, '记分员', '本场', remark, list[1].likes + likeBoost, true);
    return list.slice(0, 3);
  }

  function getHotCommentStrings(nodeId, meta = {}) {
    return getHotComments(nodeId, meta).map((c) => c.fullText);
  }

  /* ==================== 井盖围观实时起哄弹幕（getCrowdCheer） ==================== */
  const CROWD_CHEERS = {
    sweet: ["就这个劲儿！","这下听得真脆。","正好落在绿区！"],
    multi_flip: ["两边都动了！","我一眨眼就翻过去了。","等等，后面那张也翻了！"],
    interrupt: ["红框没了！","差一点就来不及了。","先翻这张，聪明。"],
    gap_cup: ["风从底下钻过去了。","就差这一条缝！","你也看到那个翘角了？"],
    oil_fire: ["油渍着了！","火顺着印子跑过去了。","刚才可真亮。"],
    water_volt: ["看，水里有电光！","边上的湿卡也动了。","这一串都亮了！"],
    iron_impact: ["听见没，撞上了。","后排的卡也跟着滑了！","这张真沉。"],
    kill: ["全翻过来了！","我来帮你捡。","收好，别掉井盖缝里。"],
    comeback: ["还有最后一拍。","再来！","留心手里的气势。"],
    myth: ["那道影子是你的？","纸上有什么东西在动。","我也看见了！"],
    default: ["往边上挪一点。","让我也看看。","这儿能看清。"]
  };

  let cheerCursor = 0;

  function getCrowdCheer(eventType = 'default', opts = {}) {
    const alias = {
      multi: 'multi_flip',
      combo: 'multi_flip',
      clear: 'kill',
      finish: 'kill',
      synergy: 'gap_cup',
      awaken: 'myth'
    };
    const key = alias[eventType] || eventType;
    const pool = CROWD_CHEERS[key] || CROWD_CHEERS.default;
    const idx = typeof opts.seed === 'number'
      ? Math.abs(Math.round(opts.seed)) % pool.length
      : (cheerCursor++) % pool.length;

    if (key === 'multi_flip' && Number(opts.flips) >= 2 && idx === 0) {
      return `我数着呢，一拍翻了 ${Math.round(opts.flips)} 张！`;
    }
    return pool[idx];
  }

  const CHATTER_TIERS = [
    [
      "阿满蹲在井盖边，给你留了个位置。",
      "远处的放学铃响完了，树上的蝉接着叫。",
      "沈婆婆掀开柜台的布帘，冰汽水到货了。"
    ],
    [
      "三号楼下多了几只书包，大家都来等你。",
      "花坛边的石台上，一排厚卡压在字典下。",
      "阿满说，听响儿就能猜到能翻几张。"
    ],
    [
      "篮球架下，粉笔写的赛程还没擦。",
      "北门口有人在问，谁认识那张灰卡？",
      "阿满拿了两个板凳，说前排看得清楚。"
    ],
    [
      "文具街的灯还亮着，白砚没收摊。",
      "有人拿着一张旧照片，沿街打听你。",
      "天桥边有人拍卡，铁栏杆也跟着响。"
    ],
    [
      "少年宫的记分牌上，零号旁边添了个名字。",
      "天桥底下的小孩，全在练刚才那一拍。",
      "阿满说，明天放学还是井盖边见。"
    ]
  ];

  function cloneFrames(frames) {
    return (frames || []).map((f) => ({
      ...f,
      ...(Array.isArray(f.choices) ? { choices: f.choices.map((c) => ({ ...c })) } : {})
    }));
  }

  function resolveChoiceFrames(frame, choiceIdx = 0, sceneMeta = {}) {
    if (!frame || !Array.isArray(frame.choices) || !frame.choices.length) return [];
    const safeIdx = Math.max(0, Math.min(frame.choices.length - 1, Math.round(Number(choiceIdx) || 0)));
    const ch = frame.choices[safeIdx];
    const rivalName = sceneMeta.rival || '对手';
    const rivalAvatar = typeof sceneMeta.avatarIdx === 'number' ? sceneMeta.avatarIdx : 0;

    return [
      {
        speaker: '我',
        role: 'player',
        avatarIdx: -1,
        portrait: HERO_PORTRAIT,
        mood: ch.playerMood || 'cool',
        sfxWord: ch.playerSfx || '哼—',
        text: ch.reply || ch.label || ''
      },
      {
        speaker: rivalName,
        role: 'rival',
        avatarIdx: rivalAvatar,
        portrait: getRivalPortrait(rivalAvatar),
        mood: ch.mood || 'angry',
        sfxWord: ch.sfxWord || '咔嚓!!',
        text: ch.rivalReact || '来吧，轮到你了。'
      }
    ];
  }

  function getHighestFakePeelStage(state) {
    if (!state || !Array.isArray(state.collection)) return 0;
    let maxStage = 0;
    for (const entry of state.collection) {
      const id = entry?.cardId || '';
      const def = host.V4Cards?.CARD_MAP?.[id];
      const isFake = def ? !!def.isFake : String(id).startsWith('fake_');
      if (isFake) {
        maxStage = Math.max(maxStage, Number(entry.peelStage) || 0);
      }
    }
    return maxStage;
  }

  function getChatterTier(state) {
    const cleared = Array.isArray(state?.clearedNodes) ? state.clearedNodes : [];
    const rep = Number(state?.reputation) || 0;
    const act = Number(state?.act) || 1;
    if (cleared.includes('palace') || rep >= 305) return 4;
    if (cleared.includes('alley') || cleared.includes('bridge') || rep >= 165) return 3;
    if (cleared.includes('court') || act >= 2 || rep >= 115) return 2;
    if (cleared.includes('shade') || cleared.includes('lid') || rep >= 16) return 1;
    return 0;
  }

  function isCrushMatch(nodeId, state) {
    const sc = SCENES[nodeId];
    if (!sc || !state) return false;
    const cleared = Array.isArray(state.clearedNodes) && state.clearedNodes.includes(nodeId);
    if (!cleared) return false;
    const rank = getRankInfo(state);
    return rank.level >= (sc.rankThreshold || 0) + 2;
  }

  function getPreScene(nodeId, state) {
    const sc = SCENES[nodeId];
    if (!sc) return null;
    const cleared = Array.isArray(state?.clearedNodes) && state.clearedNodes.includes(nodeId);
    const maxPeel = getHighestFakePeelStage(state);
    const isCrush = isCrushMatch(nodeId, state);

    let frames;
    if (cleared && sc.preRematch) {
      frames = cloneFrames(sc.preRematch);
      if (isCrush && sc.crushLine) {
        frames[0] = {
          ...frames[0],
          mood: 'shock',
          sfxWord: '嘘—',
          text: sc.crushLine.replace(/^[^「]+「/, '').replace(/」$/, '')
        };
      }
    } else if (sc.act === 1 && maxPeel >= 1 && sc.preAwakened) {
      frames = cloneFrames(sc.preAwakened);
    } else {
      frames = cloneFrames(sc.pre);
    }

    return {
      nodeId: sc.nodeId,
      act: sc.act,
      triggerType: sc.triggerType,
      paperStyle: sc.paperStyle,
      rival: sc.rival,
      avatarIdx: sc.avatarIdx,
      portrait: sc.portrait || getRivalPortrait(sc.avatarIdx),
      place: sc.place,
      isRematch: cleared,
      isCrush,
      crushLine: getCrushLine(nodeId, state),
      dispatch: getDispatchEvent(nodeId),
      frames
    };
  }

  function getPostScene(nodeId, state, meta = {}) {
    const sc = SCENES[nodeId];
    if (!sc) return null;
    const frames = cloneFrames(sc.post);

    if (meta && meta.risky && sc.postRiskyLine && frames.length > 0) {
      frames[0] = {
        ...frames[0],
        mood: 'shock',
        sfxWord: '轰!!',
        text: sc.postRiskyLine
      };
    }

    const firstClear = meta && typeof meta.firstClear === 'boolean'
      ? meta.firstClear
      : !(Array.isArray(state?.clearedNodes) && state.clearedNodes.includes(nodeId));

    const crowdCount = host.V4World?.getCrowdCount ? host.V4World.getCrowdCount(state) : (Number(state?.crowdCount) || 0);

    return {
      nodeId: sc.nodeId,
      act: sc.act,
      triggerType: sc.triggerType,
      rival: sc.rival,
      avatarIdx: sc.avatarIdx,
      portrait: sc.portrait || getRivalPortrait(sc.avatarIdx),
      place: sc.place,
      firstClear,
      crowdCount,
      crowdCheer: getCrowdCheer('kill', { rival: sc.rival, nodeId }),
      hotComments: getHotComments(nodeId, meta),
      frames,
      crown: getCrownEvent(nodeId, firstClear)
    };
  }

  function getCrownEvent(nodeId, firstClear = true) {
    if (!firstClear) return null;
    const sc = SCENES[nodeId];
    if (!sc || !sc.crown) return null;
    return {
      ...sc.crown,
      panelObj: null
    };
  }

  function getStreetChatterPool(state) {
    const pool = [];
    if (state?.pot?.streak >= 2) pool.push(`${state.pot.streak} 连胜了，地图左上角能领奖金。`);
    const ready = state && host.V4World.getReadyFakes(state);
    if (ready?.length) {
      const name = host.V4Cards.CARD_MAP[ready[0].cardId].fakeName;
      pool.push(`${name}有了变化，去卡册里擦开看看。`);
    }
    const last = state?.lastBattleNodeId;
    if (last && state.clearedNodes.includes(last)) pool.push(DIALOGUE[last].retry);
    if (getHighestFakePeelStage(state) >= 2) pool.push('灯亮了，卡下面的影子却还没走。');
    return [...pool, ...CHATTER_TIERS[getChatterTier(state)], ...getRankInfo(state).cheers];
  }

  function getStreetChatter(state) {
    const pool = getStreetChatterPool(state);
    const idx = Math.max(0, Number(state?.rumorIdx) || 0) % Math.max(1, pool.length);
    return pool[idx] || CHATTER_TIERS[0][0];
  }

  host.V4Story = {
    // 兼容旧版导出
    BATTLE_NODE_IDS,
    SCENES,
    CROWN_EVENTS,
    CHATTER_TIERS,
    getChatterTier,
    getPreScene,
    getPostScene,
    getCrownEvent,
    getStreetChatterPool,
    getStreetChatter,

    // v4.4 / v5.0 立绘、幕间、战书、教程、7 阶位阶、沈婆婆活人台词、围观弹幕与热议系统
    RIVAL_PORTRAITS,
    HERO_PORTRAIT,
    AUNT_PORTRAIT,
    getRivalPortrait,
    SCENE_SHEETS,
    SCENE_PANELS,
    getScenePanel,
    CHAPTER_INTERLUDES,
    getChapterInterlude,
    PAPER_STYLES,
    DISPATCH_EVENTS,
    DISPATCH_MAP,
    getDispatchEvent,
    RANKS,
    getRankInfo,
    TUTORIAL_STEPS,
    getTutorialStep,
    AUNT_SHEN_LINES,
    getAuntShenLine,
    CRUSH_LINES,
    getCrushLine,
    CROWD_CHEERS,
    getCrowdCheer,
    HOT_COMMENTS,
    getHotComments,
    getHotCommentStrings,
    resolveChoiceFrames,
    isCrushMatch
  };
})(globalThis);
