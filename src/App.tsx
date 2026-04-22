/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, Play, RotateCcw, Pause } from 'lucide-react';
import { GAME_CONSTANTS, type Pipe } from './constants';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<'START' | 'PLAYING' | 'GAME_OVER' | 'PAUSED'>('START');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => {
    const saved = localStorage.getItem('sky-jumper-highscore');
    return saved ? parseInt(saved, 10) : 0;
  });

  // Game Ref states (to avoid re-renders)
  const birdY = useRef(GAME_CONSTANTS.BIRD_START_Y);
  const birdVelocity = useRef(0);
  const pipes = useRef<Pipe[]>([]);
  const frameCount = useRef(0);
  const animationFrameId = useRef<number | null>(null);
  const [shake, setShake] = useState(false);
  const [flash, setFlash] = useState(false);

  const resetGame = useCallback(() => {
    birdY.current = GAME_CONSTANTS.BIRD_START_Y;
    birdVelocity.current = 0;
    pipes.current = [];
    frameCount.current = 0;
    setScore(0);
    setGameState('PLAYING');
    setShake(false);
    setFlash(false);
  }, []);

  const jump = useCallback(() => {
    if (gameState === 'PLAYING') {
      birdVelocity.current = GAME_CONSTANTS.JUMP_STRENGTH;
    } else if (gameState === 'START' || gameState === 'GAME_OVER') {
      resetGame();
    } else if (gameState === 'PAUSED') {
      setGameState('PLAYING');
    }
  }, [gameState, resetGame]);

  const updateHighScore = useCallback((currentScoreValue: number) => {
    if (currentScoreValue > highScore) {
      setHighScore(currentScoreValue);
      localStorage.setItem('sky-jumper-highscore', currentScoreValue.toString());
    }
  }, [highScore]);

  const draw = useCallback((ctx: CanvasRenderingContext2D, width: number, height: number) => {
    // 0. Screen Shake Logic
    ctx.save();
    if (shake && gameState === 'GAME_OVER') {
      const dx = (Math.random() - 0.5) * 15;
      const dy = (Math.random() - 0.5) * 15;
      ctx.translate(dx, dy);
    }

    // 1. Ocean Background (Deep Blue Gradient)
    const oceanGradient = ctx.createLinearGradient(0, 0, 0, height);
    oceanGradient.addColorStop(0, '#005c97'); // Mid Blue
    oceanGradient.addColorStop(1, '#002f4b'); // Deep Navy
    ctx.fillStyle = oceanGradient;
    ctx.fillRect(0, 0, width, height);

    const time = frameCount.current * 0.5;

    // -- NEW: Caustics (Shimmering Light at the top) --
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    for (let i = 0; i < width; i += 40) {
      const shimmer = Math.sin(time * 0.05 + i * 0.1) * 20;
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 40, 0);
      ctx.lineTo(i + 30 + shimmer, 100 + shimmer);
      ctx.lineTo(i - 10 + shimmer, 100 + shimmer);
      ctx.fill();
    }

    // -- NEW: Marine Snow (Floating Particulates) --
    ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
    for (let i = 0; i < 20; i++) {
      const px = (i * 137 + time * 0.2) % width;
      const py = (i * 251 + time * 0.5) % height;
      ctx.beginPath();
      ctx.arc(px, py, 1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw animated bubbles (Underwater Atmosphere)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    [
      { x: (200 + Math.sin(time * 0.1) * 20) % (width + 50), y: (height - time * 1.2) % height, r: 8 },
      { x: (500 + Math.cos(time * 0.08) * 30) % (width + 50), y: (height - time * 0.8) % height, r: 12 },
      { x: (100 + Math.sin(time * 0.15) * 15) % (width + 50), y: (height - time * 1.5) % height, r: 5 },
      { x: (700 + Math.cos(time * 0.05) * 40) % (width + 50), y: (height - time * 1.0) % height, r: 10 },
    ].forEach(b => {
      let y = b.y;
      if (y < -20) y += height + 40;
      ctx.beginPath();
      ctx.arc(b.x, y, b.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // 2. Coral Reefs (Obstacles)
    pipes.current.forEach(pipe => {
      ctx.save();
      
      // Bioluminescent pulse effect
      const pulse = Math.abs(Math.sin(frameCount.current * 0.05)) * 15;
      
      // -- Top Coral --
      const topCoralGrad = ctx.createLinearGradient(pipe.x, 0, pipe.x + GAME_CONSTANTS.PIPE_WIDTH, 0);
      topCoralGrad.addColorStop(0, '#FF4757'); // Vibrant Coral
      topCoralGrad.addColorStop(0.5, '#FF6B6B');
      topCoralGrad.addColorStop(1, '#FF4757');
      
      ctx.fillStyle = topCoralGrad;
      ctx.shadowBlur = pulse;
      ctx.shadowColor = '#FF4757';
      
      // Draw main body (Organic, slightly irregular)
      ctx.beginPath();
      ctx.moveTo(pipe.x - 2, 0);
      ctx.quadraticCurveTo(pipe.x + 10, pipe.topHeight / 2, pipe.x + 5, pipe.topHeight);
      ctx.lineTo(pipe.x + GAME_CONSTANTS.PIPE_WIDTH - 5, pipe.topHeight);
      ctx.quadraticCurveTo(pipe.x + GAME_CONSTANTS.PIPE_WIDTH - 10, pipe.topHeight / 2, pipe.x + GAME_CONSTANTS.PIPE_WIDTH + 2, 0);
      ctx.fill();

      // Organic spots on coral
      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.shadowBlur = 0;
      for (let i = 0; i < 5; i++) {
        const spotX = pipe.x + 10 + Math.random() * (GAME_CONSTANTS.PIPE_WIDTH - 20);
        const spotY = Math.random() * (pipe.topHeight - 20);
        ctx.beginPath();
        ctx.arc(spotX, spotY, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      
      // Top coral head (Anemone style)
      ctx.fillStyle = '#ff9f43';
      ctx.shadowBlur = pulse / 2;
      ctx.shadowColor = '#ff9f43';
      ctx.beginPath();
      ctx.arc(pipe.x + GAME_CONSTANTS.PIPE_WIDTH / 2, pipe.topHeight, GAME_CONSTANTS.PIPE_WIDTH / 2 + 5, 0, Math.PI);
      ctx.fill();
      
      // Waving tentacles on top head
      ctx.strokeStyle = '#ff9f43';
      ctx.lineWidth = 3;
      for (let i = 0; i <= 6; i++) {
        const angle = (i / 6) * Math.PI;
        const tx = (pipe.x + GAME_CONSTANTS.PIPE_WIDTH / 2) + Math.cos(angle) * (GAME_CONSTANTS.PIPE_WIDTH / 2 + 5);
        const ty = pipe.topHeight + Math.sin(angle) * (GAME_CONSTANTS.PIPE_WIDTH / 2 + 5);
        const tentacleLen = 10 + Math.sin(frameCount.current * 0.1 + i) * 5;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx + Math.cos(angle) * tentacleLen, ty + Math.sin(angle) * tentacleLen);
        ctx.stroke();
      }

      // -- Bottom Coral --
      const bottomY = pipe.topHeight + GAME_CONSTANTS.PIPE_GAP;
      const bottomHeight = height - bottomY - GAME_CONSTANTS.GROUND_HEIGHT;
      
      const bottomCoralGrad = ctx.createLinearGradient(pipe.x, bottomY, pipe.x + GAME_CONSTANTS.PIPE_WIDTH, bottomY);
      bottomCoralGrad.addColorStop(0, '#2ED573'); // Sea Green Coral
      bottomCoralGrad.addColorStop(0.5, '#7BED9F');
      bottomCoralGrad.addColorStop(1, '#2ED573');
      
      ctx.fillStyle = bottomCoralGrad;
      ctx.shadowBlur = pulse;
      ctx.shadowColor = '#2ED573';

      ctx.beginPath();
      ctx.moveTo(pipe.x + 5, bottomY);
      ctx.quadraticCurveTo(pipe.x + 10, bottomY + bottomHeight / 2, pipe.x - 2, height - GAME_CONSTANTS.GROUND_HEIGHT);
      ctx.lineTo(pipe.x + GAME_CONSTANTS.PIPE_WIDTH + 2, height - GAME_CONSTANTS.GROUND_HEIGHT);
      ctx.quadraticCurveTo(pipe.x + GAME_CONSTANTS.PIPE_WIDTH - 10, bottomY + bottomHeight / 2, pipe.x + GAME_CONSTANTS.PIPE_WIDTH - 5, bottomY);
      ctx.fill();

      // Spots on bottom coral
      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.shadowBlur = 0;
      for (let i = 0; i < 5; i++) {
        const spotX = pipe.x + 10 + Math.random() * (GAME_CONSTANTS.PIPE_WIDTH - 20);
        const spotY = bottomY + 20 + Math.random() * (bottomHeight - 20);
        ctx.beginPath();
        ctx.arc(spotX, spotY, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Bottom coral head
      ctx.fillStyle = '#1e90ff';
      ctx.shadowBlur = pulse / 2;
      ctx.shadowColor = '#1e90ff';
      ctx.beginPath();
      ctx.arc(pipe.x + GAME_CONSTANTS.PIPE_WIDTH / 2, bottomY, GAME_CONSTANTS.PIPE_WIDTH / 2 + 5, Math.PI, 0);
      ctx.fill();

      // Tentacles on bottom head
      ctx.strokeStyle = '#1e90ff';
      ctx.lineWidth = 3;
      for (let i = 0; i <= 6; i++) {
        const angle = Math.PI + (i / 6) * Math.PI;
        const tx = (pipe.x + GAME_CONSTANTS.PIPE_WIDTH / 2) + Math.cos(angle) * (GAME_CONSTANTS.PIPE_WIDTH / 2 + 5);
        const ty = bottomY + Math.sin(angle) * (GAME_CONSTANTS.PIPE_WIDTH / 2 + 5);
        const tentacleLen = 10 + Math.sin(frameCount.current * 0.1 + i) * 5;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx + Math.cos(angle) * tentacleLen, ty + Math.sin(angle) * tentacleLen);
        ctx.stroke();
      }
      
      ctx.restore();
    });

    // 3. Sandy Sea Floor
    ctx.fillStyle = '#feca57'; // Golden Sand
    ctx.fillRect(0, height - GAME_CONSTANTS.GROUND_HEIGHT, width, GAME_CONSTANTS.GROUND_HEIGHT);
    
    // Seaweed
    ctx.strokeStyle = '#1dd1a1';
    ctx.lineWidth = 6;
    for (let i = 0; i < width; i += 60) {
      const offsetX = Math.sin(time * 0.1 + i) * 10;
      ctx.beginPath();
      ctx.moveTo(i, height - GAME_CONSTANTS.GROUND_HEIGHT);
      ctx.bezierCurveTo(i + offsetX, height - GAME_CONSTANTS.GROUND_HEIGHT - 20, i - offsetX, height - GAME_CONSTANTS.GROUND_HEIGHT - 40, i, height - GAME_CONSTANTS.GROUND_HEIGHT - 60);
      ctx.stroke();
    }

    // 4. Fish Player
    ctx.save();
    ctx.translate(GAME_CONSTANTS.BIRD_X + GAME_CONSTANTS.BIRD_SIZE / 2, birdY.current + GAME_CONSTANTS.BIRD_SIZE / 2);
    const rotation = Math.min(Math.PI / 6, Math.max(-Math.PI / 6, birdVelocity.current * 0.05));
    ctx.rotate(rotation);
    
    // Fish Body (Orange Clownfish style)
    ctx.fillStyle = '#ff9f43';
    ctx.beginPath();
    ctx.ellipse(0, 0, GAME_CONSTANTS.BIRD_SIZE / 1.5, GAME_CONSTANTS.BIRD_SIZE / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Stripes
    ctx.fillStyle = '#fff';
    ctx.fillRect(-5, -GAME_CONSTANTS.BIRD_SIZE / 2, 10, GAME_CONSTANTS.BIRD_SIZE);
    ctx.strokeRect(-5, -GAME_CONSTANTS.BIRD_SIZE / 2, 10, GAME_CONSTANTS.BIRD_SIZE);

    // Tail
    ctx.fillStyle = '#ff9f43';
    ctx.beginPath();
    ctx.moveTo(-GAME_CONSTANTS.BIRD_SIZE / 1.5, 0);
    ctx.lineTo(-GAME_CONSTANTS.BIRD_SIZE, -15);
    ctx.lineTo(-GAME_CONSTANTS.BIRD_SIZE, 15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Eye
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(10, -5, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(12, -5, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore(); // Bird rotate restore
    
    // -- NEW: Score Flash --
    if (flash) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.fillRect(0, 0, width, height);
    }

    ctx.restore(); // Screen shake restore
  }, [gameState, shake, flash]);

  const update = useCallback((height: number) => {
    if (gameState !== 'PLAYING') return;

    frameCount.current++;

    // Physics (Slower underwater gravity)
    birdVelocity.current += GAME_CONSTANTS.GRAVITY * 0.8;
    birdY.current += birdVelocity.current;

    // Spawn pipes (Underwater columns)
    if (frameCount.current % (GAME_CONSTANTS.PIPE_SPAWN_RATE + 20) === 0) {
      const minTopHeight = 50;
      const maxTopHeight = height - GAME_CONSTANTS.GROUND_HEIGHT - GAME_CONSTANTS.PIPE_GAP - 50;
      const topHeight = Math.random() * (maxTopHeight - minTopHeight) + minTopHeight;
      pipes.current.push({ x: canvasRef.current?.width || 800, topHeight, passed: false });
    }

    // Move pipes
    pipes.current.forEach(pipe => {
      pipe.x -= GAME_CONSTANTS.PIPE_SPEED * 0.9;
    });

    // Remove off-screen pipes
    if (pipes.current.length > 0 && pipes.current[0].x < -GAME_CONSTANTS.PIPE_WIDTH) {
      pipes.current.shift();
    }

    // Collision Detection
    const bLeft = GAME_CONSTANTS.BIRD_X;
    const bRight = GAME_CONSTANTS.BIRD_X + GAME_CONSTANTS.BIRD_SIZE;
    const bTop = birdY.current;
    const bBottom = birdY.current + GAME_CONSTANTS.BIRD_SIZE;

    // Ceiling/Floor collision
    if (bBottom > height - GAME_CONSTANTS.GROUND_HEIGHT || bTop < 0) {
      setGameState('GAME_OVER');
      setShake(true);
      updateHighScore(score);
    }

    pipes.current.forEach(pipe => {
      // Pipe collision
      const pLeft = pipe.x;
      const pRight = pipe.x + GAME_CONSTANTS.PIPE_WIDTH;
      const pTopEnd = pipe.topHeight;
      const pBottomStart = pipe.topHeight + GAME_CONSTANTS.PIPE_GAP;

      if (bRight > pLeft && bLeft < pRight) {
        if (bTop < pTopEnd || bBottom > pBottomStart) {
          setGameState('GAME_OVER');
          setShake(true);
          updateHighScore(score);
        }
      }

      // Scoring
      if (!pipe.passed && bLeft > pRight) {
        pipe.passed = true;
        setScore(s => s + 1);
        setFlash(true);
        setTimeout(() => setFlash(false), 200);
      }
    });
  }, [gameState, score, updateHighScore]);

  const loop = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    update(canvas.height);
    draw(ctx, canvas.width, canvas.height);

    animationFrameId.current = requestAnimationFrame(loop);
  }, [draw, update]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleResize = () => {
      const parent = canvas.parentElement;
      if (parent) {
        canvas.width = parent.clientWidth;
        canvas.height = parent.clientHeight;
      }
    };

    window.addEventListener('resize', handleResize);
    handleResize();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        jump();
      } else if (e.code === 'Enter' && (gameState === 'START' || gameState === 'GAME_OVER')) {
        e.preventDefault();
        resetGame();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    animationFrameId.current = requestAnimationFrame(loop);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
      if (animationFrameId.current) cancelAnimationFrame(animationFrameId.current);
    };
  }, [loop, jump, resetGame, gameState]);

  return (
    <div className="relative w-full h-screen bg-[#002f4b] overflow-hidden font-sans select-none" onMouseDown={jump} onTouchStart={jump}>
      <canvas ref={canvasRef} className="block w-full h-full" />

      {/* UI Overlays */}
      <div className="absolute top-12 left-0 right-0 flex justify-center pointer-events-none">
        <motion.div 
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          key={score}
          className="text-8xl font-display font-black text-white drop-shadow-[0_8px_0_rgba(0,47,75,0.4)]"
        >
          {score}
        </motion.div>
      </div>

      <div className="absolute top-6 left-6 right-6 flex justify-between items-start">
        <div className="space-y-0">
          <h2 className="text-3xl font-display font-black text-[#48dbfb] uppercase tracking-tight drop-shadow-[0_2px_0_#002f4b]">Coral Quest</h2>
          <p className="text-[11px] tracking-[0.4em] uppercase text-[#ff9f43] font-black">Deep Sea Dive</p>
        </div>
        
        <div className="flex gap-4 items-center">
          <div className="bg-[#005c97]/40 backdrop-blur-xl px-4 py-2 rounded-2xl border border-white/20 text-white">
            <p className="text-[9px] uppercase tracking-widest font-black opacity-70 mb-0.5">Record</p>
            <div className="flex items-center gap-2">
              <Trophy size={16} className="text-[#ff9f43]" />
              <span className="text-xl font-bold">{highScore}</span>
            </div>
          </div>
          
          <button 
            onClick={(e) => {
              e.stopPropagation();
              setGameState(prev => prev === 'PLAYING' ? 'PAUSED' : 'PLAYING');
            }}
            className="w-12 h-12 bg-white/10 backdrop-blur-md text-white rounded-2xl flex items-center justify-center hover:bg-[#ff9f43] hover:text-[#002f4b] transition-all shadow-xl active:scale-90 border border-white/20"
          >
            {gameState === 'PAUSED' ? <Play size={20} fill="currentColor" /> : <Pause size={20} fill="currentColor" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {gameState === 'START' && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.1 }}
            className="absolute inset-0 flex items-center justify-center bg-[#002f4b]/60 backdrop-blur-md"
          >
            <div className="text-center p-12 bg-[#005c97] rounded-[3rem] shadow-[0_20px_50px_rgba(0,0,0,0.5)] border-b-[12px] border-[#002f4b] max-w-lg w-full mx-4 relative overflow-hidden text-white">
              <div className="absolute -top-10 -right-10 w-40 h-40 bg-[#48dbfb] rounded-full blur-3xl opacity-30"></div>
              <h1 className="text-6xl font-display font-black mb-1 uppercase tracking-tighter">Coral Quest</h1>
              <p className="text-xs tracking-[0.5em] uppercase text-[#48dbfb] font-black mb-10">Bubble Adventure</p>
              
              <div className="relative inline-block mb-10">
                <div className="absolute inset-0 bg-[#ff9f43] blur-2xl opacity-30 animate-pulse"></div>
                <div className="relative w-24 h-24 rounded-full bg-[#ff9f43] flex items-center justify-center text-[#002f4b] shadow-xl">
                  <Play fill="currentColor" size={36} className="ml-1" />
                </div>
              </div>
              
              <p className="text-lg opacity-80 mb-8 font-bold">Tap to swim through the reefs!</p>
              
              <button 
                onClick={(e) => { e.stopPropagation(); resetGame(); }}
                className="w-full bg-[#ff9f43] hover:bg-[#ffb167] text-[#002f4b] py-6 rounded-2xl font-black uppercase tracking-[0.2em] text-lg transition-all hover:scale-[1.05] active:scale-95 shadow-2xl shadow-[#ff9f43]/40 border-b-6 border-[#e67e22]"
              >
                Dive In
              </button>
            </div>
          </motion.div>
        )}

        {gameState === 'GAME_OVER' && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            className="absolute inset-0 flex items-center justify-center bg-[#ee5253]/40 backdrop-blur-md"
          >
            <div className="text-center p-12 bg-white rounded-[3rem] shadow-[0_20px_50px_rgba(0,0,0,0.3)] border-b-[12px] border-slate-100 max-w-sm w-full mx-4">
              <h2 className="text-5xl font-display font-black text-[#ee5253] mb-2 uppercase tracking-tighter">Splash!</h2>
              <p className="text-[11px] tracking-widest uppercase text-slate-400 font-bold mb-8">Fish Out of Water</p>
              
              <div className="flex flex-col gap-3 mb-10">
                <div className="bg-slate-50 p-6 rounded-3xl flex justify-between items-center border-b-4 border-slate-200">
                  <span className="text-[10px] uppercase tracking-widest text-slate-400 font-black">Score</span>
                  <span className="text-4xl font-black text-slate-800">{score}</span>
                </div>
                <div className="bg-[#feca57]/20 p-6 rounded-3xl flex justify-between items-center border-b-4 border-[#feca57]/40">
                  <span className="text-[10px] uppercase tracking-widest text-[#e67e22] font-black">Best</span>
                  <span className="text-4xl font-black text-slate-800">{highScore}</span>
                </div>
              </div>

              <button 
                onClick={(e) => { e.stopPropagation(); resetGame(); }}
                className="w-full bg-[#ee5253] hover:bg-[#ff6b6b] text-white py-6 rounded-2xl font-black uppercase tracking-[0.2em] text-lg transition-all hover:scale-[1.05] active:scale-95 shadow-2xl shadow-[#ee5253]/40 border-b-6 border-[#c0392b]"
              >
                Resurface
              </button>
            </div>
          </motion.div>
        )}

        {gameState === 'PAUSED' && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 flex items-center justify-center bg-navy-900/60 backdrop-blur-md"
          >
            <div className="text-center">
              <button 
                onClick={(e) => { e.stopPropagation(); setGameState('PLAYING'); }}
                className="w-28 h-28 bg-[#ff9f43] text-[#002f4b] rounded-full flex items-center justify-center shadow-2xl hover:scale-110 transition-all active:scale-90"
              >
                <Play fill="currentColor" size={48} className="ml-1" />
              </button>
              <h2 className="text-xl tracking-[0.4em] uppercase text-white mt-10 font-black drop-shadow-lg">Surfacing</h2>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Visual Footer */}
      <footer className="absolute bottom-6 left-6 right-6 flex justify-between items-center text-[10px] uppercase tracking-[0.3em] text-[#48dbfb] opacity-40 font-black pointer-events-none">
        <span>Ocean Engine v3.0</span>
        <div className="h-1 flex-1 mx-8 bg-[#48dbfb]/20 rounded-full"></div>
        <span>Underwater Adventure</span>
      </footer>
    </div>
  );
}
