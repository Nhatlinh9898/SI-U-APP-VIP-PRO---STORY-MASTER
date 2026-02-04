import React, { useRef, useEffect } from 'react';
import { AgentLogEntry } from '../types';

interface AgentLogProps {
  logs: AgentLogEntry[];
}

const AgentLog: React.FC<AgentLogProps> = ({ logs }) => {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  return (
    <div className="glass-panel rounded-xl p-4 h-64 overflow-y-auto flex flex-col gap-2 font-mono text-xs sm:text-sm">
      <div className="sticky top-0 bg-slate-900/80 backdrop-blur-sm py-2 border-b border-slate-700 mb-2 font-bold text-amber-400 uppercase tracking-widest flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
        Hệ Thống Giám Sát Agent
      </div>
      {logs.length === 0 && <div className="text-slate-500 italic">Hệ thống đang chờ lệnh...</div>}
      {logs.map((log) => (
        <div key={log.id} className={`flex gap-3 animate-fade-in ${log.type === 'error' ? 'text-red-400' : 'text-slate-300'}`}>
          <span className="text-slate-500 shrink-0">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
          <span className={`font-bold uppercase shrink-0 w-24 ${
            log.agentName === 'ANALYZER' ? 'text-blue-400' :
            log.agentName === 'STRUCTURER' ? 'text-purple-400' :
            log.agentName === 'WRITER' ? 'text-green-400' : 'text-orange-400'
          }`}>{log.agentName}:</span>
          <span className="break-words">{log.message}</span>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
};

export default AgentLog;