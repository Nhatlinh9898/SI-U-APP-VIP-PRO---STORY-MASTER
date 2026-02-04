import React from 'react';
import { StoryBible } from '../types';

interface Props {
  data: StoryBible;
}

const StoryBibleView: React.FC<Props> = ({ data }) => {
  return (
    <div className="space-y-6 animate-fade-in text-slate-100">
      <div className="glass-panel p-6 rounded-2xl border-l-4 border-amber-500">
        <h2 className="text-3xl font-bold font-orbitron text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-orange-600 mb-2">
          {data.ten_truyen}
        </h2>
        <div className="flex flex-wrap gap-2 mb-4">
          {(data.the_loai || []).map((t, i) => (
            <span key={i} className="px-3 py-1 bg-slate-800 rounded-full text-xs text-amber-300 border border-amber-500/30 uppercase tracking-wider">
              {t}
            </span>
          ))}
        </div>
        <p className="text-slate-300 leading-relaxed italic">{data.cot_truyen_tong_quat}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="glass-panel p-6 rounded-2xl">
          <h3 className="text-xl font-bold mb-4 text-blue-400 uppercase tracking-widest flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            Bối Cảnh & Thế Giới
          </h3>
          <p className="text-slate-300 text-sm leading-relaxed">{data.boi_canh}</p>
          
          <h3 className="text-xl font-bold mt-6 mb-4 text-purple-400 uppercase tracking-widest flex items-center gap-2">
             <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" /></svg>
            Chủ Đề Chính
          </h3>
          <ul className="list-disc list-inside text-slate-300 text-sm space-y-1">
            {(data.chu_de || []).map((theme, idx) => <li key={idx}>{theme}</li>)}
          </ul>
        </div>

        <div className="glass-panel p-6 rounded-2xl">
          <h3 className="text-xl font-bold mb-4 text-green-400 uppercase tracking-widest flex items-center gap-2">
             <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
            Nhân Vật
          </h3>
          <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
            {(data.nhan_vat || []).map((char, i) => (
              <div key={i} className="bg-slate-800/50 p-3 rounded-lg border border-slate-700">
                <div className="flex justify-between items-start mb-1">
                    <span className="font-bold text-amber-400">{char.ten}</span>
                    <span className="text-xs px-2 py-0.5 bg-slate-700 rounded text-slate-300">{char.vai_tro}</span>
                </div>
                <p className="text-xs text-slate-400 italic mb-2">{char.mo_ta}</p>
                {char.tinh_cach && <p className="text-xs text-slate-500"><span className="text-slate-400 font-semibold">Tính cách:</span> {char.tinh_cach}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default StoryBibleView;