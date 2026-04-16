import React, { useState, useEffect, useRef, useCallback } from 'react';

const TRACKS = [
  { id: '0x01', title: 'NEURAL_OVERRIDE.WAV', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3' },
  { id: '0x02', title: 'CYBER_DRIFTER.MP3', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3' },
  { id: '0x03', title: 'VOID_RESONANCE.FLAC', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3' }
];

const GRID_SIZE = 20;
const CELL_SIZE = 20;
const CANVAS_SIZE = 400;

type Point = { x: number; y: number };

export default function App() {
  // --- SYSTEM STATE ---
  const [systemLog, setSystemLog] = useState<string[]>(['SYSTEM BOOT SEQUENCE INITIATED...', 'AWAITING USER INPUT.']);
  
  // --- MUSIC PLAYER STATE ---
  const [currentTrack, setCurrentTrack] = useState(0);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);

  // --- SNAKE GAME STATE ---
  const [snake, setSnake] = useState<Point[]>([{ x: 10, y: 10 }]);
  const [food, setFood] = useState<Point>({ x: 15, y: 15 });
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  
  const dirRef = useRef<Point>({ x: 0, y: -1 });
  const nextDirRef = useRef<Point>({ x: 0, y: -1 });
  const trailRef = useRef<{x: number, y: number, alpha: number}[]>([]);
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>();
  const lastUpdateTimeRef = useRef<number>(0);

  // --- AUDIO CONTROLS ---
  const toggleAudio = () => {
    if (audioRef.current) {
      if (isMusicPlaying) {
        audioRef.current.pause();
        logSystem('AUDIO_STREAM: PAUSED');
      } else {
        audioRef.current.play().catch(e => logSystem(`AUDIO_ERR: ${e.message}`));
        logSystem('AUDIO_STREAM: PLAYING');
      }
      setIsMusicPlaying(!isMusicPlaying);
    }
  };

  const skipTrack = () => {
    const next = (currentTrack + 1) % TRACKS.length;
    setCurrentTrack(next);
    logSystem(`AUDIO_STREAM: SKIPPING TO ${TRACKS[next].id}`);
    if (isMusicPlaying && audioRef.current) {
      setTimeout(() => {
        audioRef.current?.play().catch(e => logSystem(`AUDIO_ERR: ${e.message}`));
      }, 50);
    }
  };

  const logSystem = (msg: string) => {
    setSystemLog(prev => [...prev.slice(-4), `> ${msg}`]);
  };

  // --- GAME LOGIC ---
  const resetGame = () => {
    setSnake([{ x: 10, y: 10 }]);
    setFood({ x: Math.floor(Math.random() * GRID_SIZE), y: Math.floor(Math.random() * GRID_SIZE) });
    dirRef.current = { x: 0, y: -1 };
    nextDirRef.current = { x: 0, y: -1 };
    trailRef.current = [];
    setScore(0);
    setGameOver(false);
    setGameStarted(true);
    logSystem('SIMULATION_RESTARTED');
    
    // Auto-play music if not playing
    if (!isMusicPlaying && audioRef.current) {
      audioRef.current.play().catch(() => {});
      setIsMusicPlaying(true);
      logSystem('AUDIO_STREAM: AUTO-PLAY INITIATED');
    }
  };

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    // Prevent default scrolling for arrow keys
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }

    const currentDir = dirRef.current;
    switch (e.key) {
      case 'ArrowUp':
      case 'w':
        if (currentDir.y === 0) nextDirRef.current = { x: 0, y: -1 };
        break;
      case 'ArrowDown':
      case 's':
        if (currentDir.y === 0) nextDirRef.current = { x: 0, y: 1 };
        break;
      case 'ArrowLeft':
      case 'a':
        if (currentDir.x === 0) nextDirRef.current = { x: -1, y: 0 };
        break;
      case 'ArrowRight':
      case 'd':
        if (currentDir.x === 0) nextDirRef.current = { x: 1, y: 0 };
        break;
    }
  }, []);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown, { passive: false });
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const updateGame = useCallback((time: number) => {
    if (gameOver || !gameStarted) return;

    if (time - lastUpdateTimeRef.current > 60) { // 60ms per frame (faster)
      dirRef.current = nextDirRef.current;
      const dir = dirRef.current;

      trailRef.current.forEach(t => t.alpha -= 0.12);
      trailRef.current = trailRef.current.filter(t => t.alpha > 0);

      setSnake(prevSnake => {
        const head = prevSnake[0];
        const newHead = { x: head.x + dir.x, y: head.y + dir.y };

        // Collision with walls
        if (newHead.x < 0 || newHead.x >= GRID_SIZE || newHead.y < 0 || newHead.y >= GRID_SIZE) {
          setGameOver(true);
          logSystem('CRITICAL_FAILURE: WALL_COLLISION');
          return prevSnake;
        }

        // Collision with self
        if (prevSnake.some(segment => segment.x === newHead.x && segment.y === newHead.y)) {
          setGameOver(true);
          logSystem('CRITICAL_FAILURE: SELF_INTERSECTION');
          return prevSnake;
        }

        const newSnake = [newHead, ...prevSnake];

        // Food consumption
        if (newHead.x === food.x && newHead.y === food.y) {
          setScore(s => {
            const newScore = s + 10;
            if (newScore > bestScore) setBestScore(newScore);
            if (newScore % 50 === 0) logSystem(`MILESTONE_REACHED: ${newScore}`);
            return newScore;
          });
          setFood({
            x: Math.floor(Math.random() * GRID_SIZE),
            y: Math.floor(Math.random() * GRID_SIZE)
          });
        } else {
          const popped = newSnake.pop();
          if (popped) {
            trailRef.current.push({ x: popped.x, y: popped.y, alpha: 0.8 });
          }
        }

        return newSnake;
      });
      lastUpdateTimeRef.current = time;
    }
    requestRef.current = requestAnimationFrame(updateGame);
  }, [food, gameOver, gameStarted, bestScore]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(updateGame);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [updateGame]);

  // --- RENDER GAME ---
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.fillStyle = '#050505';
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // Draw Grid
    ctx.strokeStyle = 'rgba(0, 255, 255, 0.05)';
    for (let i = 0; i <= CANVAS_SIZE; i += CELL_SIZE) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, CANVAS_SIZE);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(CANVAS_SIZE, i);
      ctx.stroke();
    }

    // Draw Food
    ctx.fillStyle = '#FF00FF';
    ctx.shadowBlur = 15;
    ctx.shadowColor = '#FF00FF';
    ctx.fillRect(food.x * CELL_SIZE + 2, food.y * CELL_SIZE + 2, CELL_SIZE - 4, CELL_SIZE - 4);

    // Draw Trail
    trailRef.current.forEach(t => {
      ctx.fillStyle = `rgba(255, 0, 127, ${t.alpha})`;
      ctx.shadowBlur = 15 * t.alpha;
      ctx.shadowColor = '#FF007F';
      ctx.beginPath();
      const offset = (1 - t.alpha) * 5 + 2; 
      const size = Math.max(2, CELL_SIZE - offset * 2);
      ctx.roundRect(t.x * CELL_SIZE + offset, t.y * CELL_SIZE + offset, size, size, 4);
      ctx.fill();
    });

    // Draw Snake
    snake.forEach((segment, index) => {
      if (index === 0) {
        ctx.fillStyle = '#FFFFFF'; // Head
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#FFFFFF';
      } else {
        const bodyOpacity = Math.max(0.4, 1 - (index / snake.length) * 0.6);
        ctx.fillStyle = `rgba(255, 0, 127, ${bodyOpacity})`;
        ctx.shadowBlur = 10 * bodyOpacity;
        ctx.shadowColor = '#FF007F';
      }
      ctx.beginPath();
      ctx.roundRect(segment.x * CELL_SIZE + 2, segment.y * CELL_SIZE + 2, CELL_SIZE - 4, CELL_SIZE - 4, 4);
      ctx.fill();
    });
    ctx.shadowBlur = 0; // Reset

  }, [snake, food]);

  return (
    <div className="min-h-screen bg-[#050505] text-[#00FFFF] font-mono p-4 md:p-8 flex flex-col items-center justify-center relative overflow-hidden selection:bg-[#FF00FF] selection:text-white tear-effect">
      <div className="static-noise"></div>
      <div className="scanlines"></div>
      
      {/* Header */}
      <header className="w-full max-w-4xl flex justify-between items-end mb-8 border-b border-[#FF00FF] pb-2 relative z-10">
        <div>
          <h1 className="text-4xl md:text-6xl font-bold tracking-tighter glitch" data-text="TERMINAL_SNAKE">
            TERMINAL_SNAKE
          </h1>
          <p className="text-[#FF00FF] text-xs md:text-sm tracking-widest mt-1">v2.0.4 // CYBERNETIC_ORGANISM_TEST</p>
        </div>
        <div className="text-right flex gap-6">
          <div>
            <div className="text-xs md:text-sm text-gray-500 tracking-widest">SCORE_REGISTER</div>
            <div className="text-3xl md:text-4xl font-bold text-[#00FFFF]">{score.toString().padStart(4, '0')}</div>
          </div>
          <div>
            <div className="text-xs md:text-sm text-gray-500 tracking-widest">BEST_RECORD</div>
            <div className="text-3xl md:text-4xl font-bold text-[#FF00FF]">{bestScore.toString().padStart(4, '0')}</div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-3 gap-8 relative z-10">
        
        {/* Left Panel: System Logs & Audio */}
        <div className="flex flex-col gap-6 order-2 md:order-1">
          <div className="border border-[#00FFFF] bg-[#050505] p-4 relative shadow-[0_0_15px_rgba(0,255,255,0.1)]">
            <div className="absolute -top-3 left-4 bg-[#050505] px-2 text-xs text-[#FF00FF] tracking-widest">AUDIO_SUBSYSTEM</div>
            <audio 
              ref={audioRef} 
              src={TRACKS[currentTrack].url} 
              onEnded={skipTrack}
              loop={false}
            />
            <div className="mb-4">
              <div className="text-xs text-gray-500 mb-1 tracking-widest">CURRENT_TRACK:</div>
              <div className="text-sm truncate animate-pulse text-[#00FFFF]">{TRACKS[currentTrack].title}</div>
            </div>
            <div className="flex gap-4">
              <button 
                onClick={toggleAudio}
                className="border border-[#00FFFF] px-3 py-1 text-sm hover:bg-[#00FFFF] hover:text-black transition-colors focus:outline-none focus:ring-2 focus:ring-[#FF00FF]"
              >
                {isMusicPlaying ? '[ PAUSE ]' : '[ PLAY ]'}
              </button>
              <button 
                onClick={skipTrack}
                className="border border-[#FF00FF] text-[#FF00FF] px-3 py-1 text-sm hover:bg-[#FF00FF] hover:text-black transition-colors focus:outline-none focus:ring-2 focus:ring-[#00FFFF]"
              >
                [ SKIP ]
              </button>
            </div>
          </div>

          <div className="border border-[#00FFFF] bg-[#050505] p-4 flex-1 relative shadow-[0_0_15px_rgba(0,255,255,0.1)] min-h-[150px]">
            <div className="absolute -top-3 left-4 bg-[#050505] px-2 text-xs text-[#FF00FF] tracking-widest">SYS_LOGS</div>
            <div className="text-xs space-y-2 opacity-80 font-mono">
              {systemLog.map((log, i) => (
                <div key={i} className="animate-fade-in">{log}</div>
              ))}
            </div>
          </div>
        </div>

        {/* Center Panel: Game Canvas */}
        <div className="md:col-span-2 flex justify-center items-center order-1 md:order-2">
          <div className="relative p-1 bg-gradient-to-br from-[#00FFFF] to-[#FF00FF] shadow-[0_0_30px_rgba(255,0,255,0.2)]">
            <div className="bg-[#050505] p-2">
              <canvas 
                ref={canvasRef}
                width={CANVAS_SIZE}
                height={CANVAS_SIZE}
                className="bg-[#050505] border border-gray-900 block"
                style={{ width: '100%', maxWidth: '400px', height: 'auto', aspectRatio: '1/1' }}
              />
              
              {(!gameStarted || gameOver) && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm z-20">
                  {gameOver && <div className="text-[#FF00FF] text-2xl md:text-3xl mb-6 glitch" data-text="ENTITY_TERMINATED">ENTITY_TERMINATED</div>}
                  <button 
                    onClick={resetGame}
                    className="border-2 border-[#00FFFF] text-[#00FFFF] px-6 py-2 text-lg md:text-xl hover:bg-[#00FFFF] hover:text-black transition-all shadow-[0_0_15px_rgba(0,255,255,0.5)] uppercase tracking-widest focus:outline-none focus:ring-4 focus:ring-[#FF00FF]"
                  >
                    {gameOver ? 'REBOOT_SEQUENCE' : 'INITIATE_LINK'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

      </main>

      {/* Footer */}
      <footer className="w-full max-w-4xl mt-8 text-center text-xs text-gray-600 relative z-10 tracking-widest">
        WARNING: PROLONGED EXPOSURE MAY CAUSE COGNITIVE DISSONANCE. USE ARROW KEYS OR W/A/S/D TO NAVIGATE.
      </footer>
    </div>
  );
}
