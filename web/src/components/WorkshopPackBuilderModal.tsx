import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { zipSync, strToU8 } from 'fflate';
import {
  CheckCircle2,
  Download,
  FilePlus2,
  Package,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { MathText } from './MathText';
import { QUESTION_TYPE_LABELS, type CharacterUnlockMode, type QuestionType } from '../types';
import { parseAndValidateWorkshopZip } from '../utils/workshopPack';

interface WorkshopPackBuilderModalProps {
  open: boolean;
  onClose: () => void;
  onInstallBytes: (bytes: Uint8Array) => Promise<{ ok: boolean; error?: string }>;
}

interface DraftQuestion {
  id: string;
  year: number;
  type: QuestionType;
  score: number;
  chapter: number;
  title: string;
  stem: string;
  answer: string;
  analysis: string;
  judgeAnswer: boolean;
  method: string;
}

const DEFAULT_Q: DraftQuestion = {
  id: 'custom-2026-01',
  year: 2026,
  type: 'judge',
  score: 2,
  chapter: 1,
  title: '理想流体与粘性切应力',
  stem: '静止流体中任意一点各方向的静水压强大小相等，与作用面方位无关。',
  answer: '正确（√）。静止流体中切应力 $\\tau = 0$，仅受法向压强作用，具有各向同性特征。',
  analysis: '由静止流体微元平衡方程即可导出静水压强各向同性特性：$p_x = p_y = p_z = p$。',
  judgeAnswer: true,
  method: '静水压强特性',
};

export const WorkshopPackBuilderModal: React.FC<WorkshopPackBuilderModalProps> = ({
  open,
  onClose,
  onInstallBytes,
}) => {
  const [builderType, setBuilderType] = useState<'course' | 'character'>('course');

  // Shared manifest
  const [packId, setPackId] = useState('my-hydraulics-pack');
  const [name, setName] = useState('我的水力学冲刺精选包');
  const [author, setAuthor] = useState('考研同学');
  const [summary, setSummary] = useState('由网页端工坊可视化打包器生成，离线可用。');

  // Course fields
  const [courseId, setCourseId] = useState('custom-814');
  const [school, setSchool] = useState('自定义院校');
  const [code, setCode] = useState('814');
  const [subject, setSubject] = useState('水力学');
  const [questions, setQuestions] = useState<DraftQuestion[]>([{ ...DEFAULT_Q }]);

  // Character fields
  const [charId, setCharId] = useState('my-oc');
  const [charCode, setCharCode] = useState('OC-01');
  const [charName, setCharName] = useState('深海小鲸');
  const [charSubtitle, setCharSubtitle] = useState('自定义战术领航员');
  const [charColor, setCharColor] = useState('#22c7f2');
  const [unlockMode, setUnlockMode] = useState<CharacterUnlockMode>('direct');
  const [greetText, setGreetText] = useState('你好呀！今天也一起攻克两道压轴真题吧！');
  const [quoteText, setQuoteText] = useState('列伯努利方程前先定基准面与渐变流断面！');
  const [spriteFile, setSpriteFile] = useState<{ name: string; bytes: Uint8Array } | null>(null);

  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  if (!open) return null;

  const cleanId = (raw: string, fallback: string) =>
    raw
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-')
      .replace(/^-+/, '')
      .slice(0, 40) || fallback;

  const buildZipBytes = (): Uint8Array => {
    const safePackId = cleanId(packId, 'custom-pack');
    const files: Record<string, Uint8Array> = {};

    if (builderType === 'course') {
      const safeCourseId = cleanId(courseId, 'custom-course');
      const groupedByYear = new Map<number, DraftQuestion[]>();
      for (const q of questions) {
        const list = groupedByYear.get(q.year) ?? [];
        list.push(q);
        groupedByYear.set(q.year, list);
      }

      files['manifest.json'] = strToU8(
        JSON.stringify(
          {
            schemaVersion: 1,
            packId: safePackId,
            type: 'course',
            name: name.trim() || '自定义题库包',
            version: '1.0.0',
            author: author.trim() || '社区作者',
            license: 'CC BY-NC-SA 4.0',
            summary: summary.trim() || '网页端工坊生成',
            tags: ['自定义', subject.trim() || '水力学'],
            courseId: safeCourseId,
          },
          null,
          2
        )
      );

      files['course.json'] = strToU8(
        JSON.stringify(
          {
            id: safeCourseId,
            name: `${school.trim() || '自定义'} · ${code.trim() || '814'} ${subject.trim() || '水力学'}`,
            shortLabel: `${school.trim().slice(0, 4) || '自定义'} ${code.trim() || '814'}`,
            school: school.trim() || '自定义院校',
            code: code.trim() || '814',
            subject: subject.trim() || '水力学',
            category: '社区工坊扩展课程',
            examMetaBadge: `科目代码 ${code.trim() || '814'} · 工坊自制`,
            status: 'ready',
            description: summary.trim() || '工坊可视化打包器生成课程包。',
          },
          null,
          2
        )
      );

      const usedChapters = Array.from(new Set(questions.map((q) => q.chapter))).sort((a, b) => a - b);
      files['chapters.json'] = strToU8(
        JSON.stringify(
          {
            syllabusTitle: `${subject.trim() || '水力学'} · 自定义考纲`,
            textbook: '自定义讲义与真题汇编',
            highlights: ['本课程包由网页端工坊可视化打包器生成，支持完整 KaTeX 公式校验。'],
            chapters: usedChapters.map((ch) => ({
              chapter: ch,
              name: `第 ${ch} 章`,
              fullTitle: `第 ${ch} 章 · 核心专题`,
              questionTypes: '综合题型',
              scoreLabel: '10-30',
              stars: 4,
              hasBigQuestion: true,
              summary: '自定义章节专题练习。',
              coreKps: ['核心概念', '经典计算'],
            })),
          },
          null,
          2
        )
      );

      files['formulas.json'] = strToU8(JSON.stringify({ formulas: [] }, null, 2));

      for (const [yr, list] of groupedByYear.entries()) {
        const totalScore = list.reduce((s, x) => s + x.score, 0);
        files[`papers/${yr}.json`] = strToU8(
          JSON.stringify(
            {
              year: yr,
              code: code.trim() || '814',
              subject: subject.trim() || '水力学',
              school: school.trim() || '自定义院校',
              totalScore,
              durationMinutes: 180,
              calculatorAllowed: false,
              examNotes: [`满分 ${totalScore} 分，共 ${list.length} 题。`],
              sections: [
                {
                  id: 'all',
                  title: '一、精选题目',
                  description: `共 ${list.length} 题`,
                  range: [1, list.length],
                  totalScore,
                },
              ],
              questions: list.map((q, idx) => ({
                id: `${safeCourseId}-${yr}-${idx + 1}`,
                year: yr,
                no: idx + 1,
                type: q.type,
                score: q.score,
                title: q.title,
                stem: q.stem,
                note: '',
                figures: [],
                shortAnswer: q.answer.slice(0, 48),
                judgeAnswer: q.type === 'judge' ? q.judgeAnswer : null,
                answer: q.answer,
                analysis: q.analysis,
                analysisFigures: [],
                pitfalls: '',
                chapter: q.chapter,
                kps: [q.method || '核心考点'],
                method: q.method || '常规求解',
                difficulty: 3,
              })),
            },
            null,
            2
          )
        );
      }
    } else {
      const safeCharId = cleanId(charId, 'custom-oc');
      const ext = spriteFile?.name.split('.').pop()?.toLowerCase() || 'svg';
      const spriteRel = `assets/${safeCharId}.${ext}`;
      const defaultSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><circle cx="128" cy="128" r="96" fill="${charColor}" opacity="0.22"/><circle cx="128" cy="128" r="72" fill="${charColor}"/><text x="128" y="138" text-anchor="middle" font-size="34" font-weight="bold" fill="#071019">${charCode}</text></svg>`;
      files[spriteRel] = spriteFile ? spriteFile.bytes : strToU8(defaultSvg);

      files['manifest.json'] = strToU8(
        JSON.stringify(
          {
            schemaVersion: 1,
            packId: safePackId,
            type: 'character',
            name: name.trim() || `${charName} 角色包`,
            version: '1.0.0',
            author: author.trim() || 'OC 创作者',
            license: 'CC BY-NC-SA 4.0',
            summary: summary.trim() || '自定义看板娘角色扩展包。',
            tags: ['自定义角色', 'OC'],
            unlockMode,
          },
          null,
          2
        )
      );

      files['characters.json'] = strToU8(
        JSON.stringify(
          {
            spCards: [
              {
                id: safeCharId,
                code: charCode.trim() || 'OC-01',
                name: charName.trim() || '自制看板娘',
                subtitle: charSubtitle.trim() || '工坊自定义干员',
                role: '自定义领航员',
                color: charColor,
                tags: ['工坊自制', 'OC'],
                rarity: 'SP',
                sprite: spriteRel,
                avatar: spriteRel,
                bio: summary.trim() || '由创作者通过工坊打包器制作。',
                credit: author.trim() || '社区创作者',
                greetTemplate: greetText.trim() || '你好！今天也要认真刷题哦！',
                judgeOkQuote: '判断准确，继续保持这股势头！',
                judgeWarnQuote: '没关系，先看一眼规范解析，把这题彻底拿下！',
                studyQuotes: [quoteText.trim() || '做好笔记比盲目刷十道题更有效！'],
              },
            ],
            characters: [],
          },
          null,
          2
        )
      );
    }

    return zipSync(files, { level: 6 });
  };

  const handleAction = async (mode: 'download' | 'install') => {
    setBusy(true);
    setErrors([]);
    setStatusMsg(null);
    try {
      const bytes = buildZipBytes();
      const validated = await parseAndValidateWorkshopZip(bytes);
      if (!validated.ok) {
        setErrors(validated.errors);
        return;
      }

      if (mode === 'download') {
        const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/zip' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${validated.parsed.manifest.packId}.jypack.zip`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        setStatusMsg(`校验通过！已导出 ${validated.parsed.manifest.packId}.jypack.zip`);
      } else {
        const res = await onInstallBytes(bytes);
        if (!res.ok) {
          setErrors([res.error || '安装失败']);
        } else {
          setStatusMsg(`已通过严格校验并直接安装「${validated.parsed.manifest.name}」！`);
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSpriteUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = new Uint8Array(await file.arrayBuffer());
    setSpriteFile({ name: file.name, bytes: buf });
  };

  return createPortal(
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="工坊可视化打包器">
      <div className="modal-panel builder-modal ak-brackets" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="hud-code">WORKSHOP STUDIO // 零门槛 .jypack.zip 可视化打包器</span>
            <h3 className="modal-title" style={{ marginTop: '0.2rem' }}>
              <Package size={18} className="text-sky" /> 在线制作专业课 / 角色扩展包
            </h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
            <X size={16} />
          </button>
        </div>

        <div className="seg-group" style={{ marginBottom: '0.9rem' }}>
          <button
            type="button"
            className={`seg-btn ${builderType === 'course' ? 'active' : ''}`}
            onClick={() => setBuilderType('course')}
          >
            <FilePlus2 size={14} /> 制作题库 / 专业课包
          </button>
          <button
            type="button"
            className={`seg-btn ${builderType === 'character' ? 'active' : ''}`}
            onClick={() => setBuilderType('character')}
          >
            <Sparkles size={14} /> 制作看板娘角色包
          </button>
        </div>

        <div className="builder-scroll-body">
          <div className="builder-grid-2">
            <label className="builder-field">
              <span>资源包 ID（英文/数字/连字符）</span>
              <input className="ui-input" value={packId} onChange={(e) => setPackId(e.target.value)} />
            </label>
            <label className="builder-field">
              <span>显示名称</span>
              <input className="ui-input" value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="builder-field">
              <span>作者署名</span>
              <input className="ui-input" value={author} onChange={(e) => setAuthor(e.target.value)} />
            </label>
            <label className="builder-field">
              <span>一句话简介</span>
              <input className="ui-input" value={summary} onChange={(e) => setSummary(e.target.value)} />
            </label>
          </div>

          {builderType === 'course' ? (
            <>
              <div className="builder-grid-4">
                <label className="builder-field">
                  <span>科目 ID</span>
                  <input className="ui-input" value={courseId} onChange={(e) => setCourseId(e.target.value)} />
                </label>
                <label className="builder-field">
                  <span>院校</span>
                  <input className="ui-input" value={school} onChange={(e) => setSchool(e.target.value)} />
                </label>
                <label className="builder-field">
                  <span>代码</span>
                  <input className="ui-input" value={code} onChange={(e) => setCode(e.target.value)} />
                </label>
                <label className="builder-field">
                  <span>学科名称</span>
                  <input className="ui-input" value={subject} onChange={(e) => setSubject(e.target.value)} />
                </label>
              </div>

              <div className="builder-section-head">
                <strong>题目列表（{questions.length} 题 · 支持 $LaTeX$ 公式实时渲染）</strong>
                <button
                  type="button"
                  className="btn btn-secondary btn-xs"
                  onClick={() =>
                    setQuestions((prev) => [
                      ...prev,
                      { ...DEFAULT_Q, id: `custom-${Date.now()}-${prev.length + 1}` },
                    ])
                  }
                >
                  <Plus size={13} /> 新增一题
                </button>
              </div>

              <div className="builder-q-list">
                {questions.map((q, idx) => (
                  <div key={q.id} className="builder-q-card">
                    <div className="builder-q-top">
                      <span className="hud-code">Q#{idx + 1}</span>
                      <div className="builder-q-inline-inputs">
                        <input
                          type="number"
                          className="ui-input"
                          style={{ width: 78 }}
                          value={q.year}
                          onChange={(e) =>
                            setQuestions((p) =>
                              p.map((x, i) => (i === idx ? { ...x, year: Number(e.target.value) || 2026 } : x))
                            )
                          }
                          title="年份"
                        />
                        <select
                          className="ui-select"
                          value={q.type}
                          onChange={(e) =>
                            setQuestions((p) =>
                              p.map((x, i) => (i === idx ? { ...x, type: e.target.value as QuestionType } : x))
                            )
                          }
                        >
                          {(['judge', 'fill', 'short', 'calc', 'proof'] as QuestionType[]).map((t) => (
                            <option key={t} value={t}>
                              {QUESTION_TYPE_LABELS[t]}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          className="ui-input"
                          style={{ width: 64 }}
                          value={q.score}
                          onChange={(e) =>
                            setQuestions((p) =>
                              p.map((x, i) => (i === idx ? { ...x, score: Math.max(1, Number(e.target.value) || 2) } : x))
                            )
                          }
                          title="分值"
                        />
                        {questions.length > 1 && (
                          <button
                            type="button"
                            className="icon-action-btn"
                            onClick={() => setQuestions((p) => p.filter((_, i) => i !== idx))}
                            aria-label="删除本题"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>

                    <input
                      className="ui-input"
                      placeholder="考点标题"
                      value={q.title}
                      onChange={(e) =>
                        setQuestions((p) => p.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)))
                      }
                    />
                    <textarea
                      className="draft-textarea"
                      rows={2}
                      placeholder="题干内容（支持 $...$ 公式）"
                      value={q.stem}
                      onChange={(e) =>
                        setQuestions((p) => p.map((x, i) => (i === idx ? { ...x, stem: e.target.value } : x)))
                      }
                    />
                    <div className="builder-preview-line">
                      <span>预览：</span>
                      <MathText text={q.stem} inline />
                    </div>
                    <textarea
                      className="draft-textarea"
                      rows={2}
                      placeholder="参考答案"
                      value={q.answer}
                      onChange={(e) =>
                        setQuestions((p) => p.map((x, i) => (i === idx ? { ...x, answer: e.target.value } : x)))
                      }
                    />
                    <textarea
                      className="draft-textarea"
                      rows={2}
                      placeholder="详细解析"
                      value={q.analysis}
                      onChange={(e) =>
                        setQuestions((p) => p.map((x, i) => (i === idx ? { ...x, analysis: e.target.value } : x)))
                      }
                    />
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="builder-char-box">
              <div className="builder-grid-2">
                <label className="builder-field">
                  <span>角色英文 ID</span>
                  <input className="ui-input" value={charId} onChange={(e) => setCharId(e.target.value)} />
                </label>
                <label className="builder-field">
                  <span>代号 (Code)</span>
                  <input className="ui-input" value={charCode} onChange={(e) => setCharCode(e.target.value)} />
                </label>
                <label className="builder-field">
                  <span>角色名字</span>
                  <input className="ui-input" value={charName} onChange={(e) => setCharName(e.target.value)} />
                </label>
                <label className="builder-field">
                  <span>头衔副标题</span>
                  <input className="ui-input" value={charSubtitle} onChange={(e) => setCharSubtitle(e.target.value)} />
                </label>
                <label className="builder-field">
                  <span>主题色</span>
                  <input type="color" className="ui-input" value={charColor} onChange={(e) => setCharColor(e.target.value)} />
                </label>
                <label className="builder-field">
                  <span>解锁方式</span>
                  <select
                    className="ui-select"
                    value={unlockMode}
                    onChange={(e) => setUnlockMode(e.target.value as CharacterUnlockMode)}
                  >
                    <option value="direct">direct · 安装即解锁</option>
                    <option value="gacha">gacha · 投入抽卡盲盒</option>
                  </select>
                </label>
              </div>

              <label className="builder-field">
                <span>问候语</span>
                <input className="ui-input" value={greetText} onChange={(e) => setGreetText(e.target.value)} />
              </label>
              <label className="builder-field">
                <span>备考语录</span>
                <input className="ui-input" value={quoteText} onChange={(e) => setQuoteText(e.target.value)} />
              </label>

              <div className="builder-upload-row">
                <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                  <Upload size={14} /> 上传角色立绘 (PNG/WebP/SVG)
                  <input
                    type="file"
                    accept="image/png,image/webp,image/jpeg,image/svg+xml"
                    style={{ display: 'none' }}
                    onChange={(e) => void handleSpriteUpload(e)}
                  />
                </label>
                <span className="hud-code">
                  {spriteFile ? `已选择：${spriteFile.name}` : '未上传时自动生成矢量徽章立绘'}
                </span>
              </div>
            </div>
          )}
        </div>

        {errors.length > 0 && (
          <div className="feedback-banner err" style={{ marginTop: '0.75rem' }}>
            <ul className="ws-error-list">
              {errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {statusMsg && (
          <div className="feedback-banner ok" style={{ marginTop: '0.75rem' }}>
            <CheckCircle2 size={15} /> <span>{statusMsg}</span>
          </div>
        )}

        <div className="modal-footer-actions" style={{ marginTop: '0.9rem' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={busy}
            onClick={() => void handleAction('download')}
          >
            <Download size={14} /> 校验并导出 .jypack.zip
          </button>
          <button
            type="button"
            className="btn btn-tactical btn-sm"
            disabled={busy}
            onClick={() => void handleAction('install')}
          >
            <Sparkles size={14} /> {busy ? '处理中…' : '校验并立即安装到本地'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default WorkshopPackBuilderModal;
