import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Terminal as TerminalIcon, CornerDownLeft } from 'lucide-react';
import { TERMINAL_CONFIG } from '../data/home.js';

export default function TerminalBlock() {
  const [commandInput, setCommandInput] = useState('');
  const [history, setHistory] = useState(TERMINAL_CONFIG.initialHistory || []);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [pastCommands, setPastCommands] = useState([]);

  const terminalBodyRef = useRef(null);
  const inputRef = useRef(null);

  // Auto-scroll to latest output when history changes
  useEffect(() => {
    if (terminalBodyRef.current) {
      terminalBodyRef.current.scrollTop = terminalBodyRef.current.scrollHeight;
    }
  }, [history]);

  const handleCommand = (cmdText) => {
    const raw = cmdText !== undefined ? cmdText : commandInput;
    const trimmed = raw.trim();
    if (!trimmed) return;

    const normalized = trimmed.toLowerCase();

    // Store in command recall history
    setPastCommands(prev => [trimmed, ...prev]);
    setHistoryIndex(-1);

    // Clear command handled specially
    if (normalized === 'clear') {
      setHistory([]);
      setCommandInput('');
      return;
    }

    const newEntries = [...history, { type: 'input', text: trimmed }];

    if (TERMINAL_CONFIG.commandResponses[normalized]) {
      newEntries.push({
        type: 'output',
        text: TERMINAL_CONFIG.commandResponses[normalized]
      });
    } else {
      newEntries.push({
        type: 'output',
        text: `command not found: ${trimmed}\n\nType "help" to see available commands.`
      });
    }

    setHistory(newEntries);
    setCommandInput('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    handleCommand(commandInput);
  };

  // Keyboard navigation for command recall (ArrowUp / ArrowDown)
  const handleKeyDown = (e) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (pastCommands.length === 0) return;
      const nextIndex = Math.min(historyIndex + 1, pastCommands.length - 1);
      setHistoryIndex(nextIndex);
      setCommandInput(pastCommands[nextIndex]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex > 0) {
        const nextIndex = historyIndex - 1;
        setHistoryIndex(nextIndex);
        setCommandInput(pastCommands[nextIndex]);
      } else if (historyIndex === 0) {
        setHistoryIndex(-1);
        setCommandInput('');
      }
    }
  };

  const focusInput = (event) => {
    if (!event.target.closest('button, input, label') && !window.getSelection()?.toString()) {
      inputRef.current?.focus();
    }
  };

  return (
    <section id="terminal" className="section-space" aria-labelledby="home-terminal-title">
      <div className="page-container">
        {/* Section Header */}
        <div className="home-section-heading">
          <div>
            <h2 id="home-terminal-title" className="home-section-title">
              Explore the club from the terminal
            </h2>
            <p className="text-sm sm:text-base text-bbs-muted max-w-xl leading-relaxed">
              {TERMINAL_CONFIG.description}
            </p>
          </div>

          {/* Quick Command Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            {TERMINAL_CONFIG.quickCommands.map((cmd) => (
              <button
                key={cmd}
                type="button"
                onClick={() => handleCommand(cmd)}
                className="min-h-9 font-mono text-xs px-2.5 py-1 rounded bg-bbs-surface border border-bbs-border text-bbs-accent hover:text-bbs-text hover:border-bbs-accent cursor-pointer"
              >
                ${cmd}
              </button>
            ))}
          </div>
        </div>

        {/* Polished Terminal Window */}
        <div 
          onClick={focusInput}
          className="terminal-window min-w-0 border border-bbs-border cursor-text"
        >
          {/* Terminal Titlebar */}
          <div className="terminal-bar px-4 py-3 border-b border-bbs-border/80 flex items-center justify-between select-none">
            {/* Left: Window Controls */}
            <div className="flex min-w-0 items-center gap-2">
              <TerminalIcon size={16} className="shrink-0 text-bbs-accent" aria-hidden="true" />
              <span className="font-mono text-xs text-slate-200">
                {TERMINAL_CONFIG.headerTitle}
              </span>
            </div>

            {/* Right: Online Status */}
            <div className="hidden sm:flex shrink-0 items-center gap-2">
              <span className="text-xs font-medium text-bbs-accent">
                {TERMINAL_CONFIG.statusText}
              </span>
            </div>
          </div>

          {/* Terminal Body & Stream */}
          <div 
            ref={terminalBodyRef}
            className="p-4 sm:p-6 font-mono text-xs sm:text-sm text-slate-200 min-h-[240px] max-h-[360px] overflow-y-auto flex flex-col gap-3"
            data-lenis-prevent
          >
            <div role="log" aria-label="Terminal output" className="min-w-0 space-y-3 [overflow-wrap:anywhere]">
            {history.map((item, idx) => (
              <div key={idx} className="leading-relaxed">
                {item.type === 'input' ? (
                  <div className="flex items-center gap-2 text-slate-100 font-semibold">
                    <span className="text-bbs-accent font-semibold">$</span>
                    <span>{item.text}</span>
                  </div>
                ) : (
                  <div className="text-slate-300/90 whitespace-pre-wrap pl-4 border-l-2 border-bbs-border/50 py-1 my-1">
                    {item.text}
                  </div>
                )}
              </div>
            ))}
            </div>

            {/* Active Command Input Line */}
            <form onSubmit={handleSubmit} className="flex items-center gap-2 mt-2 pt-2">
              <label htmlFor="terminal-command-input" className="text-bbs-accent font-semibold select-none">
                <span aria-hidden="true">$</span><span className="sr-only">Terminal command</span>
              </label>
              <input
                ref={inputRef}
                id="terminal-command-input"
                type="text"
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="type a command (e.g. 'help', 'learn', 'team')..."
                className="min-w-0 flex-1 bg-transparent border-none text-slate-100 font-mono text-xs sm:text-sm placeholder:text-slate-400 p-1"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck="false"
              />
              <button
                type="submit"
                aria-label="Execute command"
                className="text-slate-300 hover:text-bbs-accent shrink-0 p-2 cursor-pointer"
              >
                <CornerDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>

        {/* Discovery Footer under Terminal */}
        <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-bbs-muted px-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span>Not sure where to start?</span>
            <span>Type</span>
            <button
              type="button"
              onClick={() => handleCommand('help')}
              className="min-h-6 font-mono text-bbs-accent font-semibold underline underline-offset-2 hover:text-bbs-text transition-colors cursor-pointer"
            >
              help
            </button>
            <span>or use the buttons above.</span>
          </div>

          <Link
            to="/about"
            className="inline-flex min-h-6 items-center gap-1 font-semibold text-bbs-accent hover:text-bbs-text transition-colors group"
          >
            <span>Explore the club</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
