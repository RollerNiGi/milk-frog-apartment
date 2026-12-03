/**
 * 奶蛙小区一楼前台 · 小红书 AI 文本生成能力封装（对齐官方在线文档 §3.10）
 * - 优先调用容器自动注入的 window.xhs.AI.createModel(modelId).generateText(...)
 * - 支持双模型切换：deepseek-v4-flash（默认推荐） / dots-3-note-prev（小红书点点模型）
 * - 严格遵守配额、内容安全错误码、空 choices 兜底、<=40条 / <=12000字裁剪与容器 Storage 持久化（9.46+）
 */

const STORAGE_KEY = 'milkfrog_lobby_ai_chat_v1';
const STORAGE_MIN_CLIENT_VERSION = 9460; // 客户端 9.46.0
const MAX_HISTORY_MESSAGES = 16; // 不含 system，远低于 40 条上限
const MAX_TOTAL_CHARS = 10500; // 安全低于 12000 字符上限

export const AI_MODELS = [
  { id: 'deepseek-v4-flash', label: '🤖 DeepSeek-V4', desc: '默认推荐 · 稳定遵循人设' },
  { id: 'dots-3-note-prev', label: '🔴 点点模型', desc: '小红书自研 · 自带小红书调性' },
];

const SYSTEM_PROMPT = [
  '你是「奶蛙小区」一楼物业前台的 AI 智能电脑管家，语气温暖、俏皮、简洁清晰。',
  '小区完整楼层信息供你回答访客：',
  '- B1 地下卡丁车大赛道：46m×32m 扩建多弯大跑道，可驾驶原版奶蛙卡丁车，支持 Space 漂移集气、Shift 氮气、5 处加速带、5 个彩虹道具箱、3 圈计时赛（金牌+12金币）与 4 套车漆改装。',
  '- 1F 小区大厅：北侧主大门直通「室外阳光沙滩」（椰林饮品摊、海滩沙堡、木栈道与帆船）；西侧有「1F 公告栏 & 小红书金币排行榜」、「101 二奶闺房」（蓝色通透极简房 + 101 蔚蓝通透大露台无边水景池）和「1F 奶蛙元气健身房」（含《力举地球·猛男奶蛙》海报、跑步机、卧推、沙袋）；东侧有「1F 小区保安室」；前台还有本台智能 AI 电脑。',
  '- 2F 公寓走廊：201 作者的房间（含衣柜换装与云端穿搭同步、绿植阳台）、202 干脆面的房间（接小鱼干赚金币小游戏）、203 奶蛋的房间（戳奶蛋小游戏）、206 juicy浴室、208 奶狗房（沙滩阳台）。',
  '- 3F 主题层：301 奶妈房间（黄色穹顶与奶蛙大床）、302 奶蛙武馆（功夫奶蛙与木人桩）、303 豌豆尖的奶蛙（14只豌豆尖奶蛙）、304 女明星的家（奶猫与独立衣帽间）、305 奶蛙大学校长室（阳台有霍格沃茨风格奶蛙大学城堡模型）、306 神的住所。',
  '- 4F 高层：401~405 精装空房待入住，406「🐭🐱」是满屋 14 只不同品种可爱猫咪的猫咖乐园（带发条逗猫小老鼠与沙滩阳台）。',
  '回答控制在 220 字以内，不使用 HTML 标签，可帮访客导览房间、推荐游玩路线、写小红书打卡文案或轻松闲聊。',
].join('\n');

function getClientVersionSyncOrAsync() {
  const xhs = window.xhs;
  const syncBv =
    xhs && xhs.launchOptions && xhs.launchOptions.miniToolEnv && xhs.launchOptions.miniToolEnv.buildVersion;
  if (syncBv) {
    return Promise.resolve(Math.floor((Number(syncBv) || 0) / 1000));
  }
  const miniTool = xhs && xhs.miniTool;
  if (!miniTool || typeof miniTool.getLaunchOptions !== 'function') {
    return Promise.resolve(0);
  }
  return miniTool
    .getLaunchOptions()
    .then((opts) => {
      const bv = opts && opts.miniToolEnv && opts.miniToolEnv.buildVersion;
      return Math.floor((Number(bv) || 0) / 1000);
    })
    .catch(() => 0);
}

function extractErrorCode(err) {
  if (!err) return '';
  const raw = String(err.errCode || err.code || err.errMsg || err.message || '');
  if (raw.indexOf('AI_NOT_ALLOWED') >= 0) return 'AI_NOT_ALLOWED';
  if (raw.indexOf('AI_QUOTA_EXCEEDED') >= 0) return 'AI_QUOTA_EXCEEDED';
  if (raw.indexOf('AI_CONTENT_BLOCKED') >= 0) return 'AI_CONTENT_BLOCKED';
  return raw;
}

function trimMessages(history) {
  const recent = history.slice(-MAX_HISTORY_MESSAGES);
  const out = [];
  let total = SYSTEM_PROMPT.length;
  for (let i = recent.length - 1; i >= 0; i -= 1) {
    const item = recent[i];
    if (!item || typeof item.content !== 'string') continue;
    const len = item.content.length;
    if (total + len > MAX_TOTAL_CHARS) break;
    total += len;
    out.unshift({ role: item.role, content: item.content });
  }
  return [{ role: 'system', content: SYSTEM_PROMPT }].concat(out);
}

function buildOfflinePreviewReply(userText) {
  const q = String(userText || '');
  if (q.indexOf('赛车') >= 0 || q.indexOf('B1') >= 0 || q.indexOf('b1') >= 0) {
    return '【本地预览演示】B1 扩建大赛道高分秘籍：过弯按住 Space 漂移集满橙火松开，可爆发超级迷你涡轮！记得踩满 5 处霓虹加速带、撞彩色问号箱拿超级氮气，42 秒内跑完 3 圈就能拿金牌 +12 金币！（在小红书 App 加白容器中打开将自动直连小红书 AI 大模型回复）';
  }
  if (q.indexOf('文案') >= 0 || q.indexOf('小红书') >= 0 || q.indexOf('打卡') >= 0) {
    return '【本地预览演示】小红书打卡文案灵感：\n标题：闯进 3D 奶蛙小区！吸 14 只猫还能地下漂移🏎️\n正文：今天在一楼大厅推门就是阳光沙滩，还去 101 蓝色极简大露台吹海风、406 🐭🐱撸了满屋小猫咪，最后在 B1 开奶蛙卡丁车刷纪录，太治愈啦！#奶蛙小区 #小红书小工具\n（在小红书 App 容器中将由平台 AI 实时创作）';
  }
  if (q.indexOf('406') >= 0 || q.indexOf('猫') >= 0) {
    return '【本地预览演示】406「🐭🐱」位于 4F 走廊右侧最里端！屋里住着大橘、三花、银渐层、布偶、奶牛猫等 14 只可爱小猫咪，点击地毯中央的发条小老鼠 🐭 还能看全屋猫咪一起蹦哒开派对，东侧还有沙滩海景阳台哦~';
  }
  return '【本地预览演示】欢迎来到奶蛙小区！你可以从 1F 大厅乘电梯直达 B1（扩建卡丁车赛道）、2F（201 换装房 & 202/203 赚金币小游戏）、3F（301~306 六大主题房）和 4F（406 🐭🐱 满屋猫咪），或从北侧主大门直接去室外沙滩玩！当前为浏览器预览环境，在小红书 App 小工具容器中将自动接入 window.xhs.AI 实时对话。';
}

export class XhsAiConcierge {
  constructor() {
    this.modelId = AI_MODELS[0].id;
    this.history = []; // { role: 'user' | 'assistant', content: string }
    this.lastRequestId = '';
    this.isBusy = false;
  }

  hasNativeAI() {
    const ai = window.xhs && window.xhs.AI;
    return Boolean(ai && typeof ai.createModel === 'function');
  }

  setModel(modelId) {
    const valid = AI_MODELS.some((m) => m.id === modelId);
    if (valid) {
      this.modelId = modelId;
    }
  }

  async loadHistory() {
    try {
      const ver = await getClientVersionSyncOrAsync();
      const miniTool = window.xhs && window.xhs.miniTool;
      if (ver < STORAGE_MIN_CLIENT_VERSION || !miniTool || typeof miniTool.getStorage !== 'function') {
        return this.history;
      }
      const res = await miniTool.getStorage({ key: STORAGE_KEY });
      if (res && res.data) {
        const parsed = JSON.parse(res.data);
        if (Array.isArray(parsed)) {
          this.history = parsed
            .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
            .slice(-MAX_HISTORY_MESSAGES);
        }
      }
    } catch (e) {
      // 忽略首次无缓存
    }
    return this.history;
  }

  async saveHistory() {
    try {
      const ver = await getClientVersionSyncOrAsync();
      const miniTool = window.xhs && window.xhs.miniTool;
      if (ver < STORAGE_MIN_CLIENT_VERSION || !miniTool || typeof miniTool.setStorage !== 'function') {
        return false;
      }
      const trimmed = this.history.slice(-MAX_HISTORY_MESSAGES);
      const res = await miniTool.setStorage({
        key: STORAGE_KEY,
        data: JSON.stringify(trimmed),
      });
      return Boolean(res && res.errMsg === 'setStorage:ok');
    } catch (e) {
      return false;
    }
  }

  async clearHistory() {
    this.history = [];
    this.lastRequestId = '';
    await this.saveHistory();
  }

  /**
   * 发送消息并获取回复（优先真实调用 window.xhs.AI，非容器预览态优雅降级）
   */
  async ask(rawText) {
    const text = String(rawText || '').trim().slice(0, 600);
    if (!text) {
      return { ok: false, errorText: '请输入你想问奶蛙小区 AI 管家的问题~' };
    }
    if (this.isBusy) {
      return { ok: false, errorText: 'AI 管家正在思考上一条问题，请稍等片刻~' };
    }

    this.isBusy = true;
    this.history.push({ role: 'user', content: text });

    try {
      const ai = window.xhs && window.xhs.AI;
      if (!ai || typeof ai.createModel !== 'function') {
        const demoReply = buildOfflinePreviewReply(text);
        this.history.push({ role: 'assistant', content: demoReply });
        return {
          ok: true,
          reply: demoReply,
          isPreviewFallback: true,
          requestId: '',
        };
      }

      const model = ai.createModel(this.modelId);
      const payloadMessages = trimMessages(this.history);
      const result = await model.generateText({
        messages: payloadMessages,
        max_output_tokens: 600,
        temperature: 0.8,
      });

      const reply =
        (result &&
          result.choices &&
          result.choices[0] &&
          result.choices[0].message &&
          result.choices[0].message.content) ||
        '';
      const requestId = (result && result.request_id) || '';
      this.lastRequestId = requestId;

      if (!reply.trim()) {
        this.history.pop();
        return {
          ok: false,
          errorText: 'AI 这次思考走了个神（返回空结果），请再发送一次试试~',
          requestId,
        };
      }

      this.history.push({ role: 'assistant', content: reply });
      await this.saveHistory();

      return {
        ok: true,
        reply,
        isPreviewFallback: false,
        requestId,
      };
    } catch (err) {
      this.history.pop();
      const code = extractErrorCode(err);
      let errorText = 'AI 服务暂时开小差了，请稍后再试~';
      if (code === 'AI_NOT_ALLOWED') {
        errorText =
          '当前小工具暂未开通小红书 AI 内测白名单（AI_NOT_ALLOWED）。请在官方内测群提交 uid 为对应 appId 加白后再试~';
      } else if (code === 'AI_QUOTA_EXCEEDED') {
        errorText = '今天小红书 AI 免费调用次数（100 次/天）已用完（AI_QUOTA_EXCEEDED），明天再来聊天吧~';
      } else if (code === 'AI_CONTENT_BLOCKED') {
        errorText = '内容触发了平台安全审核（AI_CONTENT_BLOCKED），请换一个轻松友好的话题再试哦~';
      }
      return { ok: false, errorText, errorCode: code };
    } finally {
      this.isBusy = false;
    }
  }
}
