import { CUSTOM_FLAG_IDS, PlaceFlag, flagText } from './PlaceFlag';
import { MutableRefObject, useEffect, useRef, useState } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import worldAtlas from 'world-atlas/countries-10m.json';
import { findPlaceAtLatLng, GEO_INDEX_MAP, getPlaceAreaKm2, getPlaceShapePath } from '../data/geoIndex';
import { POPULATION_MAP } from '../data/population';
import { INSET_SCALE_KM, LAKE_POLYGONS, SMALL_ISLAND_LAND, BAHAMAS_ISLAND_OUTLINES } from '../data/mapDetail'; // V7.25 inset scale lake border // V7.22 Seychelles inset dots
import { DEFAULT_GLOBE_LAYERS } from '../hooks/useGlobeLayers';
import { CityRecord } from '../types/content';
import { Place } from '../types/earthquest';
import { GlobeLayersState } from '../types/layers';
import { createEarthAlbedoTexture, createEarthRoughnessTexture } from '../utils/earthTextures';
import { latLngToVector3 } from '../utils/geoMath';
import { shouldAutoRotate, softwareFrameShouldContinue } from '../utils/rotateLoop';
import {
  CameraFlightSnapshot,
  CameraFlyRequest,
  CameraPose,
  CameraViewMode,
  computeTargetCameraDistance,
  createCameraFlightSnapshot,
  DEFAULT_FULL_VIEW_TARGET,
  GlobeCameraBounds,
  GlobeCameraController,
  sampleCameraFlightPosition,
} from '../utils/globeCameraController';
import {
  getZoomLabelBudget,
  resolveScreenLabels,
  ScreenLabelCandidate,
} from '../utils/labelCollision';
import {
  buildReservedGlobeRects,
  isSurfacePointHorizonVisible,
  projectWorldPointToCssPixels,
} from '../utils/labelProjection';
import { renderProjectedLabelsCanvas } from '../utils/layerRenderer';
import { filterPlacesByLayer, PLACE_MAP } from '../utils/placeRegistry';

export interface GlobeFocusTarget {
  lat: number;
  lng: number;
  label?: string;
  view?: CameraViewMode;
  durationMs?: number;
  markerMode?: 'beacon' | 'mountain';
  nonce: number;
}

interface GlobeCanvasProps {
  places: Place[];
  cities?: CityRecord[];
  selectedPlaceId: string | null;
  selectedCityId?: string | null;
  highlightedCountryId?: string | null;
  learnedIds: string[];
  weakIds?: string[];
  layers?: GlobeLayersState;
  suppressQuizLabels?: boolean;
  focusTarget: GlobeFocusTarget | null;
  onSelectPlace: (place: Place) => void;
  onSelectCity?: (city: CityRecord) => void;
  onCameraInterrupt?: () => void;
  onResetView?: () => void;
  onFlightError?: (message: string) => void;
  onWebglStatusChange?: (available: boolean) => void;
  autoRotateEnabled?: boolean;
  pauseCameraFlight?: boolean;
  controllerRef?: MutableRefObject<GlobeCameraController | null>;
}

const GLOBE_RADIUS = 1.58;
const CAMERA_FOV = 42;
const MIN_CAMERA_DIST = 1.95; // V7.19 deeper zoom for Vatican/small places
const MAX_CAMERA_DIST = 14.5;

const _origin = { x: 0, y: 0, z: 0 };
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function buildCountryBorderLineGeometry(countryNumericId: string, radius: number, exaggerate = 1): THREE.BufferGeometry | null {
  try {
    const topology = worldAtlas as unknown as Topology<{
      countries: GeometryCollection;
    }>;
    const countriesGeo = feature(topology, topology.objects.countries);
    const match = countriesGeo.features.find(
      (f) => String(f.id) === countryNumericId,
    );
    if (!match || !match.geometry) return null;

    const vertices: number[] = [];
    const pushRing = (ring: number[][]) => {
      for (let i = 0; i < ring.length - 1; i++) {
        const [lngA, latA] = ring[i];
        const [lngB, latB] = ring[i + 1];
        if (Math.abs(lngB - lngA) > 180) continue;
        // V7.17 Vatican: real outline exaggerated around its centre so
        // territory is visible inside Rome at globe zoom (sub-pixel true size).
        const cLat = 41.9022, cLng = 12.4539;
        const a = latLngToVector3(cLat + (latA-cLat)*exaggerate, cLng + (lngA-cLng)*exaggerate, radius);
        const b = latLngToVector3(cLat + (latB-cLat)*exaggerate, cLng + (lngB-cLng)*exaggerate, radius);
        vertices.push(a.x, a.y, a.z, b.x, b.y, b.z);
      }
    };

    if (match.geometry.type === 'Polygon') {
      for (const ring of match.geometry.coordinates) {
        pushRing(ring);
      }
    } else if (match.geometry.type === 'MultiPolygon') {
      for (const poly of match.geometry.coordinates) {
        for (const ring of poly) {
          pushRing(ring);
        }
      }
    }

    if (vertices.length === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    return geo;
  } catch {
    return null;
  }
}

interface ActiveFlightState {
  snapshot: CameraFlightSnapshot;
  startTimeMs: number;
  onComplete?: () => void;
}

function computePlaceLabelPriority(
  place: Place,
  isSelected: boolean,
  isLearned: boolean,
  isWeak: boolean,
  cameraDistance = 8,
  centrality = 0,
): number {
  if (isSelected) return 1000;
  const pop = POPULATION_MAP.get(place.id)?.value ?? 0;
  let base = 110;
  if (pop >= 100_000_000) base = 430;
  else if (pop >= 40_000_000) base = 370;
  else if (pop >= 10_000_000) base = 300;
  else if (pop >= 1_000_000) base = 225;
  else if (place.id === 'antarctica') base = 345;
  else if (place.difficulty === 'easy') base = 265;

  if (place.status === 'Recognized') base += 30;
  if (isWeak) base += 35;
  if (isLearned) base += 10;
  // V7.15: zoomed into a region, small countries must not lose every
  // label slot to big neighbours. Boost small land and labels near the
  // centre of the view (the region Rio is actually looking at).
  if (cameraDistance < 4.45) {
    const area = getPlaceAreaKm2(place.id);
    if (area !== null && area < 120_000) {
      base += Math.round(140 * (1 - Math.log10(Math.max(area, 100)) / Math.log10(120_000)));
    } else if (area === null) {
      base += 120; // marker-only small/hidden places
    }
    base += Math.round(centrality * 40); // V7.38 weak centrality, no forced-country hacks
  }
  return base;
}

export function GlobeCanvas({
  places,
  cities = [],
  selectedPlaceId,
  selectedCityId = null,
  highlightedCountryId = null,
  learnedIds,
  weakIds = [],
  layers = DEFAULT_GLOBE_LAYERS,
  suppressQuizLabels = false,
  focusTarget,
  onSelectPlace,
  onSelectCity,
  onCameraInterrupt,
  onResetView,
  onFlightError,
  onWebglStatusChange,
  autoRotateEnabled = true,
  pauseCameraFlight = false,
  controllerRef,
}: GlobeCanvasProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const labelCanvasRef = useRef<HTMLCanvasElement>(null);
  const [webglError, setWebglError] = useState(false);

  const placesRef = useRef(places);
  placesRef.current = places;

  const citiesRef = useRef(cities);
  citiesRef.current = cities;

  const visiblePlacesRef = useRef<Place[]>(places);
  const visibleCitiesRef = useRef<CityRecord[]>(cities);

  const onSelectPlaceRef = useRef(onSelectPlace);
  onSelectPlaceRef.current = onSelectPlace;

  const onSelectCityRef = useRef(onSelectCity);
  onSelectCityRef.current = onSelectCity;

  const onCameraInterruptRef = useRef(onCameraInterrupt);
  onCameraInterruptRef.current = onCameraInterrupt;

  const onResetViewRef = useRef(onResetView);
  onResetViewRef.current = onResetView;

  const onFlightErrorRef = useRef(onFlightError);
  onFlightErrorRef.current = onFlightError;

  const onWebglStatusChangeRef = useRef(onWebglStatusChange);
  onWebglStatusChangeRef.current = onWebglStatusChange;

  const selectedIdRef = useRef(selectedPlaceId);
  selectedIdRef.current = selectedPlaceId;

  const selectedCityIdRef = useRef(selectedCityId);
  selectedCityIdRef.current = selectedCityId;
  const focusTargetRef = useRef(focusTarget); focusTargetRef.current = focusTarget; // V7.25 lake focus

  const highlightedIdRef = useRef(highlightedCountryId);
  highlightedIdRef.current = highlightedCountryId;

  const learnedIdsRef = useRef(learnedIds);
  learnedIdsRef.current = learnedIds;

  const weakIdsRef = useRef(weakIds);
  weakIdsRef.current = weakIds;

  const layersRef = useRef(layers);
  layersRef.current = layers;

  const suppressQuizLabelsRef = useRef(suppressQuizLabels);
  suppressQuizLabelsRef.current = suppressQuizLabels;

  const autoRotateRef = useRef(autoRotateEnabled);
  autoRotateRef.current = autoRotateEnabled;

  const pauseFlightRef = useRef(pauseCameraFlight);
  pauseFlightRef.current = pauseCameraFlight;

  const updateMarkersRef = useRef<(() => void) | null>(null);
  const updateCitiesRef = useRef<(() => void) | null>(null);
  const updateHighlightRef = useRef<(() => void) | null>(null);
  const updateTextureRef = useRef<(() => void) | null>(null);
  const updateLabelsRef = useRef<((force?: boolean) => void) | null>(null);
  const zoomByRef = useRef<((factor: number) => void) | null>(null);
  const localControllerRef = useRef<GlobeCameraController | null>(null);
  const cancelFlightFnRef = useRef<(() => void) | null>(null);
  const lastTextureKeyRef = useRef<string>(`${layers.mapStyle}:${layers.borders ? '1' : '0'}:${layers.seasonMonth ?? ''}:${layers.detailLakesIslands===false?'0':'1'}`);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
        preserveDrawingBuffer: isSoftwareGl,
      });
    } catch {
      setWebglError(true);
      onWebglStatusChangeRef.current?.(false);
      return;
    }

    onWebglStatusChangeRef.current?.(true);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    renderer.setSize(width, height);
    // Cap pixel ratio cleanly on mobile/high-DPI screens
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = false;
    renderer.setClearColor(0x050814, 1);

    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050814);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    scene.environment = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(CAMERA_FOV, width / height, 0.1, 100);
    const getBounds = (): GlobeCameraBounds => ({
      globeRadius: GLOBE_RADIUS,
      fovDeg: CAMERA_FOV,
      aspect: camera.aspect || width / Math.max(1, height),
      minDistance: MIN_CAMERA_DIST,
      maxDistance: MAX_CAMERA_DIST,
    });

    const initialDist = computeTargetCameraDistance('full', getBounds());
    const initPos = latLngToVector3(
      DEFAULT_FULL_VIEW_TARGET.lat,
      DEFAULT_FULL_VIEW_TARGET.lng,
      initialDist,
    );
    camera.position.set(initPos.x, initPos.y, initPos.z);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableZoom = true;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };
    controls.minDistance = MIN_CAMERA_DIST;
    controls.maxDistance = MAX_CAMERA_DIST;
    controls.rotateSpeed = 0.65;
    controls.zoomSpeed = 0.85;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.autoRotate = shouldAutoRotate({ rotateEnabled: autoRotateRef.current, videoMotion: false, reducedMotion: prefersReducedMotion(), activeFlight: false }); // V7.42 rotate works software GL too
    controls.autoRotateSpeed = 2.2; // V7.28 Rotate On visible in 6 seconds

    // 3-Point Space Lighting
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0b132b, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.55);
    keyLight.position.set(8, 5, 7);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.75);
    rimLight.position.set(-7, -3, -6);
    scene.add(rimLight);

    // Starfield Background
    const starCount = 900;
    const starPos = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 22 + Math.random() * 28;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const tint = 0.72 + Math.random() * 0.28;
      starColors[i * 3] = tint;
      starColors[i * 3 + 1] = tint + (Math.random() > 0.7 ? 0.05 : 0);
      starColors[i * 3 + 2] = Math.min(1, tint + 0.14);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.11,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      sizeAttenuation: true,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    const globeGroup = new THREE.Group();
    scene.add(globeGroup);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    let currentAlbedoMap = createEarthAlbedoTexture(maxAnisotropy, isSoftwareGl, {
      mapStyle: layersRef.current.mapStyle,
      borders: layersRef.current.borders,
      seasonMonth: layersRef.current.seasonMonth, detailLakesIslands: layersRef.current.detailLakesIslands!==false,
    });
    const roughnessMap = createEarthRoughnessTexture(maxAnisotropy, isSoftwareGl);

    const earthGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 128, 96) // V7.19 smoother coast silhouette;
    const earthMat = new THREE.MeshStandardMaterial({
      map: currentAlbedoMap,
      roughnessMap,
      roughness: 1,
      metalness: 0.04,
      envMapIntensity: 0.18,
    });
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    globeGroup.add(earthMesh);

    // Atmospheric Fresnel Glow Shell
    const atmosGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.055, 48, 32);
    const atmosMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        glowColor: { value: new THREE.Color(0x38bdf8) },
      },
      vertexShader: `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        uniform vec3 glowColor;
        void main() {
          float intensity = pow(0.68 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.2);
          gl_FragColor = vec4(glowColor, clamp(intensity, 0.0, 0.65));
        }
      `,
    });
    const atmosMesh = new THREE.Mesh(atmosGeo, atmosMat);
    globeGroup.add(atmosMesh);

    // Subtle Celestial Orbital Ring
    const orbitRingGeo = new THREE.TorusGeometry(GLOBE_RADIUS * 1.18, 0.0045, 8, 128);
    const orbitRingMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.4,
      transparent: true,
      opacity: 0.28,
      roughness: 0.3,
      metalness: 0.8,
    });
    const orbitRing = new THREE.Mesh(orbitRingGeo, orbitRingMat);
    orbitRing.rotation.x = Math.PI / 2 - 0.32;
    orbitRing.rotation.y = 0.2;
    globeGroup.add(orbitRing);

    // V3: Lightweight Pakistan border highlight mesh
    const pakistanBorderGeo = buildCountryBorderLineGeometry('586', GLOBE_RADIUS + 0.01);
    const pakistanBorderMat = new THREE.LineBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.95,
    });
    const pakistanBorderMesh = pakistanBorderGeo
      ? new THREE.LineSegments(pakistanBorderGeo, pakistanBorderMat)
      : null;
    if (pakistanBorderMesh) {
      pakistanBorderMesh.visible = highlightedIdRef.current === 'pakistan';
      globeGroup.add(pakistanBorderMesh);
    }
    const vaticanBorderGeo = (() => { const ring=[[12.4450,41.9060],[12.4530,41.9080],[12.4580,41.9050],[12.4570,41.9000],[12.4500,41.8980],[12.4450,41.9010],[12.4450,41.9060]]; const verts:number[]=[]; for(let i=0;i<ring.length-1;i++){const a=latLngToVector3(41.9022+(ring[i][1]-41.9022)*18,12.4539+(ring[i][0]-12.4539)*14,GLOBE_RADIUS+0.012); const b=latLngToVector3(41.9022+(ring[i+1][1]-41.9022)*18,12.4539+(ring[i+1][0]-12.4539)*14,GLOBE_RADIUS+0.012); verts.push(a.x,a.y,a.z,b.x,b.y,b.z);} const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3)); return g; })(); // V7.17 Vatican real outline exaggerated
    const vaticanBorderMesh = vaticanBorderGeo ? new THREE.LineSegments(vaticanBorderGeo, new THREE.LineBasicMaterial({color:0xfacc15,transparent:true,opacity:0.98})) : null;
    if (vaticanBorderMesh) { vaticanBorderMesh.visible = false; globeGroup.add(vaticanBorderMesh); }
    // V7.20 deep-zoom vector borders/coasts overlay: crisp lines over texture at close zoom.
    const vectorBorderMesh = (()=>{try{const topo=worldAtlas as unknown as Topology<{countries:GeometryCollection}>;const geo=feature(topo,topo.objects.countries);const verts:number[]=[];const inLake=(lng:number,lat:number)=>LAKE_POLYGONS.some(l=>{let inside=false;const ring=l.ring;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const xi=ring[i][0],yi=ring[i][1],xj=ring[j][0],yj=ring[j][1];if(((yi>lat)!==(yj>lat))&&(lng<(xj-xi)*(lat-yi)/(yj-yi)+xi))inside=!inside;}return inside;});const ring=(r:number[][])=>{for(let i=0;i<r.length-1;i++){if(Math.abs(r[i+1][0]-r[i][0])>180)continue;if(inLake((r[i][0]+r[i+1][0])/2,(r[i][1]+r[i+1][1])/2))continue; // V7.25 border under lakes, no cut through Great Lakes/Geneva
const a=latLngToVector3(r[i][1],r[i][0],GLOBE_RADIUS+0.007);const b=latLngToVector3(r[i+1][1],r[i+1][0],GLOBE_RADIUS+0.007);verts.push(a.x,a.y,a.z,b.x,b.y,b.z);}};for(const f of geo.features){if(!f.geometry)continue;if(f.geometry.type==='Polygon')f.geometry.coordinates.forEach(ring);else if(f.geometry.type==='MultiPolygon')f.geometry.coordinates.forEach(poly=>poly.forEach(ring));}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));const m=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0x1e3a5f,transparent:true,opacity:0.5 /* V7.22 vector border no white halo */}));m.visible=false;globeGroup.add(m);return m;}catch{return null;}})();

    // Instanced Country / Place Markers (Layer 1 for raycasting)
    const maxMarkers = 256;
    const markerGeo = new THREE.SphereGeometry(0.019, 12, 10);
    const markerMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.05,
      envMapIntensity: 0.05,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const markersInstanced = new THREE.InstancedMesh(markerGeo, markerMat, maxMarkers);
    markersInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    markersInstanced.layers.enable(1);
    markersInstanced.frustumCulled = false;
    globeGroup.add(markersInstanced);

    // V4: Independent bounded InstancedMesh for Starter Cities Layer
    const maxCities = 96; // V7.23 all 67+ cities, Toronto/Ottawa not sliced off
    const cityGeo = new THREE.SphereGeometry(0.014, 10, 8);
    const cityMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.68,
      metalness: 0.05,
      envMapIntensity: 0.05,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const citiesInstanced = new THREE.InstancedMesh(cityGeo, cityMat, maxCities);
    citiesInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    citiesInstanced.layers.enable(1);
    citiesInstanced.frustumCulled = false;
    citiesInstanced.visible = false;
    globeGroup.add(citiesInstanced);

    // 3-Part Selected / Focus Beacon Group
    const beaconGroup = new THREE.Group();
    beaconGroup.visible = false;
    const beaconStemGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.09, 8);
    const beaconStemMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });
    const beaconStem = new THREE.Mesh(beaconStemGeo, beaconStemMat);
    beaconStem.position.y = 0.045;

    const beaconOrbGeo = new THREE.SphereGeometry(0.019, 14, 12);
    const beaconOrbMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
      roughness: 0.15,
    });
    const beaconOrb = new THREE.Mesh(beaconOrbGeo, beaconOrbMat);
    beaconOrb.position.y = 0.1;

    const beaconRingGeo = new THREE.RingGeometry(0.026, 0.034, 32);
    const beaconRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const beaconRing = new THREE.Mesh(beaconRingGeo, beaconRingMat);
    beaconRing.rotation.x = -Math.PI / 2;
    beaconRing.position.y = 0.008;

    beaconGroup.add(beaconRing); // V7.16 ring only, transparent centre
    globeGroup.add(beaconGroup);

    // V3: Lightweight Mountain Summit Marker (used for K2)
    const mountainMarkerGroup = new THREE.Group();
    mountainMarkerGroup.visible = false;
    const peakBaseGeo = new THREE.ConeGeometry(0.055, 0.15, 4);
    const peakBaseMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.85,
      metalness: 0.08,
    });
    const peakBase = new THREE.Mesh(peakBaseGeo, peakBaseMat);
    peakBase.position.y = 0.075;

    const peakSnowGeo = new THREE.ConeGeometry(0.025, 0.065, 4);
    const peakSnowMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xbae6fd,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    });
    const peakSnow = new THREE.Mesh(peakSnowGeo, peakSnowMat);
    peakSnow.position.y = 0.125;

    const peakRingGeo = new THREE.RingGeometry(0.058, 0.082, 24);
    const peakRingMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const peakRing = new THREE.Mesh(peakRingGeo, peakRingMat);
    peakRing.rotation.x = -Math.PI / 2;
    peakRing.position.y = 0.012;

    mountainMarkerGroup.add(peakBase, peakSnow, peakRing);
    globeGroup.add(mountainMarkerGroup);

    const placeSurfaceMarker = (
      lat: number,
      lng: number,
      mode: 'beacon' | 'mountain',
    ) => { if(layersRef.current.highlightSelected===false){beaconGroup.visible=false;mountainMarkerGroup.visible=false;return;} // V7.25 highlight off removes ring
      const bPos = latLngToVector3(lat, lng, GLOBE_RADIUS);
      _vec3A.set(bPos.x, bPos.y, bPos.z);
      _vec3B.copy(_vec3A).normalize();

      if (mode === 'mountain') {
        beaconGroup.visible = false;
        mountainMarkerGroup.position.copy(_vec3A); mountainMarkerGroup.scale.setScalar(THREE.MathUtils.clamp(camera.position.length()/5.2,0.2,1)); // V7.23 marker screen cap
        mountainMarkerGroup.quaternion.setFromUnitVectors(_upAxis, _vec3B);
        mountainMarkerGroup.visible = true;
      } else {
        mountainMarkerGroup.visible = false;
        beaconGroup.position.copy(_vec3A); beaconGroup.scale.setScalar(THREE.MathUtils.clamp(camera.position.length()/5.2,0.16,1)); // V7.23 halo screen-size cap inverse zoom, max ~32px not 200px
        beaconGroup.quaternion.setFromUnitVectors(_upAxis, _vec3B);
        beaconGroup.visible = true;
      }
    };

    let lastMarkerZoomDist = camera.position.length();

    const getMarkerZoomScale = () => {
      const camDist = camera.position.length();
      return THREE.MathUtils.clamp((camDist - 1.65) / 3.85, 0.18, 1.0); // V7.23 marker screen cap max zoom
    };

    const syncMarkers = () => {
      const learnedSet = new Set(learnedIdsRef.current);
      const weakSet = new Set(weakIdsRef.current);
      const activeLayers = layersRef.current;
      const filteredPlaces = filterPlacesByLayer(
        placesRef.current,
        activeLayers.continent,
        activeLayers.learningFilter,
        learnedSet,
        weakSet,
      );
      visiblePlacesRef.current = filteredPlaces;

      const camDist = camera.position.length();
      lastMarkerZoomDist = camDist;
      const zoomScale = getMarkerZoomScale();
      const hasOverlayLayers = activeLayers.countryNames || activeLayers.flags || activeLayers.cities;
      const layerDampen = hasOverlayLayers && camDist < 4.9 ? 0.78 : 1.0;

      const selectedId = selectedIdRef.current;
      const highlightedId = highlightedIdRef.current;
      const count = Math.min(filteredPlaces.length, maxMarkers);
      markersInstanced.count = count;

      let selectedPlace: Place | null = null;

      for (let i = 0; i < count; i++) {
        const p = filteredPlaces[i];
        const anchor = GEO_INDEX_MAP.get(p.id)?.labelAnchor ?? p;
        const pos = latLngToVector3(anchor.lat, anchor.lng, GLOBE_RADIUS + 0.008);
        const isSelected = layersRef.current.highlightSelected!==false && (p.id === selectedId || p.id === highlightedId); // V7.26 highlight off no gold marker
        if (p.id === selectedId) selectedPlace = p;

        const isLearned = learnedSet.has(p.id);
        const isWeak = weakSet.has(p.id);
        const isHidden = p.status !== 'Recognized';

        const baseScale = isSelected ? 0 : isWeak ? 1.1 : isHidden ? 1.04 : 0.92; // V7.17 selected ring only, no opaque disc
        const scaleFactor = baseScale * zoomScale * (isSelected ? 1.0 : layerDampen);
        _vec3A.set(pos.x, pos.y, pos.z);
        _quat.identity();
        _scale.set(scaleFactor, scaleFactor, scaleFactor);
        _mat4.compose(_vec3A, _quat, _scale);
        markersInstanced.setMatrixAt(i, _mat4);

        if (isSelected) {
          _color.setHex(0xf59e0b);
        } else if (isWeak) {
          _color.setHex(0xd97706);
        } else if (isLearned) {
          _color.setHex(0x10b981);
        } else if (isHidden) {
          _color.setHex(0x6366f1);
        } else {
          _color.setHex(0x0284c7);
        }
        markersInstanced.setColorAt(i, _color);
      }

      markersInstanced.instanceMatrix.needsUpdate = true;
      if (markersInstanced.instanceColor) {
        markersInstanced.instanceColor.needsUpdate = true;
      }

      if (selectedPlace && !selectedCityIdRef.current) {
        const anchor = GEO_INDEX_MAP.get(selectedPlace.id)?.labelAnchor ?? selectedPlace;
        placeSurfaceMarker(anchor.lat, anchor.lng, 'beacon');
      } else if (!highlightedId && !selectedCityIdRef.current) {
        beaconGroup.visible = false;
        mountainMarkerGroup.visible = false;
      }
    };

    const syncCities = () => {
      const activeLayers = layersRef.current;
      if (!activeLayers.cities || suppressQuizLabelsRef.current) {
        citiesInstanced.visible = false;
        citiesInstanced.count = 0;
        visibleCitiesRef.current = [];
        return;
      }

      const learnedSet = new Set(learnedIdsRef.current);
      const weakSet = new Set(weakIdsRef.current);
      const filteredCities = citiesRef.current.filter((city) => {
        const parent = PLACE_MAP.get(city.placeId);
        if (!parent) return false;
        return filterPlacesByLayer(
          [parent],
          activeLayers.continent,
          activeLayers.learningFilter,
          learnedSet,
          weakSet,
        ).length > 0;
      });

      const sortedCities=[...filteredCities].sort((a,b)=>((b.id===selectedCityIdRef.current?1000:0)+b.importance)-((a.id===selectedCityIdRef.current?1000:0)+a.importance)); // V7.23 Toronto/Ottawa/Washington retained
      const count = Math.min(sortedCities.length, maxCities);
      visibleCitiesRef.current = sortedCities.slice(0, count);
      citiesInstanced.visible = count > 0;
      citiesInstanced.count = count;

      const zoomScale = getMarkerZoomScale();
      const selectedCityIdVal = selectedCityIdRef.current;
      let selectedCityObj: CityRecord | null = null;

      for (let i = 0; i < count; i++) {
        const city = sortedCities[i];
        const isSelected = layersRef.current.highlightSelected!==false && city.id === selectedCityIdVal; // V7.26 highlight off no gold city
        if (isSelected) selectedCityObj = city;
        const pos = latLngToVector3(city.lat, city.lng, GLOBE_RADIUS + 0.011);
        const baseScale = isSelected ? 1.4 : city.importance >= 95 ? 1.08 : 0.92;
        const s = baseScale * zoomScale;
        _vec3A.set(pos.x, pos.y, pos.z);
        _quat.identity();
        _scale.set(s, s, s);
        _mat4.compose(_vec3A, _quat, _scale);
        citiesInstanced.setMatrixAt(i, _mat4);

        _color.setHex(isSelected ? 0xfbbf24 : 0x059669);
        citiesInstanced.setColorAt(i, _color);
      }

      citiesInstanced.instanceMatrix.needsUpdate = true;
      if (citiesInstanced.instanceColor) {
        citiesInstanced.instanceColor.needsUpdate = true;
      }

      if (selectedCityObj) {
        placeSurfaceMarker(selectedCityObj.lat, selectedCityObj.lng, 'beacon');
      }
    };

    const syncMarkersForZoomIfNeeded = () => {
      const dist = camera.position.length();
      beaconGroup.scale.setScalar(THREE.MathUtils.clamp(dist/5.2,0.16,1)); mountainMarkerGroup.scale.setScalar(THREE.MathUtils.clamp(dist/5.2,0.2,1)); // V7.23 halo inverse zoom every frame sync
      if (Math.abs(dist - lastMarkerZoomDist) > 0.05) {
        syncMarkers();
        syncCities();
      }
    };

    const syncHighlight = () => { const hl=layersRef.current.highlightSelected!==false; if(!hl){beaconGroup.visible=false;mountainMarkerGroup.visible=false;} // V7.26 highlight off all ring gold inset
      if (pakistanBorderMesh) pakistanBorderMesh.visible = hl && highlightedIdRef.current === 'pakistan';
      if (vaticanBorderMesh) vaticanBorderMesh.visible = hl && (selectedIdRef.current === 'vatican_city' || highlightedIdRef.current === 'vatican_city' || camera.position.length() < 4.4); if(vectorBorderMesh) vectorBorderMesh.visible = camera.position.length() < 3.45; // V7.20 deep zoom vector overlay
    };

    // Synchronized 2D Canvas Overlay for Country Names, Flags, and Cities
    let labelSettleTimer: number | null = null;
    let prevAcceptedLabelIds = new Set<string>();
    const lastLabelCamPos = new THREE.Vector3(NaN, NaN, NaN);
    // V7.38 stable labels: accepted set is reprojected from lat/lng anchors
    // every moving frame; expensive collision selection runs ~10x/s.
    let cachedAcceptedLabels: import('../types/layers').ProjectedLabel[] = [];
    let lastCollisionAt = 0;
    const COLLISION_INTERVAL_MS = 100; // 10x/s, inside the 8-12x/s band

    const drawLabelsOverlay = (rotating = false) => { // V7.42 rotating: stable badge set
      const labelCanvas = labelCanvasRef.current;
      if (!labelCanvas) return;
      const ctx = labelCanvas.getContext('2d');
      if (!ctx) return;

      const w = container.clientWidth || width;
      const h = container.clientHeight || height;
      if (w <= 0 || h <= 0) return;

      const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
      const targetW = Math.round(w * dpr);
      const targetH = Math.round(h * dpr);
      if (labelCanvas.width !== targetW || labelCanvas.height !== targetH) {
        labelCanvas.width = targetW;
        labelCanvas.height = targetH;
      }

      lastLabelCamPos.copy(camera.position);

      if (suppressQuizLabelsRef.current) {
        labelCanvas.width = targetW;
        labelCanvas.height = targetH;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        prevAcceptedLabelIds.clear();
        cachedAcceptedLabels = [];
        return;
      }

      const { countryNames, flags, cities: showCities } = layersRef.current;
      if (!countryNames && !flags && !showCities && layersRef.current.continentLabels===false) { // V7.26 continent labels independent
        labelCanvas.width = targetW;
        labelCanvas.height = targetH;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        prevAcceptedLabelIds.clear();
        cachedAcceptedLabels = [];
        return;
      }

      camera.updateMatrixWorld();
      const camDist = camera.position.length();
      const sphereTan = GLOBE_RADIUS / Math.sqrt(Math.max(0.04, camDist * camDist - GLOBE_RADIUS * GLOBE_RADIUS));
      const fovTan = Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2));
      const globeScreenRadius = (sphereTan / fovTan) * (h * 0.5);
      const budget = getZoomLabelBudget(camDist, w, h);
      const isDesktopLayout =
        typeof window !== 'undefined' ? window.innerWidth >= 1024 : w >= 1024;
      const reservedRects = buildReservedGlobeRects(w, h, isDesktopLayout);

      const candidates: ScreenLabelCandidate[] = [];
      const learnedSet = new Set(learnedIdsRef.current);
      const weakSet = new Set(weakIdsRef.current);
      const selectedPlaceVal = layersRef.current.highlightSelected===false ? null : selectedIdRef.current; // V7.25 highlight off no ring/label border
      const selectedCityVal = layersRef.current.highlightSelected===false ? null : selectedCityIdRef.current;

      if (countryNames || flags) {
        for (const place of visiblePlacesRef.current) {
          const allowFlag = flags;
          if (!countryNames && !allowFlag) continue;

          const geoEntry = GEO_INDEX_MAP.get(place.id);
          const anchorLat = geoEntry?.labelAnchor.lat ?? place.lat;
          const anchorLng = geoEntry?.labelAnchor.lng ?? place.lng;
          const worldPt = latLngToVector3(anchorLat, anchorLng, GLOBE_RADIUS + 0.015);

          if (
            !isSurfacePointHorizonVisible({
              worldPoint: worldPt,
              globeCenter: _origin,
              cameraPosition: camera.position,
              effectiveRadius: GLOBE_RADIUS,
              horizonMargin: camDist < 4.45 ? 0.03 : 0.1,
            })
          ) {
            continue;
          }

          const projected = projectWorldPointToCssPixels(worldPt, camera, w, h);
          if (!projected.inViewport) continue; // V7.38 no forced off-screen country labels
          const isSelected = place.id === selectedPlaceVal;
          const offset = geoEntry?.smallIslandOffset;
          const areaKm2 = getPlaceAreaKm2(place.id);
          const smallPlace = areaKm2 === null || areaKm2 < 120000;
          const selectedOffset = place.id==='vatican_city'&&isSelected ? {dx:-72,dy:-34} : isSelected && smallPlace && !offset ? {dx:58,dy:-30} : offset; // V7.25 Vatican label west over Rome not Adriatic
          const labelX = projected.x + (selectedOffset ? selectedOffset.dx : 0);
          const labelY = projected.y + (selectedOffset ? selectedOffset.dy : 0);
          if (!isSelected && areaKm2 !== null && ((camDist >= 4.45 && areaKm2 < 10000) || (camDist >= 3.35 && areaKm2 < 2000))) continue; // V7.37 tiny island labels only at closer zoom/inset
          const kind: ScreenLabelCandidate['kind'] =
            countryNames && allowFlag
              ? 'combined'
              : countryNames
                ? 'country-name'
                : 'flag';

          ctx.font = isSelected
            ? '800 13px ui-sans-serif, system-ui, -apple-system, sans-serif'
            : '700 12.5px ui-sans-serif, system-ui, -apple-system, sans-serif'; // V7.38 measure with renderer font

          const customFlagId = allowFlag && CUSTOM_FLAG_IDS.has(place.id) ? place.id : undefined; // V7.35 canvas chip, never blank/parent
          const displayText =
            kind === 'combined'
              ? customFlagId ? place.name : `${flagText(place)}${place.name}`
              : kind === 'country-name'
                ? place.name
                : flagText(place).trim() || place.name;
          const boxWidth =
            kind === 'flag' ? 24 : Math.ceil(ctx.measureText(displayText).width + 14 + (customFlagId && kind === 'combined' ? 23 : 0));
          const boxHeight = 20;

          if (!isSelected && camDist > 3.9) {
            const outerDx = Math.abs(labelX - w * 0.5) + boxWidth * 0.42;
            const outerDy = Math.abs(labelY - h * 0.5) + boxHeight * 0.35;
            if (Math.hypot(outerDx, outerDy) > globeScreenRadius * 0.97) {
              continue;
            }
          }

          candidates.push({
            id: `place:${place.id}:${kind}`,
            kind,
            text: place.name,
            flag: allowFlag && !customFlagId ? (flagText(place).trim() || undefined) : undefined,
            customFlagId,
            x: labelX,
            y: labelY,
            anchorX: projected.x,
            anchorY: projected.y,
            anchorLat,
            anchorLng,
            boxWidth,
            boxHeight,
            priority: computePlaceLabelPriority(
              place,
              isSelected,
              learnedSet.has(place.id),
              weakSet.has(place.id),
              camDist,
              Math.max(0, 1 - Math.hypot(labelX - w / 2, labelY - h / 2) / Math.max(w, h))),
            selected: isSelected,
            isIslandLeader: Boolean(selectedOffset),
            allowShift: camDist < 3.35, // V7.37 no far shifts at full/regional zoom
          });
        }
      }

      if (showCities) {
        for (const city of visibleCitiesRef.current) {
          const worldPt = latLngToVector3(city.lat, city.lng, GLOBE_RADIUS + 0.015);
          if (
            !isSurfacePointHorizonVisible({
              worldPoint: worldPt,
              globeCenter: _origin,
              cameraPosition: camera.position,
              effectiveRadius: GLOBE_RADIUS,
              horizonMargin: camDist<3.35?0.02:0.1, // V7.25 max city labels horizon
            })
          ) {
            continue;
          }
          const projected = projectWorldPointToCssPixels(worldPt, camera, w, h);
          if (!projected.inViewport) continue; // V7.38 no forced off-screen city labels
          const isSelected = city.id === selectedCityVal;
          ctx.font = isSelected
            ? '800 13px ui-sans-serif, system-ui, -apple-system, sans-serif'
            : '700 12px ui-sans-serif, system-ui, -apple-system, sans-serif';
          const boxWidth = Math.ceil(ctx.measureText(`• ${city.name}`).width + 14);

          candidates.push({
            id: `city:${city.id}`,
            kind: 'city',
            text: city.name,
            x: projected.x,
            y: projected.y - 12,
            anchorX: projected.x,
            anchorY: projected.y,
            anchorLat: city.lat,
            anchorLng: city.lng,
            boxWidth,
            boxHeight: 18,
            priority: (isSelected?3000:760+city.importance+(city.importance>=90?220:0)) + Math.max(0,240-Math.hypot(projected.x-w/2,projected.y-h/2)),
            selected: isSelected,
            cityImportance: city.importance,
            allowShift: true,
          });
        }
      }

      {if(layersRef.current.detailLakesIslands!==false){const focusLake=(focusTargetRef.current?.label??'').toLowerCase(); for(const lake of LAKE_POLYGONS){const major=['Lake Superior','Lake Michigan','Lake Huron','Lake Erie','Lake Ontario','Lake Geneva','Lake Victoria'].includes(lake.name); if(!major && lake.name.toLowerCase()!==focusLake)continue; if(camDist>4.6 && lake.name.toLowerCase()!==focusLake)continue; const lat=lake.labelLat??lake.ring.reduce((a,r)=>a+r[1],0)/lake.ring.length,lng=lake.labelLng??lake.ring.reduce((a,r)=>a+r[0],0)/lake.ring.length; // V7.29 lake label anchors on water Superior Huron
const wp=latLngToVector3(lat,lng,GLOBE_RADIUS+0.02);if(!isSurfacePointHorizonVisible({worldPoint:wp,globeCenter:_origin,cameraPosition:camera.position,effectiveRadius:GLOBE_RADIUS,horizonMargin:0.05}))continue;const pr=projectWorldPointToCssPixels(wp,camera,w,h);if(pr.inViewport)candidates.push({id:'lake:'+lake.name,kind:'city',text:'💧 '+lake.name,x:pr.x,y:pr.y-14,anchorX:pr.x,anchorY:pr.y,anchorLat:lat,anchorLng:lng,boxWidth:Math.ceil((ctx.font='700 12px ui-sans-serif, system-ui, sans-serif',ctx.measureText('💧 '+lake.name).width)+14),boxHeight:22,priority:lake.name.toLowerCase()===focusLake?3200:1900+Math.max(0,(lat-40)*45),selected:lake.name.toLowerCase()===focusLake&&layersRef.current.highlightSelected!==false,allowShift:!['Lake Superior','Lake Michigan','Lake Huron','Lake Erie','Lake Ontario'].includes(lake.name),cityImportance:100});}}} // V7.31 lake label anchors declutter order Superior north Huron south all zooms, no shift inversion; V7.28 Great Lakes Geneva Victoria labels placed on lakes; Lakes Off hides lake labels too Geneva Victoria labels placed on lakes
      if(layersRef.current.continentLabels!==false && camDist>3.35){const continents:[string,number,number][]=[['AFRICA',6,20],['EUROPE',49,18],['ASIA',43,88],['NORTH AMERICA',47,-101],['SOUTH AMERICA',-14,-59],['OCEANIA',-24,138],['ANTARCTICA',-80,90]];for(const [name,lat,lng] of continents){const wp=latLngToVector3(lat,lng,GLOBE_RADIUS+0.02);if(!isSurfacePointHorizonVisible({worldPoint:wp,globeCenter:_origin,cameraPosition:camera.position,effectiveRadius:GLOBE_RADIUS,horizonMargin:0.38}))continue;const pr=projectWorldPointToCssPixels(wp,camera,w,h);const centreDist=Math.hypot(pr.x-w/2,pr.y-h/2);if(pr.inViewport&&centreDist<globeScreenRadius*0.68)candidates.push({id:'continent:'+name,kind:'country-name',text:name,x:pr.x,y:pr.y,anchorX:pr.x,anchorY:pr.y,anchorLat:lat,anchorLng:lng,boxWidth:Math.ceil((ctx.font='800 14px ui-sans-serif, system-ui, sans-serif',ctx.measureText(name).width)+16),boxHeight:22,priority:900,allowShift:false});}} // V7.28 printed continent labels centered; continent anchors centre land, hide limb and country zoom
      const accepted = resolveScreenLabels(
        candidates,
        budget,
        reservedRects,
        w,
        h,
        prevAcceptedLabelIds,
        budget.tier === 'close' ? 2 : budget.tier === 'regional' ? 4 : 8,
        rotating ? 600 : 60, // V7.42 tiny flag badges do not randomly disappear while rotating
      );
      prevAcceptedLabelIds = new Set(accepted.map((l) => l.id));
      cachedAcceptedLabels = accepted;
      lastCollisionAt = performance.now();
      renderProjectedLabelsCanvas(ctx, w, h, dpr, accepted);
    };

    const reprojectCachedLabels = () => {
      const labelCanvas = labelCanvasRef.current;
      if (!labelCanvas || cachedAcceptedLabels.length === 0) return false;
      const ctx = labelCanvas.getContext('2d');
      if (!ctx) return false;
      const w = container.clientWidth || width;
      const h = container.clientHeight || height;
      if (w <= 0 || h <= 0) return false;
      const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
      camera.updateMatrixWorld();
      const camDist = camera.position.length();
      const movedLabels = [];
      for (const label of cachedAcceptedLabels) {
        if (label.anchorLat === undefined || label.anchorLng === undefined) continue;
        const worldPt = latLngToVector3(label.anchorLat, label.anchorLng, GLOBE_RADIUS + 0.015);
        if (!isSurfacePointHorizonVisible({ worldPoint: worldPt, globeCenter: _origin, cameraPosition: camera.position, effectiveRadius: GLOBE_RADIUS, horizonMargin: camDist < 4.45 ? 0.03 : 0.1 })) continue;
        const projected = projectWorldPointToCssPixels(worldPt, camera, w, h);
        if (!projected.inViewport) continue;
        const dx = label.x - label.anchorX;
        const dy = label.y - label.anchorY;
        movedLabels.push({ ...label, x: projected.x + dx, y: projected.y + dy, anchorX: projected.x, anchorY: projected.y });
      }
      lastLabelCamPos.copy(camera.position);
      renderProjectedLabelsCanvas(ctx, w, h, dpr, movedLabels);
      return true;
    };

    const scheduleLabelDraw = (force = false) => {
      const moved =
        !Number.isFinite(lastLabelCamPos.x) ||
        camera.position.distanceToSquared(lastLabelCamPos) > 1e-6;
      if (!force && !moved) return; // V7.38 idle: no label work at all
      const now = performance.now();
      const rotating = controls.autoRotate; // V7.42 badge stability during Rotate Earth
      const interval = rotating ? 500 : COLLISION_INTERVAL_MS; // reselect rarely while rotating; reproject every frame
      if (force || now - lastCollisionAt >= interval) {
        drawLabelsOverlay(rotating); // full collision selection, stable set while rotating
      } else {
        reprojectCachedLabels(); // every moving frame: labels follow their land
      }
      if (labelSettleTimer !== null) window.clearTimeout(labelSettleTimer);
      labelSettleTimer = window.setTimeout(() => {
        labelSettleTimer = null;
        if (!disposed) drawLabelsOverlay(); // final settle selection
      }, 140);
    };

    syncMarkers();
    syncCities();
    syncHighlight();

    // Reusable Spherical Camera Flight State
    let activeFlight: ActiveFlightState | null = null;
    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    const savedDampingEnabled = !isSoftwareGl;

    const cancelFlight = () => {
      if (activeFlight) {
        activeFlight = null;
        controls.enableDamping = savedDampingEnabled;
      }
    };
    cancelFlightFnRef.current = cancelFlight;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 65);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 65);
      }
    }

    function applyFlightStep() {
      if (!activeFlight || pauseFlightRef.current) return;
      const elapsed = performance.now() - activeFlight.startTimeMs;
      const sample = sampleCameraFlightPosition(activeFlight.snapshot, elapsed, GLOBE_RADIUS);
      camera.position.set(sample.position.x, sample.position.y, sample.position.z);
      camera.lookAt(0, 0, 0);

      if (sample.done) {
        const cb = activeFlight.onComplete;
        activeFlight = null;
        controls.enableDamping = savedDampingEnabled;
        controls.update();
        scheduleLabelDraw(true);
        cb?.();
      }
    }

    function requestRender() {
      if (disposed) return;
      // V7.40 idle: GPU loop stops when settled; any render request wakes it.
      if (!isSoftwareGl) { startGpuLoopIfNeeded(); return; }
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        applyFlightStep();
        const videoMotion = layersRef.current.mapStyle === 'video' || layersRef.current.mapStyle === 'animated';
        controls.autoRotateSpeed = layersRef.current.mapStyle === 'video' ? 2.4 : videoMotion ? 1.4 : 2.2;
        controls.autoRotate = shouldAutoRotate({ rotateEnabled: autoRotateRef.current, videoMotion, reducedMotion: prefersReducedMotion(), activeFlight: Boolean(activeFlight) }); // V7.42 software-GL rotate frame
        controls.update();
        syncMarkersForZoomIfNeeded();
        renderer.render(scene, camera);
        scheduleLabelDraw(false); // V7.42 flags/labels reproject follow land while rotating
        const done = () => {
          renderBusy = false;
          if (!disposed && softwareFrameShouldContinue({ rotating: controls.autoRotate, activeFlight: Boolean(activeFlight), flightPaused: pauseFlightRef.current, dirty: renderDirty })) {
            requestRender(); // V7.42 keep rotating frames coming, idle still stops
          }
        };
        afterDraw(done);
      });
    }

    const flyToLocation = (req: CameraFlyRequest): boolean => {
      const snapshot = createCameraFlightSnapshot(
        camera.position,
        req,
        getBounds(),
        prefersReducedMotion(),
      );

      if (!snapshot) {
        onFlightErrorRef.current?.('This place does not have valid globe coordinates.');
        return false;
      }

      // Replace any active flight immediately (zero overlapping flights)
      activeFlight = {
        snapshot,
        startTimeMs: performance.now(),
        onComplete: req.onComplete,
      };
      // Prevent OrbitControls damping from fighting scripted movement
      controls.enableDamping = false;
      controls.autoRotate = false;

      if (snapshot.durationMs <= 0) {
        applyFlightStep();
      }

      requestRender();
      scheduleLabelDraw(true);
      return true;
    };

    const resetGlobeView = () => {
      selectedIdRef.current = null;
      selectedCityIdRef.current = null;
      beaconGroup.visible = false;
      mountainMarkerGroup.visible = false;
      cancelFlight();
      controls.autoRotate = false;
      controls.enableDamping = false;
      controls.target.set(0,0,0);
      const dist = computeTargetCameraDistance('full', getBounds());
      const home = latLngToVector3(DEFAULT_FULL_VIEW_TARGET.lat, DEFAULT_FULL_VIEW_TARGET.lng, dist);
      camera.position.set(home.x, home.y, home.z);
      camera.lookAt(0,0,0);
      controls.update();
      controls.enableDamping = savedDampingEnabled;
      syncMarkers(); syncCities(); scheduleLabelDraw(true); requestRender();
    };

    const getCameraPose = (): CameraPose => ({
      position: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
      target: { x: controls.target.x, y: controls.target.y, z: controls.target.z },
    });

    const restoreCameraPose = (pose: CameraPose) => {
      cancelFlight();
      camera.position.set(pose.position.x, pose.position.y, pose.position.z);
      controls.target.set(pose.target.x, pose.target.y, pose.target.z);
      camera.lookAt(controls.target);
      controls.update();
      requestRender();
      scheduleLabelDraw(true);
    };

    const cameraController: GlobeCameraController = {
      flyToLocation,
      cancelFlight,
      resetGlobeView,
      getCameraPose,
      restoreCameraPose,
    };
    localControllerRef.current = cameraController;
    if (controllerRef) {
      controllerRef.current = cameraController;
    }

    updateMarkersRef.current = () => {
      syncMarkers();
      requestRender();
      scheduleLabelDraw(true);
    };
    updateCitiesRef.current = () => {
      syncCities();
      requestRender();
      scheduleLabelDraw(true);
    };
    updateHighlightRef.current = () => {
      syncHighlight();
      requestRender();
    };
    updateTextureRef.current = () => {
      const nextMap = createEarthAlbedoTexture(maxAnisotropy, isSoftwareGl, {
        mapStyle: layersRef.current.mapStyle,
        borders: layersRef.current.borders,
        seasonMonth: layersRef.current.seasonMonth, detailLakesIslands: layersRef.current.detailLakesIslands!==false,
      });
      const oldMap = currentAlbedoMap;
      currentAlbedoMap = nextMap;
      earthMat.map = nextMap;
      earthMat.needsUpdate = true;
      oldMap.dispose();
      requestRender();
    };
    updateLabelsRef.current = (force = true) => {
      scheduleLabelDraw(force);
    };
    zoomByRef.current = (factor: number) => {
      const wasFlying = activeFlight !== null;
      cancelFlight();
      if (wasFlying || highlightedIdRef.current) {
        onCameraInterruptRef.current?.();
      }
      const dist = camera.position.length();
      const nextDist = THREE.MathUtils.clamp(dist * factor, controls.minDistance, controls.maxDistance);
      camera.position.normalize().multiplyScalar(nextDist);
      camera.lookAt(0, 0, 0);
      controls.update();
      syncMarkersForZoomIfNeeded();
      requestRender();
      scheduleLabelDraw(true);
    };

    controls.addEventListener('start', () => {
      controlsInteracting = true; // V7.40 idle: never stop mid-drag/wheel
      startGpuLoopIfNeeded();
      const wasFlying = activeFlight !== null;
      cancelFlight();
      if (wasFlying || highlightedIdRef.current) {
        onCameraInterruptRef.current?.();
      }
    });
    controls.addEventListener('change', () => {
      syncMarkersForZoomIfNeeded();
      if (isSoftwareGl) requestRender();
      else scheduleLabelDraw(false);
    });
    controls.addEventListener('end', () => {
      controlsInteracting = false;
      startGpuLoopIfNeeded(); // damping settle frames, then idle-stop
      syncMarkersForZoomIfNeeded();
      scheduleLabelDraw(true);
    });

    // GPU loop (pauses when document.hidden; V7.40 idle-stop when settled:
    // no flight, no auto-rotate/video motion, camera unchanged by damping,
    // nobody touching — then rAF stops instead of rendering 60fps forever.
    // Wake paths: requestRender(), controls start/end, pointerdown,
    // visibilitychange, resize, auto-rotate toggle effect.)
    let gpuLoopActive = false;
    let idleFrames = 0;
    let controlsInteracting = false;
    let activePointerCount = 0; // shared with pointer handlers below
    let pinchGesture = false;
    function tick() {
      if (disposed || document.hidden) {
        gpuLoopActive = false;
        return;
      }

      let motion = false;
      if (activeFlight && !pauseFlightRef.current) {
        controls.autoRotate = false;
        applyFlightStep();
        motion = true;
      } else {
        const videoMotion = layersRef.current.mapStyle === 'video' || layersRef.current.mapStyle === 'animated';
        controls.autoRotateSpeed = layersRef.current.mapStyle==='video' ? 2.4 : videoMotion ? 1.4 : 2.2; // V7.28 Rotate On visible speed, Video faster
        controls.autoRotate = shouldAutoRotate({ rotateEnabled: autoRotateRef.current, videoMotion, reducedMotion: prefersReducedMotion(), activeFlight: Boolean(activeFlight) }); // V7.42 selection never cancels Rotate Earth
        motion = controls.autoRotate;
      }

      const cameraChanged = controls.update();
      syncMarkersForZoomIfNeeded();
      renderer.render(scene, camera);
      scheduleLabelDraw(false);
      if (motion || cameraChanged || controlsInteracting || activePointerCount > 0) {
        idleFrames = 0;
      } else if (++idleFrames >= 3) {
        gpuLoopActive = false; // settled: stop; next wake restarts the loop
        idleFrames = 0;
        return;
      }
      frameId = requestAnimationFrame(tick);
    }

    const startGpuLoopIfNeeded = () => {
      if (disposed || isSoftwareGl || gpuLoopActive || document.hidden) return;
      gpuLoopActive = true;
      frameId = requestAnimationFrame(tick);
    };

    if (isSoftwareGl) {
      requestRender();
      scheduleLabelDraw(true);
    } else {
      renderer.compile(scene, camera);
      startGpuLoopIfNeeded();
      scheduleLabelDraw(true);
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        gpuLoopActive = false;
        cancelAnimationFrame(frameId);
      } else if (isSoftwareGl) {
        requestRender();
      } else {
        startGpuLoopIfNeeded();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Focus marker placement helper
    const syncMarkerForFocusTarget = (target: GlobeFocusTarget) => {
      if (!Number.isFinite(target.lat) || !Number.isFinite(target.lng)) return;
      if (target.view === 'full') {
        beaconGroup.visible = false;
        mountainMarkerGroup.visible = false;
        return;
      }
      if (target.markerMode === 'mountain') {
        placeSurfaceMarker(target.lat, target.lng, 'mountain');
      } else if (!selectedIdRef.current || target.view === 'city' || target.view === 'landmark') {
        placeSurfaceMarker(target.lat, target.lng, 'beacon');
      }
    };

    const wrappedFocusTarget = (target: GlobeFocusTarget) => {
      syncMarkerForFocusTarget(target);
      flyToLocation({
        lat: target.lat,
        lng: target.lng,
        view: target.view ?? 'country',
        durationMs: target.durationMs,
      });
    };
    focusHandlerRef.current = wrappedFocusTarget;

    // Earth-occluded Raycasting on tap/click (never pick behind-planet pins or empty ocean jumps)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownX = 0;
    let pointerDownY = 0;
    const activePointers = new Set<number>();

    const handlePointerDown = (e: PointerEvent) => {
      activePointers.add(e.pointerId);
      activePointerCount = activePointers.size;
      if (activePointers.size >= 2) pinchGesture = true; // V7.40 pinch never selects
      if (activePointers.size === 1) {
        pointerDownX = e.clientX;
        pointerDownY = e.clientY;
      }
      startGpuLoopIfNeeded();
    };

    const handlePointerCancel = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      activePointerCount = activePointers.size;
      if (activePointers.size === 0) pinchGesture = false;
    };

    const handlePointerUp = (e: PointerEvent) => {
      const wasPinch = pinchGesture || activePointers.size > 1;
      activePointers.delete(e.pointerId);
      activePointerCount = activePointers.size;
      if (activePointers.size === 0) pinchGesture = false;
      if (wasPinch) return; // lifting fingers after pinch-zoom is not a tap
      const dist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (dist > 10) return;

      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const tapX = e.clientX - rect.left;
      const tapY = e.clientY - rect.top;
      pointerNdc.x = (tapX / rect.width) * 2 - 1;
      pointerNdc.y = -(tapY / rect.height) * 2 + 1;

      camera.updateMatrixWorld();
      raycaster.setFromCamera(pointerNdc, camera);

      // Measure Earth depth first so back-of-Earth markers cannot be clicked
      raycaster.layers.set(0);
      const earthHits = raycaster.intersectObject(earthMesh, false);
      const maxValidDist = earthHits.length > 0 ? earthHits[0].distance + 0.04 : Infinity;

      raycaster.layers.set(1);

      const cityHits = citiesInstanced.visible
        ? raycaster
            .intersectObject(citiesInstanced, false)
            .filter((h) => h.distance <= maxValidDist)
        : [];
      const markerHits = raycaster
        .intersectObject(markersInstanced, false)
        .filter((h) => h.distance <= maxValidDist);

      if (cityHits.length > 0 && typeof cityHits[0].instanceId === 'number') {
        const markerCloser = markerHits.length > 0 && markerHits[0].distance + 0.02 < cityHits[0].distance;
        if (!markerCloser) {
          const city = visibleCitiesRef.current[cityHits[0].instanceId];
          if (city && onSelectCityRef.current) {
            onSelectCityRef.current(city);
            return;
          }
        }
      }

      if (markerHits.length > 0 && typeof markerHits[0].instanceId === 'number') {
        const place = visiblePlacesRef.current[markerHits[0].instanceId];
        if (place) {
          onSelectPlaceRef.current(place);
          return;
        }
      }

      // Click/tap anywhere inside country land, especially after zooming in.
      if (earthHits.length > 0) {
        const localPoint = earthMesh.worldToLocal(earthHits[0].point.clone()).normalize();
        const lat = 90 - THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(localPoint.y, -1, 1)));
        const theta = Math.atan2(localPoint.z, -localPoint.x);
        const lng = THREE.MathUtils.radToDeg(theta) - 180;
        const landPlace = findPlaceAtLatLng(lat, lng);
        if (landPlace && visiblePlacesRef.current.some((place) => place.id === landPlace.id)) {
          onSelectPlaceRef.current(landPlace);
          return;
        }
      }

      // Generous front-hemisphere screen-space touch fallback (28px) for small islands & thumb taps
      if (citiesInstanced.visible) {
        let closestCity: CityRecord | null = null;
        let closestCityPx = camera.position.length() < 3.4 ? 44 : 30;
        for (const city of visibleCitiesRef.current) {
          const cv = latLngToVector3(city.lat, city.lng, GLOBE_RADIUS + 0.024);
          if (
            !isSurfacePointHorizonVisible({
              worldPoint: cv,
              globeCenter: _origin,
              cameraPosition: camera.position,
              effectiveRadius: GLOBE_RADIUS,
              horizonMargin: 0.06,
            })
          ) {
            continue;
          }
          _vec3A.set(cv.x, cv.y, cv.z).project(camera);
          const px = (_vec3A.x * 0.5 + 0.5) * rect.width;
          const py = (-_vec3A.y * 0.5 + 0.5) * rect.height;
          const d = Math.hypot(px - tapX, py - tapY);
          if (d < closestCityPx) {
            closestCityPx = d;
            closestCity = city;
          }
        }
        if (closestCity && onSelectCityRef.current) {
          onSelectCityRef.current(closestCity);
          return;
        }
      }

      let closestScreenPlace: Place | null = null;
      let closestPx = camera.position.length() < 3.4 ? 60 : 36;
      for (const p of visiblePlacesRef.current) {
        const pv = latLngToVector3(p.lat, p.lng, GLOBE_RADIUS + 0.02);
        if (
          !isSurfacePointHorizonVisible({
            worldPoint: pv,
            globeCenter: _origin,
            cameraPosition: camera.position,
            effectiveRadius: GLOBE_RADIUS,
            horizonMargin: 0.06,
          })
        ) {
          continue;
        }
        _vec3A.set(pv.x, pv.y, pv.z).project(camera);
        const px = (_vec3A.x * 0.5 + 0.5) * rect.width;
        const py = (-_vec3A.y * 0.5 + 0.5) * rect.height;
        const d = Math.hypot(px - tapX, py - tapY);
        if (d < closestPx) {
          closestPx = d;
          closestScreenPlace = p;
        }
      }
      if (closestScreenPlace) {
        onSelectPlaceRef.current(closestScreenPlace);
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointercancel', handlePointerCancel);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      cancelFlight();
      setWebglError(true);
      onWebglStatusChangeRef.current?.(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    let previousContainerHeight = height;
    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed || !entries.length) return;
      const { width: w, height: h } = entries[0].contentRect;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      // Entering globe-only/fullscreen makes the canvas much taller and narrower.
      // Refit once so the whole globe is inside the phone width, not clipped.
      if (h > previousContainerHeight * 1.35 && camera.aspect < 0.85) {
        const fitDistance = computeTargetCameraDistance('full', getBounds());
        if (camera.position.length() < fitDistance) {
          camera.position.normalize().multiplyScalar(fitDistance);
          camera.lookAt(0, 0, 0);
          controls.update();
        }
      }
      previousContainerHeight = h;
      renderer.setSize(w, h);
      renderer.render(scene, camera);
      requestRender(); // V7.40 wakes idle-stopped GPU loop after refit
      scheduleLabelDraw(true);
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      activeFlight = null;
      focusHandlerRef.current = null;
      cancelFlightFnRef.current = null;
      localControllerRef.current = null;
      if (controllerRef) {
        controllerRef.current = null;
      }
      if (labelSettleTimer !== null) {
        window.clearTimeout(labelSettleTimer);
      }
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointercancel', handlePointerCancel);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      controls.dispose();
      earthGeo.dispose();
      earthMat.dispose();
      currentAlbedoMap.dispose();
      roughnessMap.dispose();
      atmosGeo.dispose();
      atmosMat.dispose();
      orbitRingGeo.dispose();
      orbitRingMat.dispose();
      pakistanBorderGeo?.dispose(); vaticanBorderGeo?.dispose();
      pakistanBorderMat.dispose();
      markerGeo.dispose();
      markerMat.dispose();
      cityGeo.dispose();
      cityMat.dispose();
      beaconStemGeo.dispose();
      beaconStemMat.dispose();
      beaconOrbGeo.dispose();
      beaconOrbMat.dispose();
      beaconRingGeo.dispose();
      beaconRingMat.dispose();
      peakBaseGeo.dispose();
      peakBaseMat.dispose();
      peakSnowGeo.dispose();
      peakSnowMat.dispose();
      peakRingGeo.dispose();
      peakRingMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [controllerRef]);

  const focusHandlerRef = useRef<((target: GlobeFocusTarget) => void) | null>(null);

  useEffect(() => {
    updateMarkersRef.current?.();
    updateCitiesRef.current?.();
  }, [
    places,
    cities,
    selectedPlaceId,
    selectedCityId,
    learnedIds,
    weakIds,
    highlightedCountryId,
    layers.continent,
    layers.learningFilter,
    layers.countryNames,
    layers.flags,
    layers.cities,
    layers.highlightSelected,
    layers.detailLakesIslands,
    suppressQuizLabels,
  ]);

  useEffect(() => {
    updateHighlightRef.current?.(); updateMarkersRef.current?.(); updateCitiesRef.current?.(); updateLabelsRef.current?.(true); // V7.26 toggles exact immediate redraw
  }, [highlightedCountryId, layers.highlightSelected, layers.detailLakesIslands, layers.cities]);

  useEffect(() => {
    const nextKey = `${layers.mapStyle}:${layers.borders ? '1' : '0'}:${layers.seasonMonth ?? ''}:${layers.detailLakesIslands===false?'0':'1'}`;
    if (lastTextureKeyRef.current !== nextKey) {
      lastTextureKeyRef.current = nextKey;
      updateTextureRef.current?.();
    }
  }, [layers.mapStyle, layers.borders, layers.seasonMonth, layers.detailLakesIslands]);

  useEffect(() => {
    const labelLayersOff = !layers.countryNames && !layers.flags && !layers.cities;
    if ((suppressQuizLabels || labelLayersOff) && labelCanvasRef.current) {
      const lc = labelCanvasRef.current;
      const lctx = lc.getContext('2d');
      lc.width = lc.width;
      lctx?.clearRect(0, 0, lc.width, lc.height);
    }
    updateLabelsRef.current?.(true);
  }, [
    layers.countryNames,
    layers.flags,
    layers.cities,
    layers.continent,
    layers.learningFilter,
    layers.highlightSelected,
    layers.detailLakesIslands,
    layers.continentLabels,
    layers.namesMoving,
    suppressQuizLabels,
    selectedPlaceId,
    selectedCityId,
  ]);

  useEffect(() => {
    if (pauseCameraFlight) {
      cancelFlightFnRef.current?.();
    }
  }, [pauseCameraFlight]);

  useEffect(() => {
    if (focusTarget) {
      focusHandlerRef.current?.(focusTarget);
    }
  }, [focusTarget]);

  // V7.42 idle: turning Rotate on wakes GPU and software-GL loops.
  useEffect(() => {
    if (autoRotateEnabled) updateMarkersRef.current?.();
  }, [autoRotateEnabled]);

  if (webglError) {
    return (
      <div
        data-testid="globe-fallback"
        className="w-full h-full flex items-center justify-center bg-[#050814] px-4"
      >
        <div className="max-w-xs rounded-3xl bg-gradient-to-br from-sky-900/40 via-slate-900 to-indigo-950 border border-sky-400/30 flex flex-col items-center justify-center text-center p-5">
          <p className="text-sm font-semibold text-sky-200 mb-1">Globe Display Unavailable</p>
          <p className="text-xs text-slate-300 leading-relaxed">
            Interactive 3D globe rendering is unavailable right now. All countries, quizzes, backups, and Pakistan Earth Cinema remain fully usable in text mode.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full bg-[radial-gradient(circle_at_50%_45%,#1e6fa8_0%,#14532d_42%,#050814_75%)]"> {/* V7.21 blue/green loading placeholder, never white */}
      <div
        ref={mountRef}
        data-testid="earth-globe-canvas"
        aria-label="Interactive 3D Earth Globe"
        className="h-full w-full touch-none select-none cursor-grab active:cursor-grabbing"
      />

      {/* Non-blocking 2D Label Overlay (Country Names, Flags, Starter Cities) */}
      <canvas
        ref={labelCanvasRef}
        data-testid="globe-label-overlay"
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-[5] h-full w-full ${
          suppressQuizLabels || (!layers.countryNames && !layers.flags && !layers.cities && layers.continentLabels===false)
            ? 'opacity-0'
            : 'opacity-100'
        }`}
      />

      {layers.mapStyle==='video' && <div data-testid="video-map-motion" aria-hidden="true" className="pointer-events-none absolute inset-0 z-[6] overflow-hidden"><div className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-sky-300/25 to-transparent" style={{animation:'earthquest-video-sweep 2.8s linear infinite'}} /><style>{`@keyframes earthquest-video-sweep{from{transform:translateX(-120%)}to{transform:translateX(340%)}}`}</style></div>}
      {selectedPlaceId && layers.highlightSelected!==false && layers.detailLakesIslands!==false && (()=>{ // V7.26 highlight off and Lakes toggle off remove inset
const place=places.find(p=>p.id===selectedPlaceId); const area=place?getPlaceAreaKm2(place.id):null; const path=place?getPlaceShapePath(place.id):null; if(!place||!path||(area!==null&&area>=120000&&place.id!=='vatican_city')) return null;
        const all=SMALL_ISLAND_LAND.filter(d=>d.placeId===place.id); const main=place.id==='seychelles'?all.filter(d=>d.name!=='Aldabra'):all; const far=place.id==='seychelles'?all.filter(d=>d.name==='Aldabra'):[];
        const archipelago=main.length>=3; const meanLat=main.length?main.reduce((a,d)=>a+d.lat,0)/main.length:place.lat; const cosLat=Math.max(.25,Math.cos(meanLat*Math.PI/180));
        const xs=main.map(d=>d.lng*cosLat),ys=main.map(d=>d.lat); const spanX=Math.max(.08,(Math.max(...xs)-Math.min(...xs))*1.35),spanY=Math.max(.08,(Math.max(...ys)-Math.min(...ys))*1.35);
        const insetW=place.id==='bahamas'?340:220,insetH=place.id==='bahamas'?252:150; const scale=Math.min((insetW-120)/spanX,(insetH-46)/spanY); // V7.30 Bahamas larger inset island outlines labels
        const cx=main.length?(Math.max(...xs)+Math.min(...xs))/2:0,cy=main.length?(Math.max(...ys)+Math.min(...ys))/2:0;
        const pts=main.map(d=>({d,x:insetW/2+(d.lng*cosLat-cx)*scale,y:insetH/2-8-(d.lat-cy)*scale})).sort((a,b)=>a.y-b.y);
        const sideY={left:18,right:18}; const labelled=pts.map(pt=>{const side=pt.x<insetW/2?'left':'right'; const ly=Math.max(sideY[side],Math.min(insetH-24,pt.y)); sideY[side]=ly+(place.id==='bahamas'?27:19); const lx=side==='left'?64:insetW-64; return {...pt,lx,ly};}); // V7.30 inset labels two columns no overlap truncation
        const extentKm=main.length?Math.max(spanX*111,spanY*111):Math.max(0.4,Math.sqrt(area??100)*2.2); const kmPerPx=extentKm/150; const choices=[0.1,0.2,0.5,1,2,5,10,20,50,100,200,500]; const barKm=choices.reduce((best,c)=>Math.abs(c/kmPerPx-55)<Math.abs(best/kmPerPx-55)?c:best,choices[0]); const barPx=Math.max(18,Math.min(72,barKm/kmPerPx)); // V7.28 inset scale exact bar length, Taiwan 100km; inset scale by real extent Taiwan Cuba Switzerland Vatican Bahamas
        return <div data-testid="small-place-inset" className={`pointer-events-none absolute left-2.5 top-24 z-10 ${place.id==='bahamas'?'w-72 max-w-[72vw]':'w-44 max-w-[44vw]'} rounded-2xl border border-amber-300/60 bg-slate-950 p-2 text-center shadow-xl lg:left-4`}><svg viewBox={`0 0 ${insetW} ${insetH}`} className={`mx-auto ${place.id==='bahamas'?'h-48':'h-32'} w-full`} role="img" aria-label={`${place.name} enlarged inset with island labels and scale bar`}>
        <path d={path} fill="#22c55e" stroke="#052e16" strokeWidth="3" transform="translate(10,5)" opacity={archipelago?0.82:1}/> {/* V7.29 opaque inset country outline fill all, archipelago outline behind dots */}
        {labelled.map(({d,x,y,lx,ly})=>{const label=d.name.replace(' Bahamas','');const bw=Math.min(112,Math.max(62,label.length*5.4+12));return <g key={d.name}><line x1={x} y1={y} x2={lx} y2={ly-3} stroke="#fbbf24" strokeWidth="1"/>{BAHAMAS_ISLAND_OUTLINES[d.name]?<polygon points={BAHAMAS_ISLAND_OUTLINES[d.name].map(([ox,oy])=>`${x+ox*13},${y-oy*9}`).join(' ')} fill="#22c55e" fillOpacity="0.88" stroke="#bbf7d0" strokeWidth="2.4"><title>{d.name} {d.lat.toFixed(2)}, {d.lng.toFixed(2)}</title></polygon>:<ellipse cx={x} cy={y} rx={Math.max(6,Math.min(11,d.r*42))} ry={Math.max(3,Math.min(6,d.r*22))} transform={`rotate(-18 ${x} ${y})`} fill="#22c55e" fillOpacity="0.82" stroke="#bbf7d0" strokeWidth="2"><title>{d.name} {d.lat.toFixed(2)}, {d.lng.toFixed(2)}</title></ellipse>}<rect x={lx-bw/2} y={ly-11} width={bw} height="15" rx="4" fill="#020617" opacity="0.92"/><text x={lx} y={ly} textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">{label}</text></g>;})} {/* V7.31 Bahamas inset real outlines stronger ellipses smaller transparent labels spread */}
        {far.map(d=><g key={d.name}><circle cx={24} cy={132} r={5} fill="#22c55e" stroke="#052e16"/><text x={34} y={136} fontSize="10" fill="#fff">{d.name} (far southwest)</text></g>)}
        <g data-testid="inset-scale-bar"><line x1={insetW-82} y1={insetH-8} x2={insetW-82+barPx} y2={insetH-8} stroke="#fff" strokeWidth="3"/><text x={insetW-82+barPx/2} y={insetH-14} textAnchor="middle" fontSize="9" fill="#fff">{barKm} km</text></g>
        </svg><p className="text-[11px] font-bold text-white"><PlaceFlag place={place} /> {place.id==='vatican_city'?'Vatican City — inside Rome, Italy':place.name}</p><p className="text-[10px] text-slate-300">Enlarged view · {place.lat.toFixed(4)}°, {place.lng.toFixed(4)}°</p></div>;})()}
    </div>
  );
}
