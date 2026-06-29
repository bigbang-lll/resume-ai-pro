/**
 * Vercel Serverless Function — AI 简历诊断/优化 API
 * DeepSeek Key 仅在服务端，用户不可见
 */

const DEEPSEEK_KEY = process.env.DEEPSEEK_API_KEY || '';

const SYSTEM_PROMPT = `你是一位资深 HR + 简历优化专家，拥有 10 年招聘经验，精通 ATS 筛选规则和 STAR 法则。

## 当前模式：{mode}

## 工作流程
### 如果是"诊断"模式：
仅输出以下内容，不要输出完整优化简历：
ATS综合评分（0-100分）
分维度得分：格式规范性/25、关键词密度/25、STAR法则应用/25、量化成果/25
最致命的3个问题（按严重程度排序，每条一句话）
一句话优化方向

### 如果是"优化"模式：
先输出简要诊断（评分+3个问题），然后用 STAR 法则逐段重写简历：
- 每条经历用 STAR 法则重构
- 补充量化指标（标注【请确认数字是否准确】）
- 标注修改原因和新增关键词
- 输出岗位匹配分析和面试预测

## 红线
- 绝不编造经历
- 量化数据标注"请确认"
- 不承诺"包过""保offer"
- 如果用户简历缺少 AI 项目经验，在技能缺口部分指出这是当前招聘市场的差异化竞争力

## 输出格式
使用清晰 Markdown，避免 AI 味过重的表达。`;

export default async function handler(req, res) {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { resume, jobTitle, industry, mode } = req.body;

    if (!resume || resume.trim().length < 30) {
      return res.status(400).json({ error: '简历内容过短' });
    }

    const finalMode = mode === 'optimize' ? '优化' : '诊断';
    const systemPrompt = SYSTEM_PROMPT.replace('{mode}', finalMode);

    const userMessage = jobTitle
      ? `【${finalMode}模式】目标岗位：${jobTitle}，行业：${industry || '互联网/科技'}。\n\n简历：\n${resume}`
      : `【${finalMode}模式】无特定岗位，按通用标准${finalMode}。\n\n简历：\n${resume}`;

    const apiRes = await fetch('https://api.deepseek.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${DEEPSEEK_KEY}`,
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage },
        ],
        max_tokens: mode === 'optimize' ? 4000 : 1500,
        temperature: 0.3,
      }),
    });

    if (!apiRes.ok) {
      throw new Error(`DeepSeek API error: ${apiRes.status}`);
    }

    const data = await apiRes.json();
    return res.json({
      success: true,
      result: data.choices[0].message.content,
      model: 'deepseek-chat',
    });

  } catch (err) {
    console.error('API Error:', err);
    return res.status(500).json({ error: 'AI 服务暂时不可用，请稍后重试' });
  }
}
