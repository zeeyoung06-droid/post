import React, { useState, useEffect } from "react";
import { Whiteboard } from "./components/Whiteboard";
import { nanoid } from "nanoid";
import { Users, Presentation, ArrowRight } from "lucide-react";

export default function App() {
  const [roomId, setRoomId] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("room");
    if (id) {
      setRoomId(id);
    }
  }, []);

  const createWorkshop = () => {
    const newRoomId = nanoid(10);
    window.history.pushState({}, "", `?room=${newRoomId}`);
    setRoomId(newRoomId);
  };

  if (!roomId) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl shadow-xl p-8 border border-slate-200">
          <div className="flex items-center justify-center w-16 h-16 bg-indigo-600 rounded-2xl mb-6 mx-auto">
            <Presentation className="w-8 h-8 text-white" />
          </div>
          
          <h1 className="text-3xl font-extrabold text-slate-900 text-center mb-2 tracking-tight">
            Workshop Board
          </h1>
          <p className="text-slate-500 text-center mb-8 leading-relaxed">
            기업 교육 및 팀 워크숍을 위한 실시간 협업 화이트보드입니다. 
            창의적인 아이디어를 자유롭게 발산해보세요.
          </p>

          <div className="space-y-4">
            <button
              onClick={createWorkshop}
              className="w-full flex items-center justify-center gap-2 py-4 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-indigo-100"
            >
              새 워크숍 시작하기
              <ArrowRight className="w-5 h-5" />
            </button>
            
            <div className="flex flex-col gap-2 p-4 bg-slate-50 rounded-xl border border-slate-100">
              <div className="flex items-center gap-2 mb-2">
                <Users className="w-4 h-4 text-slate-400" />
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">주요 기능</span>
              </div>
              <ul className="text-sm text-slate-600 space-y-1.5 ml-1">
                <li>• 실시간 동시 접속 및 협업</li>
                <li>• 자유 드로잉 및 다양한 도형 생성</li>
                <li>• 스티커 메모(포스트잇) 및 텍스트</li>
                <li>• 작업물 이미지 내보내기 정밀 지원</li>
              </ul>
            </div>
          </div>

          <footer className="mt-8 text-center">
            <p className="text-[10px] text-slate-400 uppercase tracking-widest font-bold">
              Powered by Gemini AI Studio
            </p>
          </footer>
        </div>
      </div>
    );
  }

  return <Whiteboard roomId={roomId} />;
}
