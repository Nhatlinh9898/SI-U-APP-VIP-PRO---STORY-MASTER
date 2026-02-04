import React, { useState } from 'react';
import { StoryStructure, Chapter, Section, Item } from '../types';

interface Props {
  structure: StoryStructure;
  onSelectItem: (chapter: Chapter, section: Section, item: Item) => void;
}

const StructureViewer: React.FC<Props> = ({ structure, onSelectItem }) => {
  const [expandedChapters, setExpandedChapters] = useState<number[]>([]);
  const [expandedSections, setExpandedSections] = useState<string[]>([]);

  const toggleChapter = (num: number) => {
    setExpandedChapters(prev => 
      prev.includes(num) ? prev.filter(n => n !== num) : [...prev, num]
    );
  };

  const toggleSection = (id: string) => {
    setExpandedSections(prev => 
      prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]
    );
  };

  return (
    <div className="glass-panel p-4 rounded-2xl h-full overflow-y-auto custom-scrollbar">
      <h3 className="text-xl font-bold font-orbitron mb-6 text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500 uppercase tracking-widest text-center">
        Khung Sườn Truyện
      </h3>
      
      <div className="space-y-4">
        {(structure.chuong || []).map((chapter) => (
          <div key={chapter.so_chuong} className="border border-slate-700 rounded-xl overflow-hidden bg-slate-800/30">
            <button 
              onClick={() => toggleChapter(chapter.so_chuong)}
              className="w-full text-left p-3 flex items-center justify-between bg-slate-800/50 hover:bg-slate-700/50 transition-colors"
            >
              <div className="flex flex-col">
                <span className="text-xs text-slate-400 uppercase tracking-wider">Chương {chapter.so_chuong}</span>
                <span className="font-bold text-slate-200">{chapter.ten_chuong}</span>
              </div>
              <span className="text-slate-500 text-xl">{expandedChapters.includes(chapter.so_chuong) ? '−' : '+'}</span>
            </button>
            
            {expandedChapters.includes(chapter.so_chuong) && (
              <div className="p-3 bg-slate-900/40 space-y-3">
                <p className="text-xs text-slate-400 italic mb-2 border-l-2 border-slate-600 pl-2">{chapter.tom_tat_chuong}</p>
                {(chapter.phan || []).map((section) => {
                    const sectionId = `c${chapter.so_chuong}-s${section.so_phan}`;
                    return (
                        <div key={section.so_phan} className="ml-2 pl-3 border-l border-slate-700">
                             <button 
                                onClick={() => toggleSection(sectionId)}
                                className="w-full text-left py-1 flex items-center gap-2 hover:text-amber-400 transition-colors"
                             >
                                <span className={`w-2 h-2 rounded-sm ${expandedSections.includes(sectionId) ? 'bg-amber-500' : 'bg-slate-600'}`}></span>
                                <span className="font-semibold text-sm text-slate-300">Phần {section.so_phan}</span>
                             </button>
                             
                             {expandedSections.includes(sectionId) && (
                                <div className="mt-2 ml-2 space-y-2">
                                     <p className="text-[10px] text-slate-500 mb-2">{section.tom_tat_phan}</p>
                                    {(section.muc || []).map((item) => (
                                        <div 
                                            key={item.so_muc}
                                            onClick={() => onSelectItem(chapter, section, item)}
                                            className="group flex flex-col p-2 rounded cursor-pointer hover:bg-amber-500/10 border border-transparent hover:border-amber-500/30 transition-all"
                                        >
                                            <div className="flex items-center gap-2">
                                                <div className={`w-1.5 h-1.5 rounded-full ${item.noi_dung ? 'bg-green-500 shadow-[0_0_5px_rgba(34,197,94,0.6)]' : 'bg-slate-600'}`}></div>
                                                <span className="text-sm font-medium text-slate-300 group-hover:text-amber-400">Mục {item.so_muc}</span>
                                            </div>
                                            <span className="text-xs text-slate-500 line-clamp-2 mt-1 pl-3.5 group-hover:text-slate-300">{item.tom_tat_muc}</span>
                                        </div>
                                    ))}
                                </div>
                             )}
                        </div>
                    );
                })}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default StructureViewer;