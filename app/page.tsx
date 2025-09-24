'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithToolCalls } from 'ai';
import { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import ThemeToggle from './components/ThemeToggle';
import { signOut, useSession } from 'next-auth/react';
import Markdown from './components/Markdown';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, ArrowDown, Brain } from 'lucide-react';
import AddDashboardWidgetTypedPart, { AddDashboardWidgetResultPart } from './components/fallback/AddDashboardWidgetFallback';
import TrackVehicleTypedPart, { TrackVehicleResultPart } from './components/fallback/track-vehicle-fallback';
import TrackDeliveryTypedPart, { TrackDeliveryResultPart } from './components/fallback/track-delivery-fallback';
import SqlQueryTypedPart, { SqlQueryResultPart } from './components/fallback/sql-query-fallback';
import DriverDeliveriesTypedPart, { DriverDeliveriesResultPart } from './components/fallback/driver-deliveries-fallback';
import CategoriesTypedPart, { CategoriesResultPart } from './components/fallback/categories-fallback';
import PartsForVehicleTypedPart, { PartsForVehicleResultPart } from './components/fallback/parts-for-vehicle-fallback';
import { 
  XeroOrganisationTypedPart, 
  XeroOrganisationResultPart, 
  XeroContactsTypedPart, 
  XeroContactsResultPart,
  XeroInvoicesTypedPart,
  XeroInvoicesResultPart,
  XeroAccountsTypedPart,
  XeroAccountsResultPart,
  XeroItemsTypedPart,
  XeroItemsResultPart,
  XeroBankTransactionsTypedPart,
  XeroBankTransactionsResultPart,
  XeroProfitAndLossTypedPart,
  XeroProfitAndLossResultPart,
  XeroBalanceSheetTypedPart,
  XeroBalanceSheetResultPart
} from './components/fallback/xero-fallback';
import RightPanelDashboard from './components/RightPanelDashboard';
import logo from "/public/image.png"
type UIMessageLike = {
  id?: string;
  role: 'user' | 'assistant' | 'system' | 'tool';
  parts?: Array<{ type: 'text'; text: string } | Record<string, unknown>>;
  content?: string; // fallback for older shape
};

type Conversation = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
};

async function fetchConversations(): Promise<Conversation[]> {
  try {
    const res = await fetch('/api/conversations', { cache: 'no-store' });
    if (!res.ok) return [];
    return (await res.json()) as Conversation[];
  } catch {
    return [];
  }
}

async function createConversation(title: string): Promise<Conversation | null> {
  try {
    const res = await fetch('/api/conversations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title }),
    });
    if (!res.ok) return null;
    return (await res.json()) as Conversation;
  } catch {
    return null;
  }
}

async function deleteConversationFromDb(id: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/conversations/${id}`, { method: 'DELETE' });
    return res.ok;
  } catch {
    return false;
  }
}

async function updateConversationTitle(id: string, title: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/conversations/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

function getMessageText(message: UIMessageLike): string {
  if (message.parts && Array.isArray(message.parts)) {
    return message.parts
      .map((p: any) => (p && p.type === 'text' ? String(p.text ?? '') : ''))
      .join('');
  }
  return String(message.content ?? '');
}

async function loadMessagesFromDb(id: string): Promise<UIMessageLike[]> {
  try {
    const res = await fetch(`/api/conversations/${id}/messages`, { cache: 'no-store' });
    if (!res.ok) return [];
    const msgs = await res.json();
    return Array.isArray(msgs) ? msgs : [];
  } catch {
    return [];
  }
}

// Persistence of messages is handled in the chat API route on finish

function generateId() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function TypingIndicator() {
  return (
    <div className="flex justify-start">
      <div className="typing-dots text-gray-500 dark:text-gray-400">
        <div className="typing-dot"></div>
        <div className="typing-dot"></div>
        <div className="typing-dot"></div>
      </div>
    </div>
  );
}

function IOSToggle({ enabled, onChange, size = 'sm' }: { enabled: boolean; onChange: () => void; size?: 'sm' | 'md' }) {
  const sizeClasses = size === 'sm' ? 'w-8 h-4' : 'w-10 h-5';
  const thumbSizeClasses = size === 'sm' ? 'w-3 h-3' : 'w-4 h-4';
  const thumbTranslateClasses = size === 'sm' ? 'translate-x-4' : 'translate-x-5';
  
  return (
    <button
      onClick={onChange}
      className={`${sizeClasses} rounded-full transition-colors duration-200 ease-in-out ${
        enabled 
          ? 'bg-black dark:bg-white' 
          : 'bg-gray-300 dark:bg-gray-600'
      }`}
    >
      <div
        className={`${thumbSizeClasses} bg-white dark:bg-black rounded-full shadow-sm transition-transform duration-200 ease-in-out ${
          enabled ? thumbTranslateClasses : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

function ChatPane({ id, initialMessages, onMessagesChange, onToggleRightPanel, rightPanelCollapsed, rightPanelWidth, onToggleMobileDrawer }: { id: string; initialMessages: UIMessageLike[]; onMessagesChange: (m: UIMessageLike[]) => void; onToggleRightPanel?: () => void; rightPanelCollapsed?: boolean; rightPanelWidth?: number; onToggleMobileDrawer?: () => void; }) {
  const [input, setInput] = useState('');
  const [commands, setCommands] = useState<Array<{command: string; message: string; description?: string; usageCount: number}>>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedSuggestionIndex, setSelectedSuggestionIndex] = useState(0);
  const [commandQuery, setCommandQuery] = useState('');
  const [isAtBottom, setIsAtBottom] = useState(true);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [isWaitingForResponse, setIsWaitingForResponse] = useState(false);
  const [showReasoning, setShowReasoning] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const { data: session } = useSession();
  const { messages, sendMessage } = useChat({
    id,
    messages: initialMessages as any,
    transport: new DefaultChatTransport({ api: '/api/chat' }),
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
  });

  useEffect(() => {
    onMessagesChange(messages);
    
    // Check if we're waiting for a response
    const lastMessage = messages[messages.length - 1];
    if (lastMessage && lastMessage.role === 'user') {
      // User just sent a message, we're waiting for assistant response
      setIsWaitingForResponse(true);
    } else if (lastMessage && lastMessage.role === 'assistant') {
      // Assistant responded, stop waiting
      setIsWaitingForResponse(false);
    }
  }, [messages]); // Removed onMessagesChange from deps to prevent infinite loop

  // Auto-scroll to bottom when new messages arrive
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  // Check if user is at bottom of chat
  const checkIfAtBottom = useCallback(() => {
    if (!mainRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = mainRef.current;
    const threshold = 100; // pixels from bottom
    const atBottom = scrollHeight - scrollTop - clientHeight < threshold;
    setIsAtBottom(atBottom);
    setShowScrollButton(!atBottom);
  }, []);

  // Scroll to bottom when messages change (if user was at bottom)
  useEffect(() => {
    if (isAtBottom) {
      scrollToBottom();
    }
  }, [messages, isAtBottom, scrollToBottom]);

  // Handle scroll events
  useEffect(() => {
    const main = mainRef.current;
    if (!main) return;

    const handleScroll = () => {
      checkIfAtBottom();
    };

    main.addEventListener('scroll', handleScroll);
    return () => main.removeEventListener('scroll', handleScroll);
  }, [checkIfAtBottom]);

  // Load commands on mount
  useEffect(() => {
    const loadCommands = async () => {
      try {
        const response = await fetch('/api/commands');
        if (response.ok) {
          const data = await response.json();
          setCommands(data);
        }
      } catch (error) {
        console.error('Error loading commands:', error);
      }
    };
    loadCommands();
  }, []);

  // Handle input changes and command suggestions
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInput(value);

    // Check if input starts with "/"
    if (value.startsWith('/')) {
      const query = value.slice(1).toLowerCase();
      setCommandQuery(query);
      setShowSuggestions(true);
      setSelectedSuggestionIndex(0);
    } else {
      setShowSuggestions(false);
      setCommandQuery('');
    }
  };

  // Filter commands based on query and limit to top 3
  const filteredCommands = commands
    .filter(cmd => cmd.command.toLowerCase().includes(commandQuery))
    .slice(0, 3);

  // Handle command selection
  const selectCommand = (command: {command: string; message: string}) => {
    setInput(command.message);
    setShowSuggestions(false);
    setCommandQuery('');
    
    // Increment usage count
    fetch('/api/commands/use', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ command: command.command })
    }).catch(console.error);
  };

  // Handle keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || filteredCommands.length === 0) {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (!input.trim()) return;
        sendMessage({ text: input }, { body: { enableThinking: showReasoning } });
        setInput('');
        // Ensure we're at bottom when sending a message
        setIsAtBottom(true);
        setTimeout(scrollToBottom, 100);
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedSuggestionIndex(prev => 
          prev < filteredCommands.length - 1 ? prev + 1 : 0
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedSuggestionIndex(prev => 
          prev > 0 ? prev - 1 : filteredCommands.length - 1
        );
        break;
      case 'Enter':
        e.preventDefault();
        selectCommand(filteredCommands[selectedSuggestionIndex]);
        break;
      case 'Escape':
        setShowSuggestions(false);
        setCommandQuery('');
        break;
    }
  };

  return (
    <div className="mobile-viewport-height overflow-hidden bg-white text-black dark:bg-black dark:text-white flex flex-col zoom-container">
      {/* Arrow toggle; when panel open, position left of panel by its width */}
      <button
        onClick={() => onToggleRightPanel && onToggleRightPanel()}
        className={`fixed top-1/2 -translate-y-1/2 z-50 h-10 w-6 flex items-center justify-center rounded-l-md border border-r-0 border-gray-300 dark:border-white/20 bg-white dark:bg-black text-gray-700 dark:text-white hover:bg-gray-50 dark:hover:bg-white/5 transition`}
        style={{ right: rightPanelCollapsed ? 0 : (rightPanelWidth || 0) }}
        aria-label={rightPanelCollapsed ? 'Open panel' : 'Close panel'}
      >
        {rightPanelCollapsed ? (
          <ChevronLeft className="w-3 h-3" />
        ) : (
          <ChevronRight className="w-3 h-3" />
        )}
      </button>
      <header className="sticky top-0 z-10 border-b border-gray-200 dark:border-gray-800 bg-white/70 dark:bg-black/60 backdrop-blur">
        <div className="max-w-3xl mx-auto px-4 py-2 md:py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              {/* Mobile hamburger menu button */}
              <button
                onClick={onToggleMobileDrawer}
                className="md:hidden p-2 -m-2 rounded-md hover:bg-gray-100 dark:hover:bg-white/10 transition-colors"
                aria-label="Open menu"
              >
                <div className="w-5 h-4 flex flex-col justify-between">
                  <div className="w-full h-0.5 bg-black dark:bg-white rounded"></div>
                  <div className="w-full h-0.5 bg-black dark:bg-white rounded"></div>
                  <div className="w-full h-0.5 bg-black dark:bg-white rounded"></div>
                </div>
              </button>
              
              {/* Logo and Branding */}
              <div className="flex items-center space-x-2">
                <div className="relative w-8 h-8">
                  <Image
                    src={logo}
                    alt="Autoparts Logo"
                    fill
                    className="object-contain"
                    priority
                  />
                </div>
                <h1 className="text-lg font-semibold tracking-tight">Autoparts Chat</h1>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <ThemeToggle />         
            </div>
          </div>
        </div>
      </header>

      <main ref={mainRef} className="flex-1 overflow-y-auto min-h-0 main-content">
        <div className="max-w-3xl mx-auto px-4 py-3 pb-2 md:py-6 md:pb-4">
          {messages.length === 0 && (
            <div className="py-24 text-center text-gray-600 dark:text-gray-400">
              <div className="mx-auto mb-4 h-12 w-12 rounded-full border border-gray-200 dark:border-gray-800 flex items-center justify-center">💬</div>
              <h2 className="text-lg font-medium">Start a conversation</h2>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Ask anything. Your AI assistant will reply below.</p>
            </div>
          )}
          <div className="space-y-4">
            {(() => {
              const bubbles: JSX.Element[] = [];
              
              for (const m of messages as any[]) {
                const parts: any[] = Array.isArray(m.parts) ? m.parts : [];

                const pushBubble = (key: string, role: string, content: JSX.Element) => {
                  bubbles.push(
                    <div key={key} className={`flex ${role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-xl px-4 py-3 rounded-2xl leading-relaxed overflow-hidden ${role === 'user' ? 'bg-gray-200 text-gray-900 rounded-tr-sm dark:bg-[#2A2D31] dark:text-white' : 'bg-gray-50 text-gray-900 border border-gray-200 rounded-tl-sm dark:bg-[#2A2D31] dark:text-white dark:border-transparent'}`}>
                        <div className="text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">{role === 'user' ? 'You' : 'Assistant'}</div>
                        <div className="overflow-x-auto wide-content-scroll message-content">
                          {content}
                        </div>
                      </div>
                    </div>
                  );
                };


                const pushTool = (key: string, role: string, content: JSX.Element) => {
                  bubbles.push(
                    <div key={key} className={`flex ${role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className="inline-flex">
                        {content}
                      </div>
                    </div>
                  );
                };

                if (parts.length === 0) {
                  pushBubble(String(m.id), m.role, (
                    <Markdown className="prose prose-sm dark:prose-invert max-w-none text-[15px]">{getMessageText(m as UIMessageLike)}</Markdown>
                  ));
                } else {
                  parts.forEach((part: any, idx: number) => {

                    // reasoning part - render as simple gray text
                    if (part?.type === 'reasoning') {
                      bubbles.push(
                        <div key={`${m.id}-reasoning-${idx}`} className="flex justify-start">
                          <div className="max-w-xl px-4 py-2">
                            <div className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1 mb-1">
                              <Brain className="w-3 h-3" />
                              Reasoning
                            </div>
                            <div className="text-sm text-gray-600 dark:text-gray-400 whitespace-pre-wrap">
                              {String(part.text ?? '')}
                            </div>
                          </div>
                        </div>
                      );
                      return;
                    }

                    // typed addDashboardWidget tool part
                    if (part?.type === 'tool-addDashboardWidget' && part.state !== 'output-available') {
                      pushTool(`${m.id}-addw-${idx}`, m.role, (
                        <AddDashboardWidgetTypedPart state={part.state} input={part.input} id={`${m.id}-addw-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                    // typed trackVehicle tool part
                    if (part?.type === 'tool-trackVehicleTool' && part.state !== 'output-available') {
                      pushTool(`${m.id}-trackVehicle-${idx}`, m.role, (
                        <TrackVehicleTypedPart state={part.state} input={part.input} id={`${m.id}-trackVehicleTool-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                    // typed trackDelivery tool part
                    if (part?.type === 'tool-trackDelivery' && part.state !== 'output-available') {
                      pushTool(`${m.id}-trackDelivery-${idx}`, m.role, (
                        <TrackDeliveryTypedPart state={part.state} input={part.input} id={`${m.id}-trackDelivery-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                    // typed sqlQuery tool part
                    if (part?.type === 'tool-sqlQuery' && part.state !== 'output-available') {
                      console.log('sqlQuery', part);
                      pushTool(`${m.id}-sqlQuery-${idx}`, m.role, (
                        <SqlQueryTypedPart state={part.state} input={part.input} id={`${m.id}-sqlQuery-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                    // typed driverDeliveries tool part
                    if (part?.type === 'tool-getDriverDeliveries' && part.state !== 'output-available') {
                      pushTool(`${m.id}-getDriverDeliveries-${idx}`, m.role, (
                        <DriverDeliveriesTypedPart state={part.state} input={part.input} id={`${m.id}-getDriverDeliveries-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                  

                    // typed getCategories tool part
                    if (part?.type === 'tool-getCategories' && part.state !== 'output-available') {
                      pushTool(`${m.id}-getCategories-${idx}`, m.role, (
                        <CategoriesTypedPart state={part.state} input={part.input} id={`${m.id}-getCategories-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }


                    // typed getPartsForVehicle tool part
                    if (part?.type === 'tool-getPartsForVehicle' && part.state !== 'output-available') {
                      pushTool(`${m.id}-getPartsForVehicle-${idx}`, m.role, (
                        <PartsForVehicleTypedPart state={part.state} input={part.input} id={`${m.id}-getPartsForVehicle-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                    // Xero tool typed parts
                    if (part?.type === 'tool-getXeroOrganisation' && part.state !== 'output-available') {
                      pushTool(`${m.id}-getXeroOrganisation-${idx}`, m.role, (
                        <XeroOrganisationTypedPart state={part.state} input={part.input} id={`${m.id}-getXeroOrganisation-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                    if (part?.type === 'tool-getXeroContacts' && part.state !== 'output-available') {
                      pushTool(`${m.id}-getXeroContacts-${idx}`, m.role, (
                        <XeroContactsTypedPart state={part.state} input={part.input} id={`${m.id}-getXeroContacts-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                    if (part?.type === 'tool-getXeroInvoices' && part.state !== 'output-available') {
                      pushTool(`${m.id}-getXeroInvoices-${idx}`, m.role, (
                        <XeroInvoicesTypedPart state={part.state} input={part.input} id={`${m.id}-getXeroInvoices-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                    if (part?.type === 'tool-getXeroAccounts' && part.state !== 'output-available') {
                      pushTool(`${m.id}-getXeroAccounts-${idx}`, m.role, (
                        <XeroAccountsTypedPart state={part.state} input={part.input} id={`${m.id}-getXeroAccounts-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                    if (part?.type === 'tool-getXeroItems' && part.state !== 'output-available') {
                      pushTool(`${m.id}-getXeroItems-${idx}`, m.role, (
                        <XeroItemsTypedPart state={part.state} input={part.input} id={`${m.id}-getXeroItems-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                    if (part?.type === 'tool-getXeroBankTransactions' && part.state !== 'output-available') {
                      pushTool(`${m.id}-getXeroBankTransactions-${idx}`, m.role, (
                        <XeroBankTransactionsTypedPart state={part.state} input={part.input} id={`${m.id}-getXeroBankTransactions-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                    if (part?.type === 'tool-getXeroProfitAndLoss' && part.state !== 'output-available') {
                      pushTool(`${m.id}-getXeroProfitAndLoss-${idx}`, m.role, (
                        <XeroProfitAndLossTypedPart state={part.state} input={part.input} id={`${m.id}-getXeroProfitAndLoss-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                    if (part?.type === 'tool-getXeroBalanceSheet' && part.state !== 'output-available') {
                      pushTool(`${m.id}-getXeroBalanceSheet-${idx}`, m.role, (
                        <XeroBalanceSheetTypedPart state={part.state} input={part.input} id={`${m.id}-getXeroBalanceSheet-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                    // generic tool result part: trackVehicle
                    if (part?.type === 'tool-trackVehicleTool' && part.state === 'output-available') {
                      pushTool(`${m.id}-tool-result-trackVehicle-${idx}`, m.role, (
                        <TrackVehicleResultPart output={part.output} id={`${m.id}-tool-result-trackVehicleTool-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                    // generic tool result part: trackDelivery
                    if (part?.type === 'tool-trackDelivery' && part.state === 'output-available') {
                      pushTool(`${m.id}-tool-result-trackDelivery-${idx}`, m.role, (
                        <TrackDeliveryResultPart output={part.output} id={`${m.id}-tool-result-trackDelivery-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                    // generic tool result part: sqlQuery
                    if (part?.type === 'tool-sqlQuery' && part.state === 'output-available') {
                      pushTool(`${m.id}-tool-result-sqlQuery-${idx}`, m.role, (
                        <SqlQueryResultPart output={part.output} id={`${m.id}-tool-result-sqlQuery-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                    // generic tool result part: driverDeliveries
                    if (part?.type === 'tool-getDriverDeliveries' && part.state === 'output-available') {
                      pushTool(`${m.id}-tool-result-getDriverDeliveries-${idx}`, m.role, (
                        <DriverDeliveriesResultPart output={part.output} id={`${m.id}-tool-result-getDriverDeliveries-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }
                    // generic tool result part: getCategories
                    if (part?.type === 'tool-getCategories' && part.state === 'output-available') {
                      pushTool(`${m.id}-tool-result-getCategories-${idx}`, m.role, (
                        <CategoriesResultPart output={part.output} id={`${m.id}-tool-result-getCategories-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }
                    
                    // generic tool result part: getPartsForVehicle
                    if (part?.type === 'tool-getPartsForVehicle' && part.state === 'output-available') {
                      pushTool(`${m.id}-tool-result-getPartsForVehicle-${idx}`, m.role, (
                        <PartsForVehicleResultPart output={part.output} id={`${m.id}-tool-result-getPartsForVehicle-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                    // Xero tool result parts
                    if (part?.type === 'tool-getXeroOrganisation' && part.state === 'output-available') {
                      pushTool(`${m.id}-tool-result-getXeroOrganisation-${idx}`, m.role, (
                        <XeroOrganisationResultPart output={part.output} id={`${m.id}-tool-result-getXeroOrganisation-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                    if (part?.type === 'tool-getXeroContacts' && part.state === 'output-available') {
                      pushTool(`${m.id}-tool-result-getXeroContacts-${idx}`, m.role, (
                        <XeroContactsResultPart output={part.output} id={`${m.id}-tool-result-getXeroContacts-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                    if (part?.type === 'tool-getXeroInvoices' && part.state === 'output-available') {
                      pushTool(`${m.id}-tool-result-getXeroInvoices-${idx}`, m.role, (
                        <XeroInvoicesResultPart output={part.output} id={`${m.id}-tool-result-getXeroInvoices-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                    if (part?.type === 'tool-getXeroAccounts' && part.state === 'output-available') {
                      pushTool(`${m.id}-tool-result-getXeroAccounts-${idx}`, m.role, (
                        <XeroAccountsResultPart output={part.output} id={`${m.id}-tool-result-getXeroAccounts-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                    if (part?.type === 'tool-getXeroItems' && part.state === 'output-available') {
                      pushTool(`${m.id}-tool-result-getXeroItems-${idx}`, m.role, (
                        <XeroItemsResultPart output={part.output} id={`${m.id}-tool-result-getXeroItems-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                    if (part?.type === 'tool-getXeroBankTransactions' && part.state === 'output-available') {
                      pushTool(`${m.id}-tool-result-getXeroBankTransactions-${idx}`, m.role, (
                        <XeroBankTransactionsResultPart output={part.output} id={`${m.id}-tool-result-getXeroBankTransactions-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                    if (part?.type === 'tool-getXeroProfitAndLoss' && part.state === 'output-available') {
                      pushTool(`${m.id}-tool-result-getXeroProfitAndLoss-${idx}`, m.role, (
                        <XeroProfitAndLossResultPart output={part.output} id={`${m.id}-tool-result-getXeroProfitAndLoss-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                    if (part?.type === 'tool-getXeroBalanceSheet' && part.state === 'output-available') {
                      pushTool(`${m.id}-tool-result-getXeroBalanceSheet-${idx}`, m.role, (
                        <XeroBalanceSheetResultPart output={part.output} id={`${m.id}-tool-result-getXeroBalanceSheet-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                    if (part?.type === 'tool-addDashboardWidget' && part.state === 'output-available') {
                      pushTool(`${m.id}-tool-result-addDashboardWidget-${idx}`, m.role, (
                        <AddDashboardWidgetResultPart output={part.output} id={`${m.id}-tool-result-addDashboardWidget-${idx}`} idx={idx} role={m.role} />
                      ));
                      return;
                    }

                    // text part
                    if (part?.type === 'text') {
                      pushBubble(`${m.id}-text-${idx}`, m.role, (
                        <Markdown className="prose prose-sm dark:prose-invert max-w-none text-[15px]">{String(part.text ?? '')}</Markdown>
                      ));
                    }
                  });
                }
              }
              return bubbles;
            })()}
          </div>
          
          {/* Show typing indicator when LLM is responding */}
          {isWaitingForResponse && (
            <div className="space-y-4">
              <TypingIndicator />
            </div>
          )}
          
          {/* Invisible element to scroll to */}
          <div ref={messagesEndRef} />
        </div>
      </main>

      <footer className="sticky bottom-0 bg-gradient-to-t from-white via-white to-transparent dark:from-black dark:via-black fixed-bottom-element">
        {/* Scroll to bottom button - positioned above input */}
        {showScrollButton && (
          <div className="absolute -top-12 left-1/2 transform -translate-x-1/2 z-30">
            <button
              onClick={scrollToBottom}
              className="h-8 w-8 rounded-full bg-white/90 dark:bg-black/90 text-gray-600 dark:text-gray-400 shadow-md hover:bg-white dark:hover:bg-black hover:text-gray-800 dark:hover:text-gray-200 transition-all duration-200 flex items-center justify-center backdrop-blur-sm border border-gray-200/50 dark:border-gray-700/50"
              aria-label="Scroll to bottom"
            >
              <ArrowDown className="w-3 h-3" />
            </button>
          </div>
        )}
        <div className="max-w-3xl mx-auto px-4 pb-3 pt-1 md:pb-6 md:pt-2">
          <div className="relative">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!input.trim()) return;
                
                // Check if input is a slash command and replace it
                let messageToSend = input;
                if (input.startsWith('/')) {
                  const commandName = input.slice(1).toLowerCase();
                  const matchingCommand = commands.find(cmd => 
                    cmd.command.toLowerCase() === commandName
                  );
                  if (matchingCommand) {
                    messageToSend = matchingCommand.message;
                    // Increment usage count
                    fetch('/api/commands/use', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ command: matchingCommand.command })
                    }).catch(console.error);
                  }
                }
                
                sendMessage({ text: messageToSend }, { body: { enableThinking: showReasoning } });
                setInput('');
                setShowSuggestions(false);
                // Ensure we're at bottom when sending a message
                setIsAtBottom(true);
                setTimeout(scrollToBottom, 100);
              }}
              className="relative"
            >
              <input
                className="w-full h-12 rounded-full border border-gray-300 dark:border-gray-800 bg-white dark:bg-black text-black dark:text-white px-4 pr-44 no-zoom-input placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-black/10 dark:focus:ring-white/10 focus:border-black dark:focus:border-white shadow-sm"
                value={input}
                placeholder="Message Assistant..."
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
              />
              {/* Thinking Toggle */}
              <div className="absolute right-24 top-1/2 -translate-y-1/2 flex items-center gap-2 h-9">
                <Brain className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setShowReasoning(!showReasoning);
                  }}
                  className="focus:outline-none flex items-center"
                >
                  <IOSToggle 
                    enabled={showReasoning} 
                    onChange={() => {}}
                    size="md"
                  />
                </button>
              </div>
              <button type="submit" className="absolute right-1.5 top-1/2 -translate-y-1/2 h-9 px-5 rounded-full bg-black text-white text-sm hover:bg-gray-800 dark:bg-white dark:text-black dark:hover:bg-gray-100 transition-colors disabled:opacity-50" disabled={!input.trim()}>
                Send
              </button>
            </form>

            {/* Command Suggestions Dropdown */}
            {showSuggestions && filteredCommands.length > 0 && (
              <div className="absolute bottom-full left-0 right-0 mb-2 bg-white dark:bg-[#1E2023] border border-gray-200 dark:border-[#2A2D31] rounded-lg shadow-lg z-50">
                {filteredCommands.map((command, index) => (
                  <button
                    key={command.command}
                    onClick={() => selectCommand(command)}
                    className={`w-full px-3 py-2 text-left hover:bg-gray-50 dark:hover:bg-white/5 transition-colors ${
                      index === selectedSuggestionIndex ? 'bg-gray-100 dark:bg-white/10' : ''
                    } ${index === 0 ? 'rounded-t-lg' : ''} ${index === filteredCommands.length - 1 ? 'rounded-b-lg' : ''}`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="font-mono text-xs bg-gray-100 dark:bg-[#2A2D31] px-1.5 py-0.5 rounded">
                            /{command.command}
                          </span>
                          <span className="text-xs text-gray-500 dark:text-gray-400">
                            {command.usageCount} uses
                          </span>
                        </div>
                        <p className="text-xs text-black dark:text-white truncate leading-tight">{command.message}</p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function Chat() {
  const { data: session, status } = useSession();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentId, setCurrentId] = useState<string>('');
  // Fallback UI moved into components

  // fetchers handled in fallback components
  const [rightPanelCollapsed, setRightPanelCollapsed] = useState(true);
  const [rightPanelWidth, setRightPanelWidth] = useState(360);
  const [lastRightPanelWidth, setLastRightPanelWidth] = useState(360);
  const [isResizingRight, setIsResizingRight] = useState(false);
  const [resizeStartX, setResizeStartX] = useState(0);
  const [resizeStartWidth, setResizeStartWidth] = useState(360);
  
  // Mobile drawer state
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  useEffect(() => {
    function onMouseMove(e: MouseEvent) {
      if (!isResizingRight) return;
      const delta = resizeStartX - e.clientX;
      const next = Math.min(800, Math.max(240, resizeStartWidth + delta));
      setRightPanelWidth(next);
      setLastRightPanelWidth(next);
    }
    function onMouseUp() {
      if (isResizingRight) setIsResizingRight(false);
    }
    if (isResizingRight) {
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [isResizingRight, resizeStartX, resizeStartWidth]);

  const toggleRightPanel = () => {
    if (rightPanelCollapsed) {
      setRightPanelCollapsed(false);
      setRightPanelWidth(lastRightPanelWidth || 360);
    } else {
      setRightPanelCollapsed(true);
    }
  };

  // Load conversations on mount
  useEffect(() => {
    if (status === 'authenticated') {
      (async () => {
        const list = await fetchConversations();
        setConversations(list);
        setCurrentId(list[0]?.id ?? '');
      })();
    }
  }, [status]);

  const [loadedMessages, setLoadedMessages] = useState<Record<string, UIMessageLike[]>>({});
  
  useEffect(() => {
    if (!currentId) return;
    (async () => {
      const msgs = await loadMessagesFromDb(currentId);
      setLoadedMessages((prev) => ({ ...prev, [currentId]: msgs }));
    })();
  }, [currentId]);

  const initialMessages = useMemo(() => loadedMessages[currentId] ?? [], [loadedMessages, currentId]);

  const handleMessagesChange = useCallback(async (msgs: UIMessageLike[]) => {
    if (!currentId) return;
    
    setLoadedMessages((prev) => {
      const loaded = prev[currentId];
      
      // Skip initial empty sync until we've loaded from DB for this conversation
      if (loaded === undefined) {
        return { ...prev, [currentId]: msgs };
      }
      
      // Update conversation title if it's the first user message
      const firstUser = msgs.find((m) => m.role === 'user');
      if (firstUser) {
        const titleFromUser = getMessageText(firstUser).trim().slice(0, 42);
        setConversations((prevConvs) => {
          const conversation = prevConvs.find(c => c.id === currentId);
          if (conversation && conversation.title === 'New Chat' && titleFromUser) {
            updateConversationTitle(currentId, titleFromUser);
            return prevConvs.map((c) =>
              c.id === currentId ? { ...c, title: titleFromUser } : c
            );
          }
          return prevConvs;
        });
      }
      
      return { ...prev, [currentId]: msgs };
    });
  }, [currentId]);

  const startNewChat = async () => {
    const created = await createConversation('New Chat');
    if (!created) return;
    setConversations((prev) => [created, ...prev]);
    setCurrentId(created.id);
    setLoadedMessages((prev) => ({ ...prev, [created.id]: [] }));
  };

  const deleteConversation = async (id: string) => {
    const success = await deleteConversationFromDb(id);
    if (!success) return;
    
    setConversations((prev) => prev.filter((c) => c.id !== id));
    setLoadedMessages((prev) => {
      const { [id]: removed, ...rest } = prev;
      return rest;
    });
    
    if (id === currentId) {
      const nextId = conversations.find((c) => c.id !== id)?.id ?? '';
      setCurrentId(nextId);
    }
  };

  if (status === 'loading') {
    return (
      <div className="h-screen overflow-hidden bg-white text-black dark:bg-black dark:text-white flex items-center justify-center">
        <div className="text-sm text-gray-600 dark:text-gray-400">Loading…</div>
      </div>
    );
  }

  return (
    <div className="mobile-viewport-height overflow-hidden bg-white text-black dark:bg-black dark:text-white flex">
      {!session && (
        <div className="m-auto text-center space-y-4">
          <div className="text-sm text-gray-600 dark:text-gray-400">You are not signed in.</div>
          <a href="/login" className="inline-block h-9 px-4 rounded-md bg-black text-white dark:bg-white dark:text-black">Go to login</a>
        </div>
      )}
      {session && (
      <>
      {/* Mobile Drawer */}
      <div className={`fixed inset-0 z-50 md:hidden transition-opacity duration-300 ${mobileDrawerOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
        {/* Backdrop */}
        <div 
          className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          onClick={() => setMobileDrawerOpen(false)}
        />
        {/* Drawer */}
        <div className={`absolute left-0 top-0 h-full w-80 max-w-[85vw] bg-white dark:bg-black border-r border-gray-200 dark:border-white/10 transform transition-transform duration-300 ease-in-out ${mobileDrawerOpen ? 'translate-x-0' : '-translate-x-full'}`}>
            <div className="flex flex-col h-full">
              {/* Drawer Header */}
              <div className="p-4 border-b border-gray-200 dark:border-white/10">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-medium">Menu</h2>
                  <button
                    onClick={() => setMobileDrawerOpen(false)}
                    className="p-2 -m-2 rounded-md hover:bg-gray-100 dark:hover:bg-white/10 transition-colors"
                    aria-label="Close menu"
                  >
                    <div className="w-5 h-5 flex items-center justify-center">
                      <span className="text-lg">×</span>
                    </div>
                  </button>
                </div>
              </div>
              
              {/* Drawer Content */}
              <div className="flex-1 min-h-0 overflow-y-auto p-4">
                <button 
                  onClick={() => {
                    startNewChat();
                    setMobileDrawerOpen(false);
                  }} 
                  className="w-full h-9 rounded-md border border-gray-300 dark:border-white/20 text-sm hover:bg-gray-50 dark:hover:bg-white/5 transition"
                >
                  New Chat
                </button>
                <div className="mt-6">
                  <div className="text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">Conversations</div>
                  <nav className="space-y-1">
                    {conversations.map((c) => (
                      <div 
                        key={c.id} 
                        className={`group flex items-center justify-between rounded-md px-2 py-2 text-sm cursor-pointer ${c.id === currentId ? 'bg-gray-100 dark:bg-white/10' : 'hover:bg-gray-50 dark:hover:bg-white/5'}`} 
                        onClick={() => {
                          setCurrentId(c.id);
                          setMobileDrawerOpen(false);
                        }}
                      >
                        <span className="truncate pr-2">{c.title || 'New Chat'}</span>
                        <button 
                          aria-label="Delete conversation" 
                          onClick={(e) => { 
                            e.stopPropagation(); 
                            deleteConversation(c.id); 
                          }} 
                          className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-gray-700 dark:text-gray-400 dark:hover:text-white transition"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </nav>
                </div>
              </div>
              
              {/* Drawer Footer */}
              <div className="p-4 border-t border-gray-200 dark:border-white/10 shrink-0">
                <button 
                  onClick={() => {
                    window.location.href = '/profile';
                    setMobileDrawerOpen(false);
                  }}
                  className="flex items-center space-x-3 w-full text-left hover:bg-gray-50 dark:hover:bg-white/5 rounded-lg p-2 -m-2 transition-colors"
                >
                  <div className="h-8 w-8 rounded-full bg-black text-white dark:bg-white dark:text-black flex items-center justify-center text-xs">
                    {(session?.user?.name?.[0] ?? 'U')}
                  </div>
                  <div className="flex-1">
                    <div className="text-sm font-medium">{session?.user?.name ?? 'You'}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">Online</div>
                  </div>
                </button>
                <button 
                  onClick={() => {
                    signOut({ callbackUrl: '/login' });
                    setMobileDrawerOpen(false);
                  }}
                  className="w-full mt-2 h-8 px-3 rounded-md border border-gray-300 dark:border-white/20 text-xs text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                >
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        </div>
      
      {/* Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-72 border-r border-gray-200 dark:border-white/10 flex-col">
        <div className="p-4 flex-1 min-h-0 overflow-y-auto">
          <button onClick={startNewChat} className="w-full h-9 rounded-md border border-gray-300 dark:border-white/20 text-sm hover:bg-gray-50 dark:hover:bg-white/5 transition">New Chat</button>
          <div className="mt-6">
            <div className="text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">Conversations</div>
            <nav className="space-y-1">
              {conversations.map((c) => (
                <div key={c.id} className={`group flex items-center justify-between rounded-md px-2 py-2 text-sm cursor-pointer ${c.id === currentId ? 'bg-gray-100 dark:bg-white/10' : 'hover:bg-gray-50 dark:hover:bg-white/5'}`} onClick={() => setCurrentId(c.id)}>
                  <span className="truncate pr-2">{c.title || 'New Chat'}</span>
                  <button aria-label="Delete conversation" onClick={(e) => { e.stopPropagation(); deleteConversation(c.id); }} className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-gray-700 dark:text-gray-400 dark:hover:text-white transition">×</button>
                </div>
              ))}
            </nav>
          </div>
          
        </div>
        <div className="p-4 border-t border-gray-200 dark:border-white/10 shrink-0">
          <button 
            onClick={() => window.location.href = '/profile'}
            className="flex items-center space-x-3 w-full text-left hover:bg-gray-50 dark:hover:bg-white/5 rounded-lg p-2 -m-2 transition-colors"
          >
            <div className="h-8 w-8 rounded-full bg-black text-white dark:bg-white dark:text-black flex items-center justify-center text-xs">{(session?.user?.name?.[0] ?? 'U')}</div>
            <div className="flex-1">
              <div className="text-sm font-medium">{session?.user?.name ?? 'You'}</div>
              <div className="text-xs text-gray-500 dark:text-gray-400">Online</div>
            </div>
          </button>
          <button 
            onClick={() => signOut({ callbackUrl: '/login' })}
            className="w-full mt-2 h-8 px-3 rounded-md border border-gray-300 dark:border-white/20 text-xs text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
          >
            Sign Out
          </button>
        </div>
      </aside>
      {/* Chat + Right Panel */}
      <div className="flex-1 min-w-0 flex">
        <div className="flex-1 min-w-0">
          {currentId && loadedMessages[currentId] !== undefined ? (
            <ChatPane key={currentId} id={currentId} initialMessages={initialMessages} onMessagesChange={handleMessagesChange} onToggleRightPanel={toggleRightPanel} rightPanelCollapsed={rightPanelCollapsed} rightPanelWidth={rightPanelWidth} onToggleMobileDrawer={() => setMobileDrawerOpen(!mobileDrawerOpen)} />
          ) : conversations.length === 0 ? (
            <div className="h-full w-full flex flex-col items-center justify-center text-sm text-gray-600 dark:text-gray-400">
              <div className="mb-4">No conversations yet</div>
              <button 
                onClick={startNewChat}
                className="px-4 py-2 rounded-md bg-black text-white dark:bg-white dark:text-black hover:opacity-90 transition-opacity"
              >
                Start your first chat
              </button>
            </div>
          ) : (
            <div className="h-full w-full flex items-center justify-center text-sm text-gray-600 dark:text-gray-400">Loading conversation…</div>
          )}
        </div>
        {!rightPanelCollapsed && (
          <>
            <div
              className="w-1 cursor-col-resize bg-gray-200 hover:bg-gray-300 dark:bg-white/10 dark:hover:bg-white/20"
              onMouseDown={(e) => {
                setIsResizingRight(true);
                setResizeStartX(e.clientX);
                setResizeStartWidth(rightPanelWidth);
              }}
            />
            <div
              className="shrink-0 h-full border-l border-gray-200 dark:border-white/10 bg-white dark:bg-black"
              style={{ width: rightPanelWidth }}
            >
              <RightPanelDashboard chatId={currentId} />
            </div>
          </>
        )}
      </div>
      </>
      )}
    </div>
  );
}
