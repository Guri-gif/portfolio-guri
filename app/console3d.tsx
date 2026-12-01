"use client";

// Product-render style 3D console: studio image-based lighting (Lightformers, no HDRI download),
// physical plastic/metal materials with procedural micro-texture, contact shadows, and a
// post-processing stack (N8AO ambient occlusion, bloom, Khronos PBR Neutral tone mapping, SMAA).
// Quality adapts to the device; `?quality=high|medium|low` pins it.

import { AdaptiveDpr, ContactShadows, Environment, Grid, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode, type BloomEffect, type ToneMappingEffect, type VignetteEffect } from "postprocessing";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { me } from "./data";
import { drawScreen, SH, SW } from "./screens";
import { sfx } from "./sound";
import { Antenna, CoinSlot, FloatingProps, hoverable, KeyChain, score, type Motion } from "./toys";

type Props = {
  index: number;
  onPrev: () => void;
  onNext: () => void;
  onSelect: () => void;
};
type V3 = [number, number, number];
type Tier = "high" | "medium" | "low";

const font = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v);

/** Written by Machine every frame, read by Effects (one scene per page). */
const FX = { dive: 0, night: 0, moving: false };

/** Draws onto a 2D canvas and wraps it as a colour texture (screen, labels, stickers). */
function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  draw(el.getContext("2d")!);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16; // clamped to the GPU max; keeps labels sharp at grazing angles
  return t;
}

/** Same texture instance across renders until deps change; disposes the old one. */
function useTex(make: () => THREE.Texture, key: unknown) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const t = useMemo(() => make(), [key]);
  useEffect(() => () => t.dispose(), [t]);
  return t;
}

/** Tileable grey noise as linear data: fine grain for bump, or soft blotches (small → upscaled) for roughness. */
function noiseTex(cells: number, size: number, lo: number, hi: number) {
  const src = document.createElement("canvas");
  src.width = src.height = cells;
  const sc = src.getContext("2d")!;
  const img = sc.createImageData(cells, cells);
  for (let i = 0; i < img.data.length; i += 4) {
    img.data[i] = img.data[i + 1] = img.data[i + 2] = lo + Math.random() * (hi - lo);
    img.data[i + 3] = 255;
  }
  sc.putImageData(img, 0, 0);
  const el = document.createElement("canvas");
  el.width = el.height = size;
  const c = el.getContext("2d")!;
  c.imageSmoothingQuality = "high";
  c.drawImage(src, 0, 0, size, size);
  const t = new THREE.CanvasTexture(el);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace; // data, not colour
  return t;
}

const KEYS = [
  { x: -1.15, w: 0.85, color: "#4d8fe0", label: "←", ink: "#fff", sfx: sfx.prev },
  { x: 0, w: 1.1, color: "#f2c230", label: "SELECT", ink: "#0a0a0a", sfx: sfx.select },
  { x: 1.15, w: 0.85, color: "#e5483b", label: "→", ink: "#fff", sfx: sfx.next },
];

/** All materials, built once. Plastic gets micro-grain bump + smudgy roughness so highlights break up like real ABS. */
function useMaterials() {
  const m = useMemo(() => {
    const grain = noiseTex(256, 256, 80, 175);
    grain.repeat.set(8, 8); // finer grain reads as real ABS texture, not noise
    const smudge = noiseTex(20, 256, 190, 255); // roughness multiplier 0.75..1
    const plastic = (color: string, o: THREE.MeshPhysicalMaterialParameters = {}) =>
      new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.35, bumpMap: grain, bumpScale: 0.12, roughnessMap: smudge, ...o });
    const matte = (color: string, roughness = 0.85) => new THREE.MeshPhysicalMaterial({ color, roughness });
    return {
      body: plastic("#ecebe6"),
      deck: plastic("#e4e3dd"),
      cart: plastic("#fb5500", { roughness: 0.36 }),
      cartDark: plastic("#cf4600", { roughness: 0.5 }),
      capGray: plastic("#d6d5cf", { roughness: 0.3, clearcoat: 0.6 }),
      capBlue: plastic("#4d8fe0", { roughness: 0.28, clearcoat: 0.7 }),
      base: plastic("#26304a", { roughness: 0.7, clearcoat: 0, bumpScale: 0.45 }), // soft-touch
      keys: KEYS.map(
        // satin, not mirror: strong clearcoat washes the colour out at the camera's grazing angle
        (k) => new THREE.MeshPhysicalMaterial({ color: k.color, roughness: 0.32, clearcoat: 0.35, clearcoatRoughness: 0.25, bumpMap: grain, bumpScale: 0.08 }),
      ),
      bezel: matte("#1c1d20", 0.75),
      slot: matte("#0b0b0d", 1),
      rubber: matte("#141416", 0.95),
      metal: new THREE.MeshPhysicalMaterial({ color: "#d4d6db", metalness: 1, roughness: 0.3, anisotropy: 0.7 }),
      chrome: new THREE.MeshPhysicalMaterial({ color: "#eef0f3", metalness: 1, roughness: 0.12 }), // keychain: bright nickel, reads as beads not a dark line
      gold: new THREE.MeshPhysicalMaterial({ color: "#f2c230", metalness: 1, roughness: 0.22, clearcoat: 0.6 }),
      glow: new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false }), // neon underglow strips (HDR, driven per frame)
      // additive black glass: only its reflections add light on top of the screen
      glass: new THREE.MeshStandardMaterial({ color: "#000", roughness: 0.05, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, envMapIntensity: 1.6 }),
      led: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 3.5, 1.1), toneMapped: false }), // HDR → blooms
      maps: [grain, smudge],
    };
  }, []);
  useEffect(
    () => () => {
      for (const v of Object.values(m)) for (const x of [v].flat()) x.dispose();
    },
    [m],
  );
  return m;
}
type Mats = ReturnType<typeof useMaterials>;

function Box({ size, r = 0.08, seg = 6, mat, ...rest }: { size: V3; r?: number; seg?: number; mat: THREE.Material } & React.ComponentProps<"mesh">) {
  const [w, h, d] = size;
  const geo = useMemo(() => new RoundedBoxGeometry(w, h, d, seg, r), [w, h, d, seg, r]);
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo} material={mat} {...rest} />;
}

/** Cylinder with a ridged (knurled) edge, for the aluminium knob skirts. */
function knurl(r: number, h: number) {
  const g = new THREE.CylinderGeometry(r, r, h, 120, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    if (Math.hypot(x, z) > r * 0.99) {
      const k = 1 + 0.03 * Math.cos(Math.atan2(z, x) * 40);
      p.setX(i, x * k);
      p.setZ(i, z * k);
    }
  }
  g.computeVertexNormals();
  return g;
}

/** Plane with a CRT-style bulge (z offset peaks at the centre). */
function bulgedPlane(w: number, h: number, bulge: number) {
  const g = new THREE.PlaneGeometry(w, h, 32, 24);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = (2 * p.getX(i)) / w;
    const v = (2 * p.getY(i)) / h;
    p.setZ(i, bulge * (1 - u * u) * (1 - v * v));
  }
  g.computeVertexNormals();
  return g;
}

/** Knob facing +z: knurled metal skirt, plastic cap, pointer notch. */
function Knob({ cap, depth, m, ...rest }: { cap: THREE.Material; depth: number; m: Mats } & React.ComponentProps<"group">) {
  const skirt = useMemo(() => knurl(0.17, depth), [depth]);
  useEffect(() => () => skirt.dispose(), [skirt]);
  return (
    <group {...rest}>
      <group rotation={[Math.PI / 2, 0, 0]}>
        <mesh geometry={skirt} material={m.metal} position={[0, depth / 2, 0]} />
        <mesh material={cap} position={[0, depth + 0.012, 0]}>
          <cylinderGeometry args={[0.13, 0.135, 0.024, 48]} />
        </mesh>
        <mesh material={m.slot} position={[0, depth + 0.025, -0.07]}>
          <boxGeometry args={[0.02, 0.004, 0.06]} />
        </mesh>
      </group>
    </group>
  );
}

/** Phillips screw head facing +z. */
function Screw({ m, ...rest }: { m: Mats } & React.ComponentProps<"group">) {
  return (
    <group {...rest}>
      <group rotation={[Math.PI / 2, 0, 0]}>
        <mesh material={m.metal} position={[0, 0.008, 0]}>
          <cylinderGeometry args={[0.045, 0.05, 0.016, 24]} />
        </mesh>
        <mesh material={m.slot} position={[0, 0.0165, 0]}>
          <boxGeometry args={[0.065, 0.002, 0.012]} />
        </mesh>
        <mesh material={m.slot} position={[0, 0.0165, 0]}>
          <boxGeometry args={[0.012, 0.002, 0.065]} />
        </mesh>
      </group>
    </group>
  );
}

type StickerKind = "game" | "ball" | "plane";
/** Vector sticker art (crisp at any size, unlike emoji): die-cut white border, bold outline, flat print. */
function drawSticker(c: CanvasRenderingContext2D, kind: StickerKind) {
  const S = 512;
  const mid = S / 2;
  c.fillStyle = "#fff";
  c.beginPath();
  c.arc(mid, mid, 254, 0, 7);
  c.fill();
  c.fillStyle = { game: "#fcd34d", ball: "#f4f4f0", plane: "#7cc4ff" }[kind];
  c.strokeStyle = "#111";
  c.lineWidth = 12;
  c.beginPath();
  c.arc(mid, mid, 222, 0, 7);
  c.fill();
  c.stroke();
  c.fillStyle = "#111";
  if (kind === "game") {
    // pixel-art controller
    c.beginPath();
    c.roundRect(96, 186, 320, 150, 60);
    c.fill();
    c.fillStyle = "#fff";
    c.fillRect(150, 240, 70, 22);
    c.fillRect(174, 216, 22, 70);
    c.fillStyle = "#fb5500";
    c.beginPath();
    c.arc(330, 236, 18, 0, 7);
    c.fill();
    c.fillStyle = "#4d8fe0";
    c.beginPath();
    c.arc(370, 272, 18, 0, 7);
    c.fill();
    c.fillStyle = "#111";
    c.font = "bold 64px monospace";
    c.textAlign = "center";
    c.fillText("GG", mid, 420);
  } else if (kind === "ball") {
    // football: centre pentagon + five rim patches
    const pent = (cx: number, cy: number, r: number, rot: number) => {
      c.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = rot + (i * 2 * Math.PI) / 5;
        c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      c.closePath();
      c.fill();
    };
    pent(mid, mid, 62, -Math.PI / 2);
    c.lineWidth = 10;
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
      c.beginPath();
      c.moveTo(mid + Math.cos(a) * 62, mid + Math.sin(a) * 62);
      c.lineTo(mid + Math.cos(a) * 150, mid + Math.sin(a) * 150);
      c.stroke();
      pent(mid + Math.cos(a) * 196, mid + Math.sin(a) * 196, 44, a + Math.PI);
    }
  } else {
    // plane silhouette, banking up-right
    c.translate(mid, mid);
    c.rotate(-Math.PI / 4);
    c.fillStyle = "#fff";
    c.strokeStyle = "#111";
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(0, -170);
    c.quadraticCurveTo(26, -150, 24, -60);
    c.lineTo(150, 10);
    c.lineTo(150, 44);
    c.lineTo(24, 20);
    c.lineTo(20, 110);
    c.lineTo(64, 140);
    c.lineTo(64, 164);
    c.lineTo(0, 148);
    c.lineTo(-64, 164);
    c.lineTo(-64, 140);
    c.lineTo(-20, 110);
    c.lineTo(-24, 20);
    c.lineTo(-150, 44);
    c.lineTo(-150, 10);
    c.lineTo(-24, -60);
    c.quadraticCurveTo(-26, -150, 0, -170);
    c.fill();
    c.stroke();
  }
}

/** Laminated vinyl sticker: glossy printed face + a thin white edge so it has real thickness. */
function Sticker({ kind, r = 0.2, ...rest }: { kind: StickerKind; r?: number } & React.ComponentProps<"group">) {
  const map = useTex(() => canvasTex(512, 512, (c) => drawSticker(c, kind)), kind);
  return (
    <group {...rest}>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.002]}>
        <cylinderGeometry args={[r, r, 0.004, 64]} />
        <meshPhysicalMaterial color="#f4f4f0" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0, 0.0045]}>
        <circleGeometry args={[r, 64]} />
        <meshPhysicalMaterial map={map} roughness={0.32} clearcoat={1} clearcoatRoughness={0.06} />
      </mesh>
    </group>
  );
}

/** A pressable glossy key: sinks while held, fires onPress on click. */
function KeyCap({ k, mat, onPress, fontsReady }: { k: (typeof KEYS)[number]; mat: THREE.Material; onPress: () => void; fontsReady: boolean }) {
  const [down, setDown] = useState(false);
  const label = useTex(
    () =>
      canvasTex(Math.round(640 * k.w), 376, (c) => {
        c.fillStyle = k.ink;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.font = k.label === "SELECT" ? `104px ${font("--font-silkscreen")}` : `bold 250px ${font("--font-pixelify")}`;
        c.fillText(k.label, c.canvas.width / 2, 200);
      }),
    `${k.label}${fontsReady}`,
  );
  const cursor = (v: string) => (document.body.style.cursor = v);
  return (
    <group position={[k.x, down ? -0.66 : -0.58, 1.2]}>
      <Box
        size={[k.w, 0.26, 0.85]}
        r={0.1}
        mat={mat}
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
const FEET_Y = -1.26; // bottom of the rubber feet, model space
const CAM_START = new THREE.Vector3(0, 0.4, 9);
const CAM_END = new THREE.Vector3();
const TARGET = new THREE.Vector3();
const LOOK = new THREE.Vector3();

// renders as the page's #eeeeee after PBR Neutral tone mapping (inverse of the curve for 0.855 linear)
const BG = new THREE.Color().setRGB(0.917, 0.917, 0.917);
const BG_DARK = new THREE.Color("#0e0e10"); // Neutral leaves dark values untouched
const NEON = new THREE.Color(4, 1.1, 0.12); // HDR orange: blooms
// retro grid floor: faint grey by day, synthwave neon (violet cells, HDR orange sections) by night
const GRID_CELL = new THREE.Color("#d6d6d6");
const GRID_SEC = new THREE.Color("#c2c2c2");
const GRID_CELL_N = new THREE.Color("#3b2575");
const GRID_SEC_N = new THREE.Color(2.4, 0.55, 0.12);

// Studio light flicker when the theme flips: [seconds, intensity], each held until the next step.
// Lights out = a dying-tube stutter; lights on = a fluorescent start-up (flick… flick… ON).
const LIGHTS_OFF: [number, number][] = [[0, 1], [0.05, 0.35], [0.1, 0.95], [0.16, 0.2], [0.22, 0.75], [0.28, 0.05], [0.5, 0.12]];
const LIGHTS_ON: [number, number][] = [[0, 0.12], [0.1, 0.9], [0.15, 0.12], [0.28, 1], [0.33, 0.3], [0.45, 1]];
const stepAt = (seq: [number, number][], t: number) => seq.reduce((v, [at, val]) => (t >= at ? val : v), seq[0][1]);

const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
type Live = ReturnType<typeof initLive>;
const initLive = (index: number) => ({
  pointer: null as { x: number; y: number } | null,
  shown: index,
  switchedAt: -1,
  acc: 0,
  dived: false,
  // theme
  dark: document.documentElement.classList.contains("dark"),
  themeAt: -10,
  night: document.documentElement.classList.contains("dark") ? 1 : 0,
  reduce: matchMedia("(prefers-reduced-motion: reduce)").matches,
  // arcade
  credits: 0,
  coinAt: -1e9,
  partyUntil: 0,
  lastBeat: 0,
  lastActive: performance.now(),
  lastWiggle: 0,
  cartAt: 0,
  cartLanded: false,
  hopY: 0,
  hopV: 0,
  rot: { x: 0, y: 0 },
  vel: { x: 0, y: 0 },
  lastP: 0, // hero scroll progress last frame (to detect scrolling)
  diveS: 0, // damped dive: the camera glides instead of tracking raw scroll
});
function startParty(L: Live) {
  L.partyUntil = performance.now() + 6000;
  score(1000);
  sfx.fanfare();
  dispatchEvent(new Event("arcade:party")); // the page joins in (confetti, banner)
}

function Machine({ index, onPrev, onNext, onSelect, fontsReady, tier }: Props & { fontsReady: boolean; tier: Tier }) {
  const m = useMaterials();
  const group = useRef<THREE.Group>(null);
  const floor = useRef<THREE.Group>(null);
  const grid = useRef<THREE.Mesh>(null);
  const cartRef = useRef<THREE.Group>(null);
  const stripMat = useRef<THREE.MeshBasicMaterial>(null);
  const screenMat = useRef<THREE.MeshBasicMaterial>(null);
  const cartLabel = useRef<THREE.MeshPhysicalMaterial>(null);
  const glass = useRef<THREE.Mesh>(null);
  const led = useRef<THREE.Mesh>(null);
  const glowStrip = useRef<THREE.Mesh>(null);
  const floorGlow = useRef<THREE.Mesh>(null);
  const keyLight = useRef<THREE.DirectionalLight>(null);
  const neonA = useRef<THREE.PointLight>(null);
  const neonB = useRef<THREE.PointLight>(null);
  const tilt = useRef({ x: 0, y: 0 });
  const motion = useRef<Motion>({ pitch: 0, yaw: 0, lift: 0, party: false, night: 0 });
  const live = useRef<Live>(null!);
  if (live.current === null) live.current = initLive(index); // lazy one-time init (React's documented ref pattern)
  const actions = [onPrev, onSelect, onNext];
  const toyMats = { metal: m.metal, chrome: m.chrome, orange: m.cart, slot: m.slot, gold: m.gold };
  const hop = (v: number) => (live.current.hopV += v);

  const screenGeo = useMemo(() => bulgedPlane(SCREEN_W, SCREEN_H, 0.025), []);
  const glassGeo = useMemo(() => bulgedPlane(SCREEN_W + 0.04, SCREEN_H + 0.04, 0.03), []);
  useEffect(
    () => () => {
      screenGeo.dispose();
      glassGeo.dispose();
    },
    [screenGeo, glassGeo],
  );

  // idle tracking + Konami code (↑↑↓↓←→←→BA) → PARTY MODE
  useEffect(() => {
    let seq: string[] = [];
    const active = () => (live.current.lastActive = performance.now());
    const onKey = (e: KeyboardEvent) => {
      active();
      seq = [...seq, e.key.length === 1 ? e.key.toLowerCase() : e.key].slice(-KONAMI.length);
      if (seq.join() === KONAMI.join()) {
        seq = [];
        startParty(live.current);
      }
    };
    addEventListener("keydown", onKey);
    addEventListener("pointermove", active, { passive: true });
    addEventListener("pointerdown", active);
    return () => {
      removeEventListener("keydown", onKey);
      removeEventListener("pointermove", active);
      removeEventListener("pointerdown", active);
    };
  }, []);

  // live CRT: redrawn every frame (≈30 fps) by drawScreen in useFrame below.
  // Supersampled on the high tier so screen text stays razor sharp (drawScreen works in SW×SH units).
  const screenQ = tier === "high" ? 1.5 : 1;
  const screen = useTex(() => canvasTex(SW * screenQ, SH * screenQ, () => {}), screenQ);

  // label strip under the screen: few, big, bold words (tiny type turns to mush at this size)
  const strip = useTex(() => {
    const t = canvasTex(2048, 131, (c) => {
      c.fillStyle = "#1d2742";
      c.fillRect(0, 0, 2048, 131);
      c.font = `64px ${font("--font-silkscreen")}`;
      c.textBaseline = "middle";
      let x = 24;
      for (const w of ["NEXT.JS", "MERN", "FULL STACK", "NEXT.JS", "MERN", "FULL STACK"]) {
        c.fillStyle = "#f4f4f0";
        c.fillText(w, x, 70);
        x += c.measureText(w).width + 44;
        c.fillStyle = "#fb5500";
        c.fillRect(x - 30, 58, 16, 16); // pixel separator
        x += 20;
      }
    });
    t.wrapS = THREE.RepeatWrapping;
    return t;
  }, fontsReady);

  const cart = useTex(
    () =>
      canvasTex(1024, 200, (c) => {
        const g = c.createLinearGradient(0, 0, 0, 200);
        g.addColorStop(0, "#ff6a1a");
        g.addColorStop(1, "#e84d00");
        c.fillStyle = g;
        c.fillRect(0, 0, 1024, 200);
        c.strokeStyle = "rgba(255,255,255,0.75)";
        c.lineWidth = 6;
        c.beginPath();
        c.roundRect(18, 18, 988, 164, 18);
        c.stroke();
        c.font = `104px ${font("--font-silkscreen")}`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillStyle = "rgba(0,0,0,0.35)"; // print shadow for crisp edges
        c.fillText(me.short.toUpperCase(), 516, 110);
        c.fillStyle = "#fff";
        c.fillText(me.short.toUpperCase(), 512, 104);
      }),
    fontsReady,
  );
  const coinLabel = useTex(
    () =>
      canvasTex(256, 64, (c) => {
        c.fillStyle = "#fb5500";
        c.font = `22px ${font("--font-silkscreen")}`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText("INSERT COIN", 128, 34);
      }),
    fontsReady,
  );
  const tagLabel = useTex(
    () =>
      canvasTex(128, 128, (c) => {
        c.fillStyle = "#fff";
        c.font = `92px ${font("--font-silkscreen")}`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText("G", 64, 70);
      }),
    fontsReady,
  );
  const glowTex = useTex(
    () =>
      canvasTex(256, 256, (c) => {
        const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
        g.addColorStop(0, "rgba(255,255,255,0.9)");
        g.addColorStop(0.45, "rgba(255,255,255,0.25)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        c.fillStyle = g;
        c.fillRect(0, 0, 256, 256);
      }),
    0,
  );

  const onCoin = () => {
    const L = live.current;
    L.credits++;
    score(100);
    dispatchEvent(new CustomEvent("arcade:credit", { detail: L.credits }));
    L.coinAt = performance.now();
    L.hopV += 1.5;
    sfx.coin();
    if (L.credits % 3 === 0) startParty(L);
  };
  // the page's INSERT COIN buttons feed the same slot (the Machine owns the credit count)
  useEffect(() => {
    addEventListener("arcade:coin", onCoin);
    return () => removeEventListener("arcade:coin", onCoin);
  });
  const popCart = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const L = live.current;
    if (L.cartAt) return;
    L.cartAt = performance.now();
    score(250);
    L.cartLanded = false;
    sfx.whoosh();
  };

  useFrame((state, dt) => {
    const g = group.current;
    const hero = document.getElementById("hero");
    if (!g || !hero) return;
    const cam = state.camera as THREE.PerspectiveCamera;
    const k = 1 - Math.pow(0.001, dt); // frame-rate independent easing
    const d = Math.min(dt, 1 / 30);
    const now = state.clock.elapsedTime;
    const nowMs = performance.now();
    const L = live.current;
    stripMat.current!.map!.offset.x += dt * 0.06; // marquee

    // ── theme: studio lights flicker out → neon fades in (dark); tube start-up flicker (light) ──
    const dark = document.documentElement.classList.contains("dark");
    if (dark !== L.dark) {
      L.dark = dark;
      L.themeAt = now;
    }
    const since = now - L.themeAt;
    const studio = L.reduce || since > 0.6 ? (dark ? 0.12 : 1) : stepAt(dark ? LIGHTS_OFF : LIGHTS_ON, since);
    const neon = dark ? THREE.MathUtils.clamp((since - 0.35) / 0.6, 0, 1) : THREE.MathUtils.clamp(1 - since / 0.25, 0, 1);
    L.night += ((dark ? 1 : 0) - L.night) * Math.min(1, d * 2.5);
    FX.night = L.night;
    cartLabel.current!.emissiveIntensity = 0.9 * L.night; // backlit marquee at night: the name stays readable
    state.scene.environmentIntensity = studio;
    keyLight.current!.intensity = 0.8 * studio;
    (state.scene.background as THREE.Color).lerpColors(BG, BG_DARK, L.night);

    // ── party mode (Konami / 3 credits): neon + LED cycle hue, console bounces to the beat ──
    const partying = nowMs < L.partyUntil;
    const partyK = partying ? Math.min(1, (L.partyUntil - nowMs) / 800) : 0;
    const hue = ((nowMs / 1000) * 0.5) % 1;
    const glow = Math.max(neon, partyK);
    if (partying) {
      neonA.current!.color.setHSL(hue, 1, 0.55);
      neonB.current!.color.setHSL((hue + 0.5) % 1, 1, 0.55);
    } else {
      neonA.current!.color.set("#ff5a1f");
      neonB.current!.color.set("#6d5cff");
    }
    neonA.current!.intensity = glow * 26;
    neonB.current!.intensity = glow * 16;
    const glowColor = partying ? new THREE.Color().setHSL(hue, 1, 0.5).multiplyScalar(4) : NEON;
    (glowStrip.current!.material as THREE.MeshBasicMaterial).color.copy(glowColor).multiplyScalar(glow);
    const fg = floorGlow.current!.material as THREE.MeshBasicMaterial;
    fg.color.copy(glowColor).multiplyScalar(0.25);
    fg.opacity = glow * 0.9;
    if (partying && nowMs - L.lastBeat > 420) {
      L.lastBeat = nowMs;
      L.hopV += 2.2;
    }
    const idle = nowMs - L.lastActive > 8000;
    if (idle && nowMs - L.lastWiggle > 4000) {
      L.lastWiggle = nowMs; // "come play" nudge
      L.hopV += 1.6;
    }

    // screen: redraw at ~30 fps, glitch for 0.35s after switching project
    if (L.shown !== index) {
      L.shown = index;
      L.switchedAt = now;
    }
    // redrawn every frame, so it never waits on font loading: it picks up the pixel fonts the moment they arrive
    if ((L.acc += dt) > 1 / 30) {
      L.acc = 0;
      const map = screenMat.current!.map!;
      const glitch = Math.max(0, 1 - (now - L.switchedAt) / 0.35);
      const fonts = { pixel: font("--font-silkscreen"), mono: font("--font-pixelify") };
      const arcade = { credits: L.credits, coinFlash: Math.max(0, 1 - (nowMs - L.coinAt) / 900), party: partyK, idle };
      const ctx = (map.image as HTMLCanvasElement).getContext("2d")!;
      ctx.setTransform(screenQ, 0, 0, screenQ, 0, 0);
      drawScreen(ctx, index, now, fonts, L.pointer, glitch, arcade);
      map.needsUpdate = true;
    }

    // progress through the pinned hero: 0 = top, 1 = pin released
    const r = hero.getBoundingClientRect();
    const p = THREE.MathUtils.clamp(-r.top / (r.height - window.innerHeight), 0, 1);
    // while the hero scrolls, R3F "regresses" (AdaptiveDpr drops resolution) so frames stay fast; sharp again at rest
    FX.moving = Math.abs(p - L.lastP) > 0.0004;
    if (FX.moving) state.performance.regress();
    L.lastP = p;
    // critically damped follow: the dive glides smoothly even when wheel / scroll input is steppy
    L.diveS += (THREE.MathUtils.smootherstep(p, 0, 0.85) - L.diveS) * (1 - Math.exp(-d * 12));
    const dive = L.diveS > 0.999 ? 1 : L.diveS;
    const free = 1 - dive; // idle motion fades out so the screen ends up square to the camera
    FX.dive = dive;
    // CRT "thoom" when the dive lands, whoosh when pulling back out (hysteresis avoids flapping)
    if (!L.dived && dive > 0.98) {
      L.dived = true;
      sfx.crt();
    } else if (L.dived && dive < 0.85) {
      L.dived = false;
      sfx.whoosh();
    }

    // HDR screen glows at rest (more at night); exact 1:1 pixels once it fills the view. Glass fades too.
    screenMat.current!.color.setScalar(1 + (0.1 + 0.2 * L.night) * free); // below the bloom threshold by day: no haze over the text
    (glass.current!.material as THREE.MeshStandardMaterial).opacity = 0.55 * free;
    // power LED: green heartbeat, rainbow at a party
    const ledMat = led.current!.material as THREE.MeshBasicMaterial;
    if (partying) ledMat.color.setHSL((hue + 0.25) % 1, 1, 0.5).multiplyScalar(4);
    else {
      const beat = (Math.sin(now * 2.4) > -0.3 ? 1 : 0.2) * (1 + L.night);
      ledMat.color.setRGB(0.3 * beat, 3.5 * beat, 1.1 * beat);
    }

    // cartridge pop: up, spin 360°, slam down with squash, then swap to the next project
    if (L.cartAt) {
      const c = cartRef.current!;
      const u = (nowMs - L.cartAt) / 750;
      if (u < 1) {
        c.position.y = 1.525 + Math.sin(Math.PI * u) * 0.8;
        c.rotation.y = THREE.MathUtils.smootherstep(u, 0, 1) * Math.PI * 2;
      } else {
        if (!L.cartLanded) {
          L.cartLanded = true;
          sfx.chunk();
          onNext();
          L.hopV += 2.5;
        }
        const v = Math.min(1, (u - 1) / 0.35);
        c.position.y = 1.525;
        c.rotation.y = 0;
        c.scale.set(1 + 0.12 * (1 - v), 1 - 0.2 * (1 - v), 1 + 0.12 * (1 - v));
        if (v >= 1) L.cartAt = 0;
      }
    }

    // hop spring (key presses, coins, party beats): squash & stretch
    L.hopV += (-150 * L.hopY - 9 * L.hopV) * d;
    L.hopY += L.hopV * d;
    const squash = THREE.MathUtils.clamp(L.hopV * 0.03, -0.14, 0.14) * free;

    tilt.current.x += (state.pointer.x - tilt.current.x) * k;
    tilt.current.y += (state.pointer.y - tilt.current.y) * k;
    const wiggle = partying ? Math.sin(nowMs / 110) * 0.07 : 0;
    g.rotation.set((0.14 - tilt.current.y * 0.12) * free, (0.4 + tilt.current.x * 0.3) * free, wiggle * free);
    g.position.y = (-0.35 + (Math.sin(now * 1.2) + 1) * 0.035 + Math.max(L.hopY * 0.9, -0.02)) * free; // never through its shadow
    // size from the *starting* shot (the live viewport shrinks as the camera moves in)
    const tan = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const s = Math.min(0.82, (2 * CAM_START.z * tan * cam.aspect) / 5);
    g.scale.set(s * (1 - squash * 0.5), s * (1 + squash), s * (1 - squash * 0.5));
    g.updateMatrixWorld();
    // contact shadow + neon floor glow stay on the floor at the resting height of the feet
    floor.current!.position.y = -0.35 + s * FEET_Y - 0.005;
    floor.current!.scale.setScalar(s);
    const gu = (grid.current!.material as THREE.ShaderMaterial).uniforms;
    gu.cellColor.value.lerpColors(GRID_CELL, GRID_CELL_N, L.night);
    if (partying) gu.sectionColor.value.setHSL(hue, 1, 0.5).multiplyScalar(2.2);
    else gu.sectionColor.value.lerpColors(GRID_SEC, GRID_SEC_N, L.night);
    grid.current!.position.z = ((nowMs / 1000) * 0.6 * Math.max(L.night, partyK)) % 2.25; // the road rolls toward you at night

    // console motion → the toys' physics (angular acceleration + hop acceleration)
    const vx = (g.rotation.x - L.rot.x) / d;
    const vy = (g.rotation.y - L.rot.y) / d;
    motion.current.pitch = THREE.MathUtils.clamp((vx - L.vel.x) / d, -60, 60);
    motion.current.yaw = THREE.MathUtils.clamp((vy - L.vel.y) / d, -60, 60);
    motion.current.lift = THREE.MathUtils.clamp(-150 * L.hopY - 9 * L.hopV, -300, 300);
    motion.current.party = partying;
    motion.current.night = L.night;
    L.rot = { x: g.rotation.x, y: g.rotation.y };
    L.vel = { x: vx, y: vy };

    // camera: wide shot → screen fills the viewport width (full-bleed on landscape, readable on portrait)
    const target = TARGET.copy(SCREEN_CENTER).applyMatrix4(g.matrixWorld);
    const dist = (SCREEN_W * s) / (2 * tan * cam.aspect);
    cam.position.lerpVectors(CAM_START, CAM_END.set(target.x, target.y, target.z + dist), dive);
    cam.lookAt(LOOK.set(0, 0, 0).lerp(target, dive));
  });

  return (
    <>
      <directionalLight ref={keyLight} position={[3, 6, 5]} intensity={0.8} />
      {/* night-arcade neon (off in light mode) */}
      <pointLight ref={neonA} position={[-2.6, -0.9, 2.4]} intensity={0} distance={12} decay={2} />
      <pointLight ref={neonB} position={[2.8, 1.8, -1.6]} intensity={0} distance={12} decay={2} />

      <group ref={group}>
        {/* shell */}
        <Box size={[3.4, 2.7, 1.5]} r={0.18} mat={m.body} position={[0, 0.35, 0]} />

        {/* screen: rubber bezel, live CRT (bulged), glass reflections on top */}
        <Box size={[2.5, 1.75, 0.08]} r={0.05} mat={m.bezel} position={[-0.3, 0.6, 0.76]} />
        <mesh
          geometry={screenGeo}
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
            hop(1.2);
            onNext();
          }}
        >
          <meshBasicMaterial ref={screenMat} map={screen} toneMapped={false} />
        </mesh>
        <mesh
          ref={glass}
          geometry={glassGeo}
          material={m.glass}
          position={[SCREEN_CENTER.x, SCREEN_CENTER.y, SCREEN_CENTER.z + 0.012]}
          raycast={() => null}
        />

        {/* label strip */}
        <mesh position={[-0.3, -0.39, 0.752]}>
          <planeGeometry args={[2.5, 0.16]} />
          <meshBasicMaterial ref={stripMat} map={strip} toneMapped={false} />
        </mesh>

        {/* side panel: knobs, recessed speaker slots, power LED, screws */}
        <Knob position={[1.32, 1.25, 0.75]} depth={0.07} cap={m.capGray} m={m} />
        {Array.from({ length: 6 }, (_, i) => (
          <Box key={i} size={[0.42, 0.045, 0.02]} r={0.012} seg={2} mat={m.slot} position={[1.32, 0.85 - i * 0.12, 0.742]} />
        ))}
        <mesh ref={led} material={m.led} position={[1.32, 0.175, 0.756]}>
          <sphereGeometry args={[0.03, 16, 12]} />
        </mesh>
        <Knob position={[1.32, -0.05, 0.75]} depth={0.11} cap={m.capBlue} m={m} />
        <Screw m={m} position={[1.47, 1.5, 0.75]} />
        <Screw m={m} position={[-1.45, -0.62, 0.75]} />

        {/* cartridge (click to pop + swap game): grip ridges + recessed label; origin at its base so the squash lands */}
        <group ref={cartRef} position={[0, 1.525, 0]} onClick={popCart} {...hoverable}>
          <Box size={[1.4, 0.55, 0.32]} r={0.05} mat={m.cart} position={[0, 0.275, 0]} />
          {Array.from({ length: 5 }, (_, j) => (
            <Box key={j} size={[1.22, 0.022, 0.026]} r={0.01} seg={2} mat={m.cartDark} position={[0, 0.553, -0.1 + j * 0.05]} />
          ))}
          <Box size={[1.22, 0.28, 0.012]} r={0.006} seg={2} mat={m.cartDark} position={[0, 0.355, 0.157]} />
          <mesh position={[0, 0.355, 0.166]}>
            <planeGeometry args={[1.15, 0.225]} />
            <meshPhysicalMaterial ref={cartLabel} map={cart} emissiveMap={cart} emissive="#ffffff" emissiveIntensity={0} roughness={0.45} clearcoat={0.4} />
          </mesh>
        </group>

        {/* toys */}
        <Antenna motion={motion} m={toyMats} position={[-1.15, 1.7, -0.3]} />
        <KeyChain motion={motion} m={toyMats} tag={tagLabel} position={[-1.7, 1.42, 0.5]} />
        <CoinSlot m={toyMats} label={coinLabel} onCoin={onCoin} position={[1.27, -0.5, 0.75]} scale={0.9} />

        {/* key deck: keys sit in dark wells; every press makes the console hop */}
        <Box size={[3.4, 0.3, 1.4]} r={0.12} mat={m.deck} position={[0, -0.85, 1.15]} />
        {KEYS.map((k, i) => (
          <Fragment key={k.label}>
            <Box size={[k.w + 0.12, 0.03, 0.97]} r={0.03} seg={2} mat={m.slot} position={[k.x, -0.69, 1.2]} />
            <KeyCap
              k={k}
              mat={m.keys[i]}
              onPress={() => {
                hop(3);
                score(10);
                actions[i]();
              }}
              fontsReady={fontsReady}
            />
          </Fragment>
        ))}

        {/* base, neon underglow strips, rubber feet, stickers (interests) */}
        <Box size={[3.2, 0.22, 2.4]} r={0.08} mat={m.base} position={[0, -1.1, 0.5]} />
        <mesh ref={glowStrip} material={m.glow} position={[0, -1.2, 1.705]}>
          <boxGeometry args={[3.0, 0.025, 0.02]} />
        </mesh>
        <mesh material={m.glow} position={[-1.605, -1.2, 0.5]}>
          <boxGeometry args={[0.02, 0.025, 2.2]} />
        </mesh>
        <mesh material={m.glow} position={[1.605, -1.2, 0.5]}>
          <boxGeometry args={[0.02, 0.025, 2.2]} />
        </mesh>
        {[
          [-1.35, -0.45],
          [1.35, -0.45],
          [-1.35, 1.45],
          [1.35, 1.45],
        ].map(([x, z]) => (
          <mesh key={`${x}${z}`} material={m.rubber} position={[x, -1.235, z]}>
            <cylinderGeometry args={[0.13, 0.14, 0.05, 24]} />
          </mesh>
        ))}
        {/* stickers (interests) sit on flat faces only, never across a rounded edge */}
        <Sticker kind="ball" position={[-1.703, 0.98, -0.3]} rotation={[0, -Math.PI / 2, -0.2]} />
        <Sticker kind="game" r={0.17} position={[-1.703, 0.42, -0.36]} rotation={[0, -Math.PI / 2, 0.15]} />
        <Sticker kind="plane" r={0.18} position={[-1.703, -0.3, 0.05]} rotation={[0, -Math.PI / 2, -0.15]} />
      </group>

      {/* arcade junk floating in the background: parallax, bob, click to pop for points */}
      <FloatingProps m={toyMats} motion={motion} />

      {/* floor: soft contact shadow + neon light spill (outside the floating group, so both soften as the console bobs up) */}
      <group ref={floor}>
        <ContactShadows position={[0, 0, 0.45]} scale={7} far={4} blur={2.6} opacity={0.55} resolution={256} color="#1e2433" frames={tier === "low" ? 1 : Infinity} />
        <Grid ref={grid} position={[0, -0.004, 0]} args={[10, 10]} infiniteGrid fadeDistance={16} fadeStrength={2.2} cellSize={0.45} cellThickness={0.7} sectionSize={2.25} sectionThickness={1.2} cellColor="#d6d6d6" sectionColor="#c2c2c2" />
        <mesh ref={floorGlow} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0.6]}>
          <planeGeometry args={[7, 5]} />
          <meshBasicMaterial map={glowTex} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </mesh>
      </group>
    </>
  );
}

/** Post-processing. Bloom / tone mapping / vignette fade out during the dive so the full-bleed screen is pixel-exact. */
function Effects({ tier }: { tier: Tier }) {
  const bloom = useRef<BloomEffect>(null);
  const tone = useRef<ToneMappingEffect>(null);
  const vignette = useRef<VignetteEffect>(null);
  const ao = useRef<{ enabled: boolean } | null>(null);
  useFrame(() => {
    const rest = 1 - FX.dive;
    if (bloom.current) bloom.current.intensity = (0.7 + 0.9 * FX.night) * rest; // neon nights glow harder
    if (tone.current) tone.current.blendMode.opacity.value = rest;
    if (vignette.current) vignette.current.darkness = (0.18 + 0.15 * FX.night) * rest;
    // ambient occlusion is the heaviest pass: only at rest on the full console (invisible mid-dive anyway)
    if (ao.current) ao.current.enabled = FX.dive < 0.02 && !FX.moving;
  });
  return (
    <EffectComposer multisampling={0}>
      {tier === "high" && <N8AO ref={ao} aoRadius={0.45} distanceFalloff={1} intensity={2.2} quality="medium" halfRes />}
      {tier !== "low" && <Bloom ref={bloom} mipmapBlur luminanceThreshold={1.2} luminanceSmoothing={0.15} intensity={0.7} />}
      <ToneMapping ref={tone} mode={ToneMappingMode.NEUTRAL} />
      <Vignette ref={vignette} offset={0.45} darkness={0.18} />
      <SMAA />
    </EffectComposer>
  );
}

// high renders at ≥1.5× even on 1× screens (supersampling): edges, labels and fine detail stay sharp
const TIER_DPR: Record<Tier, [number, number]> = { high: [1.5, 2], medium: [1.25, 1.75], low: [1, 1] };
/** Real-time WebGL console. Pauses rendering when the hero is off screen; quality adapts to the device. */
export default function Scene(props: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [fontsReady, setFontsReady] = useState(false);
  const [pinned] = useState<Tier | null>(() => {
    const q = new URLSearchParams(location.search).get("quality");
    return q === "high" || q === "medium" || q === "low" ? q : null;
  });
  const [base] = useState<Tier>(() => (matchMedia("(pointer: coarse)").matches ? "medium" : "high"));
  const [tier, setTier] = useState<Tier>(pinned ?? base);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    io.observe(wrap.current!);
    // allSettled, not all: next/font's metric fallback faces are `local("Arial")`, which doesn't exist on
    // Android, so load() rejects there even though the pixel fonts themselves loaded fine
    Promise.allSettled(
      ["--font-silkscreen", "--font-pixelify"].map((v) => document.fonts.load(`40px ${font(v)}`)),
    ).then(() => setFontsReady(true));
    return () => io.disconnect();
  }, []);

  const adapt = (t: Tier) => {
    if (!pinned) setTier(t);
  };

  return (
    <div ref={wrap} className="h-full w-full" data-quality={tier}>
      <Canvas
        flat
        dpr={TIER_DPR[tier]}
        gl={{ antialias: false }}
        camera={{ position: CAM_START.toArray(), fov: 35, near: 0.05 }}
        frameloop={visible ? "always" : "never"}
        performance={{ min: 0.6, debounce: 300 }}
      >
        <color attach="background" args={[BG]} />
        <AdaptiveDpr />
        <PerformanceMonitor flipflops={3} onDecline={() => adapt("low")} onIncline={() => adapt(base)} onFallback={() => adapt("low")} />
        {/* studio softboxes baked into an environment map once: reflections + soft image-based light */}
        <Environment resolution={256} frames={1}>
          <color attach="background" args={["#3c3c3c"]} />
          <Lightformer form="rect" intensity={3} scale={[10, 5]} position={[-4, 5, 6]} target={[0, 0, 0]} />
          <Lightformer form="rect" intensity={2} scale={[2, 9]} position={[7, 1, 2]} target={[0, 0, 0]} />
          <Lightformer form="rect" intensity={1.5} scale={[9, 2]} position={[0, 3, -7]} target={[0, 0, 0]} />
          <Lightformer form="ring" intensity={2.5} scale={2.5} position={[3, 3, 6]} target={[0, 0, 0]} />
          <Lightformer form="rect" intensity={0.8} color="#ffd8c0" scale={[12, 3]} position={[0, -5, 3]} target={[0, 0, 0]} />
        </Environment>
        <Machine {...props} fontsReady={fontsReady} tier={tier} />
        <Effects tier={tier} />
      </Canvas>
    </div>
  );
}
