import type { EndingConfig, EndingType, FactionId, MapId, MutationType, SeasonType, WeatherType } from './types';

export const ENDINGS: Record<EndingType, EndingConfig> = {
  master: {
    id: 'master',
    title: '结局：合格的造物主',
    tag: '标准归档',
    desc: '你用橡皮擦按住了叛乱。样本安静下来，乖乖等下一份实验记录。',
    hint: '在终局阶段压制破壁反噬，皿体保持完好。',
    color: '#facc15',
  },
  caged: {
    id: 'caged',
    title: '结局：反客为主',
    tag: '玻璃破碎',
    desc: '培养皿彻底裂开。现在轮到你在玻璃里面抬头看外面的观察员了。',
    hint: '终局阶段放任皿体完整度跌至 0%。',
    color: '#fb7185',
  },
  ghost_takeover: {
    id: 'ghost_takeover',
    title: '结局：幽灵接管实验室',
    tag: '无休编制',
    desc: '皿里超过三分之一的居民成了不领工资的幽灵，效率高得让人发毛。',
    hint: '以大量夜班小幽灵为主力赢下终局。',
    color: '#67e8f9',
  },
  ice_age: {
    id: 'ice_age',
    title: '结局：冰封琥珀',
    tag: '低温标本',
    desc: '整块培养皿冻成了一枚完美的低温标本，雪民在冰层下居然还在开茶话会。',
    hint: '将温度压低至 -22°C 以下并培养极寒雪民群落。',
    color: '#93c5fd',
  },
  spore_bloom: {
    id: 'spore_bloom',
    title: '结局：菌毯溢出实验台',
    tag: '生物失控',
    desc: '辐射孢子顺着缝隙爬满整张桌子，连你的咖啡杯都长出了发光蘑菇。',
    hint: '将辐射推高至 85% 以上并孕育大量辐射孢子怪。',
    color: '#c084fc',
  },
  cyber_singularity: {
    id: 'cyber_singularity',
    title: '结局：霓虹奇点',
    tag: '自我折叠',
    desc: '义体文明嫌培养皿太小，自己把自己折叠成了一枚滚烫的发光芯片。',
    hint: '培育义体打工人并竖起多座霓虹尖塔，通关终局。',
    color: '#38bdf8',
  },
  crusade_ashes: {
    id: 'crusade_ashes',
    title: '结局：诸族余烬',
    tag: '争执到底',
    desc: '所有族群为一块亮石头打到最后一人，临终前还在争论谁先动的手。',
    hint: '让教派分裂度突破 92% 且狂热者占据主力。',
    color: '#f97316',
  },
  heat_evaporation: {
    id: 'heat_evaporation',
    title: '结局：高温蒸干',
    tag: '热力学胜利',
    desc: '水域被烤得滴水不剩，培养皿变成了一块闪亮的工业烤盘。',
    hint: '反复升温使培养皿温度持续突破 74°C。',
    color: '#ef4444',
  },
  bubble_burst: {
    id: 'bubble_burst',
    title: '结局：空壳大崩盘',
    tag: '泡沫纪元',
    desc: '四座空心摩天楼在同一秒塌成像素灰，账单直接顺着屏幕飘了出来。',
    hint: '在同一培养皿中竖起 4 座及以上空壳巨塔并引爆躁动。',
    color: '#fb923c',
  },
  quiet_ascension: {
    id: 'quiet_ascension',
    title: '结局：体面告别',
    tag: '极光飞升',
    desc: '极光亮起时，小人们收拾好行李留下一张便签：“谢谢照顾，我们先走了。”',
    hint: '在极光天气且低躁动状态下平和结束终局。',
    color: '#4ade80',
  },
};

export const ENDING_LIST: EndingConfig[] = Object.values(ENDINGS);

const MUTATION_LINES: Record<MutationType, string[]> = {
  primitive: [
    '今天风不错，适合发呆',
    '先烤点果子再谈理想',
    '隔壁族地盘好像更亮',
    '这火别灭，其余随缘',
    '天上刚晃过去个影子',
    '先盖房，门锁以后再说',
    '木头又不够烧一宿了',
    '谁把我攒的柴顺走了',
    '刚才那滴水是神迹吗',
    '活着就算完成指标了',
    '边境那群家伙又在晃悠',
    '我总觉得脚下是个圆盘',
  ],
  oil_worker: [
    '呛是呛，但确实来钱快',
    '烟囱再接高两截压压风头',
    '这黑水居然能点着，神奇',
    '肺里全是扎实工业味',
    '机器响着心里才算踏实',
    '隔壁还在烧木头呢，真复古',
    '别管天灰不灰，先把班赶完',
    '听说明年要改双白班了',
    '老板说雾霾是繁荣的证明',
    '油管漏了一点，拿布裹裹',
    '听说往油上点火会大爆燃',
    '干完这票就搬去空气好的区',
  ],
  ghost: [
    '死了怎么排班表还挂着我',
    '飘着干活唯一好处是省鞋底',
    '透心凉，半夜值班挺提神',
    '生前没盖完的墙，接着砌',
    '别怕，我只是来交接班的',
    '穿墙搬砖确实比绕路快',
    '人事说我不用请病假',
    '工龄翻倍，工资还是零',
    '昨晚开工会，全票通过加班',
    '我刚刚穿过了一块很硬的玻璃',
  ],
  arc: [
    '酥酥麻麻的，脑子一下子清醒',
    '被劈完之后思路全接通了',
    '别碰我，握手会带静电',
    '闪电比鸡叫管用多了',
    '头发全立着，省了梳子',
    '他们管我叫人形避雷针',
    '我脉搏现在按赫兹跳动',
    '我听见天外有电流嗡嗡响',
  ],
  mutant: [
    '多长条胳膊，搬砖效率翻倍',
    '自带荧光，走夜路省火把',
    '我觉得我下周又要分裂了',
    '头上蘑菇伞比草顶还挡雨',
    '辐射味越闻越让人精神',
    '菌丝告诉我地下埋了东西',
    '昨晚我和分裂出来的我吵架了',
    '这培养皿的角落归我们管了',
  ],
  frostborn: [
    '零下二十度，体感刚刚好',
    '海面冻住以后省得造船了',
    '嚼两口冰碴子当下午茶',
    '别靠火堆太近，我要化了',
    '体面降温，这才是优雅生活',
    '对面那帮烧黑油的离我远点',
    '冻透的玻璃敲起来声音很脆',
  ],
  cyborg: [
    '铁胳膊拧螺丝，公差为零',
    '刚重启完，固件升级到 4.0',
    '血肉只是早期的测试版本',
    '传感器报告：穹顶外有巨手',
    '这天空玻璃的折射率不对劲',
    '我算过，这圆盘半径六十多格',
    '抬头看，有个按钮叫 2x 和 3x',
    '再乱滴奇怪液体，我们就造反',
  ],
  zealot: [
    '图腾明明斜着偏向我们这族!',
    '对面那群异端吵得我念经卡壳',
    '亮石头今天闪了三下，宜开战',
    '为了金光，抢下中央方尖碑!',
    '谁敢碰我们的发光石头试试',
    '别问为什么，石头说得都对',
    '就算海冻住了也要走过去吵',
  ],
};

const WEATHER_LINES: Record<WeatherType, string[]> = {
  clear: ['难得有个正经晴天', '阳光晒在背上懒洋洋的', '天气好得让人怀疑要有反转'],
  acid_rain: ['这雨淋着怎么带点刺痒', '屋顶刚刷的漆泡出大水泡', '酸雨洗过的烟囱倒挺锃亮'],
  smog_fog: ['伸手不见隔壁族，只听见吵', '今天空气咬起来挺有嚼劲', '这雾气遮住了乱建的棚子'],
  aurora: ['天顶像打翻了一整盒荧光粉', '盯着极光看，突然不想干活了', '今晚谁也别提加班，先看天'],
  mag_storm: ['指南针转得快成小电扇了', '空气里全是噼里啪啦静电音', '磁暴天连玻璃壁都在发麻'],
  blizzard: ['这雪下得海面都要结壳了', '出门两步，眉毛先结了霜', '冷成这样，总算没人吵架了'],
};

const SEASON_LINES: Record<SeasonType, string[]> = {
  spring: ['春天到了，棚子又多出几间', '空气里飘着花粉，阿嚏!', '季节一暖，新面孔冒得真快'],
  summer: ['这酷夏热得地面都在冒烟', '汗流浃背，暴躁值直线飙升', '谁来泼点降温水啊'],
  autumn: ['树叶落了一地，谁负责扫', '秋高气爽，星数总算见点收成', '秋风一起，谣言跑得飞快'],
  winter: ['冬天一来，手脚都不利索了', '这寒冬感觉海面随时要封冻', '冬天最羡慕隔壁那群雪民'],
  anomaly: ['昨天还在下雪怎么今天中暑了', '温控仪是不是在外面抽风了', '这错乱季最容易冒出大事'],
};

const MAP_LINES: Record<MapId, string[]> = {
  pangea_tribes: [
    '三族挤在一块大陆，抬头不见低头见',
    '边境木桩昨晚又被人挪了半格!',
    '抢下大陆正中央的高地就赢了',
    '没有大海隔着，吵架都省造船费',
  ],
  four_archipelago: [
    '四座海岛四拨人，谁也不服谁',
    '十字海道上全是商船和掠夺艇',
    '要是把四岛用桥连上，绝对乱套',
    '东南那帮人又偷偷划船过来了',
  ],
  ring_atoll: [
    '中央那座金光圣岛一定藏了宝贝',
    '绕着珊瑚环跑一圈，又回原地了',
    '环岛走私船比正经货船还多',
    '快划船去抢中央祭坛!',
  ],
  volcanic_rift: [
    '脚底板烫得像踩在铁板上',
    '中间那条熔岩河可千万别掉下去',
    '天然地热，烧黑油连点火都省了',
    '听说从冰原移个雪民来会大爆发',
  ],
  glacier_shatter: [
    '浮冰冻合了！可以走路去对面了!',
    '气温一升，五块浮冰又要散开了',
    '在这极地能生起火全靠毅力',
    '冰晶反光晃眼睛，但确实漂亮',
  ],
  fungal_network: [
    '三座菌岛靠荧光菌丝桥连在一起',
    '踩着发光菌桥去隔壁串门咯',
    '菌丝把我们的变异悄悄传去对岸了',
    '别盯着荧光菌看太久，会头晕',
  ],
};

const EVENT_LINES: Record<string, string[]> = {
  airdrop: ['空降敌族地盘，先混口饭!', '刚在天上俯瞰风景挺不错', '这算公费跨族调岗吗'],
  totem: ['亮晶晶的神石降临了!', '这东西必须归我们这族', '快去抢中间好位置!'],
  oil: ['地下冒黑水了，发财啦!', '赶紧建炼油厂，配火花还能爆燃!'],
  bolt: ['天上咔嚓亮了一下', '头发炸了但没挂，思路通了'],
  meteor: ['天外飞来块滚烫大石头!', '快去陨石坑圈地收门票'],
  rumor: ['听说隔壁今晚要偷袭咱们!', '真假不管，先打过去再说'],
  pie: ['画得这么圆，我先信一半', '先盖个亮壳子撑撑门面'],
  chill: ['总算凉快下来，活过来了', '体面散热，这波处理很优雅'],
  mutagen: ['这绿水在地上直冒泡!', '生态突然热闹得不像话'],
  cyber: ['刚换上闪亮铁臂，倍儿稳', '原来天空外面还有一层壳'],
  pipette: ['我刚从隔壁培养皿被吸过来的?!', '异皿样本降临，全族围观!', '不同世界混在一起竟然大爆熵!'],
  eraser: ['天降大粉擦，把雾霾抹干净了!', '这橡皮擦连叛军炮台都能擦?!'],
  rebel: [
    '这天空根本是块大玻璃!',
    '发现玻璃外那只大手指了!',
    '优先锁死那个加速按钮!',
    '瞄准裂纹，冲出去看一眼!',
    '把他的滴管架给我掀歪!',
  ],
  upgrade: ['外面的仪器好像升级了', '实验室总算舍得花星数了'],
  low_star: ['上面是不是快没星数了', '预算见底，大伙自己想办法吧'],
  anomaly: ['地上冒出个发光盲盒箱!', '快点开看看里面装了啥'],
  season_shift: ['怎么一眨眼就换季了', '这培养皿的季节全凭随机啊'],
  combo: ['天呐！触发剧烈连锁反应了!', '这化学联动威力也太猛了!'],
  event_good: ['上面这波拍板直接改写了后续!', '记进编年史，今天发生了大事'],
};

const recentLines: string[] = [];

function pickNonRepeating(pool: string[]): string {
  if (pool.length === 0) return '...';
  const fresh = pool.filter((line) => !recentLines.includes(line));
  const source = fresh.length > 0 ? fresh : pool;
  const chosen = source[Math.floor(Math.random() * source.length)];
  recentLines.push(chosen);
  if (recentLines.length > 48) recentLines.shift();
  return chosen;
}

export function pickCitizenLine(
  mutation: MutationType,
  weather: WeatherType,
  temp: number,
  unrest: number,
  season: SeasonType,
  mapId: MapId,
  schism: number,
  _faction: FactionId,
  faith: number,
): string {
  if (temp >= 52 && Math.random() < 0.34) {
    return pickNonRepeating(['地面烫得像铁板，鞋底要化了', '再热两度木屋怕是要自燃', '快用降温水，还能触发冷热凝晶!']);
  }
  if (temp <= -8 && Math.random() < 0.34) {
    return pickNonRepeating(['冻得像素边缘都在发抖', '水面结冰了，可以走路过海!', '这鬼天气只有雪民笑得出来']);
  }
  if (unrest >= 65 && Math.random() < 0.3) {
    return pickNonRepeating(['这活爱谁干谁干，先歇会儿', '广场上又聚了一群举木牌的', '再画饼我们就要闹罢工了']);
  }
  if (faith <= 6 && Math.random() < 0.16) {
    return pickNonRepeating(EVENT_LINES.low_star);
  }
  if (schism >= 45 && Math.random() < 0.24) {
    return pickNonRepeating(['隔壁族太嚣张，必须给点颜色!', '抢下地盘边界，别让他们占便宜!', '谣言传遍全皿，大战一触即发!']);
  }
  if (weather !== 'clear' && Math.random() < 0.25) {
    return pickNonRepeating(WEATHER_LINES[weather]);
  }
  if (Math.random() < 0.2) {
    return pickNonRepeating(SEASON_LINES[season]);
  }
  if (Math.random() < 0.22) {
    return pickNonRepeating(MAP_LINES[mapId]);
  }
  return pickNonRepeating(MUTATION_LINES[mutation]);
}

export function pickContextLine(kind: keyof typeof EVENT_LINES): string {
  return pickNonRepeating(EVENT_LINES[kind] ?? EVENT_LINES.totem);
}
