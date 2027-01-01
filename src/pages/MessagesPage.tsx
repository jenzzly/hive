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

function dayLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const today = new Date(); const yesterday = new Date(Date.now() - 86400000);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

function listTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const today = new Date();
  if (d.toDateString() === today.toDateString())
    return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const yesterday = new Date(Date.now() - 86400000);
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function clockTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? ''
    : d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export default function MessagesPage() {
  const { userProfile } = useAuth();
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
      setLoadError('Your conversations could not be loaded. Check your connection and try again.');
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
      () => { setMessagesLoading(false); show('This conversation could not be loaded.', 'error'); },
    );
    markConversationRead(conv.id, role);
  }, [role, setParams]);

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
      show(err instanceof Error ? err.message : 'Failed to send', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleArchive = async (conv: Conversation) => {
    await archiveConversation(conv.id, role);
    if (activeConv?.id === conv.id) closeThread();
    show('Conversation archived.');
  };
  const handleUnarchive = async (conv: Conversation) => {
    await unarchiveConversation(conv.id, role);
    show('Conversation restored to inbox.');
  };
  const handleDeleteConversation = async (conv: Conversation) => {
    if (!confirm('Permanently delete this entire conversation for both parties?')) return;
    try {
      await deleteConversation(conv.id);
      if (activeConv?.id === conv.id) closeThread();
      show('Conversation deleted.');
    } catch { show('Failed to delete.', 'error'); }
  };
  const handleDeleteMessage = async (msgId: string) => {
    if (!confirm('Delete this message? This cannot be undone.')) return;
    try { await deleteMessage(msgId); } catch { show('Failed to delete message.', 'error'); }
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
    || (role === 'owner' ? 'Renter' : 'Owner');

  return (
    <div className={`tv-msg${activeConv ? ' has-thread' : ''}`}>
      <ToastContainer />

      {/* ── Conversation list ─────────────────────────────────────── */}
      <section className="tv-msg__list" aria-label="Conversations">
        <div className="tv-msg__list-head">
          <h2>
            Messages
            {totalUnread > 0 && <span className="tv-shell__badge" aria-label={`${totalUnread} unread`}>{totalUnread}</span>}
          </h2>
          <div className="tv-msg__segmented" role="tablist" aria-label="Inbox">
            {(['active', 'archived'] as Inbox[]).map(tab => (
              <button key={tab} type="button" role="tab" aria-selected={inbox === tab}
                className={inbox === tab ? 'is-active' : ''}
                onClick={() => setInbox(tab)}>
                {tab === 'active' ? 'Inbox' : `Archived${archivedConvs.length ? ` (${archivedConvs.length})` : ''}`}
              </button>
            ))}
          </div>
          <label className="tv-msg__search">
            <span className="tv-visually-hidden">Search conversations</span>
            <input type="search" value={query} onChange={e => setQuery(e.target.value)}
              placeholder="Search property or message" autoComplete="off" />
          </label>
        </div>

        <div className="tv-msg__rows" role="list">
          {loading ? (
            <div className="loading-center" role="status" aria-label="Loading conversations">
              <div className="spinner" aria-hidden="true" />
            </div>
          ) : loadError ? (
            <ErrorState message={loadError} onRetry={() => { setLoading(true); setReloadKey(k => k + 1); }} />
          ) : displayConvs.length === 0 ? (
            <div className="tv-msg__empty">
              <MessagesIcon size={36} />
              <h3>{query ? 'No matches' : inbox === 'active' ? 'No conversations yet' : 'Nothing archived'}</h3>
              <p>
                {query
                  ? 'Try a different property name.'
                  : inbox === 'active'
                    ? role === 'owner'
                      ? 'When a renter asks about your property, the conversation appears here.'
                      : 'Find a home you like and message the owner to start.'
                    : 'Archived conversations will appear here.'}
              </p>
              {!query && inbox === 'active' && (
                role === 'owner'
                  ? <Link className="btn btn-primary" to="/dashboard?view=inventory">View my properties</Link>
                  : <Link className="btn btn-primary" to="/">Browse homes</Link>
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
                  aria-label={`${conv.propertyTitle}${unread > 0 ? `, ${unread} unread` : ''}. ${conv.lastMessage || 'No preview yet'}`}
                  onClick={() => openConversation(conv)}>
                  <span className="tv-msg__avatar" aria-hidden="true">
                    {conv.propertyTitle?.[0]?.toUpperCase() || '?'}
                  </span>
                  <span className="tv-msg__row-main">
                    <span className="tv-msg__row-top">
                      <strong>{conv.propertyTitle}</strong>
                      <time dateTime={conv.lastMessageAt || conv.createdAt}>
                        {listTime(conv.lastMessageAt || conv.createdAt)}
                      </time>
                    </span>
                    <span className="tv-msg__row-preview">
                      {unread > 0 && <span className="tv-msg__dot" aria-hidden="true" />}
                      <span>{(role === 'owner' ? conv.tenantName : conv.ownerName)
                        ? `${role === 'owner' ? conv.tenantName : conv.ownerName} · `
                        : ''}{conv.lastMessage || 'No preview yet'}</span>
                      {unread > 0 && <span className="tv-shell__badge">{unread}</span>}
                    </span>
                  </span>
                </button>
                <span className="tv-msg__row-actions">
                  {inbox === 'active' ? (
                    <button type="button" aria-label={`Archive conversation about ${conv.propertyTitle}`}
                      onClick={() => handleArchive(conv)}><ArchiveIcon size={16} /></button>
                  ) : (
                    <button type="button" aria-label={`Restore conversation about ${conv.propertyTitle}`}
                      onClick={() => handleUnarchive(conv)}><ArchiveIcon size={16} /></button>
                  )}
                  <button type="button" className="is-danger"
                    aria-label={`Delete conversation about ${conv.propertyTitle}`}
                    onClick={() => handleDeleteConversation(conv)}><TrashIcon size={16} /></button>
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Thread ────────────────────────────────────────────────── */}
      <section className="tv-msg__thread" aria-label={activeConv ? `Conversation about ${activeConv.propertyTitle}` : 'Conversation'}>
        {!activeConv ? (
          <div className="tv-msg__empty tv-msg__empty--thread">
            <MessagesIcon size={40} />
            <h3>Select a conversation</h3>
            <p>Choose a property on the left to read and reply.</p>
          </div>
        ) : (
          <>
            <header className="tv-msg__thread-head">
              <button type="button" className="tv-msg__back" onClick={closeThread}
                aria-label="Back to conversations">
                <ChevronLeftIcon size={22} /><span>Messages</span>
              </button>
              <span className="tv-msg__avatar" aria-hidden="true">
                {activeConv.propertyTitle?.[0]?.toUpperCase() || '?'}
              </span>
              <span className="tv-msg__thread-title">
                <Link to={`/property/${activeConv.propertyId}`}>{activeConv.propertyTitle}</Link>
                <small>{otherLabel} · about this property</small>
              </span>
              {inbox === 'active' ? (
                <button type="button" className="tv-msg__head-action"
                  aria-label="Archive conversation" onClick={() => handleArchive(activeConv)}>
                  <ArchiveIcon size={16} /><span>Archive</span>
                </button>
              ) : (
                <button type="button" className="tv-msg__head-action"
                  aria-label="Restore conversation" onClick={() => handleUnarchive(activeConv)}>
                  <ArchiveIcon size={16} /><span>Restore</span>
                </button>
              )}
            </header>

            <div className="tv-msg__scroll" ref={scrollRef} role="log"
              aria-live="polite" aria-label="Message history">
              {messagesLoading && messages.length === 0 && (
                <div className="tv-msg__empty" role="status"><h3>Loading messages…</h3></div>
              )}
              {!messagesLoading && messages.length === 0 && (
                <div className="tv-msg__empty">
                  <h3>No messages yet</h3>
                  <p>Say hello and ask about viewing, rent, or move-in dates.</p>
                </div>
              )}
              {messages.map((msg, idx) => {
                const mine = msg.senderId === userProfile.id;
                const prev = messages[idx - 1];
                const next = messages[idx + 1];
                const newDay = !prev || dayLabel(prev.createdAt) !== dayLabel(msg.createdAt);
                const groupStart = newDay || !prev || prev.senderId !== msg.senderId;
                const groupEnd = !next || next.senderId !== msg.senderId
                  || dayLabel(next.createdAt) !== dayLabel(msg.createdAt);
                return (
                  <div key={msg.id}>
                    {newDay && (
                      <p className="tv-msg__day"><time dateTime={msg.createdAt}>{dayLabel(msg.createdAt)}</time></p>
                    )}
                    <div className={`tv-msg__bubble-row${mine ? ' is-mine' : ''}${groupStart ? ' is-group-start' : ''}`}>
                      <div className="tv-msg__bubble-wrap">
                        <p className="tv-msg__bubble"
                          aria-label={`${mine ? 'You' : msg.senderName}, ${clockTime(msg.createdAt)}: ${msg.text}`}>
                          {msg.text}
                        </p>
                        {groupEnd && (
                          <span className="tv-msg__time">
                            <time dateTime={msg.createdAt}>{clockTime(msg.createdAt)}</time>
                            {mine && (
                              <button type="button" className="tv-msg__delete"
                                aria-label="Delete this message"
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
                <p>This conversation is archived.</p>
                <button type="button" className="btn btn-ghost" onClick={() => handleUnarchive(activeConv)}>
                  Restore
                </button>
              </div>
            ) : (
              <form className="tv-msg__composer" onSubmit={handleSend}>
                <label className="tv-visually-hidden" htmlFor="tv-msg-input">
                  Message about {activeConv.propertyTitle}
                </label>
                <textarea
                  id="tv-msg-input"
                  ref={textareaRef}
                  value={text}
                  rows={1}
                  disabled={sending}
                  placeholder={`Message ${otherLabel}…`} enterKeyHint="send" autoComplete="off"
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
                  aria-label={sending ? 'Sending message' : 'Send message'}>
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
