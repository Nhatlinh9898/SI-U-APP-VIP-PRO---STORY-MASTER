import React, { useState, useEffect, useCallback } from 'react';
import { AppState, StoryBible, StoryStructure, AgentLogEntry, Chapter, Section, Item, ProjectMetadata, ProjectStatus } from './types';
import * as geminiService from './services/geminiService';
import * as libraryService from './services/libraryService';
import AgentLog from './components/AgentLog';
import StoryBibleView from './components/StoryBibleView';
import StructureViewer from './components/StructureViewer';
import WriterEditor from './components/WriterEditor';

const App: React.FC = () => {
  // --- State ---
  const [appState, setAppState] = useState<AppState>(AppState.INPUT);
  const [inputStory, setInputStory] = useState('');
  const [storyBible, setStoryBible] = useState<StoryBible | null>(null);
  const [structure, setStructure] = useState<StoryStructure | null>(null);
  const [logs, setLogs] = useState<AgentLogEntry[]>([]);
  const [activeItem, setActiveItem] = useState<{c: Chapter, s: Section, i: Item} | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeProject, setActiveProject] = useState<ProjectMetadata | null>(null);
  const [isAppendMode, setIsAppendMode] = useState(false);
  const [appendInput, setAppendInput] = useState('');
  const [showProjects, setShowProjects] = useState(false);
  const [projects, setProjects] = useState<ProjectMetadata[]>([]);

  // --- Auto-Load from Library ---
  useEffect(() => {
    // Sync project list
    const list = libraryService.getProjectList();
    setProjects(list);

    // Check for active project
    const current = libraryService.getActiveProject();
    if (current) {
        setActiveProject(current);
        loadProjectData();
    }
  }, []);

  const loadProjectData = () => {
    try {
        const { bible, structure: savedStructure } = libraryService.loadLatestProjectData();
        if (bible) {
            addLog('LIFECYCLE', `Đang tải dự án: ${bible.ten_truyen}`, 'info');
            setStoryBible(bible);
            setInputStory(bible.original_source || '');
            
            if (savedStructure && savedStructure.chuong) {
                // Restore content logic
                const restoredStructure = { ...savedStructure };
                if (Array.isArray(restoredStructure.chuong)) {
                    restoredStructure.chuong.forEach((c) => {
                        if (c && Array.isArray(c.phan)) {
                            c.phan.forEach((s) => {
                                if (s && Array.isArray(s.muc)) {
                                    s.muc.forEach((m) => {
                                        if (m) {
                                            const content = libraryService.loadItemContent(c.so_chuong, s.so_phan, m.so_muc);
                                            if (content) m.noi_dung = content;
                                        }
                                    });
                                }
                            });
                        }
                    });
                }
                setStructure(restoredStructure);
                setAppState(AppState.WRITING);
            } else {
                setAppState(AppState.PLANNING);
            }
        } else {
            setAppState(AppState.INPUT);
        }
    } catch (e) {
        console.error("Error loading project data:", e);
        addLog('LIFECYCLE', `Lỗi khi tải dữ liệu: ${e}`, 'error');
        setAppState(AppState.INPUT);
    }
  };

  // --- Helpers ---
  const addLog = (agent: string, message: string, type: AgentLogEntry['type'] = 'info') => {
    setLogs(prev => [...prev, {
      id: Math.random().toString(36).substr(2, 9),
      timestamp: Date.now(),
      agentName: agent,
      message,
      type
    }]);
  };

  const getPreviousContextSummary = (currentChapterIdx: number, currentSectionIdx: number, currentItemIdx: number): string => {
      if (!structure || !structure.chuong || !structure.chuong[currentChapterIdx]) return "Bắt đầu câu chuyện.";
      
      const currentChapter = structure.chuong[currentChapterIdx];
      
      // Case 1: Previous item in the same section
      if (currentItemIdx > 0 && currentChapter.phan[currentSectionIdx]?.muc) {
          return currentChapter.phan[currentSectionIdx].muc[currentItemIdx - 1]?.tom_tat_muc || "Tiếp tục...";
      }

      // Case 2: Last item of the previous section in the same chapter
      if (currentSectionIdx > 0 && currentChapter.phan) {
          const prevSection = currentChapter.phan[currentSectionIdx - 1];
          if (prevSection && prevSection.muc && prevSection.muc.length > 0) {
              return prevSection.muc[prevSection.muc.length - 1].tom_tat_muc;
          }
      }

      // Case 3: Last item of the last section of the previous chapter
      if (currentChapterIdx > 0 && structure.chuong[currentChapterIdx - 1]) {
          const prevChapter = structure.chuong[currentChapterIdx - 1];
          if (prevChapter.phan && prevChapter.phan.length > 0) {
              const lastSectionOfPrevChapter = prevChapter.phan[prevChapter.phan.length - 1];
              if (lastSectionOfPrevChapter && lastSectionOfPrevChapter.muc && lastSectionOfPrevChapter.muc.length > 0) {
                  return lastSectionOfPrevChapter.muc[lastSectionOfPrevChapter.muc.length - 1].tom_tat_muc;
              }
          }
      }

      return "Bắt đầu câu chuyện.";
  };

  // --- Actions ---

  const handleNewProject = () => {
      if(window.confirm("Bạn có chắc muốn tạo truyện mới? Mọi dữ liệu chưa lưu sẽ bị xóa khỏi bộ nhớ tạm.")) {
          setInputStory('');
          setStoryBible(null);
          setStructure(null);
          setAppState(AppState.INPUT);
          setLogs([]);
          setActiveItem(null);
          setActiveProject(null);
          // Don't clear storage, just state
      }
  };

  const handleLoadProject = (id: string) => {
      const proj = libraryService.loadProject(id);
      if(proj) {
          setActiveProject(proj);
          loadProjectData();
          setShowProjects(false);
          addLog('LIFECYCLE', `Đã chuyển sang dự án: ${proj.name}`, 'success');
      }
  };

  const handleFinishProject = () => {
      if(activeProject && window.confirm("Xác nhận HOÀN THÀNH truyện này? Dữ liệu sẽ được khóa.")) {
          libraryService.finishProject(activeProject.id);
          setActiveProject({...activeProject, status: 'COMPLETED'});
          addLog('LIFECYCLE', 'Đã đánh dấu truyện là HOÀN THÀNH. Chế độ Read-Only được kích hoạt.', 'success');
      }
  }

  const handleAnalyze = async () => {
    if (!inputStory.trim()) return;
    setIsProcessing(true);
    setAppState(AppState.ANALYZING);
    addLog('SYSTEM', 'Bắt đầu quy trình phân tích...', 'info');

    try {
      // LIFECYCLE: Create new project if none active
      if (!activeProject) {
           const newProj = libraryService.createProject('Truyện Mới (Đang xử lý...)', inputStory);
           setActiveProject(newProj);
           setProjects(libraryService.getProjectList());
           addLog('LIFECYCLE', `Đã khởi tạo Project ID: ${newProj.id}`, 'info');
      }

      addLog('SOURCE_GUARDIAN', 'Đã tiếp nhận SOURCE_ORIGINAL.', 'info');
      addLog('ANALYZER', 'Đang phân tích...', 'working');
      
      const bible = await geminiService.analyzeStory(inputStory);
      setStoryBible(bible);
      
      libraryService.saveStoryBible(bible);
      addLog('LIBRARY', 'Story Bible đã được lưu.', 'success');
      setAppState(AppState.PLANNING);
    } catch (error) {
      addLog('ANALYZER', `Lỗi: ${error}`, 'error');
      setAppState(AppState.INPUT);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAppendContent = async () => {
      if(!storyBible || !appendInput.trim()) return;
      setIsProcessing(true);
      addLog('LIFECYCLE', 'Đang xử lý nội dung bổ sung (Append Mode)...', 'working');
      
      try {
          const updatedBible = await geminiService.updateStoryBible(storyBible, appendInput);
          setStoryBible(updatedBible);
          
          libraryService.saveStoryBible(updatedBible);
          setAppendInput('');
          setIsAppendMode(false);
          
          addLog('LIFECYCLE', 'Đã cập nhật Story Bible thành công.', 'success');
          addLog('LIBRARY', 'Đã lưu phiên bản Bible mới.', 'success');
      } catch (error) {
          addLog('LIFECYCLE', `Lỗi cập nhật: ${error}`, 'error');
      } finally {
          setIsProcessing(false);
      }
  };

  const handleCreateStructure = async () => {
    if (!storyBible) return;
    setIsProcessing(true);
    addLog('STRUCTURER', 'Đang thiết kế khung xương truyện...', 'working');
    try {
      const struct = await geminiService.generateStructure(storyBible);
      // Extra safety check for structure validity
      if (struct && Array.isArray(struct.chuong)) {
          setStructure(struct);
          libraryService.saveStructure(struct);
          addLog('STRUCTURER', 'Cấu trúc hoàn tất.', 'success');
          setAppState(AppState.WRITING);
      } else {
          throw new Error("Cấu trúc trả về không hợp lệ (Thiếu danh sách chương).");
      }
    } catch (error) {
      addLog('STRUCTURER', `Lỗi: ${error}`, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleWriteItem = async () => {
    if (!storyBible || !activeItem || !structure || !structure.chuong) return;
    setIsProcessing(true);
    addLog('WRITER', 'Đang viết mục...', 'working');
    try {
      const cIdx = structure.chuong.findIndex(c => c.so_chuong === activeItem.c.so_chuong);
      if (cIdx === -1 || !structure.chuong[cIdx].phan) throw new Error("Không tìm thấy chương.");
      
      const sIdx = structure.chuong[cIdx].phan.findIndex(p => p.so_phan === activeItem.s.so_phan);
      if (sIdx === -1 || !structure.chuong[cIdx].phan[sIdx].muc) throw new Error("Không tìm thấy phần.");
      
      const iIdx = structure.chuong[cIdx].phan[sIdx].muc.findIndex(m => m.so_muc === activeItem.i.so_muc);
      if (iIdx === -1) throw new Error("Không tìm thấy mục.");

      const prevSummary = getPreviousContextSummary(cIdx, sIdx, iIdx);
      
      const content = await geminiService.writeItemContent(storyBible, activeItem.c, activeItem.s, activeItem.i, prevSummary);
      updateItemContent(content);
      libraryService.saveItemContent(activeItem.c.so_chuong, activeItem.s.so_phan, activeItem.i.so_muc, content, activeItem.i.tom_tat_muc);
      addLog('WRITER', 'Hoàn tất.', 'success');
    } catch (error) {
      addLog('WRITER', `Lỗi: ${error}`, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleContinueWriting = async (currentContent: string) => {
      if(!storyBible || !activeItem) return;
      setIsProcessing(true);
      addLog('WRITER-CONTINUE', 'Đang viết tiếp...', 'working');
      try {
          const newPart = await geminiService.continueWriting(storyBible, activeItem.i.tom_tat_muc, currentContent);
          const fullContent = currentContent + "\n\n" + newPart;
          updateItemContent(fullContent);
          libraryService.saveItemContent(activeItem.c.so_chuong, activeItem.s.so_phan, activeItem.i.so_muc, fullContent, activeItem.i.tom_tat_muc);
          addLog('WRITER-CONTINUE', 'Đã mở rộng.', 'success');
      } catch (error) {
          addLog('WRITER-CONTINUE', `Lỗi: ${error}`, 'error');
      } finally {
          setIsProcessing(false);
      }
  }

  const updateItemContent = (newContent: string) => {
      if(!structure || !activeItem || !structure.chuong) return;
      const newStructure = {...structure};
      
      const cIdx = newStructure.chuong.findIndex(c => c.so_chuong === activeItem.c.so_chuong);
      if(cIdx === -1) return;
      
      const sIdx = newStructure.chuong[cIdx].phan.findIndex(p => p.so_phan === activeItem.s.so_phan);
      if(sIdx === -1) return;

      const iIdx = newStructure.chuong[cIdx].phan[sIdx].muc.findIndex(m => m.so_muc === activeItem.i.so_muc);
      if(iIdx === -1) return;

      const updatedItem = {
          ...newStructure.chuong[cIdx].phan[sIdx].muc[iIdx],
          noi_dung: newContent,
          last_updated: Date.now()
      };
      newStructure.chuong[cIdx].phan[sIdx].muc[iIdx] = updatedItem;
      setStructure(newStructure);
      setActiveItem({c: newStructure.chuong[cIdx], s: newStructure.chuong[cIdx].phan[sIdx], i: updatedItem});
  };

  // --- Render ---

  const isReadOnly = activeProject?.status === 'COMPLETED';

  return (
    <div className="min-h-screen bg-[#0f172a] bg-[url('https://grainy-gradients.vercel.app/noise.svg')] bg-fixed text-slate-100 flex flex-col font-sans">
      
      {/* Header VIP PRO with Lifecycle Controls */}
      <header className="sticky top-0 z-50 glass-panel border-b border-amber-500/20 shadow-2xl shadow-amber-900/10 h-16 flex items-center justify-between px-6">
        <div className="flex items-center gap-4">
            <h1 className="text-xl md:text-2xl font-black font-orbitron tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-600">
                STORY MASTER
            </h1>
            {activeProject && (
                <div className="hidden md:flex flex-col">
                    <span className="text-xs font-bold text-slate-300">{activeProject.name}</span>
                    <span className={`text-[9px] px-1.5 py-0.5 rounded w-fit ${activeProject.status === 'COMPLETED' ? 'bg-green-500/20 text-green-400' : 'bg-amber-500/20 text-amber-400'}`}>
                        {activeProject.status}
                    </span>
                </div>
            )}
        </div>
        
        <div className="flex items-center gap-3">
            <div className="relative">
                <button 
                    onClick={() => setShowProjects(!showProjects)}
                    className="text-xs bg-slate-800 hover:bg-slate-700 border border-slate-600 px-3 py-1.5 rounded flex items-center gap-2"
                >
                    <span>📂 Dự Án</span>
                </button>
                {showProjects && (
                    <div className="absolute top-full right-0 mt-2 w-64 glass-panel rounded-xl border border-slate-600 shadow-xl overflow-hidden z-50">
                        <div className="p-2 border-b border-slate-700 font-bold text-xs text-slate-400">DANH SÁCH TRUYỆN</div>
                        <div className="max-h-60 overflow-y-auto">
                            {projects.map(p => (
                                <div key={p.id} onClick={() => handleLoadProject(p.id)} className="p-3 hover:bg-slate-700 cursor-pointer border-b border-slate-800 last:border-0">
                                    <div className="font-bold text-sm text-slate-200 truncate">{p.name}</div>
                                    <div className="text-[10px] text-slate-500">{new Date(p.lastModified).toLocaleDateString()} • {p.status}</div>
                                </div>
                            ))}
                            {projects.length === 0 && <div className="p-3 text-xs text-slate-500 italic">Trống</div>}
                        </div>
                    </div>
                )}
            </div>

            <button onClick={handleNewProject} className="text-xs bg-blue-600 hover:bg-blue-500 px-3 py-1.5 rounded shadow-lg shadow-blue-900/30">
                + Truyện Mới
            </button>
            
            {activeProject && activeProject.status === 'ACTIVE' && (
                 <button onClick={handleFinishProject} className="text-xs bg-green-700 hover:bg-green-600 px-3 py-1.5 rounded shadow-lg shadow-green-900/30 border border-green-500/50">
                    ✓ Hoàn Thành
                </button>
            )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-4 md:p-6 max-w-[1920px] mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Panel: Logs (3 cols) */}
        <div className="lg:col-span-3 flex flex-col gap-6 h-[calc(100vh-6rem)] sticky top-20">
            <div className="glass-panel p-4 rounded-xl border border-slate-700">
                 {/* Status Steps */}
                 <div className="flex justify-between items-center text-xs font-bold text-slate-500 mb-2">
                    <span>PIPELINE</span>
                    {isProcessing && <span className="animate-pulse text-amber-500">PROCESSING...</span>}
                 </div>
                 <div className="grid grid-cols-4 gap-1">
                    {[AppState.INPUT, AppState.ANALYZING, AppState.PLANNING, AppState.WRITING].map((s, i) => (
                        <div key={s} className={`h-1.5 rounded-full transition-all ${
                            Object.values(AppState).indexOf(appState) >= i ? 'bg-amber-500' : 'bg-slate-700'
                        }`}></div>
                    ))}
                 </div>
                 <div className="mt-2 text-center text-xs font-bold text-amber-400">{appState}</div>
            </div>

            <div className="flex-1 min-h-0 flex flex-col">
                <AgentLog logs={logs} />
            </div>
        </div>

        {/* Workspace (9 cols) */}
        <div className="lg:col-span-9 h-[calc(100vh-6rem)] flex flex-col gap-6">
            
            {/* INPUT VIEW */}
            {appState === AppState.INPUT && (
                <div className="glass-panel p-8 rounded-2xl flex-1 flex flex-col items-center justify-center text-center animate-fade-in">
                    <div className="max-w-2xl w-full space-y-6">
                        <h2 className="text-3xl font-bold text-white mb-2">Khởi Tạo Vũ Trụ Mới</h2>
                        <textarea 
                            className="w-full h-64 bg-slate-900/50 border border-slate-600 rounded-xl p-4 text-slate-200 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all resize-none custom-scrollbar"
                            placeholder="Nhập ý tưởng cốt truyện của bạn..."
                            value={inputStory}
                            onChange={(e) => setInputStory(e.target.value)}
                        />
                        <button 
                            onClick={handleAnalyze}
                            disabled={isProcessing || !inputStory}
                            className="w-full py-4 bg-gradient-to-r from-amber-600 to-orange-700 hover:from-amber-500 hover:to-orange-600 rounded-xl font-bold text-lg uppercase tracking-widest shadow-lg shadow-orange-900/40"
                        >
                            {isProcessing ? 'Đang Khởi Động Agent...' : 'Kích Hoạt Phân Tích'}
                        </button>
                    </div>
                </div>
            )}

            {/* BIBLE / PLANNING VIEW */}
            {(appState === AppState.ANALYZING || appState === AppState.PLANNING) && storyBible && (
                <div className="flex flex-col h-full animate-fade-in gap-6 overflow-hidden">
                    <div className="flex justify-between items-center shrink-0">
                         <h2 className="text-xl font-bold text-slate-300">Story Bible</h2>
                         {!isReadOnly && (
                             <button 
                                onClick={() => setIsAppendMode(!isAppendMode)}
                                className="text-xs bg-slate-700 hover:bg-slate-600 px-3 py-1.5 rounded border border-slate-500 flex items-center gap-2"
                             >
                                <span>+ Bổ Sung Cốt Truyện</span>
                             </button>
                         )}
                    </div>
                    
                    {/* Append Input Area */}
                    {isAppendMode && (
                        <div className="glass-panel p-4 rounded-xl border border-amber-500/30 animate-fade-in shrink-0">
                            <textarea 
                                className="w-full h-24 bg-slate-900/50 border border-slate-600 rounded p-2 text-sm text-slate-200 mb-2"
                                placeholder="Nhập thêm chi tiết mới (nhân vật, sự kiện...) để cập nhật Bible..."
                                value={appendInput}
                                onChange={(e) => setAppendInput(e.target.value)}
                            />
                            <div className="flex justify-end gap-2">
                                <button onClick={() => setIsAppendMode(false)} className="px-3 py-1 text-xs text-slate-400 hover:text-white">Hủy</button>
                                <button 
                                    onClick={handleAppendContent} 
                                    disabled={isProcessing} 
                                    className="px-4 py-1 bg-amber-600 hover:bg-amber-500 rounded text-xs font-bold"
                                >
                                    {isProcessing ? 'Đang Cập Nhật...' : 'Cập Nhật Bible'}
                                </button>
                            </div>
                        </div>
                    )}

                    <div className="flex-1 overflow-y-auto custom-scrollbar rounded-2xl">
                         <StoryBibleView data={storyBible} />
                    </div>
                    
                    {appState === AppState.PLANNING && !isReadOnly && (
                         <div className="shrink-0 flex justify-end">
                            <button 
                                onClick={handleCreateStructure}
                                disabled={isProcessing}
                                className="px-8 py-4 bg-gradient-to-r from-purple-600 to-indigo-700 hover:from-purple-500 hover:to-indigo-600 rounded-xl font-bold text-white uppercase tracking-wider shadow-lg shadow-indigo-900/50 flex items-center gap-3 transition-all"
                            >
                                {isProcessing ? 'Đang Xây Dựng...' : 'Thiết Lập Cấu Trúc'}
                                <span className="text-xl">➔</span>
                            </button>
                         </div>
                    )}
                </div>
            )}

            {/* WRITING VIEW */}
            {appState === AppState.WRITING && structure && (
                 <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full animate-fade-in overflow-hidden">
                    <div className="lg:col-span-4 h-full min-h-0">
                        <StructureViewer structure={structure} onSelectItem={(c, s, i) => setActiveItem({c, s, i})} />
                    </div>
                    <div className="lg:col-span-8 h-full min-h-0">
                        {activeItem ? (
                            <div className="relative h-full">
                                {isReadOnly && <div className="absolute top-2 right-2 z-10 bg-red-500/20 text-red-400 border border-red-500 px-2 py-0.5 rounded text-[10px] font-bold uppercase pointer-events-none">Read Only</div>}
                                <WriterEditor 
                                    chapter={activeItem.c}
                                    section={activeItem.s}
                                    item={activeItem.i}
                                    onGenerate={isReadOnly ? () => {} : handleWriteItem}
                                    onContinue={isReadOnly ? () => {} : handleContinueWriting}
                                    onSave={isReadOnly ? () => {} : updateItemContent}
                                    isGenerating={isProcessing}
                                />
                            </div>
                        ) : (
                            <div className="h-full glass-panel rounded-2xl flex items-center justify-center text-slate-500 flex-col gap-4">
                                <span className="text-6xl opacity-20">✍️</span>
                                <p>Chọn một MỤC để xem nội dung.</p>
                            </div>
                        )}
                    </div>
                 </div>
            )}
        </div>
      </main>
      
      <div className="fixed inset-0 pointer-events-none bg-gradient-to-t from-slate-900 via-transparent to-transparent z-0 opacity-80"></div>
    </div>
  );
};

export default App;