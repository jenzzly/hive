import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  subscribeToConversations, subscribeToMessages, sendMessage,
  markConversationRead, deleteMessage, deleteConversation,
  archiveConversation, unarchiveConversation,
} from '../services/messageService';
import { getUserById } from '../services/userService';
import { emailNewMessage } from '../services/emailService';
import { useToast } from '../hooks/useToast';
import { ArchiveIcon, ChevronLeftIcon, MessagesIcon, SendIcon, TrashIcon } from '../components/Icons';
import type { Conversation, Message } from '../types';
import { ErrorState } from '../components/StateViews';
import { useLang, type Translate } from '../contexts/LanguageContext';

type Inbox = 'active' | 'archived';
type Msg = Message & { deleted?: boolean };

/**
 * Messages — Apple HIG redesign (31 Dec 2026), same data model/service.
 * Clarity: one job per pane, property context always visible.
 * Deference: content first, hairline separators, no decorative chrome.
 * Depth: list -> thread with back navigation on mobile, grouped
 * timestamps, bubbles own/other. 44pt targets, safe-area composer,
 * VoiceOver labels, reduced motion via CSS, AA Innago tokens.
 * Deep link: /messages?c=<conversationId> opens that thread.
 */

function dayLabel(iso: string, t: Translate, locale: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const today = new Date(); const yesterday = new Date(Date.now() - 86400000);
  if (d.toDateString() === today.toDateString()) return t('today');
  if (d.toDateString() === yesterday.toDateString()) return t('yesterday');
  return d.toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric' });
}

function listTime(iso: string, t: Translate, locale: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const today = new Date();
  if (d.toDateString() === today.toDateString())
    return d.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
  const yesterday = new Date(Date.now() - 86400000);
  if (d.toDateString() === yesterday.toDateString()) return t('yesterday');
  return d.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
}

function clockTime(iso: string, locale: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? ''
    : d.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
}

export default function MessagesPage() {
  const { userProfile } = useAuth();
  const { t, locale } = useLang();
  const { show, ToastContainer } = useToast();
  const [params, setParams] = useSearchParams();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [archivedConvs, setArchivedConvs] = useState<Conversation[]>([]);
  const [activeConv, setActiveConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [inbox, setInbox] = useState<Inbox>('active');
  const [query, setQuery] = useState('');
  const [otherUser, setOtherUser] = useState<{ name: string; email: string }>({ name: '', email: '' });
  const [swipedId, setSwipedId] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const unsubMsgsRef = useRef<(() => void) | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const touchX = useRef<number | null>(null);

  const role: 'owner' | 'renter' = userProfile?.role === 'owner' ? 'owner' : 'renter';
  const unreadOf = useCallback(
    (c: Conversation) => (role === 'owner' ? c.unreadOwner : c.unreadTenant), [role]);

  useEffect(() => {
    if (!userProfile) return;
    setLoadError(null);
    // Participant-scoped (ownerId/tenantId == uid). A denial now surfaces
    // as an error state with retry instead of a spinner that never ends.
    const onErr = () => {
      setLoading(false);
      setLoadError(t('conversationsLoadError'));
    };
    const u1 = subscribeToConversations(userProfile.id, role, c => { setConversations(c); setLoading(false); }, false, onErr);
    const u2 = subscribeToConversations(userProfile.id, role, setArchivedConvs, true, onErr);
    return () => { u1(); u2(); };
  }, [userProfile, role, reloadKey]);

  const openConversation = useCallback((conv: Conversation) => {
    setActiveConv(conv);
    setMessages([]);
    setMessagesLoading(true);
    setText('');
    setSwipedId(null);
    setParams({ c: conv.id }, { replace: true });
    if (unsubMsgsRef.current) unsubMsgsRef.current();
    unsubMsgsRef.current = subscribeToMessages(
      conv.id,
      msgs => { setMessages(msgs); setMessagesLoading(false); },
      () => { setMessagesLoading(false); show(t('conversationLoadError'), 'error'); },
    );
    markConversationRead(conv.id, role);
  }, [role, setParams, show, t]);

  // Deep link / back-button: ?c= selects the thread once lists load.
  const deepLinkId = params.get('c');
  useEffect(() => {
    if (!deepLinkId || activeConv?.id === deepLinkId) return;
    const found = [...conversations, ...archivedConvs].find(c => c.id === deepLinkId);
    if (found) {
      if (archivedConvs.some(c => c.id === deepLinkId)) setInbox('archived');
      openConversation(found);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deepLinkId, conversations, archivedConvs]);

  useEffect(() => () => { if (unsubMsgsRef.current) unsubMsgsRef.current(); }, []);

  useEffect(() => {
    if (!activeConv) return;
    const otherId = role === 'owner' ? activeConv.tenantId : activeConv.ownerId;
    // Denormalized name first (owner cannot read renter user docs);
    // user-doc read only enriches with email / fresher name.
    const denormName = role === 'owner' ? activeConv.tenantName : activeConv.ownerName;
    setOtherUser({ name: denormName || '', email: '' });
    let live = true;
    getUserById(otherId).then(u => {
      if (live && u) setOtherUser({ name: u.name || denormName || '', email: u.email });
    }).catch(() => { /* denormalized name / role label fallback */ });
    return () => { live = false; };
  }, [activeConv, role]);

  // Keep newest message in view; respect reduced motion.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ top: el.scrollHeight, behavior: reduced ? 'auto' : 'smooth' });
  }, [messages, activeConv]);

  const closeThread = () => {
    setActiveConv(null);
    setParams({}, { replace: true });
    if (unsubMsgsRef.current) { unsubMsgsRef.current(); unsubMsgsRef.current = null; }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !activeConv || !userProfile || sending) return;
    const body = text.trim();
    setSending(true);
    try {
      await sendMessage(activeConv.id, userProfile.id, userProfile.name, body,
        role === 'owner' ? 'renter' : 'owner');
      if (otherUser.email) {
        emailNewMessage({
          recipientEmail: otherUser.email, recipientName: otherUser.name,
          senderName: userProfile.name, propertyTitle: activeConv.propertyTitle,
          messageText: body,
        });
      }
      setText('');
      if (textareaRef.current) textareaRef.current.style.height = 'auto';
      textareaRef.current?.focus();
    } catch (err) {
      show(t('failedToSend'), 'error');
    } finally {
      setSending(false);
    }
  };

  const handleArchive = async (conv: Conversation) => {
    await archiveConversation(conv.id, role);
    if (activeConv?.id === conv.id) closeThread();
    show(t('conversationArchivedToast'));
  };
  const handleUnarchive = async (conv: Conversation) => {
    await unarchiveConversation(conv.id, role);
    show(t('conversationRestored'));
  };
  const handleDeleteConversation = async (conv: Conversation) => {
    if (!confirm(t('deleteConversationConfirm'))) return;
    try {
      await deleteConversation(conv.id);
      if (activeConv?.id === conv.id) closeThread();
      show(t('conversationDeleted'));
    } catch { show(t('failedToDelete'), 'error'); }
  };
  const handleDeleteMessage = async (msgId: string) => {
    if (!confirm(t('deleteMessageConfirm'))) return;
    try { await deleteMessage(msgId); } catch { show(t('failedDeleteMessage'), 'error'); }
  };

  const displayConvs = useMemo(() => {
    const base = inbox === 'active' ? conversations : archivedConvs;
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(c =>
      c.propertyTitle.toLowerCase().includes(q) || c.lastMessage.toLowerCase().includes(q)
      || (c.tenantName || '').toLowerCase().includes(q)
      || (c.ownerName || '').toLowerCase().includes(q));
  }, [inbox, conversations, archivedConvs, query]);

  const totalUnread = conversations.reduce((s, c) => s + unreadOf(c), 0);
  if (!userProfile) return null;

  const otherLabel = otherUser.name
    || (role === 'owner' ? activeConv?.tenantName : activeConv?.ownerName)
    || (role === 'owner' ? t('renter') : t('owner'));

  return (
    <div className={`tv-msg${activeConv ? ' has-thread' : ''}`}>
      <ToastContainer />

      {/* ── Conversation list ─────────────────────────────────────── */}
      <section className="tv-msg__list" aria-label={t('conversations')}>
        <div className="tv-msg__list-head">
          <h2>
            {t('messages')}
            {totalUnread > 0 && <span className="tv-shell__badge" aria-label={t('unreadCount', { count: totalUnread })}>{totalUnread}</span>}
          </h2>
          <div className="tv-msg__segmented" role="tablist" aria-label={t('inbox')}>
            {(['active', 'archived'] as Inbox[]).map(tab => (
              <button key={tab} type="button" role="tab" aria-selected={inbox === tab}
                className={inbox === tab ? 'is-active' : ''}
                onClick={() => setInbox(tab)}>
                {tab === 'active' ? t('inbox') : `${t('archived')}${archivedConvs.length ? ` (${archivedConvs.length})` : ''}`}
              </button>
            ))}
          </div>
          <label className="tv-msg__search">
            <span className="tv-visually-hidden">{t('searchConversations')}</span>
            <input type="search" value={query} onChange={e => setQuery(e.target.value)}
              placeholder={t('searchPropertyOrMessage')} autoComplete="off" />
          </label>
        </div>

        <div className="tv-msg__rows" role="list">
          {loading ? (
            <div className="loading-center" role="status" aria-label={t('loadingConversations')}>
              <div className="spinner" aria-hidden="true" />
            </div>
          ) : loadError ? (
            <ErrorState message={loadError} onRetry={() => { setLoading(true); setReloadKey(k => k + 1); }} />
          ) : displayConvs.length === 0 ? (
            <div className="tv-msg__empty">
              <MessagesIcon size={36} />
              <h3>{query ? t('noMatches') : inbox === 'active' ? t('noConversationsYet') : t('nothingArchived')}</h3>
              <p>
                {query
                  ? t('tryDifferentProperty')
                  : inbox === 'active'
                    ? role === 'owner'
                      ? t('ownerNoConv')
                      : t('renterNoConv')
                    : t('archivedHere')}
              </p>
              {!query && inbox === 'active' && (
                role === 'owner'
                  ? <Link className="btn btn-primary" to="/dashboard?view=inventory">{t('viewMyProperties')}</Link>
                  : <Link className="btn btn-primary" to="/">{t('browseHomes')}</Link>
              )}
            </div>
          ) : displayConvs.map(conv => {
            const unread = unreadOf(conv);
            const isActive = activeConv?.id === conv.id;
            const swiped = swipedId === conv.id;
            return (
              <div key={conv.id} role="listitem"
                className={`tv-msg__row-wrap${swiped ? ' is-swiped' : ''}`}
                onTouchStart={e => { touchX.current = e.touches[0].clientX; }}
                onTouchEnd={e => {
                  if (touchX.current === null) return;
                  const dx = e.changedTouches[0].clientX - touchX.current;
                  if (dx < -48) setSwipedId(conv.id);
                  if (dx > 48) setSwipedId(null);
                  touchX.current = null;
                }}>
                <button type="button"
                  className={`tv-msg__row${isActive ? ' is-active' : ''}${unread > 0 ? ' is-unread' : ''}`}
                  aria-current={isActive ? 'true' : undefined}
                  aria-label={`${conv.propertyTitle}${unread > 0 ? `, ${t('unreadCount', { count: unread })}` : ''}. ${conv.lastMessage || t('noPreviewYet')}`}
                  onClick={() => openConversation(conv)}>
                  <span className="tv-msg__avatar" aria-hidden="true">
                    {conv.propertyTitle?.[0]?.toUpperCase() || '?'}
                  </span>
                  <span className="tv-msg__row-main">
                    <span className="tv-msg__row-top">
                      <strong>{conv.propertyTitle}</strong>
                      <time dateTime={conv.lastMessageAt || conv.createdAt}>
                        {listTime(conv.lastMessageAt || conv.createdAt, t, locale)}
                      </time>
                    </span>
                    <span className="tv-msg__row-preview">
                      {unread > 0 && <span className="tv-msg__dot" aria-hidden="true" />}
                      <span>{(role === 'owner' ? conv.tenantName : conv.ownerName)
                        ? `${role === 'owner' ? conv.tenantName : conv.ownerName} · `
                        : ''}{conv.lastMessage || t('noPreviewYet')}</span>
                      {unread > 0 && <span className="tv-shell__badge">{unread}</span>}
                    </span>
                  </span>
                </button>
                <span className="tv-msg__row-actions">
                  {inbox === 'active' ? (
                    <button type="button" aria-label={t('archiveConvAbout', { title: conv.propertyTitle })}
                      onClick={() => handleArchive(conv)}><ArchiveIcon size={16} /></button>
                  ) : (
                    <button type="button" aria-label={t('restoreConvAbout', { title: conv.propertyTitle })}
                      onClick={() => handleUnarchive(conv)}><ArchiveIcon size={16} /></button>
                  )}
                  <button type="button" className="is-danger"
                    aria-label={t('deleteConvAbout', { title: conv.propertyTitle })}
                    onClick={() => handleDeleteConversation(conv)}><TrashIcon size={16} /></button>
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Thread ────────────────────────────────────────────────── */}
      <section className="tv-msg__thread" aria-label={activeConv ? t('conversationAbout', { title: activeConv.propertyTitle }) : t('conversation')}>
        {!activeConv ? (
          <div className="tv-msg__empty tv-msg__empty--thread">
            <MessagesIcon size={40} />
            <h3>{t('selectConversation')}</h3>
            <p>{t('selectConversationSub')}</p>
          </div>
        ) : (
          <>
            <header className="tv-msg__thread-head">
              <button type="button" className="tv-msg__back" onClick={closeThread}
                aria-label={t('backToConversations')}>
                <ChevronLeftIcon size={22} /><span>{t('messages')}</span>
              </button>
              <span className="tv-msg__avatar" aria-hidden="true">
                {activeConv.propertyTitle?.[0]?.toUpperCase() || '?'}
              </span>
              <span className="tv-msg__thread-title">
                <Link to={`/property/${activeConv.propertyId}`}>{activeConv.propertyTitle}</Link>
                <small>{t('aboutThisProperty', { name: otherLabel })}</small>
              </span>
              {inbox === 'active' ? (
                <button type="button" className="tv-msg__head-action"
                  aria-label={t('archiveConversation')} onClick={() => handleArchive(activeConv)}>
                  <ArchiveIcon size={16} /><span>{t('archive')}</span>
                </button>
              ) : (
                <button type="button" className="tv-msg__head-action"
                  aria-label={t('restoreConversation')} onClick={() => handleUnarchive(activeConv)}>
                  <ArchiveIcon size={16} /><span>{t('restore')}</span>
                </button>
              )}
            </header>

            <div className="tv-msg__scroll" ref={scrollRef} role="log"
              aria-live="polite" aria-label={t('messageHistory')}>
              {messagesLoading && messages.length === 0 && (
                <div className="tv-msg__empty" role="status"><h3>{t('loadingMessages')}</h3></div>
              )}
              {!messagesLoading && messages.length === 0 && (
                <div className="tv-msg__empty">
                  <h3>{t('noMessagesYet')}</h3>
                  <p>{t('noMessagesSub')}</p>
                </div>
              )}
              {messages.map((msg, idx) => {
                const mine = msg.senderId === userProfile.id;
                const prev = messages[idx - 1];
                const next = messages[idx + 1];
                const newDay = !prev || dayLabel(prev.createdAt, t, locale) !== dayLabel(msg.createdAt, t, locale);
                const groupStart = newDay || !prev || prev.senderId !== msg.senderId;
                const groupEnd = !next || next.senderId !== msg.senderId
                  || dayLabel(next.createdAt, t, locale) !== dayLabel(msg.createdAt, t, locale);
                return (
                  <div key={msg.id}>
                    {newDay && (
                      <p className="tv-msg__day"><time dateTime={msg.createdAt}>{dayLabel(msg.createdAt, t, locale)}</time></p>
                    )}
                    <div className={`tv-msg__bubble-row${mine ? ' is-mine' : ''}${groupStart ? ' is-group-start' : ''}`}>
                      <div className="tv-msg__bubble-wrap">
                        <p className="tv-msg__bubble"
                          aria-label={`${mine ? t('you') : msg.senderName}, ${clockTime(msg.createdAt, locale)}: ${msg.text}`}>
                          {msg.text}
                        </p>
                        {groupEnd && (
                          <span className="tv-msg__time">
                            <time dateTime={msg.createdAt}>{clockTime(msg.createdAt, locale)}</time>
                            {mine && (
                              <button type="button" className="tv-msg__delete"
                                aria-label={t('deleteThisMessage')}
                                onClick={() => handleDeleteMessage(msg.id)}>
                                <TrashIcon size={13} />
                              </button>
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {inbox === 'archived' ? (
              <div className="tv-msg__archived-bar">
                <p>{t('conversationArchived')}</p>
                <button type="button" className="btn btn-ghost" onClick={() => handleUnarchive(activeConv)}>
                  {t('restore')}
                </button>
              </div>
            ) : (
              <form className="tv-msg__composer" onSubmit={handleSend}>
                <label className="tv-visually-hidden" htmlFor="tv-msg-input">
                  {t('messageAbout', { title: activeConv.propertyTitle })}
                </label>
                <textarea
                  id="tv-msg-input"
                  ref={textareaRef}
                  value={text}
                  rows={1}
                  disabled={sending}
                  placeholder={t('messagePerson', { name: otherLabel })} enterKeyHint="send" autoComplete="off"
                  onChange={e => {
                    setText(e.target.value);
                    e.target.style.height = 'auto';
                    e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
                  }}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(e); }
                  }}
                />
                <button type="submit" className="tv-msg__send"
                  disabled={!text.trim() || sending}
                  aria-label={sending ? t('sendingMessage') : t('sendMessage')}>
                  <SendIcon size={18} />
                </button>
              </form>
            )}
          </>
        )}
      </section>
    </div>
  );
}
