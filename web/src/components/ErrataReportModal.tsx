import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, Lock, Mail, Send, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { CourseMeta, GuestbookChannel, Question } from '../types';
import {
  buildGuestbookMailto,
  loadPendingGuestbookEntries,
  loadPrivateInboxEntries,
  savePendingGuestbookEntries,
  savePrivateInboxEntries,
  submitPublicGuestbook,
} from '../utils/guestbook';

interface ErrataReportModalProps {
  question: Question | null;
  course: CourseMeta;
  onClose: () => void;
}

const ERRATA_TYPES = [
  '答案/数值有误',
  '推导步骤有误',
  '配图/解析图问题',
  '题干/公式勘误',
] as const;

export const ErrataReportModal: React.FC<ErrataReportModalProps> = ({
  question,
  course,
  onClose,
}) => {
  const [issueType, setIssueType] = useState<string>(ERRATA_TYPES[0]);
  const [detail, setDetail] = useState('');
  const [author, setAuthor] = useState('匿名水力学考友');
  const [contact, setContact] = useState('');
  const [channel, setChannel] = useState<GuestbookChannel>('inbox');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    if (!question) return;
    setIssueType(ERRATA_TYPES[0]);
    setDetail('');
    setResult(null);
  }, [question]);

  useEffect(() => {
    if (!question) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [question, onClose]);

  if (!question) return null;

  const qTag = `[${course.shortLabel} | ${question.year}·T${question.no} (${question.id})]`;
  const composedContent = `${qTag} 【${issueType}】\n${detail.trim()}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail.trim() || submitting) return;
    setSubmitting(true);
    setResult(null);
    const res = await submitPublicGuestbook({
      author: author.trim() || '匿名考友',
      category: 'errata',
      courseId: course.id,
      content: composedContent,
      channel,
      contact: contact.trim() || undefined,
    });
    setSubmitting(false);

    if (res.ok) {
      if (channel === 'inbox' && res.receiptToken) {
        const cur = loadPrivateInboxEntries();
        savePrivateInboxEntries([
          {
            ...res.entry,
            status: res.entry.status ?? 'pending',
            channel: res.entry.channel ?? channel,
            receiptToken: res.receiptToken,
          },
          ...cur.filter((x) => x.id !== res.entry.id),
        ]);
      } else {
        const cur = loadPendingGuestbookEntries();
        savePendingGuestbookEntries([res.entry, ...cur.filter((x) => x.id !== res.entry.id)]);
      }
      setResult({
        ok: true,
        msg:
          channel === 'inbox'
            ? '已私密直达站长信箱！后续回复可在「公告与留言板 / 账号收件箱」查看。'
            : '勘误反馈已提交至站长审核队列，感谢帮忙完善零错题库！',
      });
    } else {
      setResult({ ok: false, msg: res.error });
    }
  };

  return createPortal(
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="题目勘误反馈">
      <div className="modal-panel errata-modal ak-brackets" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="hud-code">ERRATA REPORT // 一键题目勘误</span>
            <h3 className="modal-title" style={{ marginTop: '0.2rem' }}>
              <AlertTriangle size={18} className="text-amber" /> 上报本题疑似错误
            </h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
            <X size={16} />
          </button>
        </div>

        <div className="errata-target-box">
          <code>{qTag}</code>
          <span>{question.title}</span>
        </div>

        {result?.ok ? (
          <div className="errata-success-box">
            <CheckCircle2 size={28} className="text-emerald" />
            <p>{result.msg}</p>
            <div className="hero-cta-row">
              <Link to="/board" className="btn btn-secondary btn-sm" onClick={onClose}>
                查看留言板
              </Link>
              <button type="button" className="btn btn-tactical btn-sm" onClick={onClose}>
                返回继续刷题
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="errata-form">
            <div className="errata-type-pills">
              {ERRATA_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`course-pill ${issueType === t ? 'active' : ''}`}
                  onClick={() => setIssueType(t)}
                >
                  {t}
                </button>
              ))}
            </div>

            <textarea
              className="draft-textarea"
              rows={4}
              required
              placeholder="请简述哪一步数值、公式符号或配图有误（例如：第 2 问测压管水头应减局部损失…）"
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
            />

            <div className="errata-meta-row">
              <input
                type="text"
                className="ui-input"
                placeholder="署名（默认匿名考友）"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
              />
              <input
                type="text"
                className="ui-input"
                placeholder="联系方式（选填，便于回访）"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
              />
            </div>

            <div className="errata-channel-row">
              <button
                type="button"
                className={`seg-btn ${channel === 'inbox' ? 'active' : ''}`}
                onClick={() => setChannel('inbox')}
              >
                <Lock size={13} /> 仅站长私密接收
              </button>
              <button
                type="button"
                className={`seg-btn ${channel === 'public' ? 'active' : ''}`}
                onClick={() => setChannel('public')}
              >
                公开留言板讨论
              </button>
            </div>

            {result && !result.ok && (
              <div className="feedback-banner err">
                <span>{result.msg}</span>
                <a
                  className="btn btn-secondary btn-sm"
                  href={buildGuestbookMailto({
                    author,
                    category: 'errata',
                    courseLabel: course.shortLabel,
                    content: composedContent,
                  })}
                >
                  <Mail size={13} /> 改用邮件发送
                </a>
              </div>
            )}

            <div className="modal-footer-actions">
              <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
                取消
              </button>
              <button
                type="submit"
                className="btn btn-tactical btn-sm"
                disabled={submitting || !detail.trim()}
              >
                <Send size={14} /> {submitting ? '正在提交…' : '立即提交勘误'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
};
