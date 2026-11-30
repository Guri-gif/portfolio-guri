"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { me } from "./data";
import { drawScreen, SH, SW } from "./screens";
import { sfx } from "./sound";

type Props = {
  index: number;
  onPrev: () => void;
  onNext: () => void;
  onSelect: () => void;
};
type V3 = [number, number, number];

const font = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v);

/** Draws onto a 2D canvas and wraps it as a texture (screen, labels, stickers). */
function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  draw(el.getContext("2d")!);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Same texture instance across renders until deps change; disposes the old one. */
function useTex(make: () => THREE.Texture, key: unknown) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const t = useMemo(() => make(), [key]);
  useEffect(() => () => t.dispose(), [t]);
  return t;
}

function Box({ size, r = 0.08, color, ...rest }: { size: V3; r?: number; color: string } & React.ComponentProps<"mesh">) {
  const [w, h, d] = size;
  const geo = useMemo(() => new RoundedBoxGeometry(w, h, d, 4, r), [w, h, d, r]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} {...rest}>
      <meshStandardMaterial color={color} roughness={0.55} />
    </mesh>
  );
}

function Sticker({ emoji, bg, ...rest }: { emoji: string; bg: string } & React.ComponentProps<"mesh">) {
  const map = useTex(
    () =>
      canvasTex(256, 256, (c) => {
        c.fillStyle = bg;
        c.fillRect(0, 0, 256, 256);
        c.font = "150px serif";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(emoji, 128, 140);
      }),
    emoji + bg,
  );
  return (
    <mesh {...rest}>
      <circleGeometry args={[0.24, 48]} />
      <meshStandardMaterial map={map} roughness={0.4} />
    </mesh>
  );
}

const KEYS = [
  { x: -1.15, w: 0.85, color: "#4d8fe0", label: "←", ink: "#fff", sfx: sfx.prev },
  { x: 0, w: 1.1, color: "#f2c230", label: "SELECT", ink: "#0a0a0a", sfx: sfx.select },
  { x: 1.15, w: 0.85, color: "#e5483b", label: "→", ink: "#fff", sfx: sfx.next },
];

/** A pressable key: sinks while held, fires onPress on click. */
function KeyCap({ k, onPress, fontsReady }: { k: (typeof KEYS)[number]; onPress: () => void; fontsReady: boolean }) {
  const [down, setDown] = useState(false);
  const label = useTex(
    () =>
      canvasTex(Math.round(320 * k.w), 188, (c) => {
        c.fillStyle = k.ink;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.font = k.label === "SELECT" ? `48px ${font("--font-silkscreen")}` : `bold 120px ${font("--font-geist-sans")}`;
        c.fillText(k.label, c.canvas.width / 2, 100);
      }),
    `${k.label}${fontsReady}`,
  );
  const cursor = (v: string) => (document.body.style.cursor = v);
  return (
    <group position={[k.x, down ? -0.66 : -0.58, 1.2]}>
      <Box
        size={[k.w, 0.26, 0.85]}
        color={k.color}
        onPointerOver={() => {
          cursor("pointer");
          sfx.hover();
        }}
        onPointerOut={() => {
          cursor("auto");
          setDown(false);
        }}
        onPointerDown={(e) => {
          e.stopPropagation();
          setDown(true);
          k.sfx();
        }}
        onPointerUp={() => setDown(false)}
        onClick={(e) => {
          e.stopPropagation();
          onPress();
        }}
      />
      <mesh position={[0, 0.131, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[k.w * 0.85, 0.5]} />
        <meshBasicMaterial map={label} transparent toneMapped={false} />
      </mesh>
    </group>
  );
}

// screen geometry (model space) + scratch vectors for the scroll dive
const SCREEN_W = 2.3;
const SCREEN_H = 1.55;
const SCREEN_CENTER = new THREE.Vector3(-0.3, 0.6, 0.805);
const CAM_START = new THREE.Vector3(0, 0.4, 9);
const CAM_END = new THREE.Vector3();
const TARGET = new THREE.Vector3();
const LOOK = new THREE.Vector3();

function Machine({ index, onPrev, onNext, onSelect, fontsReady }: Props & { fontsReady: boolean }) {
  const group = useRef<THREE.Group>(null);
  const stripMat = useRef<THREE.MeshBasicMaterial>(null);
  const tilt = useRef({ x: 0, y: 0 });
  const actions = [onPrev, onSelect, onNext];
  const screenMat = useRef<THREE.MeshBasicMaterial>(null);
  const live = useRef({ pointer: null as { x: number; y: number } | null, shown: index, switchedAt: -1, acc: 0, dived: false });

  // live CRT: redrawn every frame (≈30 fps) by drawScreen in useFrame below
  const screen = useTex(() => canvasTex(SW, SH, () => {}), 0);

  const strip = useTex(() => {
    const t = canvasTex(1024, 58, (c) => {
      c.fillStyle = "#26304a";
      c.fillRect(0, 0, 1024, 58);
      c.fillStyle = "rgba(255,255,255,0.8)";
      c.font = `26px ${font("--font-geist-mono")}`;
      c.textBaseline = "middle";
      c.fillText("NEXT.JS · MERN · FULL STACK · NEXT.JS · MERN · FULL STACK · NEXT.JS ·", 0, 30);
    });
    t.wrapS = THREE.RepeatWrapping;
    return t;
  }, fontsReady);

  const cart = useTex(
    () =>
      canvasTex(512, 100, (c) => {
        c.fillStyle = "#fb5500";
        c.fillRect(0, 0, 512, 100);
        c.strokeStyle = "rgba(255,255,255,0.5)";
        c.lineWidth = 4;
        c.strokeRect(20, 16, 472, 68);
        c.fillStyle = "#fff";
        c.font = `40px ${font("--font-geist-mono")}`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(me.short.toUpperCase(), 256, 52);
      }),
    fontsReady,
  );

  const shadow = useTex(
    () =>
      canvasTex(256, 256, (c) => {
        const g = c.createRadialGradient(128, 128, 10, 128, 128, 128);
        g.addColorStop(0, "rgba(0,0,0,0.35)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = g;
        c.fillRect(0, 0, 256, 256);
      }),
    0,
  );

  useFrame((state, dt) => {
    const g = group.current;
    const hero = document.getElementById("hero");
    if (!g || !hero) return;
    const cam = state.camera as THREE.PerspectiveCamera;
    const k = 1 - Math.pow(0.001, dt); // frame-rate independent easing
    stripMat.current!.map!.offset.x += dt * 0.06; // marquee

    // screen: redraw at ~30 fps, glitch for 0.35s after switching project
    const L = live.current;
    const now = state.clock.elapsedTime;
    if (L.shown !== index) {
      L.shown = index;
      L.switchedAt = now;
    }
    if ((L.acc += dt) > 1 / 30 && fontsReady) {
      L.acc = 0;
      const map = screenMat.current!.map!;
      const glitch = Math.max(0, 1 - (now - L.switchedAt) / 0.35);
      const fonts = { pixel: font("--font-silkscreen"), mono: font("--font-geist-mono") };
      drawScreen((map.image as HTMLCanvasElement).getContext("2d")!, index, now, fonts, L.pointer, glitch);
      map.needsUpdate = true;
    }

    // progress through the pinned hero: 0 = top, 1 = pin released
    const r = hero.getBoundingClientRect();
    const p = THREE.MathUtils.clamp(-r.top / (r.height - window.innerHeight), 0, 1);
    const dive = THREE.MathUtils.smootherstep(p, 0, 0.85);
    const free = 1 - dive; // idle motion fades out so the screen ends up square to the camera
    // CRT "thoom" when the dive lands, whoosh when pulling back out (hysteresis avoids flapping)
    if (!L.dived && dive > 0.98) {
      L.dived = true;
      sfx.crt();
    } else if (L.dived && dive < 0.85) {
      L.dived = false;
      sfx.whoosh();
    }

    tilt.current.x += (state.pointer.x - tilt.current.x) * k;
    tilt.current.y += (state.pointer.y - tilt.current.y) * k;
    g.rotation.set((0.14 - tilt.current.y * 0.12) * free, (0.4 + tilt.current.x * 0.3) * free, 0);
    g.position.y = (-0.35 + Math.sin(state.clock.elapsedTime * 1.2) * 0.06) * free;
    // size from the *starting* shot (the live viewport shrinks as the camera moves in)
    const tan = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const s = Math.min(0.82, (2 * CAM_START.z * tan * cam.aspect) / 5);
    g.scale.setScalar(s);
    g.updateMatrixWorld();

    // camera: wide shot → screen fills the viewport width (full-bleed on landscape, readable on portrait)
    const target = TARGET.copy(SCREEN_CENTER).applyMatrix4(g.matrixWorld);
    const d = (SCREEN_W * s) / (2 * tan * cam.aspect);
    cam.position.lerpVectors(CAM_START, CAM_END.set(target.x, target.y, target.z + d), dive);
    cam.lookAt(LOOK.set(0, 0, 0).lerp(target, dive));
  });

  return (
    <group ref={group}>
      {/* body */}
      <Box size={[3.4, 2.7, 1.5]} r={0.18} color="#ecebe6" position={[0, 0.35, 0]} />
      {/* screen */}
      <Box size={[2.5, 1.75, 0.08]} r={0.04} color="#2a2a2a" position={[-0.3, 0.6, 0.76]} />
      <mesh
        position={SCREEN_CENTER}
        onPointerMove={(e) => e.uv && (live.current.pointer = { x: e.uv.x, y: e.uv.y })}
        onPointerOver={() => {
          document.body.style.cursor = "pointer";
          sfx.hover();
        }}
        onPointerLeave={() => {
          live.current.pointer = null;
          document.body.style.cursor = "auto";
        }}
        onClick={(e) => {
          e.stopPropagation();
          sfx.next();
          onNext();
        }}
      >
        <planeGeometry args={[SCREEN_W, SCREEN_H]} />
        <meshBasicMaterial ref={screenMat} map={screen} toneMapped={false} />
      </mesh>
      {/* label strip */}
      <mesh position={[-0.3, -0.39, 0.752]}>
        <planeGeometry args={[2.5, 0.14]} />
        <meshBasicMaterial ref={stripMat} map={strip} toneMapped={false} />
      </mesh>
      {/* side panel: knobs + speaker grille */}
      <mesh position={[1.32, 1.25, 0.78]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.17, 0.17, 0.1, 32]} />
        <meshStandardMaterial color="#d9d8d2" roughness={0.5} />
      </mesh>
      {Array.from({ length: 6 }, (_, i) => (
        <Box key={i} size={[0.42, 0.05, 0.03]} r={0.012} color="#3a3a3a" position={[1.32, 0.85 - i * 0.12, 0.76]} />
      ))}
      <mesh position={[1.32, -0.05, 0.8]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.17, 0.17, 0.14, 32]} />
        <meshStandardMaterial color="#4d8fe0" roughness={0.4} />
      </mesh>
      {/* cartridge */}
      <Box size={[1.4, 0.55, 0.32]} r={0.05} color="#fb5500" position={[0, 1.8, 0]} />
      <mesh position={[0, 1.88, 0.162]}>
        <planeGeometry args={[1.15, 0.225]} />
        <meshStandardMaterial map={cart} roughness={0.6} />
      </mesh>
      {/* key deck + keys */}
      <Box size={[3.4, 0.3, 1.4]} r={0.12} color="#e2e1db" position={[0, -0.85, 1.15]} />
      {KEYS.map((k, i) => (
        <KeyCap key={k.label} k={k} onPress={actions[i]} fontsReady={fontsReady} />
      ))}
      {/* base + stickers (interests) */}
      <Box size={[3.2, 0.22, 2.4]} r={0.08} color="#26304a" position={[0, -1.1, 0.5]} />
      <Sticker emoji="🎮" bg="#fcd34d" position={[-1.45, 1.42, 0.752]} rotation={[0, 0, 0.3]} />
      <Sticker emoji="⚽" bg="#ffffff" position={[-1.702, 0.7, 0.15]} rotation={[0, -Math.PI / 2, -0.2]} />
      <Sticker emoji="✈️" bg="#ffffff" position={[1.702, 1.05, 0.1]} rotation={[0, Math.PI / 2, 0.25]} />
      {/* soft floor shadow */}
      <mesh position={[0, -1.23, 0.4]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[6, 4.5]} />
        <meshBasicMaterial map={shadow} transparent depthWrite={false} />
      </mesh>
    </group>
  );
}

/** Real-time WebGL console. Pauses rendering when the hero is off screen. */
export default function Scene(props: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [fontsReady, setFontsReady] = useState(false);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    io.observe(wrap.current!);
    Promise.all(
      ["--font-silkscreen", "--font-geist-mono", "--font-geist-sans"].map((v) => document.fonts.load(`40px ${font(v)}`)),
    ).then(() => setFontsReady(true));
    return () => io.disconnect();
  }, []);

  return (
    <div ref={wrap} className="h-full w-full">
      <Canvas flat dpr={[1, 2]} camera={{ position: CAM_START.toArray(), fov: 35, near: 0.05 }} frameloop={visible ? "always" : "never"}>
        <ambientLight intensity={1.6} />
        <directionalLight position={[3, 6, 6]} intensity={2.2} />
        <directionalLight position={[-5, 2, -3]} intensity={0.6} />
        <Machine {...props} fontsReady={fontsReady} />
      </Canvas>
    </div>
  );
}
