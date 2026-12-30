import { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { collection, query, orderBy, onSnapshot, doc, updateDoc, getDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import ConvertOrderForm from '../components/ConvertOrderForm';
import { notifyCustomer, sendBakeryMessage } from '../services/chat';
import { sendQuote } from '../services/customOrders';
import { getRequestDisplayData } from '../utils/customOrder';
import { toDate } from '../utils/format';
import { customerPhoto, openImage } from '../utils/image';
import SourceBadge from '../components/SourceBadge';
import { orderCode, statusLabel } from '../utils/orderStatus';
import { Send, Loader2, MessageSquare, ShoppingBag, X, ArrowRight } from 'lucide-react';

const Messages = () => {
  const [chats, setChats] = useState([]);
  const { search } = useLocation();
  // Opened from a custom order: /messages?chatId=chat_<user>
  const [selectedId, setSelectedId] = useState(() => new URLSearchParams(search).get('chatId'));
  // Messages are kept with their chat ID, so one chat never shows another chat's messages
  const [loaded, setLoaded] = useState({ chatId: null, messages: [] });
  const [input, setInput] = useState('');
  const [chatsLoading, setChatsLoading] = useState(true);
  const [chatsError, setChatsError] = useState(false);
  const [isSending, setIsSending] = useState(false);
  // Always the current version, so "typing..." and the name stay up to date.
  // A customer who has never used the chat has no conversation yet.
  const selectedChat = selectedId
    ? chats.find(chat => chat.id === selectedId) || { id: selectedId, isNew: true }
    : null;
  const selectedUserId = selectedId?.replace(/^chat_/, '');
  const chatExists = Boolean(selectedChat && !selectedChat.isNew);
  const adminUnread = selectedChat?.adminUnread || 0;
  const messages = loaded.chatId === selectedId ? loaded.messages : [];
  const messagesLoading = Boolean(selectedId) && loaded.chatId !== selectedId;

  // States for custom order specs inside chat
  const [activeCustomReq, setActiveCustomReq] = useState(null);
  const customReqData = getRequestDisplayData(activeCustomReq);
  const [quoteVal, setQuoteVal] = useState('');
  const [isUpdatingQuote, setIsUpdatingQuote] = useState(false);
  const [showConvertForm, setShowConvertForm] = useState(false);
  const [isConverting, setIsConverting] = useState(false);

  const typingTimeoutRef = useRef(null);
  const isTypingRef = useRef(false);
  const sendingRef = useRef(false); // state updates too late to stop a double press
  const messagesEndRef = useRef(null);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [loaded, selectedId]);

  // Subscribe to all conversations list
  useEffect(() => {
    const q = query(collection(db, 'chats'), orderBy('lastMessageTime', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setChats(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setChatsLoading(false);
    }, (error) => {
      console.error("Chats subscription error:", error);
      setChatsError(true);
      setChatsLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Subscribe to messages of selected conversation
  useEffect(() => {
    if (!selectedId) return undefined;
    const q = query(collection(db, 'chats', selectedId, 'messages'), orderBy('timestamp', 'asc'));
    return onSnapshot(q, (snapshot) => {
      setLoaded({ chatId: selectedId, messages: snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) });
    }, (error) => {
      console.error("Messages subscription error:", error);
      setLoaded({ chatId: selectedId, messages: [], failed: true });
    });
  }, [selectedId]);

  // Clear the unread badge, also for messages that arrive while the chat is open
  useEffect(() => {
    if (selectedId && adminUnread > 0) {
      updateDoc(doc(db, 'chats', selectedId), { adminUnread: 0 }).catch(console.error);
    }
  }, [selectedId, adminUnread]);

  // Tell the customer app whether the bakery is typing
  const setTyping = (chatId, value) => {
    clearTimeout(typingTimeoutRef.current);
    if (value) typingTimeoutRef.current = setTimeout(() => setTyping(chatId, false), 2000);
    if (isTypingRef.current === value) return;
    isTypingRef.current = value;
    updateDoc(doc(db, 'chats', chatId), { adminTyping: value }).catch(console.error);
  };

  // Leaving the chat or the page while typing
  useEffect(() => () => {
    clearTimeout(typingTimeoutRef.current);
    if (isTypingRef.current && selectedId) {
      isTypingRef.current = false;
      updateDoc(doc(db, 'chats', selectedId), { adminTyping: false }).catch(console.error);
    }
  }, [selectedId]);

  const openChat = (chatId) => {
    if (chatId === selectedId) return;
    setSelectedId(chatId);
    setInput(''); // a half-written answer must not go to another customer
  };

  // Handle typing input
  const handleInputChange = (e) => {
    setInput(e.target.value);
    if (chatExists) setTyping(selectedId, true);
  };

  // Send Message
  const sendMessage = async () => {
    const text = input.trim();
    if (!text || !selectedId || sendingRef.current) return;
    sendingRef.current = true;
    setIsSending(true);
    if (chatExists) setTyping(selectedId, false);
    try {
      await sendBakeryMessage(selectedUserId, text);
      setInput('');
      // Send a notification to the customer's bell icon
      await notifyCustomer(selectedUserId, {
        title: 'New Message from Bakery 💬',
        body: text.length > 50 ? text.slice(0, 47) + '...' : text,
        type: 'chat'
      }).catch((err) => console.error('Message sent, but not the notification:', err));
    } catch (err) {
      console.error('Error sending message:', err);
      alert('Your message was not sent. Please try again.');
    } finally {
      sendingRef.current = false;
      setIsSending(false);
    }
  };

  const formatTime = (timestamp) => {
    return toDate(timestamp)?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) || '';
  };

  // Custom cake specs functions inside chat
  const openCustomRequestModal = async (customCakeId) => {
    try {
      const reqRef = doc(db, 'customOrders', customCakeId);
      const docSnap = await getDoc(reqRef);
      if (docSnap.exists()) {
        const reqData = { id: docSnap.id, ...docSnap.data() };
        setActiveCustomReq(reqData);
        setQuoteVal(reqData.quotePrice || '');
        setShowConvertForm(false);
      } else {
        alert("Custom request not found.");
      }
    } catch (e) {
      console.error(e);
      alert("Failed to load specifications.");
    }
  };

  const handleSendQuote = async () => {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setIsUpdatingQuote(true);
    try {
      const quotePrice = await sendQuote(activeCustomReq, quoteVal);
      setActiveCustomReq(prev => prev && { ...prev, quotePrice, status: 'quote_sent' });
      alert("Quotation sent successfully!");
    } catch (e) {
      console.error(e);
      alert(e.code ? "Failed to send the quote. Please try again." : e.message);
    } finally {
      sendingRef.current = false;
      setIsUpdatingQuote(false);
    }
  };

  return (
    <div className="animate-fade-in" style={{ height: 'calc(100vh - 120px)', display: 'flex', flexDirection: 'column' }}>
      <div className="page-header" style={{ marginBottom: '1rem' }}>
        <h1 style={{ fontSize: '1.75rem' }}>Live Chat Support</h1>
        <p style={{ color: 'var(--color-text-muted)' }}>Respond to customer inquiries and review custom requests in real-time.</p>
      </div>

      <div className="glass" style={{ flex: 1, display: 'flex', overflow: 'hidden', borderRadius: '12px' }}>
        
        {/* Left conversations list */}
        <div style={{ width: '300px', display: 'flex', flexDirection: 'column', borderRight: '1px solid var(--glass-border)', background: 'rgba(255, 255, 255, 0.2)' }}>
          <div style={{ padding: '1rem', borderBottom: '1px solid var(--glass-border)', background: 'rgba(255,255,255,0.4)', fontWeight: 'bold' }}>
            Conversations
          </div>
          <div style={{ flex: 1, overflowY: 'auto' }}>
            {chatsLoading ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
                <Loader2 className="animate-spin" size={24} color="var(--color-primary)" />
              </div>
            ) : chatsError ? (
              <div style={{ textAlign: 'center', color: '#ef4444', padding: '2rem' }}>Failed to load conversations.</div>
            ) : chats.length === 0 ? (
              <div style={{ textAlign: 'center', color: 'var(--color-text-muted)', padding: '2rem' }}>No conversations yet.</div>
            ) : (
              chats.map((chat) => (
                <div
                  key={chat.id}
                  onClick={() => openChat(chat.id)}
                  style={{
                    padding: '1rem',
                    cursor: 'pointer',
                    borderBottom: '1px solid var(--glass-border)',
                    background: selectedId === chat.id ? 'rgba(135, 206, 235, 0.15)' : 'transparent',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    transition: 'background 0.2s'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: '0.95rem' }}>{chat.userName || 'Guest'}</strong>
                    {chat.adminUnread > 0 && (
                      <span style={{
                        background: '#ef4444',
                        color: 'white',
                        borderRadius: '10px',
                        padding: '2px 6px',
                        fontSize: '0.75rem',
                        fontWeight: 'bold'
                      }}>
                        {chat.adminUnread}
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                    <span style={{ 
                      maxWidth: '180px', 
                      overflow: 'hidden', 
                      textOverflow: 'ellipsis', 
                      whiteSpace: 'nowrap',
                      fontStyle: chat.userTyping ? 'italic' : 'normal',
                      color: chat.userTyping ? 'var(--color-primary)' : 'inherit',
                      fontWeight: chat.adminUnread > 0 ? '600' : 'normal'
                    }}>
                      {chat.userTyping ? 'typing...' : chat.lastMessage}
                    </span>
                    <span style={{ fontSize: '0.75rem' }}>
                      {formatTime(chat.lastMessageTime)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right chat panel */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: 'rgba(255, 255, 255, 0.1)' }}>
          {selectedChat ? (
            <>
              {/* Chat Header */}
              <div style={{ padding: '1rem', borderBottom: '1px solid var(--glass-border)', background: 'rgba(255, 255, 255, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <strong style={{ fontSize: '1.05rem' }}>{selectedChat.userName || 'Guest'}</strong>
                  {selectedChat.userTyping && (
                    <span style={{ marginLeft: '10px', fontSize: '0.8rem', color: 'var(--color-primary)', fontStyle: 'italic' }}>
                      typing...
                    </span>
                  )}
                </div>
                <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>ID: {selectedUserId.slice(0, 8)}</span>
              </div>

              {/* Chat Messages */}
              <div style={{ flex: 1, padding: '1.5rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {messagesLoading ? (
                  <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
                    <Loader2 className="animate-spin" size={30} color="var(--color-primary)" />
                  </div>
                ) : loaded.failed ? (
                  <div style={{ textAlign: 'center', color: '#ef4444' }}>Failed to load the messages.</div>
                ) : messages.length === 0 ? (
                  <div style={{ textAlign: 'center', color: 'var(--color-text-muted)' }}>No messages yet.</div>
                ) : (
                  messages.map((msg) => {
                    const isMe = msg.senderId === 'admin';
                    return (
                      <div
                        key={msg.id}
                        style={{
                          alignSelf: isMe ? 'flex-end' : 'flex-start',
                          maxWidth: '70%',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '4px'
                        }}
                      >
                        <div
                          style={{
                            background: isMe ? 'var(--color-primary)' : 'white',
                            color: isMe ? 'white' : 'inherit',
                            padding: '0.75rem 1rem',
                            borderRadius: '12px',
                            borderTopRightRadius: isMe ? '0px' : '12px',
                            borderTopLeftRadius: !isMe ? '0px' : '12px',
                            boxShadow: '0 2px 4px rgba(0,0,0,0.05)',
                            border: isMe ? 'none' : '1px solid var(--glass-border)'
                          }}
                        >
                          {/* Render based on messageType */}
                          {msg.messageType === 'image' && customerPhoto(msg.imageUrl) ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              <img 
                                src={msg.imageUrl} 
                                alt="Shared reference" 
                                style={{ maxWidth: '100%', maxHeight: '250px', borderRadius: '8px', cursor: 'zoom-in' }}
                                onClick={() => openImage(msg.imageUrl)}
                              />
                              {msg.text && <div>{msg.text}</div>}
                            </div>
                          ) : msg.messageType === 'order' && msg.orderInfo ? (
                            <div style={{ background: isMe ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.02)', padding: '10px', borderRadius: '8px', borderLeft: '3px solid var(--color-primary)' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 'bold', fontSize: '0.85rem', marginBottom: '4px' }}>
                                <ShoppingBag size={14} /> Shared Order Details
                              </div>
                              <div style={{ fontSize: '0.9rem' }}>Order ID: {orderCode({ orderNumber: msg.orderInfo.orderNumber, id: msg.orderInfo.orderId })}</div>
                              <div style={{ fontSize: '0.8rem', opacity: 0.9 }}>Total: PKR {Math.round(msg.orderInfo.totalAmount || 0).toLocaleString()}</div>
                              <div style={{ fontSize: '0.8rem', opacity: 0.9 }}>Status: {statusLabel(msg.orderInfo.status)}</div>
                            </div>
                          ) : ['custom_cake', 'custom_order'].includes(msg.messageType) && (msg.customCakeId || msg.customOrderId) ? (
                            <div style={{ background: isMe ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.02)', padding: '10px', borderRadius: '8px', borderLeft: '3px solid var(--color-primary)' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 'bold', fontSize: '0.85rem', marginBottom: '4px' }}>
                                🍰 Custom Cake Request Details
                              </div>
                              <div style={{ fontSize: '0.9rem', whiteSpace: 'pre-line' }}>{msg.text}</div>
                              {customerPhoto(msg.imageUrl) && (
                                <img 
                                  src={msg.imageUrl} 
                                  alt="Shared reference" 
                                  style={{ maxWidth: '100%', maxHeight: '180px', borderRadius: '8px', marginTop: '8px', cursor: 'zoom-in' }}
                                  onClick={() => openImage(msg.imageUrl)}
                                />
                              )}
                              <button 
                                className="btn btn-primary"
                                style={{ width: '100%', padding: '6px 12px', fontSize: '0.8rem', marginTop: '10px', display: 'flex', justifyContent: 'center', gap: '4px', background: 'var(--color-primary)' }}
                                onClick={() => openCustomRequestModal(msg.customCakeId || msg.customOrderId)}
                              >
                                View Specs & Quote
                              </button>
                            </div>
                          ) : (
                            <div>{msg.text}</div>
                          )}
                        </div>
                        <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)', alignSelf: isMe ? 'flex-end' : 'flex-start' }}>
                          {formatTime(msg.timestamp)}
                        </span>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Chat Input */}
              <div style={{ padding: '1rem', borderTop: '1px solid var(--glass-border)', display: 'flex', gap: '0.5rem', background: 'rgba(255,255,255,0.4)' }}>
                <input
                  type="text"
                  placeholder="Type a message..."
                  style={{
                    flex: 1,
                    padding: '0.75rem 1rem',
                    borderRadius: '20px',
                    border: '1px solid var(--glass-border)',
                    outline: 'none',
                    background: 'white',
                    fontFamily: 'Outfit'
                  }}
                  value={input}
                  onChange={handleInputChange}
                  onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                />
                <button
                  className="btn btn-primary"
                  style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '20px',
                    padding: 0,
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center'
                  }}
                  onClick={sendMessage}
                  aria-label="Send message"
                  disabled={!input.trim() || isSending}
                >
                  <Send size={16} />
                </button>
              </div>
            </>
          ) : (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', color: 'var(--color-text-muted)', gap: '10px' }}>
              <MessageSquare size={48} strokeWidth={1.5} />
              <span>Select a conversation to start messaging</span>
            </div>
          )}
        </div>

      </div>

      {/* DETAILED VIEW MODAL INSIDE CHAT */}
      {activeCustomReq && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.6)',
          backdropFilter: 'blur(6px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 2000,
          padding: '20px'
        }} onClick={() => { if(!isConverting) setActiveCustomReq(null); }}>
          
          <div style={{
            background: 'white',
            borderRadius: '16px',
            padding: '2rem',
            width: '100%',
            maxWidth: '900px',
            maxHeight: '90vh',
            overflowY: 'auto',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
            position: 'relative',
            color: '#1e293b'
          }} onClick={(e) => e.stopPropagation()}>
            
            <button 
              style={{ position: 'absolute', top: '1.5rem', right: '1.5rem', border: 'none', background: 'none', cursor: 'pointer', color: '#64748b' }}
              onClick={() => setActiveCustomReq(null)}
              disabled={isConverting}
            >
              <X size={24} />
            </button>

            <h2 style={{ fontSize: '1.4rem', fontWeight: 'bold', marginBottom: '1.5rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              🍰 Custom Request Details <span style={{ fontSize: '0.95rem', color: '#64748b', fontWeight: 'normal' }}>#{orderCode(activeCustomReq)}</span> <SourceBadge order={activeCustomReq} />
            </h2>

            <div style={{ display: 'grid', gridTemplateColumns: showConvertForm ? '1fr' : '1fr 1fr', gap: '2rem' }}>
              
              {/* SPECS */}
              {!showConvertForm && (
                <div>
                  <h3 style={{ fontWeight: 'bold', fontSize: '1.05rem', marginBottom: '0.75rem', color: 'var(--color-primary)' }}>Cake Specifications</h3>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem 0.5rem', background: '#f8fafc', padding: '1rem', borderRadius: '8px', marginBottom: '1.5rem', fontSize: '0.85rem' }}>
                    <div><strong>Customer Name:</strong><div style={{ marginTop: '2px', color: '#475569' }}>{activeCustomReq.userName || 'Customer'}</div></div>
                    <div><strong>Phone:</strong><div style={{ marginTop: '2px', color: '#475569' }}>{activeCustomReq.userPhone || 'N/A'}</div></div>
                    <div><strong>Flavour:</strong><div style={{ marginTop: '2px', color: '#475569' }}>{customReqData.flavor}</div></div>
                    <div><strong>Weight:</strong><div style={{ marginTop: '2px', color: '#475569' }}>{customReqData.weight}</div></div>
                    <div><strong>Frosting:</strong><div style={{ marginTop: '2px', color: '#475569' }}>{customReqData.frosting}</div></div>
                    <div><strong>Decoration:</strong><div style={{ marginTop: '2px', color: '#475569' }}>{customReqData.decoration}</div></div>
                    <div><strong>Shape:</strong><div style={{ marginTop: '2px', color: '#475569' }}>{customReqData.shape}</div></div>
                    <div><strong>Layers:</strong><div style={{ marginTop: '2px', color: '#475569' }}>{customReqData.layers}</div></div>
                    <div><strong>Theme Colour:</strong><div style={{ marginTop: '2px', color: '#475569' }}>{customReqData.theme}</div></div>
                    <div><strong>Font style:</strong><div style={{ marginTop: '2px', color: '#475569' }}>{customReqData.font}</div></div>
                    <div style={{ gridColumn: 'span 2' }}><strong>Message on Cake:</strong><div style={{ marginTop: '2px', color: '#475569', fontStyle: 'italic' }}>"{customReqData.message || 'None'}"</div></div>
                  </div>

                  <div style={{ marginBottom: '1.5rem', fontSize: '0.85rem' }}>
                    <strong>Special Instructions:</strong>
                    <div style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: '8px', marginTop: '6px', color: '#475569', minHeight: '50px' }}>
                      {activeCustomReq.specialInstructions || 'No special instructions provided.'}
                    </div>
                  </div>

                  {/* QUOTE FORM */}
                  <div style={{ background: 'rgba(135, 206, 235, 0.1)', border: '1px dashed var(--color-primary)', padding: '1rem', borderRadius: '8px', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.9rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong>Current Quote Price:</strong>
                      <span style={{ fontWeight: 'bold', color: 'var(--color-primary)' }}>
                        {activeCustomReq.quotePrice > 0 ? `PKR ${Math.round(activeCustomReq.quotePrice).toLocaleString()}` : 'Awaiting Quote'}
                      </span>
                    </div>
                    {!activeCustomReq.convertedOrderId && activeCustomReq.status !== 'cancelled' && (
                      <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                        <div style={{ position: 'relative', flex: 1 }}>
                          <input 
                            type="number"
                            min="1"
                            placeholder="Set Price Quote (PKR)..." 
                            style={{ width: '100%', padding: '6px 10px', border: '1px solid #cbd5e1', borderRadius: '6px', outline: 'none', fontSize: '0.85rem' }}
                            value={quoteVal}
                            onChange={(e) => setQuoteVal(e.target.value)}
                          />
                        </div>
                        <button 
                          className="btn btn-primary"
                          style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                          onClick={handleSendQuote}
                          disabled={isUpdatingQuote}
                        >
                          {isUpdatingQuote ? 'Sending...' : 'Send Quote'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* MEDIA & CONVERSION FORM */}
              {showConvertForm ? (
                <ConvertOrderForm
                  key={activeCustomReq.id}
                  request={activeCustomReq}
                  onBack={() => setShowConvertForm(false)}
                  onBusyChange={setIsConverting}
                  onDone={() => {
                    setActiveCustomReq(null);
                    setShowConvertForm(false);
                  }}
                />
              ) : (
                <div>
                  <h3 style={{ fontWeight: 'bold', fontSize: '1.05rem', marginBottom: '0.75rem', color: 'var(--color-primary)' }}>Inspiration Media</h3>
                  
                  {/* Image */}
                  <div style={{ marginBottom: '1.25rem' }}>
                    <span style={{ fontSize: '0.85rem', fontWeight: '600' }}>Reference Image:</span>
                    <div style={{ marginTop: '6px', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '6px', background: '#f8fafc', display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '140px' }}>
                      {customerPhoto(activeCustomReq.designImageUrl) ? (
                        <img 
                          src={activeCustomReq.designImageUrl} 
                          alt="Design Reference" 
                          style={{ maxWidth: '100%', maxHeight: '160px', borderRadius: '8px', cursor: 'zoom-in', objectFit: 'contain' }}
                          onClick={() => openImage(activeCustomReq.designImageUrl)}
                        />
                      ) : (
                        <div style={{ color: '#94a3b8', fontSize: '0.8rem', textAlign: 'center' }}>No image attached.</div>
                      )}
                    </div>
                  </div>

                  {/* Video */}
                  <div style={{ marginBottom: '1.25rem' }}>
                    <span style={{ fontSize: '0.85rem', fontWeight: '600' }}>Inspiration Video:</span>
                    <div style={{ marginTop: '6px', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '6px', background: '#f8fafc', display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '140px' }}>
                      {activeCustomReq.inspirationVideoUrl ? (
                        <video 
                          src={activeCustomReq.inspirationVideoUrl} 
                          controls 
                          style={{ width: '100%', maxHeight: '160px', borderRadius: '8px', background: '#0f172a' }}
                        />
                      ) : (
                        <div style={{ color: '#94a3b8', fontSize: '0.8rem', textAlign: 'center' }}>No video attached.</div>
                      )}
                    </div>
                  </div>

                  {/* Approve */}
                  {!activeCustomReq.convertedOrderId && activeCustomReq.status !== 'cancelled' ? (
                    <button 
                      className="btn"
                      style={{ width: '100%', background: '#10b981', color: 'white', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px', padding: '10px', fontWeight: 'bold', fontSize: '0.85rem' }}
                      onClick={() => setShowConvertForm(true)}
                    >
                      Approve & Convert to Order <ArrowRight size={16} />
                    </button>
                  ) : activeCustomReq.convertedOrderId ? (
                    <div style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#10b981', padding: '10px', borderRadius: '8px', textAlign: 'center', fontWeight: 'bold', fontSize: '0.85rem' }}>
                      ✓ Converted to Order #{orderCode({ orderNumber: activeCustomReq.orderNumber, id: activeCustomReq.convertedOrderId })}
                    </div>
                  ) : null}
                </div>
              )}

            </div>

          </div>
        </div>
      )}

    </div>
  );
};

export default Messages;
