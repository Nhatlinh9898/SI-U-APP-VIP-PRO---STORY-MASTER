import React, { useState, useEffect } from 'react';
import { Item, Chapter, Section } from '../types';

interface Props {
  chapter: Chapter;
  section: Section;
  item: Item;
  onGenerate: () => void;
  onContinue: (currentContent: string) => void;
  onSave: (content: string) => void;
  isGenerating: boolean;
}

const WriterEditor: React.FC<Props> = ({ chapter, section, item, onGenerate, onContinue, onSave, isGenerating }) => {
  const [content, setContent] = useState(item.noi_dung || '');
  const [isPlaying, setIsPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    setContent(item.noi_dung || '');
  }, [item]);

  useEffect(() => {
    const updateVoices = () => {
      const allVoices = window.speechSynthesis.getVoices();
      // Filter for Vietnamese if possible, else all
      const viVoices = allVoices.filter(v => v.lang.includes('vi'));
      setVoices(viVoices.length > 0 ? viVoices : allVoices);
      if (viVoices.length > 0 && !voice) setVoice(viVoices[0]);
    };

    window.speechSynthesis.onvoiceschanged = updateVoices;
    updateVoices();
    
    return () => {
        window.speechSynthesis.cancel();
    }
  }, []);

  const handleSpeak = () => {
    if (isPlaying) {
      window.speechSynthesis.cancel();
      setIsPlaying(false);
    } else {
      if (!content) return;
      const utterance = new SpeechSynthesisUtterance(content);
      utterance.rate = rate;
      if (voice) utterance.voice = voice;
      utterance.onend = () => setIsPlaying(false);
      window.speechSynthesis.speak(utterance);
      setIsPlaying(true);
    }
  };

  const handleDownload = () => {
    const element = document.createElement("a");
    const file = new Blob([content], {type: 'text/plain'});
    element.href = URL.createObjectURL(file);
    element.download = `Chapter${chapter.so_chuong}_Section${section.so_phan}_Item${item.so_muc}.txt`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  return (
    <div className="flex flex-col h-full glass-panel rounded-2xl overflow-hidden">
      {/* Header Info */}
      <div className="bg-slate-900/60 p-4 border-b border-slate-700 flex justify-between items-center">
        <div>
           <div className="flex items-center gap-2 text-xs text-slate-400 uppercase tracking-widest mb-1">
             <span>Chương {chapter.so_chuong}</span>
             <span className="text-slate-600">/</span>
             <span>Phần {section.so_phan}</span>
             <span className="text-slate-600">/</span>
             <span className="text-amber-400">Mục {item.so_muc}</span>
           </div>
           <h3 className="text-lg font-bold text-slate-200 line-clamp-1">{item.tom_tat_muc}</h3>
        </div>
        
        <div className="flex items-center gap-2">
            {!content ? (
                <button 
                  onClick={onGenerate}
                  disabled={isGenerating}
                  className="bg-gradient-to-r from-green-500 to-emerald-700 hover:from-green-400 hover:to-emerald-600 text-white px-6 py-2 rounded-lg font-bold text-sm uppercase tracking-wide shadow-lg shadow-green-900/50 flex items-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isGenerating ? (
                    <>
                        <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                        Đang Viết...
                    </>
                  ) : (
                    <>
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                      Viết Mục Này
                    </>
                  )}
                </button>
            ) : (
                <div className="flex gap-2">
                    <button 
                         onClick={() => onContinue(content)}
                         disabled={isGenerating}
                         className="bg-slate-700 hover:bg-slate-600 text-slate-200 px-3 py-2 rounded-lg text-sm border border-slate-600"
                         title="Viết tiếp đoạn này"
                    >
                         {isGenerating ? '...' : 'Viết Tiếp'}
                    </button>
                    <button 
                         onClick={handleDownload}
                         className="bg-slate-700 hover:bg-slate-600 text-slate-200 p-2 rounded-lg border border-slate-600"
                         title="Tải xuống .txt"
                    >
                         <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                    </button>
                </div>
            )}
        </div>
      </div>

      {/* Editor Area */}
      <div className="flex-1 relative bg-[#1e1e1e]">
         <textarea 
            className="w-full h-full p-8 bg-transparent text-slate-300 font-serif text-lg leading-loose resize-none focus:outline-none custom-scrollbar"
            value={content}
            onChange={(e) => {
                setContent(e.target.value);
                onSave(e.target.value);
            }}
            placeholder="Nội dung sẽ xuất hiện ở đây..."
         />
      </div>

      {/* Voice Studio Pro Footer */}
      <div className="bg-slate-900 border-t border-slate-700 p-3 flex flex-wrap gap-4 items-center justify-between">
         <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-amber-500 uppercase tracking-widest">Voice Studio Pro</span>
            <div className="h-4 w-[1px] bg-slate-700"></div>
            <select 
                className="bg-slate-800 text-xs text-slate-300 border border-slate-600 rounded px-2 py-1 focus:outline-none focus:border-amber-500"
                value={voice?.name || ''}
                onChange={(e) => {
                    const selected = voices.find(v => v.name === e.target.value);
                    if (selected) setVoice(selected);
                }}
            >
                {voices.map(v => <option key={v.name} value={v.name}>{v.name.slice(0, 20)}...</option>)}
            </select>
            
            <div className="flex items-center gap-2 ml-2 bg-slate-800 rounded px-2 py-1 border border-slate-600">
                <span className="text-[10px] text-slate-400">Tốc độ</span>
                <input 
                    type="range" 
                    min="0.5" 
                    max="2" 
                    step="0.1" 
                    value={rate} 
                    onChange={(e) => setRate(parseFloat(e.target.value))}
                    className="w-16 h-1 bg-slate-600 rounded-lg appearance-none cursor-pointer"
                />
                <span className="text-[10px] text-slate-300 w-6 text-center">{rate}x</span>
            </div>
         </div>

         <button 
            onClick={handleSpeak}
            disabled={!content}
            className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider transition-all ${isPlaying ? 'bg-red-500/20 text-red-400 border border-red-500/50 hover:bg-red-500/30' : 'bg-blue-500/20 text-blue-400 border border-blue-500/50 hover:bg-blue-500/30'}`}
         >
            {isPlaying ? (
                <>
                 <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 10a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" /></svg>
                 Dừng Đọc
                </>
            ) : (
                <>
                 <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" /></svg>
                 Đọc Nội Dung
                </>
            )}
         </button>
      </div>
    </div>
  );
};

export default WriterEditor;