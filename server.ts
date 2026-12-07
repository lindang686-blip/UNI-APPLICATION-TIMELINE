import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractJsonBlock(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('JSON_PARSE_FAILED');
  }
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg === 'MISSING_API_KEY') {
    return {
      status: 500,
      message: '未检测到 GEMINI_API_KEY，请在 Settings > Secrets 中配置后再试。',
    };
  }
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Gemini API 密钥无效或权限不足，请在 Settings > Secrets 面板检查密钥配置。',
    };
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'API 请求频率或配额已达上限，请稍后重试或检查计费配额。',
    };
  }
  return {
    status: 502,
    message: `服务暂时不可用：${msg.slice(0, 180)}`,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // 1. Live Study Abroad Program Search with Google Search Grounding
  app.post('/api/search-programs', async (req, res) => {
    try {
      const { query, region, degree, intake, platforms } = req.body ?? {};
      const cleanQuery = typeof query === 'string' ? query.trim() : '';
      if (!cleanQuery || cleanQuery.length > 200) {
        return res.status(400).json({ error: '请输入有效的专业或院校关键词（1-200字）。' });
      }

      const ai = getAiClient();
      const todayIso = new Date().toISOString().slice(0, 10);
      const regionHint = region && region !== 'all' ? `目标地区：${String(region)}` : '目标地区：全球主流留学国家/地区';
      const degreeHint = degree && degree !== 'all' ? `学位层次：${String(degree)}` : '学位层次：硕士/博士/本科';
      const intakeHint = intake ? `目标入学季：${String(intake)}` : '目标入学季：最近可申请入学季';
      const platformHint =
        Array.isArray(platforms) && platforms.length > 0
          ? `优先检索来源：${platforms.map(String).join('、')} 及各大学官方招生页面`
          : '优先检索来源：大学官方招生网站、Studyportals / MastersPortal、DAAD、UCAS、FindAMasters、QS TopUniversities';

      const prompt = `今天是 ${todayIso}。请使用 Google 搜索查询真实存在的留学申请专业项目信息。
检索关键词：${cleanQuery}
${regionHint}
${degreeHint}
${intakeHint}
${platformHint}

请返回 4 到 6 个高度相关且信息可核验的真实项目。
要求：
1. 尽量给出官网最新的具体申请截止日期（ISO 格式 YYYY-MM-DD）；若为滚动录取或官网尚未公布确切日期，请在 deadlineNote 中如实标注，并在 deadlineIso 中给出预计/参考日期或空字符串 ""。
2. 列出每个项目的常见必需材料（如 Personal Statement / SoP、CV、官方成绩单、推荐信数量、TOEFL/IELTS、GRE 等）。
3. 严格只输出一个 JSON 代码块，结构如下（不要捏造不存在的链接，officialUrl 必须是搜索结果中真实出现的官方或平台链接，不确定则留空 ""）：
\`\`\`json
{
  "summary": "一句话概述本次检索到的申请季趋势或注意事项（中文）",
  "programs": [
    {
      "university": "英文/中文校名",
      "programName": "项目官方全称（英文）",
      "programNameZh": "项目中文名",
      "country": "国家或地区（中文）",
      "degree": "硕士 | 博士 | 本科",
      "round": "例如 Round 1 / Regular / Fall Intake",
      "deadlineIso": "YYYY-MM-DD 或空字符串",
      "timezone": "例如 UTC+0 / EST / CET / SGT / HKT",
      "deadlineNote": "例如 2027 Fall 国际生截止 / 滚动录取建议尽早",
      "tuition": "学费参考（如官网有提供，否则写 详见官网）",
      "duration": "学制（例如 1 年 / 2 年）",
      "languageReq": "语言要求简述（如 IELTS 7.0 (6.5) / TOEFL 100）",
      "requiredMaterials": ["Personal Statement", "CV / Resume", "官方成绩单", "2封推荐信", "语言成绩"],
      "sourceSite": "信息来源站点名称（如 Imperial 官网 / MastersPortal / DAAD）",
      "officialUrl": "https://..."
    }
  ]
}
\`\`\``;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const rawText = response.text ?? '';
      const groundingChunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources: Array<{ title: string; uri: string }> = [];
      const seenUris = new Set<string>();

      for (const chunk of groundingChunks) {
        const web = chunk?.web;
        if (web?.uri && !seenUris.has(web.uri)) {
          seenUris.add(web.uri);
          sources.push({
            title: web.title || web.uri,
            uri: web.uri,
          });
        }
      }

      let parsed: { summary?: string; programs?: unknown[] } | null = null;
      try {
        const obj = extractJsonBlock(rawText);
        if (obj && typeof obj === 'object') {
          parsed = obj as { summary?: string; programs?: unknown[] };
        }
      } catch {
        parsed = null;
      }

      return res.json({
        summary: parsed?.summary || '',
        programs: Array.isArray(parsed?.programs) ? parsed.programs : [],
        rawSummary: parsed ? '' : rawText,
        sources,
        searchedAt: new Date().toISOString(),
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      return res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // 2. Deep Cross-Document Material Audit
  app.post('/api/audit-materials', async (req, res) => {
    try {
      const { targetUniversity, targetProgram, documents } = req.body ?? {};
      if (!Array.isArray(documents) || documents.length < 2) {
        return res.status(400).json({ error: '请至少提供 2 份已录入的申请材料进行交叉核验。' });
      }

      const safeDocs = documents
        .slice(0, 6)
        .map((d: Record<string, unknown>) => ({
          id: String(d.id ?? ''),
          title: String(d.title ?? '未命名材料').slice(0, 80),
          type: String(d.type ?? 'other').slice(0, 30),
          content: String(d.content ?? '').slice(0, 12000),
        }))
        .filter((d) => d.content.trim().length > 0);

      if (safeDocs.length < 2) {
        return res.status(400).json({ error: '至少需要 2 份非空材料才能执行交叉核验。' });
      }

      const ai = getAiClient();
      const targetInfo =
        targetUniversity || targetProgram
          ? `当前目标申请项目：${String(targetUniversity ?? '')} — ${String(targetProgram ?? '')}`
          : '当前未指定单一目标项目，请重点检查各材料内部及跨文档一致性。';

      const docsText = safeDocs
        .map(
          (d) =>
            `=== 文档ID: ${d.id} | 标题: ${d.title} | 类型: ${d.type} ===\n${d.content}`
        )
        .join('\n\n');

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `${targetInfo}

请作为严谨的留学申请材料审核官，逐项交叉比对以下申请材料，重点检查五个维度：
1. program（项目与院校名称）：是否误写了其他学校或项目的旧名称（模板残留）
2. date（日期与时间线）：实习、科研、就读、毕业、获奖的起止年月是否在不同材料间存在冲突或重叠
3. grade（成绩与GPA）：总 GPA、专业 GPA、均分、单科分数、排名、语言成绩是否一致
4. course（课程名称与学分）：PS/CV 中提及的课程名称、代码、成绩是否与成绩单吻合
5. experience（经历与角色）：机构名称、职位/头衔、项目名称、量化成果是否在不同材料间表述矛盾

请严格返回所有发现的冲突（conflict）、需要人工确认的细微差异（warning），以及 2-4 条已验证完全一致的关键信息（match）。
对于每一条发现，leftQuote 和 rightQuote 必须是对应文档中**逐字出现**的简短原文片段（便于前端高亮定位与一键替换）。

${docsText}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overview: {
                type: Type.STRING,
                description: '一句话中文核验总结',
              },
              findings: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    category: {
                      type: Type.STRING,
                      description: '必须为 program | date | grade | course | experience 之一',
                    },
                    severity: {
                      type: Type.STRING,
                      description: '必须为 conflict | warning | match 之一',
                    },
                    title: {
                      type: Type.STRING,
                      description: '简短中文标题（不超过22字）',
                    },
                    detail: {
                      type: Type.STRING,
                      description: '具体差异说明及修改建议（中文）',
                    },
                    leftDocId: {
                      type: Type.STRING,
                      description: '第一份涉及文档的 ID',
                    },
                    leftQuote: {
                      type: Type.STRING,
                      description: '第一份文档中的逐字原文短语',
                    },
                    rightDocId: {
                      type: Type.STRING,
                      description: '第二份涉及文档的 ID（若仅单文档模板错误可与 leftDocId 相同）',
                    },
                    rightQuote: {
                      type: Type.STRING,
                      description: '第二份文档中的逐字原文短语（若无则写目标标准值）',
                    },
                    suggestedFix: {
                      type: Type.STRING,
                      description: '建议统一替换成的准确文本（仅用于 conflict/warning，可选）',
                    },
                  },
                  required: [
                    'category',
                    'severity',
                    'title',
                    'detail',
                    'leftDocId',
                    'leftQuote',
                    'rightDocId',
                    'rightQuote',
                  ],
                },
              },
            },
            required: ['overview', 'findings'],
          },
        },
      });

      const jsonText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(jsonText);
      return res.json({
        overview: parsed.overview ?? '',
        findings: Array.isArray(parsed.findings) ? parsed.findings : [],
        auditedAt: new Date().toISOString(),
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      return res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AdmitLedger server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
