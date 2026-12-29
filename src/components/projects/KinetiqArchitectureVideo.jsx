import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Pause, Play, Repeat, RotateCcw, Film, SkipBack, SkipForward } from 'lucide-react';
import Card from '../ui/Card';

// Exact SVG edge paths matching the KINETIQ architecture diagram (viewBox: 0 0 1280 395).
const EDGES = {
  pagesToGifs: 'M 138 144 L 153 144 L 153 88 L 168 88',
  pagesToVoice: 'M 138 152 L 168 152',
  pagesToQueue: 'M 138 160 L 153 160 L 153 220 L 168 220',
  queueToBridge: 'M 326 220 L 360 220',
  bridgeToHeaders: 'M 506 220 L 536 220',
  headersToAuth: 'M 654 220 L 674 220',
  authToDbDirect: 'M 806 202 L 818 202 L 818 106 L 1036 106 L 1036 171 L 1054 171',
  authToWorkout: 'M 806 212 L 820 212 L 820 152 L 832 152',
  workoutToDb: 'M 998 152 L 1024 152 L 1024 181 L 1054 181',
  authToLlm: 'M 806 222 L 832 222',
  llmToDb: 'M 998 222 L 1024 222 L 1024 191 L 1054 191',
  authToBlob: 'M 806 238 L 818 238 L 818 274 L 1054 274',
  remindersToDb: 'M 998 324 L 1044 324 L 1044 202 L 1054 202',
};

const SCENES = [
  {
    id: 'client',
    chip: 'Pages & Timers',
    title: 'Client Entry · Pages & Timers',
    durationMs: 3000,
    color: '#38BDF8',
    groups: ['client'],
    nodes: ['pages'],
    edges: [],
    packets: [],
    caption:
      'The React 19 PWA renders workout pages, interval timers, and set logging controls directly in the browser.',
  },
  {
    id: 'media-voice',
    chip: 'Media & Voice',
    title: 'Local Media & Voice Coach',
    durationMs: 3600,
    color: '#38BDF8',
    groups: ['client'],
    nodes: ['pages', 'gifs', 'voice'],
    edges: ['pagesToGifs', 'pagesToVoice'],
    packets: [
      { edge: 'pagesToGifs', delay: 0, color: '#38BDF8' },
      { edge: 'pagesToVoice', delay: 0.16, color: '#55D6C8' },
    ],
    caption:
      'Exercise visuals stream from local public-domain GIFs and a muted showcase MP4 while the built-in Web Speech API powers the Female/Male voice coach.',
  },
  {
    id: 'queue',
    chip: 'Offline Queue',
    title: 'Service Worker + Offline Set Queue',
    durationMs: 3600,
    color: '#38BDF8',
    groups: ['client'],
    nodes: ['pages', 'queue'],
    edges: ['pagesToQueue'],
    packets: [{ edge: 'pagesToQueue', delay: 0, color: '#38BDF8' }],
    caption:
      'Workout sets are written to the localStorage offline queue managed by the custom Service Worker (sw.js) so logging keeps working without connectivity.',
  },
  {
    id: 'transport',
    chip: 'Edge Guards',
    title: 'HTTPS Transport & Edge Guards',
    durationMs: 3800,
    color: '#55D6C8',
    groups: ['client', 'api'],
    nodes: ['queue', 'bridge', 'headers'],
    edges: ['queueToBridge', 'bridgeToHeaders'],
    packets: [
      { edge: 'queueToBridge', delay: 0, color: '#55D6C8', span: 0.45 },
      { edge: 'bridgeToHeaders', delay: 0.45, color: '#55D6C8', span: 0.5 },
    ],
    caption:
      'On reconnect, queued events sync over HTTPS with tRPC 11 + SuperJSON (carrying clientEventId) through CSP/security headers, rate limiting, and Cloudflare Turnstile.',
  },
  {
    id: 'auth',
    chip: 'Auth & OTP',
    title: 'JWT Session & Identity Verification',
    durationMs: 3600,
    color: '#55D6C8',
    groups: ['api'],
    nodes: ['headers', 'auth'],
    edges: ['headersToAuth'],
    packets: [{ edge: 'headersToAuth', delay: 0, color: '#55D6C8' }],
    caption:
      'The Express 4 + tRPC 11 handler validates 7-day HTTP-only JWT cookies (jose 6) with sessionVersion (sv) revocation alongside Google OAuth and SMTP OTP flows.',
  },
  {
    id: 'workout-db',
    chip: 'Workout Engine',
    title: 'Deterministic Engine & Neon PostgreSQL',
    durationMs: 4200,
    color: '#34D399',
    groups: ['api', 'cloud'],
    nodes: ['auth', 'workout', 'neon'],
    edges: ['authToDbDirect', 'authToWorkout', 'workoutToDb'],
    packets: [
      { edge: 'authToDbDirect', delay: 0, color: '#34D399', span: 0.9 },
      { edge: 'authToWorkout', delay: 0.05, color: '#34D399', span: 0.4 },
      { edge: 'workoutToDb', delay: 0.48, color: '#34D399', span: 0.48 },
    ],
    caption:
      'Authenticated requests either access Neon Serverless PostgreSQL (9 Drizzle tables) directly or run through the Deterministic Workout Engine before persisting.',
  },
  {
    id: 'llm',
    chip: 'LLM Failover',
    title: 'AI Coaching Failover Chain',
    durationMs: 4000,
    color: '#A78BFA',
    groups: ['api', 'cloud'],
    nodes: ['auth', 'llm', 'neon'],
    edges: ['authToLlm', 'llmToDb'],
    packets: [
      { edge: 'authToLlm', delay: 0, color: '#A78BFA', span: 0.45 },
      { edge: 'llmToDb', delay: 0.48, color: '#A78BFA', span: 0.48 },
    ],
    caption:
      'AI coaching requests execute through the ordered failover chain (Gemini → OpenAI → Gateway) and persist resulting coaching state in Neon PostgreSQL.',
  },
  {
    id: 'storage-alerts',
    chip: 'Blob & Alerts',
    title: 'Vercel Blob Storage & Scheduled Alerts',
    durationMs: 4000,
    color: '#FBBF24',
    groups: ['api', 'cloud'],
    nodes: ['auth', 'blob', 'reminders', 'neon'],
    edges: ['authToBlob', 'remindersToDb'],
    packets: [
      { edge: 'authToBlob', delay: 0, color: '#FBBF24', span: 0.9 },
      { edge: 'remindersToDb', delay: 0.14, color: '#55D6C8', span: 0.8 },
    ],
    caption:
      'Uploaded media persists in Vercel Blob Storage, while Scheduled Reminders & Streak Alerts coordinate schedule state against Neon Serverless PostgreSQL.',
  },
];

const SPEEDS = [0.75, 1, 1.5];

const TOTAL_DURATION_MS = SCENES.reduce((sum, s) => sum + s.durationMs, 0);

const CylinderNode = ({ x, y, w, h, lines, active, color }) => {
  const rx = w / 2;
  const ry = 8;
  const topY = y + ry;
  const botY = y + h - ry;
  const bodyPath = `M ${x} ${topY} L ${x} ${botY} A ${rx} ${ry} 0 0 0 ${x + w} ${botY} L ${x + w} ${topY}`;

  return (
    <g>
      {active && (
        <rect
          x={x - 4}
          y={y - 4}
          width={w + 8}
          height={h + 8}
          rx={14}
          fill="none"
          stroke={color}
          strokeWidth={1.6}
          opacity={0.65}
          className="animate-pulse"
        />
      )}
      <path
        d={`${bodyPath} A ${rx} ${ry} 0 0 1 ${x} ${topY} Z`}
        className={active ? 'fill-[#E6F7F5] dark:fill-[#1A252D]' : 'fill-[#EEF2F6] dark:fill-[#22252B]'}
        stroke={active ? color : undefined}
        strokeWidth={active ? 1.8 : 1.1}
        style={!active ? { stroke: 'rgba(148,163,184,0.38)' } : undefined}
      />
      <ellipse
        cx={x + rx}
        cy={topY}
        rx={rx}
        ry={ry}
        className={active ? 'fill-[#D7F1EE] dark:fill-[#20303B]' : 'fill-[#E2E8F0] dark:fill-[#2A2E36]'}
        stroke={active ? color : undefined}
        strokeWidth={active ? 1.5 : 1}
        style={!active ? { stroke: 'rgba(148,163,184,0.38)' } : undefined}
      />
      {lines.map((line, i) => (
        <text
          key={line}
          x={x + rx}
          y={topY + (botY - topY) / 2 + 5 + (i - (lines.length - 1) / 2) * 14}
          textAnchor="middle"
          className="fill-[#17202B] dark:fill-[#F1F5F9] font-mono"
          fontSize={9.1}
          fontWeight={active ? 700 : 600}
        >
          {line}
        </text>
      ))}
    </g>
  );
};

const BoxNode = ({ x, y, w, h, lines, active, color, fontSize = 10.2 }) => (
  <g>
    {active && (
      <rect
        x={x - 3}
        y={y - 3}
        width={w + 6}
        height={h + 6}
        rx={9}
        fill="none"
        stroke={color}
        strokeWidth={1.6}
        opacity={0.7}
        className="animate-pulse"
      />
    )}
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      rx={6}
      className={active ? 'fill-[#E6F7F5] dark:fill-[#1B2730]' : 'fill-[#EEF2F6] dark:fill-[#22252B]'}
      stroke={active ? color : undefined}
      strokeWidth={active ? 1.8 : 1.1}
      style={!active ? { stroke: 'rgba(148,163,184,0.38)' } : undefined}
    />
    {lines.map((line, i) => (
      <text
        key={line}
        x={x + w / 2}
        y={y + h / 2 + 3.5 + (i - (lines.length - 1) / 2) * 13}
        textAnchor="middle"
        className="fill-[#17202B] dark:fill-[#F1F5F9] font-mono"
        fontSize={fontSize}
        fontWeight={active ? 700 : 600}
      >
        {line}
      </text>
    ))}
  </g>
);

const getSceneAtTime = (elapsedMs) => {
  let acc = 0;
  for (let i = 0; i < SCENES.length; i++) {
    const start = acc;
    const end = acc + SCENES[i].durationMs;
    if (elapsedMs < end || i === SCENES.length - 1) {
      const localProgress = Math.min(1, Math.max(0, (elapsedMs - start) / SCENES[i].durationMs));
      return { index: i, scene: SCENES[i], localProgress };
    }
    acc = end;
  }
  return { index: 0, scene: SCENES[0], localProgress: 0 };
};

const getSceneStartMs = (sceneIndex) =>
  SCENES.slice(0, sceneIndex).reduce((sum, s) => sum + s.durationMs, 0);

export const KinetiqArchitectureVideo = () => {
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const [isPlaying, setIsPlaying] = useState(!prefersReducedMotion);
  const [loop, setLoop] = useState(true);
  const [speedIdx, setSpeedIdx] = useState(1); // 1x default
  const [elapsedMs, setElapsedMs] = useState(0);
  const [packetPoints, setPacketPoints] = useState([]);

  const pathRefs = useRef({});
  const lastFrameRef = useRef(null);
  const speed = SPEEDS[speedIdx];

  const { index: sceneIndex, scene, localProgress } = useMemo(
    () => getSceneAtTime(elapsedMs),
    [elapsedMs]
  );

  // Advance timeline smoothly like a video player
  useEffect(() => {
    if (!isPlaying) {
      lastFrameRef.current = null;
      return undefined;
    }

    let rafId;
    const tick = (now) => {
      if (lastFrameRef.current == null) {
        lastFrameRef.current = now;
      }
      const delta = (now - lastFrameRef.current) * speed;
      lastFrameRef.current = now;

      setElapsedMs((prev) => {
        const next = prev + delta;
        if (next >= TOTAL_DURATION_MS) {
          if (loop) return next % TOTAL_DURATION_MS;
          setIsPlaying(false);
          return TOTAL_DURATION_MS - 1;
        }
        return next;
      });

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, loop, speed]);

  // Compute live coordinates of glowing data packets along their SVG paths
  useEffect(() => {
    if (!scene.packets.length) {
      setPacketPoints([]);
      return;
    }

    const pts = [];
    for (const pkt of scene.packets) {
      const pathEl = pathRefs.current[pkt.edge];
      if (!pathEl || typeof pathEl.getTotalLength !== 'function') continue;

      const span = pkt.span ?? 0.85;
      const start = pkt.delay ?? 0;
      const rawT = (localProgress - start) / span;
      if (rawT < 0 || rawT > 1) continue;

      const easedT = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
      const totalLen = pathEl.getTotalLength();
      const pt = pathEl.getPointAtLength(easedT * totalLen);
      pts.push({ key: pkt.edge, x: pt.x, y: pt.y, color: pkt.color });
    }
    setPacketPoints(pts);
  }, [localProgress, scene]);

  const progressPct = Math.min(100, Math.max(0, (elapsedMs / TOTAL_DURATION_MS) * 100));

  const jumpToScene = (idx) => {
    const clamped = Math.max(0, Math.min(SCENES.length - 1, idx));
    setElapsedMs(getSceneStartMs(clamped) + 120);
  };

  const handleTogglePlay = () => {
    if (elapsedMs >= TOTAL_DURATION_MS - 10) {
      setElapsedMs(0);
      setIsPlaying(true);
      return;
    }
    setIsPlaying((prev) => !prev);
  };

  const handleReplay = () => {
    setElapsedMs(0);
    setIsPlaying(true);
  };

  const handleScrub = (e) => {
    const pct = Number(e.target.value);
    setElapsedMs((pct / 100) * TOTAL_DURATION_MS);
  };

  const activeGroups = new Set(scene.groups);
  const activeNodes = new Set(scene.nodes);
  const activeEdges = new Set(scene.edges);

  const fmtTime = (ms) => {
    const sec = Math.floor(ms / 1000);
    return `00:${String(sec).padStart(2, '0')}`;
  };

  return (
    <Card hoverEffect={false} className="p-5 sm:p-7 space-y-5">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-900/[0.08] dark:border-white/[0.08]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#087F79]/10 dark:bg-[#55D6C8]/15 text-[#087F79] dark:text-[#55D6C8] flex items-center justify-center shrink-0">
            <Film className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-xs font-mono font-bold uppercase tracking-widest text-[#087F79] dark:text-[#55D6C8]">
              00 / Simulated Architecture Walkthrough
            </h2>
            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              Interactive packet-flow simulation of the KINETIQ system architecture
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 font-mono text-[10px]">
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full liquid-glass-well font-bold"
            style={{ color: isPlaying ? scene.color : undefined }}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${isPlaying ? 'animate-pulse' : 'bg-slate-400'}`}
              style={isPlaying ? { backgroundColor: scene.color } : undefined}
            />
            {isPlaying ? 'SIMULATING' : 'PAUSED'}
          </span>
          <span className="px-2.5 py-1 rounded-full liquid-glass-well font-bold text-slate-700 dark:text-slate-200 tabular-nums">
            SCENE {String(sceneIndex + 1).padStart(2, '0')} / {String(SCENES.length).padStart(2, '0')}
          </span>
        </div>
      </div>

      {/* Animated Architecture Viewport */}
      <div className="rounded-2xl border border-slate-900/10 dark:border-white/10 bg-[#F8FAFC] dark:bg-[#111317] p-3 sm:p-5 overflow-x-auto">
        <svg
          viewBox="0 0 1280 395"
          className="w-full min-w-[780px] h-auto block select-none"
          role="img"
          aria-label="Animated KINETIQ system architecture flow from React 19 PWA through Vercel Serverless API to Neon PostgreSQL and Vercel Blob Storage"
        >
          <defs>
            <marker
              id="kq-arrow"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="rgba(148,163,184,0.68)" />
            </marker>
            <marker
              id="kq-arrow-active"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6.5"
              markerHeight="6.5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={scene.color} />
            </marker>
            <filter id="kq-glow" x="-100%" y="-100%" width="300%" height="300%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Group 1: Client · React 19 PWA */}
          <rect
            x={18}
            y={24}
            width={324}
            height={252}
            rx={6}
            fill="rgba(148,163,184,0.035)"
            stroke={activeGroups.has('client') ? scene.color : 'rgba(148,163,184,0.28)'}
            strokeWidth={activeGroups.has('client') ? 1.5 : 1}
          />
          <rect x={18} y={24} width={324} height={24} rx={6} fill="rgba(148,163,184,0.08)" />
          <text x={30} y={40} className="fill-[#334155] dark:fill-[#CBD5E1] font-mono" fontSize={10.5} fontWeight={700}>
            Client · React 19 PWA
          </text>

          {/* Group 2: Vercel Serverless API · Express 4 + tRPC 11 */}
          <rect
            x={520}
            y={88}
            width={494}
            height={286}
            rx={6}
            fill="rgba(148,163,184,0.035)"
            stroke={activeGroups.has('api') ? scene.color : 'rgba(148,163,184,0.28)'}
            strokeWidth={activeGroups.has('api') ? 1.5 : 1}
          />
          <rect x={520} y={88} width={494} height={24} rx={6} fill="rgba(148,163,184,0.08)" />
          <text x={532} y={104} className="fill-[#334155] dark:fill-[#CBD5E1] font-mono" fontSize={10.5} fontWeight={700}>
            Vercel Serverless API · Express 4 + tRPC 11
          </text>

          {/* Group 3: Cloud Persistence & Providers */}
          <rect
            x={1038}
            y={120}
            width={224}
            height={210}
            rx={6}
            fill="rgba(148,163,184,0.035)"
            stroke={activeGroups.has('cloud') ? scene.color : 'rgba(148,163,184,0.28)'}
            strokeWidth={activeGroups.has('cloud') ? 1.5 : 1}
          />
          <rect x={1038} y={120} width={224} height={24} rx={6} fill="rgba(148,163,184,0.08)" />
          <text x={1050} y={136} className="fill-[#334155] dark:fill-[#CBD5E1] font-mono" fontSize={10.5} fontWeight={700}>
            Cloud Persistence &amp; Providers
          </text>

          {/* Directed Edges */}
          {Object.entries(EDGES).map(([key, d]) => {
            const isActive = activeEdges.has(key);
            return (
              <path
                key={key}
                ref={(el) => {
                  if (el) pathRefs.current[key] = el;
                }}
                d={d}
                fill="none"
                stroke={isActive ? scene.color : 'rgba(148,163,184,0.42)'}
                strokeWidth={isActive ? 2.2 : 1.15}
                strokeDasharray={isActive ? '6 5' : undefined}
                markerEnd={isActive ? 'url(#kq-arrow-active)' : 'url(#kq-arrow)'}
                style={{ transition: 'stroke 0.25s ease, stroke-width 0.25s ease' }}
              />
            );
          })}

          {/* Group 1 Nodes */}
          <BoxNode
            x={34}
            y={128}
            w={104}
            h={48}
            lines={['Pages &', 'Timers']}
            active={activeNodes.has('pages')}
            color={scene.color}
          />
          <BoxNode
            x={168}
            y={66}
            w={158}
            h={44}
            lines={['Local GIFs & Muted MP4']}
            fontSize={9.6}
            active={activeNodes.has('gifs')}
            color={scene.color}
          />
          <BoxNode
            x={168}
            y={130}
            w={158}
            h={44}
            lines={['Voice Coach', '(Web Speech API)']}
            fontSize={9.6}
            active={activeNodes.has('voice')}
            color={scene.color}
          />
          <BoxNode
            x={168}
            y={194}
            w={158}
            h={52}
            lines={['Service Worker +', 'localStorage Queue']}
            fontSize={9.6}
            active={activeNodes.has('queue')}
            color={scene.color}
          />

          {/* Bridge Pill */}
          <BoxNode
            x={360}
            y={201}
            w={146}
            h={38}
            lines={['HTTPS + SuperJSON', '(clientEventId)']}
            fontSize={8.8}
            active={activeNodes.has('bridge')}
            color={scene.color}
          />

          {/* Group 2 Nodes */}
          <BoxNode
            x={536}
            y={194}
            w={118}
            h={52}
            lines={['Headers +', 'Rate Limit +', 'Turnstile']}
            fontSize={9.1}
            active={activeNodes.has('headers')}
            color={scene.color}
          />
          <BoxNode
            x={674}
            y={188}
            w={132}
            h={64}
            lines={['JWT (jose) + sv Rev.', 'Google OAuth', '+ SMTP OTP']}
            fontSize={8.9}
            active={activeNodes.has('auth')}
            color={scene.color}
          />
          <BoxNode
            x={832}
            y={128}
            w={166}
            h={48}
            lines={['Deterministic', 'Workout Engine']}
            fontSize={9.6}
            active={activeNodes.has('workout')}
            color={scene.color}
          />
          <BoxNode
            x={832}
            y={196}
            w={166}
            h={52}
            lines={['LLM Failover', '(Gemini → OpenAI → GW)']}
            fontSize={9}
            active={activeNodes.has('llm')}
            color={scene.color}
          />
          <BoxNode
            x={832}
            y={298}
            w={166}
            h={52}
            lines={['Scheduled Reminders', '& Streak Alerts']}
            fontSize={9.3}
            active={activeNodes.has('reminders')}
            color={scene.color}
          />

          {/* Group 3 Cylinders */}
          <CylinderNode
            x={1054}
            y={156}
            w={192}
            h={64}
            lines={['Neon Serverless PostgreSQL', '9 Drizzle Tables']}
            active={activeNodes.has('neon')}
            color={scene.color}
          />
          <CylinderNode
            x={1054}
            y={252}
            w={192}
            h={58}
            lines={['Vercel Blob Storage']}
            active={activeNodes.has('blob')}
            color={scene.color}
          />

          {/* Live Animated Data Packets */}
          {packetPoints.map((pkt) => (
            <g key={pkt.key} filter="url(#kq-glow)">
              <circle cx={pkt.x} cy={pkt.y} r={5.5} fill={pkt.color} />
              <circle cx={pkt.x} cy={pkt.y} r={2.2} fill="#FFFFFF" />
            </g>
          ))}
        </svg>
      </div>

      {/* Synchronized Caption Strip */}
      <motion.div
        key={scene.id}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="p-4 rounded-2xl liquid-glass-well space-y-1.5"
      >
        <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
          <span className="font-bold uppercase tracking-wider" style={{ color: scene.color }}>
            {String(sceneIndex + 1).padStart(2, '0')} &middot; {scene.title}
          </span>
          <span className="text-slate-500 dark:text-slate-400 tabular-nums">
            {fmtTime(elapsedMs)} / {fmtTime(TOTAL_DURATION_MS)}
          </span>
        </div>
        <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 font-sans leading-relaxed">
          {scene.caption}
        </p>
      </motion.div>

      {/* Video Timeline Scrubber */}
      <div className="space-y-3">
        <div className="relative w-full h-4 flex items-center group">
          <div className="w-full h-1.5 rounded-full bg-slate-900/15 dark:bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{ width: `${progressPct}%`, backgroundColor: scene.color }}
            />
          </div>
          <div
            className="pointer-events-none absolute w-3.5 h-3.5 rounded-full bg-white border-[2.5px] -translate-x-1/2 shadow-sm group-hover:scale-110 transition-transform"
            style={{ left: `${progressPct}%`, borderColor: scene.color }}
          />
          <input
            type="range"
            min={0}
            max={100}
            step={0.1}
            value={progressPct}
            aria-label="Scrub architecture walkthrough timeline"
            onChange={handleScrub}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
        </div>

        {/* Transport Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => jumpToScene(sceneIndex - 1)}
              aria-label="Previous architecture scene"
              className="p-2 rounded-full liquid-glass-well text-slate-700 dark:text-slate-200 hover:opacity-80 transition-opacity cursor-pointer"
            >
              <SkipBack className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? 'Pause simulation' : 'Play simulation'}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full liquid-btn-primary font-mono text-[10px] font-bold uppercase tracking-wider cursor-pointer"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" aria-hidden="true" /> : <Play className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              onClick={() => jumpToScene(sceneIndex + 1)}
              aria-label="Next architecture scene"
              className="p-2 rounded-full liquid-glass-well text-slate-700 dark:text-slate-200 hover:opacity-80 transition-opacity cursor-pointer"
            >
              <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleReplay}
              aria-label="Replay simulation"
              className="inline-flex items-center gap-1 px-3 py-2 rounded-full liquid-glass-well font-mono text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:opacity-80 transition-opacity cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Replay</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 font-mono text-[10px]">
            <button
              type="button"
              onClick={() => setSpeedIdx((prev) => (prev + 1) % SPEEDS.length)}
              aria-label={`Playback speed ${speed}x`}
              className="px-3 py-1.5 rounded-full liquid-glass-well font-bold text-slate-700 dark:text-slate-200 hover:opacity-80 transition-opacity cursor-pointer tabular-nums"
            >
              {speed}x
            </button>
            <button
              type="button"
              onClick={() => setLoop((prev) => !prev)}
              aria-pressed={loop}
              aria-label={loop ? 'Disable loop' : 'Enable loop'}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full font-bold transition-colors cursor-pointer ${
                loop
                  ? 'bg-[#087F79]/15 text-[#087F79] dark:bg-[#55D6C8]/15 dark:text-[#55D6C8]'
                  : 'liquid-glass-well text-slate-600 dark:text-slate-400'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Loop</span>
            </button>
          </div>
        </div>

        {/* Clickable Chapter / Scene Selector */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {SCENES.map((s, idx) => {
            const active = idx === sceneIndex;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => jumpToScene(idx)}
                className={`px-2.5 py-1 rounded-full font-mono text-[10px] font-semibold transition-all cursor-pointer ${
                  active
                    ? 'liquid-btn-primary'
                    : 'liquid-glass-well text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {String(idx + 1).padStart(2, '0')} {s.chip}
              </button>
            );
          })}
        </div>
      </div>
    </Card>
  );
};

export default KinetiqArchitectureVideo;
