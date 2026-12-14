
import React, { useState, useEffect, useRef } from 'react';

interface WelcomeScreenProps {
  onStart: () => void;
  visible: boolean;
  isFirstTime?: boolean;
}

// Helper to get distance
const dist = (x1: number, y1: number, x2: number, y2: number) => Math.hypot(x1 - x2, y1 - y2);

// --- Organic Blob (Background) ---
class OrganicBlob {
  x: number;
  y: number;
  vx: number;
  vy: number;
  initialRadius: number;
  radius: number;
  color: string;
  angle: number;
  wobbleSpeed: number;
  anchorX: number;
  anchorY: number;

  constructor(x: number, y: number, color: string, r: number) {
    this.x = x;
    this.y = y;
    this.anchorX = x;
    this.anchorY = y;
    this.vx = 0;
    this.vy = 0;
    this.initialRadius = r;
    this.radius = r;
    this.color = color;
    this.angle = Math.random() * Math.PI * 2;
    this.wobbleSpeed = Math.random() * 0.02 + 0.01;
  }

  update(width: number, height: number, shockwave: {x: number, y: number, strength: number, radius: number}, mouse: {x: number, y: number, vx: number, vy: number}) {
    // 1. Natural Drift
    const dx = this.anchorX - this.x;
    const dy = this.anchorY - this.y;
    this.vx += dx * 0.0005;
    this.vy += dy * 0.0005;

    // 2. MOUSE INTERACTION
    const dMouse = dist(this.x, this.y, mouse.x, mouse.y);
    const mouseRadius = 350;
    if (dMouse < mouseRadius) {
        const force = (mouseRadius - dMouse) / mouseRadius;
        const angle = Math.atan2(this.y - mouse.y, this.x - mouse.x);
        this.vx += Math.cos(angle) * force * 0.5;
        this.vy += Math.sin(angle) * force * 0.5;
        this.vx += mouse.vx * 0.02 * force;
        this.vy += mouse.vy * 0.02 * force;
    }

    // 3. Shockwave Interaction
    if (shockwave.strength > 0.01) {
        const d = dist(this.x, this.y, shockwave.x, shockwave.y);
        const interactionDist = shockwave.radius + this.radius;
        
        if (d < interactionDist && d > interactionDist - 300) {
            const force = (interactionDist - d) / interactionDist;
            const angle = Math.atan2(this.y - shockwave.y, this.x - shockwave.x);
            
            // Strong push on blobs to clear the way
            this.vx += Math.cos(angle) * force * shockwave.strength * 5;
            this.vy += Math.sin(angle) * force * shockwave.strength * 5;
            this.radius = this.initialRadius * (1 - (force * 0.2 * shockwave.strength));
        }
    }

    // 4. WALL REPULSION
    const margin = this.radius * 0.5; 
    const repulsionStrength = 0.8;
    
    if (this.x < margin) this.vx += repulsionStrength;
    if (this.x > width - margin) this.vx -= repulsionStrength;
    if (this.y < margin) this.vy += repulsionStrength;
    if (this.y > height - margin) this.vy -= repulsionStrength;


    this.radius += (this.initialRadius - this.radius) * 0.05;

    this.vx *= 0.96;
    this.vy *= 0.96;
    this.x += this.vx;
    this.y += this.vy;
    this.angle += this.wobbleSpeed;
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = this.color;
    ctx.beginPath();
    for (let i = 0; i <= Math.PI * 2; i += 0.1) {
      const rOffset = Math.sin(i * 3 + this.angle) * 20 + Math.cos(i * 5 - this.angle) * 15;
      const r = this.radius + rOffset;
      const x = this.x + Math.cos(i) * r;
      const y = this.y + Math.sin(i) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }
}

// --- Ink Particle ---
class InkParticle {
  x: number;
  y: number;
  size: number;
  targetSize: number;
  life: number;
  maxLife: number;
  color: string;
  vx: number;
  vy: number;
  type: 'passive' | 'cursor' | 'burst'; 
  friction: number;

  constructor(x: number, y: number, color: string, size: number, vx: number, vy: number, type: 'passive' | 'cursor' | 'burst') {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.color = color;
    this.type = type;
    
    if (type === 'burst') {
        this.size = size * 0.2; 
        this.targetSize = size * 5.0; 
        this.maxLife = Math.random() * 1.5 + 2.0; 
        this.friction = Math.random() * 0.06 + 0.82; 
    } else if (type === 'passive') {
        this.size = size;
        this.targetSize = size * 1.5;
        this.maxLife = Math.random() * 1 + 1;
        this.friction = 0.60;
    } else {
        // Cursor
        this.size = size;
        this.targetSize = size * 1.2;
        this.maxLife = 2.5;
        this.friction = 0.92;
    }
    this.life = this.maxLife;
  }

  update(width: number, height: number, shockwave: any, mouse: any, blobs: OrganicBlob[]) {
    let currentFriction = this.friction;

    for (const blob of blobs) {
        if (dist(this.x, this.y, blob.x, blob.y) < blob.radius) {
            currentFriction *= 0.95; 
        }
    }

    this.vx *= currentFriction;
    this.vy *= currentFriction;

    const dMouse = dist(this.x, this.y, mouse.x, mouse.y);
    const mouseInfluenceRadius = 220;
    
    if (dMouse < mouseInfluenceRadius) {
        const influence = (mouseInfluenceRadius - dMouse) / mouseInfluenceRadius;
        const mouseSpeed = Math.hypot(mouse.vx, mouse.vy);
        
        if (mouseSpeed > 1) {
            this.vx += mouse.vx * influence * 0.05; 
            this.vy += mouse.vy * influence * 0.05;
            this.vx += (Math.random() - 0.5) * mouseSpeed * influence * 0.1;
            this.vy += (Math.random() - 0.5) * mouseSpeed * influence * 0.1;
        }
    }

    if (shockwave.strength > 0.01) {
        const dShock = dist(this.x, this.y, shockwave.x, shockwave.y);
        if (dShock < shockwave.radius && dShock > shockwave.radius - 200) {
            const force = (shockwave.radius - dShock) / shockwave.radius;
            const angle = Math.atan2(this.y - shockwave.y, this.x - shockwave.x);
            const blastPower = 5 * shockwave.strength * force; 
            this.vx += Math.cos(angle) * blastPower;
            this.vy += Math.sin(angle) * blastPower;
        }
    }

    const btnX = width / 2;
    const btnY = height / 2 + 120;
    const distToBtn = dist(this.x, this.y, btnX, btnY);
    if (distToBtn < 200 && shockwave.strength < 1) {
        const angle = Math.atan2(this.y - btnY, this.x - btnX);
        const force = (200 - distToBtn) / 200;
        this.vx += Math.cos(angle) * force * 0.08; 
        this.vy += Math.sin(angle) * force * 0.08;
    }

    if (Math.abs(this.vx) < 0.2 && Math.abs(this.vy) < 0.2) {
        this.vx += (Math.random() - 0.5) * 0.05;
        this.vy += (Math.random() - 0.5) * 0.05;
    }

    if (this.x < 0 || this.x > width) {
        this.vx *= -0.5; 
        this.x = Math.max(0, Math.min(width, this.x));
    }
    if (this.y < 0 || this.y > height) {
        this.vy *= -0.5;
        this.y = Math.max(0, Math.min(height, this.y));
    }

    this.x += this.vx;
    this.y += this.vy;

    if (this.size < this.targetSize) {
        this.size += (this.targetSize - this.size) * 0.02;
    }

    this.life -= 0.015;
  }

  draw(ctx: CanvasRenderingContext2D) {
    if (this.life <= 0) return;
    const alpha = Math.min(1, this.life / (this.maxLife * 0.5));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onStart, visible, isFirstTime = false }) => {
  const [shouldRender, setShouldRender] = useState(visible);
  const [isButtonHovered, setIsButtonHovered] = useState(false);
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const titleWrapperRef = useRef<HTMLDivElement>(null);

  const mouseRef = useRef({ x: 0, y: 0, vx: 0, vy: 0 });
  const lastMouseRef = useRef({ x: 0, y: 0 });
  
  const blobsRef = useRef<OrganicBlob[]>([]);
  const inkRef = useRef<InkParticle[]>([]);
  const shockwaveRef = useRef({ x: 0, y: 0, strength: 0, radius: 0 });
  const lastBurstTimeRef = useRef(0);

  useEffect(() => {
    if (!visible) {
      const timer = setTimeout(() => setShouldRender(false), 800);
      return () => clearTimeout(timer);
    }
    setShouldRender(true);
  }, [visible]);

  const triggerBurst = () => {
    if (!canvasRef.current) return;
    const width = window.innerWidth;
    const height = window.innerHeight;
    const btnX = width / 2;
    const btnY = height / 2 + 120; 

    shockwaveRef.current = { x: btnX, y: btnY, strength: 3.5, radius: 120 };

    const particleCount = 450; 
    
    for(let i=0; i<particleCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 12 + 2; 
        
        const vx = Math.cos(angle) * speed;
        const vy = Math.sin(angle) * speed;
        
        const colors = ['rgba(79, 70, 229, 0.9)', 'rgba(99, 102, 241, 0.9)', 'rgba(67, 56, 202, 0.9)'];
        const color = colors[Math.floor(Math.random() * colors.length)];
        
        const size = Math.random() * 8 + 3;
        
        const jitterX = (Math.random() - 0.5) * 10;
        const jitterY = (Math.random() - 0.5) * 10;
        
        inkRef.current.push(new InkParticle(btnX + jitterX, btnY + jitterY, color, size, vx, vy, 'burst'));
    }
  };

  useEffect(() => {
     if (isButtonHovered) {
         const now = Date.now();
         if (now - lastBurstTimeRef.current > 1200) {
             triggerBurst();
             lastBurstTimeRef.current = now;
         }
     }
  }, [isButtonHovered]);

  useEffect(() => {
    if (!shouldRender) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;

    if (blobsRef.current.length === 0) {
        blobsRef.current = [
            new OrganicBlob(width * 0.2, height * 0.3, 'rgba(0, 122, 255, 0.4)', 250),
            new OrganicBlob(width * 0.8, height * 0.6, 'rgba(139, 92, 246, 0.4)', 300),
            new OrganicBlob(width * 0.5, height * 0.8, 'rgba(236, 72, 153, 0.3)', 200),
        ];
    }

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width;
      canvas.height = height;
    };
    window.addEventListener('resize', resize);
    resize();

    const handleMouseMove = (e: MouseEvent) => {
      const vx = e.clientX - lastMouseRef.current.x;
      const vy = e.clientY - lastMouseRef.current.y;
      
      mouseRef.current = { x: e.clientX, y: e.clientY, vx, vy };
      lastMouseRef.current = { x: e.clientX, y: e.clientY };

      const speed = Math.hypot(vx, vy);
      if (speed > 2) {
          const jitter = 5;
          const spawnX = e.clientX + (Math.random() - 0.5) * jitter;
          const spawnY = e.clientY + (Math.random() - 0.5) * jitter;
          const size = Math.random() * 10 + 10;
          const pVx = vx * 0.2 + (Math.random() - 0.5) * 2;
          const pVy = vy * 0.2 + (Math.random() - 0.5) * 2;
          inkRef.current.push(new InkParticle(spawnX, spawnY, 'rgba(59, 130, 246, 0.5)', size, pVx, pVy, 'cursor'));
      }

      if (titleWrapperRef.current) {
          const rect = titleWrapperRef.current.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          titleWrapperRef.current.style.setProperty('--x', `${x}px`);
          titleWrapperRef.current.style.setProperty('--y', `${y}px`);
      }
    };
    window.addEventListener('mousemove', handleMouseMove);

    let animationFrameId: number;

    const animate = () => {
      ctx.clearRect(0, 0, width, height);
      
      if (shockwaveRef.current.strength > 0) {
          shockwaveRef.current.strength *= 0.94; 
          shockwaveRef.current.radius += 50; 
          if (shockwaveRef.current.strength < 0.01) shockwaveRef.current.strength = 0;
      }

      const titleY = 170;
      const titleX = width / 2;
      const textWidth = 600;
      
      if (Math.random() < 0.4) {
          const offsetX = (Math.random() - 0.5) * textWidth;
          const offsetY = (Math.random() - 0.5) * 60;
          const size = Math.random() * 3 + 2;
          const vx = (Math.random() - 0.5) * 0.1;
          const vy = Math.random() * 0.5; 
          
          inkRef.current.push(new InkParticle(titleX + offsetX, titleY + offsetY, 'rgba(15, 23, 42, 0.6)', size, vx, vy, 'passive'));
      }

      blobsRef.current.forEach(blob => {
        blob.update(width, height, shockwaveRef.current, mouseRef.current);
        blob.draw(ctx);
      });

      for (let i = inkRef.current.length - 1; i >= 0; i--) {
        const p = inkRef.current[i];
        p.update(width, height, shockwaveRef.current, mouseRef.current, blobsRef.current);
        p.draw(ctx);
        if (p.life <= 0) inkRef.current.splice(i, 1);
      }

      mouseRef.current.vx *= 0.8;
      mouseRef.current.vy *= 0.8;

      animationFrameId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', handleMouseMove);
      cancelAnimationFrame(animationFrameId);
    };
  }, [shouldRender]);

  if (!shouldRender) return null;

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center bg-[#fdfdfd] text-slate-900 transition-opacity duration-700 overflow-hidden ${visible ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
      
      {/* Liquid Filter */}
      <canvas 
        ref={canvasRef} 
        className="absolute inset-0 z-0 mix-blend-multiply opacity-80"
        style={{ filter: 'blur(25px) contrast(140%)' }} 
      />

      {/* Noise */}
      <div className="absolute inset-0 pointer-events-none z-10 opacity-[0.08] mix-blend-overlay" 
           style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.7' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")` }} 
      />

      {/* Content */}
      <div className="relative z-20 text-center space-y-12 p-12 max-w-3xl flex flex-col items-center">
        
        {/* Double Layer Title - Using CSS Grid for perfect stacking to avoid offset */}
        <div ref={titleWrapperRef} className="grid place-items-center relative select-none pointer-events-none py-8 px-4">
            {/* Base Layer: Dark and Solid */}
            <h1 className="col-start-1 row-start-1 text-8xl font-neighbor font-black tracking-tighter text-slate-900 m-0 p-0 leading-[0.85]">
              Éditeur<br/>de Signature
            </h1>

            {/* Shine Layer: Thicker, Progressive Glow */}
            <h1 
                className="col-start-1 row-start-1 text-8xl font-neighbor font-black tracking-tighter m-0 p-0 leading-[0.85] z-10"
                style={{
                    color: 'transparent',
                    // Thicker stroke for visibility
                    WebkitTextStroke: '3px rgba(255,255,255,0.4)', 
                    // Progressive glow using drop-shadow
                    filter: 'drop-shadow(0 0 5px rgba(255,255,255,0.6))', 
                    // Smoother mask gradient
                    maskImage: 'radial-gradient(circle 350px at var(--x, 50%) var(--y, 50%), black 0%, transparent 60%)',
                    WebkitMaskImage: 'radial-gradient(circle 350px at var(--x, 50%) var(--y, 50%), black 0%, transparent 60%)',
                }}
            >
              Éditeur<br/>de Signature
            </h1>
        </div>
        
        {/* Description: Uses mix-blend-multiply to darken significantly when ink passes behind */}
        <p className="text-xl text-slate-800 font-light leading-relaxed max-w-xl mx-auto backdrop-blur-[0px] mix-blend-multiply">
           Créez, personnalisez et exportez une signature email professionnelle et élégante en quelques secondes.
        </p>

        <div className="pt-8 flex flex-col items-center gap-3">
            <button
                onClick={() => {
                    triggerBurst();
                    onStart();
                }}
                onMouseEnter={() => setIsButtonHovered(true)}
                onMouseLeave={() => setIsButtonHovered(false)}
                className={`group relative px-14 py-6 rounded-2xl font-medium text-lg shadow-2xl transition-all duration-300 hover:scale-105 active:scale-95 overflow-hidden ring-1 ring-white/20
                    ${isButtonHovered ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-white'}
                `}
            >
                <div className={`absolute inset-0 bg-gradient-to-r transition-opacity duration-500 ${isButtonHovered ? 'from-indigo-500 via-purple-500 to-indigo-500 opacity-100' : 'from-slate-800 via-slate-900 to-slate-800 opacity-100'}`} />
                <span className="relative z-10 flex items-center gap-3">
                    Commencer
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="group-hover:translate-x-1 transition-transform"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
                </span>
            </button>
            {isFirstTime && (
                <p className="text-xs font-medium text-slate-500/85 tracking-wide">
                    Visite guidée interactive incluse au démarrage
                </p>
            )}
        </div>
      </div>
      
      {/* Linked Footer with Stacked Names */}
      <div className="absolute bottom-8 z-20 flex flex-col items-center gap-1 mix-blend-multiply">
          <a 
            href="https://www.linkedin.com/in/louis-claudepierre/" 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-[10px] uppercase tracking-[0.25em] text-slate-400 font-medium hover:text-indigo-600 transition-colors cursor-pointer"
          >
            Loyus Créations © 2026
          </a>
          <span className="text-[9px] uppercase tracking-widest text-slate-300 font-medium">
             Loyus Création
          </span>
      </div>
    </div>
  );
};
