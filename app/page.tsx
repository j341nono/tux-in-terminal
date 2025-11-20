'use client'

import React, { useState, useEffect, useRef, KeyboardEvent } from 'react';
import { VT323 } from 'next/font/google';

/**
 * TYPE DEFINITIONS
 */
type FileSystemNode = {
  type: 'file';
  content: string;
  perms: string;
  executable: boolean;
};

type FileSystem = {
  [key: string]: FileSystemNode;
};

type CommandHistory = string[];

/**
 * ASCII SPRITES
 */
const SPRITES = {
  idle: `
    .--.
   |o_o |
   |:_/ |
  //   \\ \\
 (|     | )
/'\\_   _/ \`\\
\\___)=(___/`,
  blink: `
    .--.
   |-.- |
   |:_/ |
  //   \\ \\
 (|     | )
/'\\_   _/ \`\\
\\___)=(___/`,
  lookRight: `
    .--.
   |o_o |
   |:_> |
  //   \\ \\
 (|     | )
/'\\_   _/ \`\\
\\___)=(___/`,
  lookLeft: `
    .--.
   |o_o |
   |<_: |
  //   \\ \\
 (|     | )
/'\\_   _/ \`\\
\\___)=(___/`,
  walk: `
    .--.
   |o_o |
   |:_/ |
  //   \\ \\
 (|     | )
/'\\_   _/ \`\\
 \\___)=(___/`,
  happy: `
    .--.
   |^_^ |
   |:_/ |
  //   \\ \\
 (|     | )
/'\\_   _/ \`\\
\\___)=(___/`,
  evil: `
    .--.
   |Ò_Ó |
   |:^/ |
  //   \\ \\
 (|  ψ  | )
/'\\_   _/ \`\\
\\___)=(___/`, // Evil laugh
  confused: `
    .--.  ?
   |o_O |
   |:_/ |
  //   \\ \\
 (|     | )
/'\\_   _/ \`\\
\\___)=(___/`,
  eat: `
    .--.
   | >_<|
   |:_/ |
  //   \\ \\
 (|     | )
/'\\_   _/ \`\\
\\___)=(___/`,
  // --- NEW SPRITES ---
  dance_1: `
    .--.
   \\^o^/
   |:_/ |
  //   \\ \\
 (|     | )
/'\\_   _/ \`\\
\\___)=(___/`,
  dance_2: `
    .--.
   /o_o\\
   |:_/ |
  //   \\ \\
 (|     | )
/'\\_   _/ \`\\
\\___)=(___/`,
  cool: `
    .--.
   |■_■ |
   |:_/ |
  //   \\ \\
 (|     | )
/'\\_   _/ \`\\
\\___)=(___/`
};

const INITIAL_FILES: FileSystem = {
  'secret_snacks.txt': {
    type: 'file',
    content: '1. Dried Squid (Hidden under keyboard)\n2. Tuna Sashimi (In the fridge)\n3. Root Password (just kidding)',
    perms: '-rw-r--r--',
    executable: false
  },
  'world_domination_plan.sh': {
    type: 'file',
    content: '#!/bin/bash\n# Top Secret Plan\necho "Initiating protocol..."',
    perms: '-rw-r--r--', // Not executable by default
    executable: false
  },
  'README.md': {
    type: 'file',
    content: 'Welcome to TuxTerm.\nTry commands: fish, dance, matrix',
    perms: '-rw-r--r--',
    executable: false
  }
};

export default function TuxTerminal() {
  // -- Refs for DOM manipulation & Mutable State --
  const outputRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tuxRef = useRef<HTMLDivElement>(null);
  const artRef = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Mutable state (refs) to avoid re-renders during animation loops
  const stateRef = useRef({
    posX: 0,
    facingRight: false,
    isMoving: false,
    isBusy: false,
    evilMode: false,
    commandHistory: [] as string[],
    historyIndex: -1,
    bubbleTimeout: null as NodeJS.Timeout | null,
  });

  const fsRef = useRef<FileSystem>(JSON.parse(JSON.stringify(INITIAL_FILES)));

  // -- React State for UI rendering --
  const [outputLines, setOutputLines] = useState<Array<{ text: string; type?: string }>>([
    { text: 'Linux Kernel v6.8.0-tux initialized...', type: '' },
    { text: 'Interactive Tux Shell (iTux) v3.1', type: '' },
    { text: 'Type <span class="keyword">\'help\'</span>, <span class="keyword">\'fish\'</span>, or <span class="keyword">\'dance\'</span> to start.', type: '' },
    { text: '<br>', type: '' }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isEvilMode, setIsEvilMode] = useState(false);
  const [mounted, setMounted] = useState(false);

  // -- Helper Functions --

  const printLine = (text: string, type: string = '') => {
    setOutputLines(prev => [...prev, { text, type }]);
  };

  const setSprite = (name: keyof typeof SPRITES, flip: boolean = false) => {
    if (artRef.current) {
      artRef.current.textContent = SPRITES[name] || SPRITES.idle;
      artRef.current.style.transform = flip ? 'scaleX(-1)' : 'scaleX(1)';
    }
  };

  const speak = (text: string, duration: number = 2000, type: string = 'normal') => {
    if (!bubbleRef.current) return;
    
    bubbleRef.current.innerText = text;
    bubbleRef.current.classList.add('show');

    // Reset timeout if exists
    if (stateRef.current.bubbleTimeout) clearTimeout(stateRef.current.bubbleTimeout);
    
    stateRef.current.bubbleTimeout = setTimeout(() => {
      if (bubbleRef.current) bubbleRef.current.classList.remove('show');
    }, duration);
  };

  // -- Animation Logic --

  const animMoveTo = async (targetX: number) => {
    const s = stateRef.current;
    if (s.isMoving || !tuxRef.current || !artRef.current) return;
    
    s.isMoving = true;
    const startX = s.posX;
    const dist = targetX - startX;
    const dir = dist > 0 ? 1 : -1;
    const duration = Math.abs(dist) * 3;

    tuxRef.current.style.transition = `left ${duration}ms linear`;
    tuxRef.current.style.left = `${targetX}px`;

    let toggle = false;
    artRef.current.style.transform = dir === 1 ? 'scaleX(1)' : 'scaleX(-1)';

    const walkInt = setInterval(() => {
      toggle = !toggle;
      const spriteName = s.evilMode ? 'evil' : 'idle';
      if (artRef.current) {
        artRef.current.textContent = toggle ? SPRITES.walk : SPRITES[spriteName];
        if (tuxRef.current) tuxRef.current.style.bottom = toggle ? '30px' : '25px';
      }
    }, 150);

    await new Promise(r => setTimeout(r, duration));

    clearInterval(walkInt);
    s.posX = targetX;
    s.facingRight = dir === 1;
    s.isMoving = false;
    
    setSprite(s.evilMode ? 'evil' : 'idle', !s.facingRight);
    if (tuxRef.current) tuxRef.current.style.bottom = '25px';
  };

  const animJump = async () => {
    const s = stateRef.current;
    if (!tuxRef.current) return;
    
    tuxRef.current.style.transition = 'bottom 0.2s ease-out';
    tuxRef.current.style.bottom = '80px';
    setSprite(s.evilMode ? 'evil' : 'happy', !s.facingRight);
    
    await new Promise(r => setTimeout(r, 200));
    
    tuxRef.current.style.bottom = '25px';
    setSprite(s.evilMode ? 'evil' : 'idle', !s.facingRight);
  };

  const animConfused = async () => {
    const s = stateRef.current;
    setSprite('confused', !s.facingRight);
    await new Promise(r => setTimeout(r, 1500));
    setSprite('idle', !s.facingRight);
  };

  // --- NEW ANIMATIONS ---

  const animDance = async () => {
    const s = stateRef.current;
    if (!tuxRef.current) return;
    
    speak('Let\'s Party!!', 2000);
    
    const moves = ['dance_1', 'dance_2', 'happy', 'dance_1', 'dance_2', 'walk', 'dance_1', 'idle'];
    const originalX = s.posX;

    for (let i = 0; i < 16; i++) {
        const move = moves[i % moves.length] as keyof typeof SPRITES;
        const offset = (i % 2 === 0 ? 10 : -10);
        
        tuxRef.current.style.left = (originalX + offset) + 'px';
        setSprite(move, s.facingRight); // No flip during dance for consistency
        
        await new Promise(r => setTimeout(r, 250));
    }
    
    tuxRef.current.style.left = originalX + 'px';
    setSprite('idle', !s.facingRight);
    speak('ふぅ...', 1000);
  };

  const animFish = async () => {
      const s = stateRef.current;
      
      speak('お魚！？', 1500);
      setSprite('happy', !s.facingRight);
      await new Promise(r => setTimeout(r, 1000));
      
      speak('いただきまーす！', 1500);
      
      for(let i=0; i<4; i++) {
          setSprite('eat', !s.facingRight);
          await new Promise(r => setTimeout(r, 300));
          setSprite('happy', !s.facingRight);
          await new Promise(r => setTimeout(r, 300));
      }
      
      setSprite('idle', !s.facingRight);
      speak('おいしかったー！', 2000);
      await animJump();
  };

  const animMatrixEffect = async () => {
      const s = stateRef.current;
      
      speak('The Matrix has you...', 3000);
      setSprite('cool', !s.facingRight);
      
      // Temporarily boost matrix opacity
      if(canvasRef.current) {
          canvasRef.current.style.opacity = "0.8";
      }
      
      await new Promise(r => setTimeout(r, 3000));
      
      if(canvasRef.current) {
          canvasRef.current.style.opacity = s.evilMode ? "0.4" : "0.15";
      }
      setSprite('idle', !s.facingRight);
  };

  // -- Command Execution --

  const startEvilMode = async () => {
    stateRef.current.evilMode = true;
    setIsEvilMode(true); // Trigger React re-render for class application
    printLine('EXECUTING world_domination_plan.sh...', 'keyword');
    
    await new Promise(r => setTimeout(r, 1000));
    
    speak('MWUHAHAHA!', 5000, 'error');

    const chaos = [
      'ACCESSING NUCLEAR CODES...',
      'DELETING SYSTEM32...',
      'INSTALLING GENTOO ON ALL DEVICES...',
      'REPLACING WINDOWS WITH LINUX...',
      'ESTABLISHING PENGUIN SUPREMACY...'
    ];

    for (let msg of chaos) {
      printLine(msg);
      await new Promise(r => setTimeout(r, 800));
      await animJump();
      // Shake tux position randomly
      if (tuxRef.current) {
        tuxRef.current.style.left = (stateRef.current.posX + (Math.random() * 20 - 10)) + 'px';
      }
    }

    setSprite('evil');
    if (artRef.current) artRef.current.style.transform = 'scale(1.5)';
    if (tuxRef.current) tuxRef.current.style.bottom = '50px';
  };

  const executeCommand = async (rawCmd: string) => {
    const args = rawCmd.trim().split(/\s+/);
    const cmd = args[0].toLowerCase();
    const target = args[1];
    const s = stateRef.current;
    const fs = fsRef.current;

    // Basic acknowledgment
    if (!s.isMoving) await animJump();

    // Evil Mode Check
    if (cmd === './world_domination_plan.sh' || (cmd === 'bash' && target === 'world_domination_plan.sh')) {
      if (fs['world_domination_plan.sh'].executable) {
        await startEvilMode();
      } else {
        printLine(`bash: ${args.join(' ')}: Permission denied`, 'error');
        speak('実行権限がないよ！', 2000);
        await animConfused();
      }
      return;
    }

    switch (cmd) {
      case 'help':
        printLine('Available commands: ls, cat, chmod, whoami, clear, reboot');
        printLine('Fun commands: <span class="keyword">fish</span>, <span class="keyword">dance</span>, <span class="keyword">matrix</span>');
        break;
      
      case 'ls':
      case 'll':
        printLine('total 16');
        for (let f in fs) {
          const isExec = fs[f].executable;
          const perms = isExec ? '-rwxr-xr-x' : fs[f].perms;
          const colorStyle = isExec ? 'var(--terminal-green)' : 'inherit';
          printLine(`${perms} 1 tux tux 512 ${new Date().toLocaleDateString()} <span style="color:${colorStyle}">${f}</span>`);
        }
        break;

      case 'cat':
        if (!target) {
          printLine('usage: cat [filename]');
        } else if (fs[target]) {
          printLine('--- content start ---', 'keyword');
          printLine(fs[target].content);
          printLine('--- content end ---', 'keyword');
          if (target === 'secret_snacks.txt') {
            speak('内緒だよ！');
            setSprite('eat');
            await new Promise(r => setTimeout(r, 1000));
          }
        } else {
          printLine(`cat: ${target}: No such file or directory`, 'error');
        }
        break;

      case 'chmod':
        if (target === '+x' && args[2]) {
          const file = args[2];
          if (fs[file]) {
            fs[file].executable = true;
            printLine(`Changed mode of ${file} to 755`);
            speak('権限よし！');
            setSprite('happy');
          } else {
            printLine(`chmod: cannot access '${file}': No such file`, 'error');
          }
        } else {
          printLine('usage: chmod +x [filename]');
        }
        break;

      case 'clear':
        setOutputLines([]);
        break;

      case 'whoami':
        speak('Tux!');
        printLine('tux');
        break;
        
      // --- NEW COMMANDS ---
      
      case 'fish':
        printLine('Deploying tactical snack...', 'success');
        printLine('🐟 🐟 🐟');
        await animFish();
        break;
        
      case 'dance':
        printLine('Starting party protocol...', 'keyword');
        printLine('♪┏(・o･)┛♪┗ ( ･o･) ┓♪');
        await animDance();
        break;
        
      case 'matrix':
        printLine('Wake up, Neo...', 'keyword');
        await animMatrixEffect();
        break;

      case 'reboot':
        printLine('System reboot sequence initiated...', 'keyword');
        if (s.evilMode) {
          speak('ぐぬぬ... 覚えてろよ...', 2000, 'error');
          printLine('ABORTING WORLD DOMINATION PROTOCOL...', 'success');
          await new Promise(r => setTimeout(r, 1500));
        } else {
          speak('再起動するね！', 1500);
        }

        // CRT Power off effect
        if (screenRef.current) {
          screenRef.current.style.transition = 'all 0.8s ease-in';
          screenRef.current.style.filter = 'brightness(5)';
          screenRef.current.style.opacity = '1';
          
          await new Promise(r => setTimeout(r, 100));
          
          screenRef.current.style.transform = 'scale(1, 0.002)';
          screenRef.current.style.filter = 'brightness(0)';
          screenRef.current.style.opacity = '0';
        }

        await new Promise(r => setTimeout(r, 1000));
        window.location.reload();
        break;

      default:
        if (cmd.startsWith('./')) {
          printLine(`bash: ${cmd}: No such file or directory`, 'error');
        } else {
          printLine(`bash: ${cmd}: command not found`, 'error');
          await animConfused();
        }
    }
  };

  // -- Event Handlers --

  const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInputValue(val);
    
    const s = stateRef.current;
    if (!s.isBusy && !s.isMoving) {
      // Determine look direction based on text length
      if (val.length > 5) setSprite('lookLeft', true);
      else setSprite(s.evilMode ? 'evil' : 'idle', !s.facingRight);
    }
  };

  const handleKeyDown = async (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      const cmd = inputValue.trim();
      if (!cmd) return;

      printLine(`<span style="color:inherit">tux@system:~$</span> ${cmd}`);
      setInputValue('');
      
      const s = stateRef.current;
      s.commandHistory.push(cmd);
      s.historyIndex = s.commandHistory.length;
      s.isBusy = true;
      
      await executeCommand(cmd);
      s.isBusy = false;
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const s = stateRef.current;
      if (s.historyIndex > 0) {
        s.historyIndex--;
        setInputValue(s.commandHistory[s.historyIndex]);
      }
    }
  };

  // -- Effects --

  // Scroll output to bottom
  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [outputLines]);

  // Matrix & Idle Loop
  useEffect(() => {
    setMounted(true);
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resizeCanvas = () => {
        if (canvas.parentElement) {
            canvas.width = canvas.parentElement.offsetWidth;
            canvas.height = canvas.parentElement.offsetHeight;
        }
    };
    
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    const chars = "0123456789ABCDEFハローワールド";
    const fontSize = 14;
    let columns = canvas.width / fontSize;
    let drops: number[] = [];

    const initDrops = () => {
        columns = canvas.width / fontSize;
        drops = Array(Math.ceil(columns)).fill(1);
    };
    initDrops();
    window.addEventListener('resize', initDrops);

    const matrixInterval = setInterval(() => {
      const s = stateRef.current;
      
      // Trail effect
      ctx.fillStyle = s.evilMode ? "rgba(20, 0, 0, 0.1)" : "rgba(5, 21, 5, 0.05)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      ctx.fillStyle = s.evilMode ? "#F00" : "#0F0";
      ctx.font = fontSize + "px monospace";

      for (let i = 0; i < drops.length; i++) {
        const text = chars[Math.floor(Math.random() * chars.length)];
        ctx.fillText(text, i * fontSize, drops[i] * fontSize);

        if (drops[i] * fontSize > canvas.height && Math.random() > 0.975)
          drops[i] = 0;
        drops[i]++;
      }
    }, 33);

    // Idle animation loop
    const idleInterval = setInterval(() => {
      const s = stateRef.current;
      if (!s.isBusy && !s.isMoving && Math.random() > 0.9) {
        if (s.evilMode) {
          setSprite('evil', !s.facingRight);
        } else {
          setSprite('blink', !s.facingRight);
          setTimeout(() => {
            if (!s.isMoving) setSprite('idle', !s.facingRight);
          }, 200);
        }
      }
    }, 1000);

    // Initial Position logic
    if (containerRef.current && tuxRef.current) {
      const containerWidth = containerRef.current.offsetWidth;
      const initialX = containerWidth * 0.75; 
      stateRef.current.posX = initialX;
      tuxRef.current.style.left = initialX + 'px';
      stateRef.current.facingRight = false;
      setSprite('idle', true);
    }

    return () => {
      clearInterval(matrixInterval);
      clearInterval(idleInterval);
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('resize', initDrops);
    };
  }, []);

  // Focus input when clicking terminal
  const handleTerminalClick = () => {
    inputRef.current?.focus();
  };

  return (
    <div className={`w-full h-screen bg-[#050505] flex justify-center items-center overflow-hidden ${isEvilMode ? 'evil-mode' : ''}`}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=VT323&display=swap');

        :root {
            --terminal-green: #33ff00;
            --terminal-amber: #ffb000;
            --terminal-red: #ff3333;
            --terminal-bg: #0a150a;
            --glow-green: 0 0 10px rgba(51, 255, 0, 0.7);
            --glow-red: 0 0 15px rgba(255, 51, 51, 0.9);
            --bezel: #1a1a1a;
        }

        /* We apply font directly to container since body isn't accessible here */
        .tux-terminal-container {
            font-family: 'VT323', monospace;
            user-select: none;
        }

        .monitor-casing {
            width: 95vw;
            max-width: 1000px;
            height: 85vh;
            background-color: var(--bezel);
            border-radius: 20px;
            padding: 20px;
            box-shadow: 
                inset 0 0 10px rgba(0,0,0,1),
                0 0 50px rgba(0,0,0,0.5);
            position: relative;
        }

        .screen-container {
            width: 100%;
            height: 100%;
            background-color: var(--terminal-bg);
            border-radius: 60px / 20px;
            position: relative;
            overflow: hidden;
            box-shadow: inset 0 0 20px rgba(0,0,0,0.8);
            border: 1px solid #333;
            transition: background-color 2s;
        }

        .scanlines {
            position: absolute;
            inset: 0;
            background: linear-gradient(
                to bottom,
                rgba(255,255,255,0),
                rgba(255,255,255,0) 50%,
                rgba(0,0,0,0.2) 50%,
                rgba(0,0,0,0.2)
            );
            background-size: 100% 4px;
            pointer-events: none;
            z-index: 20;
        }

        .crt-flicker {
            position: absolute;
            inset: 0;
            background: rgba(18, 16, 16, 0.1);
            opacity: 0;
            z-index: 21;
            pointer-events: none;
            animation: flicker 0.15s infinite;
        }

        .vignette {
            position: absolute;
            inset: 0;
            background: radial-gradient(circle, rgba(0,0,0,0) 60%, rgba(0,0,0,0.5) 100%);
            z-index: 22;
            pointer-events: none;
        }

        @keyframes turnOn {
            0% { transform: scale(1, 0.002); filter: brightness(30); opacity: 0;}
            30% { transform: scale(1, 0.002); filter: brightness(30); opacity: 1;}
            60% { transform: scale(1, 0.002); filter: brightness(30); }
            100% { transform: scale(1, 1); filter: brightness(1); }
        }

        .monitor-on { animation: turnOn 1s ease-out forwards; }
        @keyframes flicker { 0% { opacity: 0.02; } 5% { opacity: 0.05; } 100% { opacity: 0.02; } }

        .terminal-content {
            position: relative;
            height: 100%;
            width: 100%;
            padding: 30px;
            box-sizing: border-box;
            color: var(--terminal-green);
            text-shadow: var(--glow-green);
            font-size: 1.2rem;
            display: flex;
            flex-direction: column;
            z-index: 10;
            transition: color 1s, text-shadow 1s;
        }

        .output-area {
            flex-grow: 1;
            overflow-y: auto;
            display: flex;
            flex-direction: column;
            justify-content: flex-end;
            padding-bottom: 80px; 
            scrollbar-width: none;
        }
        .output-area::-webkit-scrollbar { display: none; }

        .line { margin: 2px 0; line-height: 1.2; word-break: break-all; }
        .keyword { color: #fff; font-weight: bold; }
        .error { color: var(--terminal-red); text-shadow: 0 0 5px var(--terminal-red); }
        .success { color: var(--terminal-amber); }
        
        .input-line {
            display: flex;
            align-items: center;
            margin-top: 10px;
            border-top: 1px solid #333;
            padding-top: 10px;
            position: relative;
        }
        
        .input-display {
            margin-left: 10px;
            min-height: 1.2em;
            position: relative;
            max-width: 60%;
            overflow: hidden;
        }

        #cmd-input { position: absolute; opacity: 0; top: 0; left: 0; height: 100%; width: 100%; cursor: default; }

        .cursor-block {
            display: inline-block;
            width: 10px;
            height: 1.1em;
            background-color: currentColor;
            vertical-align: middle;
            animation: blink 1s step-end infinite;
        }
        @keyframes blink { 50% { opacity: 0; } }

        .tux-container {
            position: absolute;
            bottom: 25px;
            z-index: 15;
            pointer-events: none;
            transition: bottom 0.2s ease-out;
        }

        .tux-ascii {
            white-space: pre;
            font-weight: bold;
            line-height: 13px;
            font-size: 14px;
            color: inherit;
            text-shadow: inherit;
            transform-origin: bottom center;
        }

        .bubble {
            position: absolute;
            top: -45px;
            left: 50%;
            transform: translateX(-50%) scale(0);
            background: var(--terminal-green);
            color: #000;
            padding: 6px 12px;
            border-radius: 12px;
            font-size: 0.9rem;
            white-space: nowrap;
            opacity: 0;
            transition: all 0.2s;
            box-shadow: 0 0 10px var(--terminal-green);
            z-index: 20;
            font-weight: bold;
        }
        
        .bubble::after {
            content: '';
            position: absolute;
            bottom: -6px;
            left: 50%;
            margin-left: -6px;
            border-width: 6px 6px 0;
            border-style: solid;
            border-color: var(--terminal-green) transparent;
        }

        .bubble.show { transform: translateX(-50%) scale(1); opacity: 1; }

        #matrix-canvas {
            position: absolute;
            top: 0; left: 0; width: 100%; height: 100%;
            z-index: 5; opacity: 0.15; pointer-events: none;
            transition: opacity 2s;
        }

        /* --- EVIL MODE STYLES --- */
        .evil-mode .screen-container {
            background-color: #1a0000;
            animation: shake 0.5s infinite;
        }
        
        .evil-mode .terminal-content {
            color: var(--terminal-red);
            text-shadow: var(--glow-red);
        }

        .evil-mode .bubble {
            background: var(--terminal-red);
            color: #000;
            box-shadow: 0 0 20px var(--terminal-red);
        }
        .evil-mode .bubble::after {
            border-color: var(--terminal-red) transparent;
        }

        .evil-mode #matrix-canvas {
            opacity: 0.4;
        }

        @keyframes shake {
            0% { transform: translate(1px, 1px) rotate(0deg); }
            10% { transform: translate(-1px, -2px) rotate(-1deg); }
            20% { transform: translate(-3px, 0px) rotate(1deg); }
            30% { transform: translate(3px, 2px) rotate(0deg); }
            40% { transform: translate(1px, -1px) rotate(1deg); }
            50% { transform: translate(-1px, 2px) rotate(-1deg); }
            60% { transform: translate(-3px, 1px) rotate(0deg); }
            70% { transform: translate(3px, 1px) rotate(-1deg); }
            80% { transform: translate(-1px, -1px) rotate(1deg); }
            90% { transform: translate(1px, 2px) rotate(0deg); }
            100% { transform: translate(1px, -2px) rotate(-1deg); }
        }
      `}</style>

      <div className="monitor-casing tux-terminal-container" ref={containerRef}>
        <div className={`screen-container ${mounted ? 'monitor-on' : ''}`} ref={screenRef}>
          <div className="scanlines"></div>
          <div className="crt-flicker"></div>
          <div className="vignette"></div>
          
          <canvas id="matrix-canvas" ref={canvasRef}></canvas>

          <div className="terminal-content" onClick={handleTerminalClick}>
            <div className="output-area" ref={outputRef}>
              {outputLines.map((line, i) => (
                <div 
                  key={i} 
                  className={`line ${line.type}`} 
                  dangerouslySetInnerHTML={{ __html: line.text }} 
                />
              ))}
            </div>
            
            <div className="input-line">
              <span className="prompt-sign" style={{ color: 'inherit' }}>tux@system:~$</span>
              <span className="input-display">
                {inputValue.replace(/ /g, '\u00A0')}
                <span className="cursor-block"></span>
              </span>
              <input 
                type="text" 
                id="cmd-input" 
                ref={inputRef}
                autoComplete="off" 
                autoFocus 
                value={inputValue}
                onChange={handleInput}
                onKeyDown={handleKeyDown}
              />
            </div>

            <div className="tux-container" ref={tuxRef}>
              <div className="bubble" ref={bubbleRef}>Ready!</div>
              <div className="tux-ascii" ref={artRef}></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}