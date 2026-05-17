import React, { useEffect, useRef, useState } from 'react';
import * as fabric from 'fabric';
import { nanoid } from 'nanoid';
import { useSocket } from '../hooks/useSocket';
import { 
  Square, 
  Circle as CircleIcon, 
  Type, 
  Pencil, 
  Eraser, 
  MousePointer2, 
  Trash2,
  Download,
  StickyNote,
  ChevronLeft,
  ChevronRight,
  User,
  PanelRightClose
} from 'lucide-react';
import { cn } from '../lib/utils';

type Tool = 'select' | 'pencil' | 'eraser' | 'rect' | 'circle' | 'text' | 'sticky';

export const Whiteboard: React.FC<{ roomId: string }> = ({ roomId }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fabricCanvasRef = useRef<fabric.Canvas | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeTool, setActiveTool] = useState<Tool>('pencil');
  const [color, setColor] = useState('#0f172a');
  const [brushSize] = useState(2);
  const { socket, isConnected } = useSocket(roomId);
  const isRemoteAction = useRef(false);
  const [showParticipants, setShowParticipants] = useState(true);

  // Initialize Canvas
  useEffect(() => {
    if (!canvasRef.current) return;

    const canvas = new fabric.Canvas(canvasRef.current, {
      width: containerRef.current?.clientWidth || 800,
      height: containerRef.current?.clientHeight || 600,
      backgroundColor: 'transparent',
    });

    fabricCanvasRef.current = canvas;

    const handleResize = () => {
      if (containerRef.current && fabricCanvasRef.current) {
        fabricCanvasRef.current.setDimensions({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight,
        });
      }
    };
    window.addEventListener('resize', handleResize);

    setupTool(activeTool, canvas);

    const handleObjectAdded = (e: any) => {
      if (isRemoteAction.current) return;
      const obj = e.target;
      if (!obj.id) obj.set({ id: nanoid() });
      const json = obj.toObject(['id']);
      socket?.emit('object-added', { roomId, object: json });
    };

    const handleObjectModified = (e: any) => {
      if (isRemoteAction.current) return;
      const objects = e.transform ? [e.transform.target] : (e.target ? [e.target] : []);
      const modifiedStates = objects.map((obj: any) => obj.toObject(['id']));
      socket?.emit('object-modified', { roomId, objects: modifiedStates });
    };

    const handleObjectRemoved = (e: any) => {
      if (isRemoteAction.current) return;
      const obj = e.target;
      socket?.emit('object-removed', { roomId, id: obj.id });
    };

    canvas.on('object:added', handleObjectAdded);
    canvas.on('object:modified', handleObjectModified);
    canvas.on('object:removed', handleObjectRemoved);

    socket?.on('init-state', async (state: any[]) => {
      isRemoteAction.current = true;
      canvas.clear();
      const enlivened = await fabric.util.enlivenObjects(state);
      enlivened.forEach(obj => {
        if (obj instanceof fabric.FabricObject) {
          canvas.add(obj);
        }
      });
      canvas.renderAll();
      isRemoteAction.current = false;
    });

    socket?.on('remote-object-added', async (objData: any) => {
      isRemoteAction.current = true;
      const enlivened = await fabric.util.enlivenObjects([objData]);
      enlivened.forEach(obj => {
        if (obj instanceof fabric.FabricObject) {
          canvas.add(obj);
        }
      });
      canvas.renderAll();
      isRemoteAction.current = false;
    });

    socket?.on('remote-object-modified', (objectsData: any[]) => {
      isRemoteAction.current = true;
      objectsData.forEach((objData: any) => {
        const canvasObj = canvas.getObjects().find((o: any) => o.id === objData.id);
        if (canvasObj) {
          canvasObj.set(objData);
          canvasObj.setCoords();
        }
      });
      canvas.renderAll();
      isRemoteAction.current = false;
    });

    socket?.on('remote-object-removed', (id: string) => {
      isRemoteAction.current = true;
      const canvasObj = canvas.getObjects().find((o: any) => o.id === id);
      if (canvasObj) {
        canvas.remove(canvasObj);
      }
      canvas.renderAll();
      isRemoteAction.current = false;
    });

    socket?.on('remote-clear', () => {
      isRemoteAction.current = true;
      canvas.clear();
      canvas.renderAll();
      isRemoteAction.current = false;
    });

    return () => {
      window.removeEventListener('resize', handleResize);
      canvas.dispose();
    };
  }, [socket, roomId]);

  const setupTool = (tool: Tool, canvas: fabric.Canvas) => {
    canvas.isDrawingMode = false;
    canvas.selection = tool === 'select';
    canvas.off('mouse:down');
    canvas.discardActiveObject();
    canvas.requestRenderAll();

    switch (tool) {
      case 'pencil':
        canvas.isDrawingMode = true;
        canvas.freeDrawingBrush = new fabric.PencilBrush(canvas);
        canvas.freeDrawingBrush.width = brushSize;
        canvas.freeDrawingBrush.color = color;
        break;
      case 'eraser':
        canvas.isDrawingMode = true;
        canvas.freeDrawingBrush = new fabric.PencilBrush(canvas);
        canvas.freeDrawingBrush.width = brushSize * 15;
        canvas.freeDrawingBrush.color = '#ffffff';
        break;
      case 'rect':
        canvas.on('mouse:down', (options) => {
          if (options.target) return;
          const pointer = canvas.getScenePoint(options.e as MouseEvent);
          const rect = new fabric.Rect({
            left: pointer.x,
            top: pointer.y,
            width: 100,
            height: 100,
            fill: color,
            rx: 8,
            ry: 8,
            id: nanoid(),
          } as any);
          canvas.add(rect);
          canvas.setActiveObject(rect);
          setActiveTool('select');
        });
        break;
      case 'circle':
        canvas.on('mouse:down', (options) => {
          if (options.target) return;
          const pointer = canvas.getScenePoint(options.e as MouseEvent);
          const circle = new fabric.Circle({
            left: pointer.x,
            top: pointer.y,
            radius: 50,
            fill: color,
            id: nanoid(),
          } as any);
          canvas.add(circle);
          canvas.setActiveObject(circle);
          setActiveTool('select');
        });
        break;
      case 'text':
        canvas.on('mouse:down', (options) => {
          if (options.target) return;
          const pointer = canvas.getScenePoint(options.e as MouseEvent);
          const text = new fabric.IText('텍스트 입력', {
            left: pointer.x,
            top: pointer.y,
            fontFamily: 'Inter',
            fill: color,
            fontSize: 24,
            id: nanoid(),
          } as any);
          canvas.add(text);
          canvas.setActiveObject(text);
          setActiveTool('select');
        });
        break;
      case 'sticky':
        canvas.on('mouse:down', (options) => {
          if (options.target) return;
          const pointer = canvas.getScenePoint(options.e as MouseEvent);
          const bg = new fabric.Rect({
            width: 180,
            height: 180,
            fill: '#fef08a',
            rx: 4,
            ry: 4,
            shadow: new fabric.Shadow({
              color: 'rgba(0,0,0,0.1)',
              blur: 10,
              offsetX: 4,
              offsetY: 4
            })
          });
          const text = new fabric.IText('아이디어 입력', {
            fontSize: 16,
            left: 20,
            top: 20,
            width: 140,
            fontFamily: 'Inter',
            fill: '#854d0e'
          });
          const group = new fabric.Group([bg, text], {
            left: pointer.x,
            top: pointer.y,
            id: nanoid(),
          } as any);
          canvas.add(group);
          canvas.setActiveObject(group);
          setActiveTool('select');
        });
        break;
    }
  };

  useEffect(() => {
    if (!fabricCanvasRef.current) return;
    setupTool(activeTool, fabricCanvasRef.current);
  }, [activeTool, color, brushSize]);

  const clearCanvas = () => {
    if (!fabricCanvasRef.current) return;
    if (confirm('모든 내용을 지우시겠습니까?')) {
      fabricCanvasRef.current.clear();
      fabricCanvasRef.current.renderAll();
      socket?.emit('clear', roomId);
    }
  };

  const deleteSelected = () => {
    if (!fabricCanvasRef.current) return;
    const activeObjects = fabricCanvasRef.current.getActiveObjects();
    if (activeObjects.length) {
      activeObjects.forEach(obj => {
        fabricCanvasRef.current?.remove(obj);
      });
      fabricCanvasRef.current.discardActiveObject();
      fabricCanvasRef.current.renderAll();
    }
  };

  const exportAsImage = () => {
    if (!fabricCanvasRef.current) return;
    const dataURL = fabricCanvasRef.current.toDataURL({
      format: 'png',
      multiplier: 2,
    });
    const link = document.createElement('a');
    link.href = dataURL;
    link.download = `workshop-board-${new Date().getTime()}.png`;
    link.click();
  };

  return (
    <div className="flex flex-col h-screen w-full overflow-hidden bg-slate-50 font-sans">
      {/* Top Navigation Bar */}
      <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 z-20 shrink-0">
        <div className="flex items-center space-x-4">
          <div className="w-10 h-10 bg-indigo-600 rounded flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-indigo-200">W</div>
          <div className="h-8 w-px bg-slate-200 mx-2"></div>
          <div className="flex flex-col">
            <h1 className="text-slate-900 font-semibold leading-tight text-sm md:text-base">Next Generation Workshop Board</h1>
            <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Room ID: {roomId}</p>
          </div>
        </div>
        
        <div className="flex items-center space-x-6">
          <div className="flex items-center space-x-2 bg-slate-50 px-4 py-2 rounded-full border border-slate-100">
            <div className={cn("w-2 h-2 rounded-full", isConnected ? "bg-green-500 animate-pulse" : "bg-red-500")}></div>
            <span className="text-xs font-mono font-bold text-slate-700 tracking-tight">
              {isConnected ? "LIVE CONNECTION" : "DISCONNECTED"}
            </span>
          </div>
          <div className="hidden sm:flex items-center space-x-3">
            <div className="text-right">
              <p className="text-xs font-bold text-slate-900">사용자</p>
              <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest leading-none">Participant</p>
            </div>
            <div className="w-10 h-10 bg-indigo-50 rounded-full border border-indigo-100 flex items-center justify-center text-indigo-400">
              <User className="w-5 h-5" />
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        {/* Sidebar: Tools */}
        <aside className="w-20 bg-white border-r border-slate-200 flex flex-col items-center py-6 space-y-6 shrink-0 z-10">
          <div className="flex flex-col space-y-3">
            <ToolButton 
              active={activeTool === 'pencil'} 
              onClick={() => setActiveTool('pencil')} 
              icon={<Pencil className="w-6 h-6" />} 
            />
            <ToolButton 
              active={activeTool === 'eraser'} 
              onClick={() => setActiveTool('eraser')} 
              icon={<Eraser className="w-6 h-6" />} 
            />
            <ToolButton 
              active={activeTool === 'select'} 
              onClick={() => setActiveTool('select')} 
              icon={<MousePointer2 className="w-6 h-6" />} 
            />
          </div>
          <div className="w-8 h-px bg-slate-100"></div>
          <div className="flex flex-col space-y-3">
            <ToolButton 
              active={activeTool === 'rect'} 
              onClick={() => setActiveTool('rect')} 
              icon={<Square className="w-6 h-6" />} 
            />
            <ToolButton 
              active={activeTool === 'circle'} 
              onClick={() => setActiveTool('circle')} 
              icon={<CircleIcon className="w-6 h-6" />} 
            />
            <ToolButton 
              active={activeTool === 'text'} 
              onClick={() => setActiveTool('text')} 
              icon={<Type className="w-6 h-6" />} 
            />
            <ToolButton 
              active={activeTool === 'sticky'} 
              onClick={() => setActiveTool('sticky')} 
              icon={<StickyNote className="w-6 h-6" />} 
            />
          </div>
          <div className="w-8 h-px bg-slate-100"></div>
          <div className="flex flex-col space-y-4">
            <div 
              onClick={() => setColor('#0f172a')}
              className={cn("w-6 h-6 rounded-full bg-slate-900 cursor-pointer transition-all", color === '#0f172a' ? "ring-2 ring-offset-2 ring-slate-900" : "opacity-60 hover:opacity-100")}
            />
            <div 
              onClick={() => setColor('#ef4444')}
              className={cn("w-6 h-6 rounded-full bg-red-500 cursor-pointer transition-all", color === '#ef4444' ? "ring-2 ring-offset-2 ring-red-500" : "opacity-60 hover:opacity-100")}
            />
            <div 
              onClick={() => setColor('#3b82f6')}
              className={cn("w-6 h-6 rounded-full bg-blue-500 cursor-pointer transition-all", color === '#3b82f6' ? "ring-2 ring-offset-2 ring-blue-500" : "opacity-60 hover:opacity-100")}
            />
            <div 
              onClick={() => setColor('#f59e0b')}
              className={cn("w-6 h-6 rounded-full bg-amber-500 cursor-pointer transition-all", color === '#f59e0b' ? "ring-2 ring-offset-2 ring-amber-500" : "opacity-60 hover:opacity-100")}
            />
            <input 
              type="color" 
              value={color} 
              onChange={(e) => setColor(e.target.value)} 
              className="w-6 h-6 rounded-full border-none cursor-pointer overflow-hidden p-0 opacity-0 absolute w-0 h-0"
              id="custom-color"
            />
            <label htmlFor="custom-color" className="w-6 h-6 rounded-full bg-conic from-indigo-500 via-purple-500 to-pink-500 cursor-pointer opacity-60 hover:opacity-100" />
          </div>
          <div className="mt-auto space-y-3 pb-4">
             <button 
              onClick={deleteSelected}
              className="w-12 h-12 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl flex items-center justify-center transition-colors"
            >
              <Trash2 className="w-6 h-6" />
            </button>
             <button 
              onClick={clearCanvas}
              className="w-12 h-12 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl flex items-center justify-center transition-colors"
              title="Clear All"
            >
              <Trash2 className="w-6 h-6 fill-current" />
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex-1 flex flex-col p-6 overflow-hidden">
          {/* Canvas Area Container */}
          <div 
            ref={containerRef}
            className="flex-1 bg-white rounded-3xl shadow-sm border border-slate-200 relative overflow-hidden flex flex-col group transition-all duration-300" 
            style={{ 
              backgroundImage: 'radial-gradient(#cbd5e1 1.2px, transparent 1.2px)', 
              backgroundSize: '32px 32px' 
            }}
          >
            <div className="absolute top-8 left-8 pointer-events-none z-10">
              <h2 className="text-3xl font-serif italic text-slate-300 font-light select-none">
                Ice-breaking: 우리 팀의 비전 그리기
              </h2>
            </div>
            
            <canvas ref={canvasRef} className="z-0" />

            {/* Canvas Bottom Controls */}
            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-white border border-slate-200 shadow-2xl rounded-full px-8 py-3 flex items-center space-x-8 z-10">
              <div className="flex items-center space-x-4">
                <button className="text-slate-400 hover:text-slate-900 transition-colors"><ChevronLeft className="w-5 h-5" /></button>
                <span className="text-xs font-bold text-slate-600 uppercase tracking-widest whitespace-nowrap">Page 01 / 01</span>
                <button className="text-slate-400 hover:text-slate-900 transition-colors"><ChevronRight className="w-5 h-5" /></button>
              </div>
              <div className="w-px h-6 bg-slate-200"></div>
              <div className="flex items-center space-x-3">
                <span className="text-[10px] text-slate-400 uppercase font-extrabold tracking-widest">Zoom</span>
                <span className="text-sm font-mono font-bold text-slate-900">100%</span>
              </div>
            </div>
          </div>

          {/* Footer Branding */}
          <footer className="mt-6 flex items-center justify-between px-2">
            <div className="flex space-x-6 items-center">
              <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-[0.25em]">Workshop Canvas v2.4</span>
              <div className="flex items-center space-x-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                <div className={cn("w-1.5 h-1.5 rounded-full", isConnected ? "bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]" : "bg-red-500")}></div>
                <span>{isConnected ? "Cloud Sync Active" : "Offline Mode"}</span>
              </div>
            </div>
            <button 
              onClick={exportAsImage}
              className="bg-slate-900 text-white px-8 py-2.5 rounded-xl text-xs font-extrabold uppercase tracking-widest shadow-xl shadow-slate-900/10 hover:bg-indigo-600 transition-all hover:-translate-y-0.5 active:translate-y-0"
            >
              내보내기 (Export PNG)
            </button>
          </footer>
        </div>

        {/* Right Sidebar: Participants */}
        {showParticipants && (
          <aside className="w-72 bg-white border-l border-slate-200 flex flex-col shrink-0 z-10">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                참여 인원
                <span className="bg-indigo-100 text-indigo-700 text-[10px] px-2 py-0.5 rounded-full font-bold">4 Active</span>
              </h3>
              <button 
                onClick={() => setShowParticipants(false)}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                <PanelRightClose className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-1">
              <ParticipantItem name="홍길동 (강사)" initials="HW" color="bg-indigo-600" textColor="text-white" status="online" />
              <ParticipantItem name="장서윤 (마케팅)" initials="JS" color="bg-pink-100" textColor="text-pink-600" status="online" />
              <ParticipantItem name="이병헌 (기획)" initials="LB" color="bg-slate-100" textColor="text-slate-400" status="offline" />
              <ParticipantItem name="강수지 (인사)" initials="KS" color="bg-amber-100" textColor="text-amber-600" status="online" />
            </div>
            <div className="p-6 bg-slate-50 border-t border-slate-200">
              <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-3">Live Chat</p>
              <div className="bg-white border border-slate-200 rounded-xl p-4 text-xs text-slate-500 italic leading-relaxed shadow-sm">
                질문이나 아이디어를 실시간으로 공유하고 함께 창의적인 해결책을 찾아보세요.
              </div>
            </div>
          </aside>
        )}
      </main>
    </div>
  );
};

const ParticipantItem: React.FC<{ 
  name: string; 
  initials: string; 
  color: string; 
  textColor: string; 
  status: 'online' | 'offline' 
}> = ({ name, initials, color, textColor, status }) => (
  <div className={cn("flex items-center justify-between p-2 rounded-xl transition-colors hover:bg-slate-50", status === 'offline' && "opacity-50")}>
    <div className="flex items-center space-x-3">
      <div className={cn("w-9 h-9 rounded-full flex items-center justify-center text-[11px] font-bold shadow-sm", color, textColor)}>
        {initials}
      </div>
      <span className="text-sm text-slate-700 font-medium">{name}</span>
    </div>
    <div className={cn("w-2 h-2 rounded-full", status === 'online' ? "bg-green-500" : "bg-slate-300")}></div>
  </div>
);

const ToolButton: React.FC<{ active: boolean; onClick: () => void; icon: React.ReactNode }> = ({ active, onClick, icon }) => (
  <button
    onClick={onClick}
    className={cn(
      "w-12 h-12 flex items-center justify-center rounded-xl transition-all duration-200 border",
      active 
        ? "bg-indigo-50 text-indigo-600 border-indigo-200 shadow-sm" 
        : "text-slate-400 border-transparent hover:bg-slate-50 hover:text-slate-600"
    )}
  >
    {icon}
  </button>
);
