// ===== 风语 WindLab · Three.js 写实级 6MW 海上风机数字孪生场景 =====
// 纯程序化建模，无外部 .glb 依赖。含写实翼型叶片、机舱透视、部件点击、故障脉冲、
// 偏航偏转、风流丝带、相机丝滑飞入特写与居中构图（右侧抽屉留白微平衡）。

import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { PartId, ScenarioId } from '../../types'

export interface SceneCallbacks {
  onPartClick?: (part: PartId | null) => void
  /** 移动端竖屏：相机推远 +12%、目标点 Y 下调 3 单位，确保完整风机优雅居中 */
  isMobile?: boolean
}

/** 透视标注层锚点：部件 3D 世界坐标投影到屏幕像素（alpha=0 表示当前应隐藏） */
export interface CalloutAnchor {
  part: PartId
  x: number
  y: number
  alpha: number
}

interface MatEntry {
  m: THREE.MeshStandardMaterial
  base: THREE.Color
  rough: number
  metal: number
}

interface PartHandle {
  root: THREE.Object3D
  mats: MatEntry[]
}

interface CamAnim {
  p0: THREE.Vector3
  p1: THREE.Vector3
  t0: THREE.Vector3
  t1: THREE.Vector3
  k: number
  dur: number
}

const FAULT_MAP: Record<
  ScenarioId,
  { parts: PartId[]; color: number; freq: number; steady?: boolean }
> = {
  S0: { parts: [], color: 0x000000, freq: 0 },
  S1: { parts: ['gearbox'], color: 0xff5a36, freq: 2.0 }, // 琥珀红呼吸脉冲
  S2: { parts: ['blades'], color: 0xcfe6ff, freq: 0, steady: true }, // 冰霜冷白微光
  S3: { parts: ['yaw'], color: 0xfbbf24, freq: 2.2 },
  S4: { parts: ['generator', 'shaft'], color: 0xf87171, freq: 16 }, // 高频红闪
}

/** 沉浸式环境：海上风场 / 戈壁沙地 / 高原草地 */
export type EnvironmentId = 'offshore' | 'desert' | 'grassland'

interface EnvConfig {
  skyTop: number
  skyHorizon: number
  skyBottom: number
  fog: number
  fogDensity: number
  hemiSky: number
  hemiGround: number
  hemiIntensity: number
  key: number
  keyIntensity: number
  rim: number
  rimIntensity: number
  fill: number
  fillIntensity: number
  /** 风迹色调与形态（海上=流线丝带 / 戈壁=微尘 / 草原=轻盈丝带） */
  windColor: number
  windOpacity: number
  windLenBase: number
  windLenPerSpeed: number
  windSpeedBase: number
  windSpeedPerSpeed: number
  windHalf: number
}

/** 三环境统一保持高质感暗调高级美学，保证四周曜石 HUD 清晰可读 */
const ENV_CONFIG: Record<EnvironmentId, EnvConfig> = {
  offshore: {
    skyTop: 0x09090b,
    skyHorizon: 0x111827,
    skyBottom: 0x0b1322,
    fog: 0x0f1622,
    fogDensity: 0.0026,
    hemiSky: 0xe8effc,
    hemiGround: 0x1c2432,
    hemiIntensity: 1.25,
    key: 0xf6f9ff,
    keyIntensity: 2.5,
    rim: 0xd9cbb9,
    rimIntensity: 1.35,
    fill: 0xc8d5e8,
    fillIntensity: 0.6,
    windColor: 0xe2e8f0,
    windOpacity: 1,
    windLenBase: 4,
    windLenPerSpeed: 0.62,
    windSpeedBase: 8,
    windSpeedPerSpeed: 2.0,
    windHalf: 0.09,
  },
  desert: {
    skyTop: 0x0d0a09,
    skyHorizon: 0x3b2a1c,
    skyBottom: 0x1c140e,
    fog: 0x231a12,
    fogDensity: 0.0032,
    hemiSky: 0xf2e2cf,
    hemiGround: 0x2a1f16,
    hemiIntensity: 1.1,
    key: 0xffe9cf,
    keyIntensity: 2.35,
    rim: 0xe0b98c,
    rimIntensity: 1.5,
    fill: 0xcbb69c,
    fillIntensity: 0.55,
    windColor: 0xd9a066,
    windOpacity: 0.9,
    windLenBase: 0.9,
    windLenPerSpeed: 0.12,
    windSpeedBase: 5,
    windSpeedPerSpeed: 1.2,
    windHalf: 0.17,
  },
  grassland: {
    skyTop: 0x070b12,
    skyHorizon: 0x0f2333,
    skyBottom: 0x0a1512,
    fog: 0x0c1a1c,
    fogDensity: 0.003,
    hemiSky: 0xdfeaf5,
    hemiGround: 0x13261c,
    hemiIntensity: 1.15,
    key: 0xf2f8ff,
    keyIntensity: 2.3,
    rim: 0xbcd4c8,
    rimIntensity: 1.25,
    fill: 0xb9cfc6,
    fillIntensity: 0.55,
    windColor: 0xd9f2e4,
    windOpacity: 0.8,
    windLenBase: 2.5,
    windLenPerSpeed: 0.4,
    windSpeedBase: 7,
    windSpeedPerSpeed: 1.8,
    windHalf: 0.07,
  },
}

/** 确定性值噪声（地形起伏用） */
function hash2(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123
  return s - Math.floor(s)
}
function valueNoise(x: number, z: number): number {
  const xi = Math.floor(x)
  const zi = Math.floor(z)
  const xf = x - xi
  const zf = z - zi
  const u = xf * xf * (3 - 2 * xf)
  const v = zf * zf * (3 - 2 * zf)
  const a = hash2(xi, zi)
  const b = hash2(xi + 1, zi)
  const c = hash2(xi, zi + 1)
  const d = hash2(xi + 1, zi + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

/** 地形高度：风机基座周边保持平坦，向外逐渐过渡到沙丘/丘陵起伏 */
function terrainHeight(x: number, z: number, amp: number, scale: number): number {
  const dist = Math.hypot(x, z)
  const mask = THREE.MathUtils.smoothstep(dist, 26, 150)
  const n =
    valueNoise(x / scale, z / scale) * 0.65 + valueNoise(x / (scale * 0.42), z / (scale * 0.42)) * 0.35
  return (n - 0.35) * amp * mask
}

/** 点击部件时的特写距离（世界单位） */
const FOCUS_DIST: Record<PartId, number> = {
  blades: 62,
  shaft: 15,
  gearbox: 16,
  generator: 19,
  yaw: 24,
}

// ---------- 几何尺寸 ----------
const TOWER_H = 64
/** 传动链轴线相对偏航组原点的高度（机舱坐落在塔顶偏航轴承之上） */
const NACELLE_Y = 3.75
const ROTOR_X = 8.6
const BLADE_ROOT_R = 1.25
const BLADE_LEN = 40
/** 叶尖到叶轮轴心的半径 */
export const ROTOR_TIP_RADIUS = BLADE_ROOT_R + BLADE_LEN
/** 叶轮轴心世界高度 */
export const ROTOR_CENTER_Y = TOWER_H + NACELLE_Y

// ---------- 相机（经投影计算校准：叶尖 12 点钟方向顶部留白 ≥12%） ----------
export const CAMERA_FOV = 40
export const CAMERA_TARGET = new THREE.Vector3(0, 60, 0)
export const DEFAULT_CAMERA_POS = new THREE.Vector3(88.1, 89.7, 165.7)

const easeOutCubic = (k: number) => 1 - Math.pow(1 - k, 3)

/** 透视标注层锚点（偏航组局部坐标，随机舱一起偏航） */
const CALLOUT_ANCHORS: { part: PartId; local: [number, number, number] }[] = [
  { part: 'shaft', local: [3.8, NACELLE_Y + 0.9, 0] },
  { part: 'gearbox', local: [-1.4, NACELLE_Y + 1.9, 0] },
  { part: 'generator', local: [-5.4, NACELLE_Y + 1.5, 0] },
  { part: 'yaw', local: [0, 1.1, 0] },
]

/** S2 结冰：微冷蓝雾效叠加色 */
const COLD_FOG = new THREE.Color(0x1b3350)
const COLD_HEMI = new THREE.Color(0xcfe4ff)

/** S3 偏航夹角弧线几何参数 */
const YAW_ARC_SEG = 28
const YAW_ARC_R = 24
const YAW_ARC_Y = TOWER_H + NACELLE_Y + 7.4

/** S4 微电弧：每条电弧由 2 段折线组成 */
const ARC_COUNT = 6

/** 弧线图层倾斜基准轴 */
const UP_AXIS = new THREE.Vector3(0, 1, 0)

export class WindTurbineScene {
  private container: HTMLElement
  private cb: SceneCallbacks
  private scene = new THREE.Scene()
  private camera: THREE.PerspectiveCamera
  private renderer: THREE.WebGLRenderer
  private controls: OrbitControls
  private lastT = performance.now()
  private raf = 0
  private ro: ResizeObserver

  private turbine = new THREE.Group()
  private yawGroup = new THREE.Group()
  private rotorGroup = new THREE.Group()
  private shell!: THREE.Mesh
  private shellMat!: THREE.MeshStandardMaterial
  private shellOutline!: THREE.LineSegments
  private shellOpacity = 1
  private shellOpacityTarget = 1
  private beaconMat!: THREE.MeshStandardMaterial
  private anemometer = new THREE.Group()
  private bladeMat!: THREE.MeshStandardMaterial
  private spinnerMat!: THREE.MeshStandardMaterial
  private rotorOpacity = 1
  private rotorOpacityTarget = 1
  private bladeMapNormal!: THREE.Texture
  private bladeMapIcy!: THREE.Texture
  private parts = new Map<PartId, PartHandle>()

  private windMesh!: THREE.Mesh
  private windMat!: THREE.MeshBasicMaterial
  private windPos!: Float32Array
  private windSeed: { x: number; y: number; z: number; k: number }[] = []
  private ripples: THREE.Mesh[] = []

  // 微粒子（戈壁微尘 / S2 细雪 / S1 热浪）与故障专属特效
  private softSprite!: THREE.Texture
  private dust!: THREE.Points
  private dustSeed: { x: number; y: number; z: number; k: number }[] = []
  private snow!: THREE.Points
  private snowSeed: { x: number; y: number; z: number; k: number }[] = []
  private heat!: THREE.Points
  private heatSeed: { x: number; z: number; p: number; k: number }[] = []
  private heatGlow!: THREE.Sprite
  private arcLines!: THREE.LineSegments
  private arcGlow!: THREE.Sprite
  private yawArc = new THREE.Group()
  private yawSector!: THREE.Mesh
  private yawBand!: THREE.Mesh
  private yawNacelleLine!: THREE.Mesh
  private yawWindLine!: THREE.Mesh
  private yawWindLabel!: THREE.Sprite
  private yawNacelleLabel!: THREE.Sprite
  private yawAngleSprite!: THREE.Sprite
  private yawAngleCanvas!: HTMLCanvasElement
  private yawAngleTex!: THREE.CanvasTexture
  private yawAngleDeg = -1
  private labelTexs: THREE.Texture[] = []
  /** 故障特效强度（平滑淡入淡出，避免情景切换时生硬跳变） */
  private fx = { heat: 0, cold: 0, yaw: 0, arc: 0 }

  // 透视标注层
  private calloutsOn = false
  private calloutAlpha = 0
  private tmpV = new THREE.Vector3()
  private nacelleCenter = new THREE.Vector3()
  private arcNormal = new THREE.Vector3()

  // 环境系统
  private env: EnvironmentId = 'offshore'
  private envMix: Record<EnvironmentId, number> = {
    offshore: 1,
    desert: 0,
    grassland: 0,
  }
  private skyUniforms!: {
    uTop: { value: THREE.Color }
    uHorizon: { value: THREE.Color }
    uBottom: { value: THREE.Color }
  }
  private hemi!: THREE.HemisphereLight
  private keyLight!: THREE.DirectionalLight
  private rimLight!: THREE.DirectionalLight
  private fillLight!: THREE.DirectionalLight
  private fog!: THREE.FogExp2
  private seaMesh!: THREE.Mesh
  private seaBase!: Float32Array
  private grounds!: Record<EnvironmentId, THREE.Mesh>
  private bases!: Record<EnvironmentId, THREE.Group>
  private envColor = {
    top: new THREE.Color(),
    horizon: new THREE.Color(),
    bottom: new THREE.Color(),
    fog: new THREE.Color(),
    hemiSky: new THREE.Color(),
    hemiGround: new THREE.Color(),
    key: new THREE.Color(),
    rim: new THREE.Color(),
    fill: new THREE.Color(),
    wind: new THREE.Color(),
  }
  private envNum = {
    fogDensity: 0,
    hemiIntensity: 0,
    keyIntensity: 0,
    rimIntensity: 0,
    fillIntensity: 0,
    windOpacity: 0,
    windLenBase: 0,
    windLenPerSpeed: 0,
    windSpeedBase: 0,
    windSpeedPerSpeed: 0,
    windHalf: 0,
  }

  private windSpeed = 9
  private scenario: ScenarioId = 'S0'
  private selectedPart: PartId | null = null
  private targetYaw = 0
  private drawerInset = 0
  /** 默认全景相机位置（桌面端 = DEFAULT_CAMERA_POS；移动端竖屏 = 推远 +12% 后的位置） */
  private defaultPos = DEFAULT_CAMERA_POS.clone()
  /** 默认全景相机注视点（移动端 Y 略微下调以补偿竖屏宽高比） */
  private defaultTarget = CAMERA_TARGET.clone()
  private camAnim: CamAnim | null = null

  // 点击判定
  private downX = 0
  private downY = 0
  private raycaster = new THREE.Raycaster()
  private pointer = new THREE.Vector2()

  constructor(container: HTMLElement, cb: SceneCallbacks = {}) {
    this.container = container
    this.cb = cb

    // 移动端竖屏：默认相机沿视线方向推远 +12%、目标点 Y 下调 3 单位补偿竖屏宽高比
    if (cb.isMobile) {
      const dir = new THREE.Vector3()
        .subVectors(DEFAULT_CAMERA_POS, CAMERA_TARGET)
        .normalize()
      const dist = DEFAULT_CAMERA_POS.distanceTo(CAMERA_TARGET) * 1.12
      this.defaultPos.copy(CAMERA_TARGET).addScaledVector(dir, dist)
      this.defaultTarget.y = CAMERA_TARGET.y - 3
    }

    const w = container.clientWidth || 800
    const h = container.clientHeight || 600

    this.camera = new THREE.PerspectiveCamera(CAMERA_FOV, w / h, 0.5, 1200)
    this.camera.position.copy(this.defaultPos)

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setSize(w, h)
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.02
    container.appendChild(this.renderer.domElement)
    this.renderer.domElement.style.display = 'block'
    this.renderer.domElement.style.touchAction = 'none'

    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.08
    this.controls.target.copy(this.defaultTarget)
    this.controls.minDistance = 8
    this.controls.maxDistance = 320
    this.controls.maxPolarAngle = Math.PI / 2.05

    this.buildSky()
    this.buildLights()
    this.buildGrounds()
    this.buildTurbine()
    this.buildWind()
    this.buildParticles()
    this.buildFaultFx()
    this.fog = new THREE.FogExp2(ENV_CONFIG.offshore.fog, ENV_CONFIG.offshore.fogDensity)
    this.scene.fog = this.fog
    this.initEnvState()

    this.bindEvents()
    this.applyViewOffset()
    this.animate()

    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(container)
  }

  // ---------- 材质工具 ----------
  private paint(
    color: number,
    roughness = 0.45,
    metalness = 0.1,
  ): THREE.MeshStandardMaterial {
    return new THREE.MeshStandardMaterial({ color, roughness, metalness })
  }

  // ---------- 场景构建 ----------
  /** 渐变大气穹顶：地平线 → 天顶三段渐变，颜色随环境平滑过渡（不重建几何体） */
  private buildSky() {
    const R = 620
    this.skyUniforms = {
      uTop: { value: new THREE.Color(ENV_CONFIG.offshore.skyTop) },
      uHorizon: { value: new THREE.Color(ENV_CONFIG.offshore.skyHorizon) },
      uBottom: { value: new THREE.Color(ENV_CONFIG.offshore.skyBottom) },
    }
    const mat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      vertexShader: `varying float vH;
        void main() {
          vH = normalize(position).y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `uniform vec3 uTop;
        uniform vec3 uHorizon;
        uniform vec3 uBottom;
        varying float vH;
        void main() {
          vec3 c = mix(uHorizon, uTop, smoothstep(0.0, 0.55, vH));
          c = mix(uBottom, c, smoothstep(-0.22, 0.0, vH));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    })
    const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 24), mat)
    dome.renderOrder = -10
    this.scene.add(dome)
  }

  /** 三点布光：冷白主光 + 暖灰轮廓背光 + 柔和半球环境光（保证白色烤漆绝不发黑） */
  private buildLights() {
    this.hemi = new THREE.HemisphereLight(0xe8effc, 0x1c2432, 1.25)
    this.scene.add(this.hemi)

    this.keyLight = new THREE.DirectionalLight(0xf6f9ff, 2.5)
    this.keyLight.position.set(75, 96, 82)
    this.scene.add(this.keyLight)

    this.rimLight = new THREE.DirectionalLight(0xd9cbb9, 1.35)
    this.rimLight.position.set(-72, 48, -78)
    this.scene.add(this.rimLight)

    this.fillLight = new THREE.DirectionalLight(0xc8d5e8, 0.6)
    this.fillLight.position.set(-46, 30, 92)
    this.scene.add(this.fillLight)
  }

  /** 三环境地面：海上顶点波浪海面 / 戈壁沙丘 / 高原草地丘陵 + 海面涟漪环 */
  private buildGrounds() {
    // 海上：深邃暗海面（顶点波浪动画）
    const seaGeo = new THREE.PlaneGeometry(1000, 1000, 72, 72)
    seaGeo.rotateX(-Math.PI / 2)
    this.seaBase = Float32Array.from(seaGeo.getAttribute('position').array as Float32Array)
    this.seaMesh = new THREE.Mesh(
      seaGeo,
      new THREE.MeshStandardMaterial({
        color: 0x070c17,
        roughness: 0.52,
        metalness: 0.42,
        transparent: true,
      }),
    )
    this.scene.add(this.seaMesh)

    // 戈壁：暗金 / 赭石暮色沙丘（噪声起伏）
    const desertGeo = new THREE.PlaneGeometry(1000, 1000, 128, 128)
    desertGeo.rotateX(-Math.PI / 2)
    this.displace(desertGeo, 26, 92)
    const desert = new THREE.Mesh(
      desertGeo,
      new THREE.MeshStandardMaterial({
        color: 0x4a3522,
        roughness: 0.95,
        metalness: 0,
        transparent: true,
      }),
    )

    // 高原草地：低起伏深墨绿丘陵
    const grassGeo = new THREE.PlaneGeometry(1000, 1000, 128, 128)
    grassGeo.rotateX(-Math.PI / 2)
    this.displace(grassGeo, 6, 120)
    const grass = new THREE.Mesh(
      grassGeo,
      new THREE.MeshStandardMaterial({
        color: 0x10231a,
        roughness: 0.95,
        metalness: 0,
        transparent: true,
      }),
    )

    this.grounds = { offshore: this.seaMesh, desert, grassland: grass }
    this.scene.add(desert, grass)

    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(8.2, 8.5, 96),
        new THREE.MeshBasicMaterial({
          color: 0x94a3b8,
          transparent: true,
          opacity: 0.12,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      )
      ring.rotation.x = -Math.PI / 2
      ring.position.y = 0.1
      this.ripples.push(ring)
      this.scene.add(ring)
    }
  }

  /** 按噪声函数抬升地形顶点（基座周边保持平坦） */
  private displace(geo: THREE.BufferGeometry, amp: number, scale: number) {
    const pos = geo.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, terrainHeight(pos.getX(i), pos.getZ(i), amp, scale))
    }
    pos.needsUpdate = true
    geo.computeVertexNormals()
  }

  /** 环境初始状态：直接落到默认环境，避免首帧过渡 */
  private initEnvState() {
    const c = ENV_CONFIG[this.env]
    this.envColor.top.setHex(c.skyTop)
    this.envColor.horizon.setHex(c.skyHorizon)
    this.envColor.bottom.setHex(c.skyBottom)
    this.envColor.fog.setHex(c.fog)
    this.envColor.hemiSky.setHex(c.hemiSky)
    this.envColor.hemiGround.setHex(c.hemiGround)
    this.envColor.key.setHex(c.key)
    this.envColor.rim.setHex(c.rim)
    this.envColor.fill.setHex(c.fill)
    this.envColor.wind.setHex(c.windColor)
    this.envNum.fogDensity = c.fogDensity
    this.envNum.hemiIntensity = c.hemiIntensity
    this.envNum.keyIntensity = c.keyIntensity
    this.envNum.rimIntensity = c.rimIntensity
    this.envNum.fillIntensity = c.fillIntensity
    this.envNum.windOpacity = c.windOpacity
    this.envNum.windLenBase = c.windLenBase
    this.envNum.windLenPerSpeed = c.windLenPerSpeed
    this.envNum.windSpeedBase = c.windSpeedBase
    this.envNum.windSpeedPerSpeed = c.windSpeedPerSpeed
    this.envNum.windHalf = c.windHalf
    this.envMix[this.env] = 1
    this.applyEnv()
  }

  /** 把当前（插值后的）环境状态应用到天空 / 雾 / 光照 / 风迹 / 地面与基座 */
  private applyEnv() {
    this.skyUniforms.uTop.value.copy(this.envColor.top)
    this.skyUniforms.uHorizon.value.copy(this.envColor.horizon)
    this.skyUniforms.uBottom.value.copy(this.envColor.bottom)
    this.fog.color.copy(this.envColor.fog)
    this.fog.density = this.envNum.fogDensity
    this.hemi.color.copy(this.envColor.hemiSky)
    this.hemi.groundColor.copy(this.envColor.hemiGround)
    this.hemi.intensity = this.envNum.hemiIntensity
    // S2 叶片结冰：叠加微冷蓝雾效与冷调天光
    if (this.fx.cold > 0.001) {
      this.fog.color.lerp(COLD_FOG, this.fx.cold * 0.6)
      this.fog.density = this.envNum.fogDensity * (1 + 0.32 * this.fx.cold)
      this.hemi.color.lerp(COLD_HEMI, this.fx.cold * 0.4)
    }
    this.keyLight.color.copy(this.envColor.key)
    this.keyLight.intensity = this.envNum.keyIntensity
    this.rimLight.color.copy(this.envColor.rim)
    this.rimLight.intensity = this.envNum.rimIntensity
    this.fillLight.color.copy(this.envColor.fill)
    this.fillLight.intensity = this.envNum.fillIntensity
    this.windMat.color.copy(this.envColor.wind)
    this.windMat.opacity = this.envNum.windOpacity

    const ids: EnvironmentId[] = ['offshore', 'desert', 'grassland']
    for (const id of ids) {
      const k = this.envMix[id]
      this.setFade(this.grounds[id], k)
      this.setFade(this.bases[id], k)
    }
  }

  /** 淡入淡出：k→1 完全不透明（走不透明通道），k→0 隐藏 */
  private setFade(obj: THREE.Object3D, k: number) {
    obj.visible = k > 0.01
    obj.traverse((o) => {
      const mat = (o as THREE.Mesh).material as THREE.Material | undefined
      if (mat && 'opacity' in mat) {
        mat.transparent = k < 0.995
        mat.opacity = k
      }
    })
  }

  /** 环境状态平滑插值（无卡顿、无 WebGL 上下文重建） */
  private updateEnv(dt: number) {
    const c = ENV_CONFIG[this.env]
    const k = Math.min(1, dt * 3.4)
    const tmp = new THREE.Color()
    this.envColor.top.lerp(tmp.setHex(c.skyTop), k)
    this.envColor.horizon.lerp(tmp.setHex(c.skyHorizon), k)
    this.envColor.bottom.lerp(tmp.setHex(c.skyBottom), k)
    this.envColor.fog.lerp(tmp.setHex(c.fog), k)
    this.envColor.hemiSky.lerp(tmp.setHex(c.hemiSky), k)
    this.envColor.hemiGround.lerp(tmp.setHex(c.hemiGround), k)
    this.envColor.key.lerp(tmp.setHex(c.key), k)
    this.envColor.rim.lerp(tmp.setHex(c.rim), k)
    this.envColor.fill.lerp(tmp.setHex(c.fill), k)
    this.envColor.wind.lerp(tmp.setHex(c.windColor), k)

    const num = this.envNum
    num.fogDensity += (c.fogDensity - num.fogDensity) * k
    num.hemiIntensity += (c.hemiIntensity - num.hemiIntensity) * k
    num.keyIntensity += (c.keyIntensity - num.keyIntensity) * k
    num.rimIntensity += (c.rimIntensity - num.rimIntensity) * k
    num.fillIntensity += (c.fillIntensity - num.fillIntensity) * k
    num.windOpacity += (c.windOpacity - num.windOpacity) * k
    num.windLenBase += (c.windLenBase - num.windLenBase) * k
    num.windLenPerSpeed += (c.windLenPerSpeed - num.windLenPerSpeed) * k
    num.windSpeedBase += (c.windSpeedBase - num.windSpeedBase) * k
    num.windSpeedPerSpeed += (c.windSpeedPerSpeed - num.windSpeedPerSpeed) * k
    num.windHalf += (c.windHalf - num.windHalf) * k

    const ids: EnvironmentId[] = ['offshore', 'desert', 'grassland']
    for (const id of ids) {
      const target = id === this.env ? 1 : 0
      let v = this.envMix[id] + (target - this.envMix[id]) * k
      if (Math.abs(target - v) < 0.004) v = target
      this.envMix[id] = v
    }
    this.applyEnv()
  }

  /** 海面顶点波浪动画（仅在海上环境可见时执行） */
  private animateSea(t: number) {
    if (this.envMix.offshore < 0.01) return
    const pos = this.seaMesh.geometry.getAttribute('position') as THREE.BufferAttribute
    const arr = pos.array as Float32Array
    const base = this.seaBase
    for (let i = 0; i < arr.length; i += 3) {
      const x = base[i]
      const z = base[i + 2]
      arr[i + 1] =
        Math.sin(x * 0.06 + t * 0.9) * 0.55 +
        Math.sin(z * 0.045 - t * 0.7) * 0.4 +
        Math.sin((x + z) * 0.03 + t * 0.45) * 0.35
    }
    pos.needsUpdate = true
    this.seaMesh.geometry.computeVertexNormals()
  }

  private registerPart(id: PartId, root: THREE.Object3D) {
    const mats: MatEntry[] = []
    root.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (mesh.isMesh && mesh.material instanceof THREE.MeshStandardMaterial) {
        mats.push({
          m: mesh.material,
          base: mesh.material.color.clone(),
          rough: mesh.material.roughness,
          metal: mesh.material.metalness,
        })
      }
    })
    this.parts.set(id, { root, mats })
    root.userData.partId = id
  }

  // ---------- 翼型叶片 ----------
  private bladeChord(s: number): number {
    const pts: [number, number][] = [
      [0, 2.6],
      [0.1, 3.9],
      [0.22, 4.2],
      [0.4, 3.5],
      [0.6, 2.5],
      [0.8, 1.6],
      [1, 0.5],
    ]
    for (let i = 0; i < pts.length - 1; i++) {
      const [s0, c0] = pts[i]
      const [s1, c1] = pts[i + 1]
      if (s <= s1) return THREE.MathUtils.lerp(c0, c1, (s - s0) / (s1 - s0))
    }
    return 0.5
  }

  private bladeThickness(s: number): number {
    if (s < 0.2) return THREE.MathUtils.lerp(1.0, 0.24, s / 0.2)
    return THREE.MathUtils.lerp(0.24, 0.12, (s - 0.2) / 0.8)
  }

  /** 变截面叶片：根部圆截面 → 中段宽厚微扭翼型 → 叶尖优雅收细 */
  private makeBladeGeometry(): THREE.BufferGeometry {
    const M = 22
    const N = 46
    const pos: number[] = []
    const uv: number[] = []
    const idx: number[] = []

    for (let si = 0; si <= N; si++) {
      const s = si / N
      const r = BLADE_ROOT_R + s * BLADE_LEN
      const chord = this.bladeChord(s)
      const thick = this.bladeThickness(s)
      const blend = THREE.MathUtils.smoothstep(s, 0.02, 0.2)
      const twist = THREE.MathUtils.degToRad(14) * Math.pow(1 - s, 1.3)
      const cosT = Math.cos(twist)
      const sinT = Math.sin(twist)

      for (let k = 0; k < M; k++) {
        const phi = (k / M) * Math.PI * 2
        // 根部圆截面
        const cx = Math.cos(phi) * chord * 0.5
        const cz = Math.sin(phi) * chord * 0.5
        // NACA 四位数翼型截面（厚度 + 弯度）
        const xa = 0.5 * (1 + Math.cos(phi))
        const sign = phi <= Math.PI ? 1 : -1
        const yt =
          5 *
          thick *
          (0.2969 * Math.sqrt(xa) -
            0.126 * xa -
            0.3516 * xa * xa +
            0.2843 * xa * xa * xa -
            0.1036 * xa * xa * xa * xa)
        const camber = 0.04
        const p = 0.4
        const yc =
          xa < p
            ? (camber / (p * p)) * (2 * p * xa - xa * xa)
            : (camber / ((1 - p) * (1 - p))) * (1 - 2 * p + 2 * p * xa - xa * xa)
        const az = (xa - 0.3) * chord // 弦向
        const ax = (yc + sign * yt) * chord // 厚度向

        const px = THREE.MathUtils.lerp(cx, ax, blend)
        const pz = THREE.MathUtils.lerp(cz, az, blend)
        // 绕展向（Y 轴）扭转
        pos.push(px * cosT + pz * sinT, r, -px * sinT + pz * cosT)
        uv.push(k / M, s)
      }
    }

    for (let si = 0; si < N; si++) {
      for (let k = 0; k < M; k++) {
        const a = si * M + k
        const b = si * M + ((k + 1) % M)
        const c = (si + 1) * M + k
        const d = (si + 1) * M + ((k + 1) % M)
        idx.push(a, c, b, b, c, d)
      }
    }

    // 叶尖封口
    const tipCenter = pos.length / 3
    pos.push(0, BLADE_ROOT_R + BLADE_LEN, 0)
    uv.push(0.5, 1)
    for (let k = 0; k < M; k++) {
      idx.push(N * M + k, tipCenter, N * M + ((k + 1) % M))
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    return geo
  }

  /** 叶尖外侧 15% 涂装红白国际航空警示条纹（结冰时切换为冷霜配色） */
  private makeBladeTexture(icy: boolean): THREE.Texture {
    const canvas = document.createElement('canvas')
    canvas.width = 4
    canvas.height = 512
    const g = canvas.getContext('2d')
    if (g) {
      g.fillStyle = icy ? '#d8ecfa' : '#ffffff'
      g.fillRect(0, 0, 4, 512)
      const bands = 5
      const start = 0.85
      for (let i = 0; i < bands; i++) {
        const v0 = start + (i * (1 - start)) / bands
        const v1 = start + ((i + 1) * (1 - start)) / bands
        const red = i % 2 === 0
        g.fillStyle = red ? (icy ? '#93aec8' : '#d92d20') : icy ? '#eaf5fc' : '#ffffff'
        g.fillRect(0, (1 - v1) * 512, 4, (v1 - v0) * 512)
      }
    }
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.wrapS = THREE.RepeatWrapping
    return tex
  }

  /** 子弹头轮毂罩：抛物线旋转体（LatheGeometry） */
  private makeSpinner(): THREE.Mesh {
    const profile: [number, number][] = [
      [-1.6, 1.5],
      [-0.6, 1.64],
      [0.4, 1.62],
      [1.3, 1.36],
      [2.0, 0.96],
      [2.5, 0.5],
      [2.8, 0.18],
      [2.9, 0.0],
    ]
    const curve = new THREE.SplineCurve(
      profile.map(([axial, radius]) => new THREE.Vector2(axial, radius)),
    )
    const sampled = curve.getPoints(30)
    const geo = new THREE.LatheGeometry(
      sampled.map((p) => new THREE.Vector2(Math.max(p.y, 0.001), p.x)),
      44,
    )
    geo.rotateZ(-Math.PI / 2) // 旋转体轴向由 Y 转到 X（叶轮轴向）
    this.spinnerMat = this.paint(0xf2f4f6, 0.38, 0.12)
    return new THREE.Mesh(geo, this.spinnerMat)
  }

  private buildTurbine() {
    const H = TOWER_H
    const white = 0xf1f3f5

    // ===== 基座（随环境切换形态） =====
    // 海上：明黄色过渡段（Transition Piece）+ 检修平台与栏杆
    const baseOffshore = new THREE.Group()
    const transition = new THREE.Mesh(
      new THREE.CylinderGeometry(4.55, 4.9, 10, 48),
      this.paint(0xf2b705, 0.5, 0.25),
    )
    transition.position.y = 5
    baseOffshore.add(transition)

    const platform = new THREE.Mesh(
      new THREE.CylinderGeometry(5.5, 5.5, 0.35, 48),
      this.paint(0x3a4250, 0.6, 0.6),
    )
    platform.position.y = 10.2
    baseOffshore.add(platform)

    const railing = new THREE.Mesh(
      new THREE.TorusGeometry(5.35, 0.07, 8, 64),
      this.paint(0xe2e8f0, 0.4, 0.6),
    )
    railing.rotation.x = Math.PI / 2
    railing.position.y = 11.3
    baseOffshore.add(railing)
    this.turbine.add(baseOffshore)

    // 戈壁：工业混凝土圆形基座（两级台阶 + 地脚螺栓环）
    const baseDesert = new THREE.Group()
    const concrete = this.paint(0x7b7e82, 0.92, 0.02)
    const padLower = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.6, 0.7, 56), concrete)
    padLower.position.y = 0.35
    baseDesert.add(padLower)
    const padUpper = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 6.9, 1.5, 56), concrete)
    padUpper.position.y = 1.45
    baseDesert.add(padUpper)
    const boltMat = this.paint(0x4a4f57, 0.5, 0.8)
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.3, 10), boltMat)
      bolt.position.set(Math.cos(a) * 5.6, 2.3, Math.sin(a) * 5.6)
      baseDesert.add(bolt)
    }
    this.turbine.add(baseDesert)

    // 高原草地：浅灰混凝土基础 + 维修小路
    const baseGrass = new THREE.Group()
    const lightConcrete = this.paint(0x9aa0a6, 0.9, 0.02)
    const foundation = new THREE.Mesh(
      new THREE.CylinderGeometry(6.2, 6.5, 1.3, 8),
      lightConcrete,
    )
    foundation.position.y = 0.65
    foundation.rotation.y = Math.PI / 8
    baseGrass.add(foundation)
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.6, 0.5, 40), lightConcrete)
    plinth.position.y = 1.5
    baseGrass.add(plinth)

    const pathGeo = new THREE.PlaneGeometry(3.2, 74, 1, 48)
    pathGeo.rotateX(-Math.PI / 2)
    pathGeo.translate(0, 0, 43)
    const pathPos = pathGeo.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < pathPos.count; i++) {
      pathPos.setY(i, terrainHeight(pathPos.getX(i), pathPos.getZ(i), 6, 120) + 0.08)
    }
    pathPos.needsUpdate = true
    pathGeo.computeVertexNormals()
    const path = new THREE.Mesh(pathGeo, this.paint(0x8c9197, 0.92, 0.02))
    baseGrass.add(path)
    this.turbine.add(baseGrass)

    this.bases = {
      offshore: baseOffshore,
      desert: baseDesert,
      grassland: baseGrass,
    }

    // ===== 塔筒：锥形流线浅灰白烤漆 + 分段法兰 =====
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 4.0, H, 48),
      this.paint(white, 0.42, 0.12),
    )
    tower.position.y = H / 2
    this.turbine.add(tower)

    for (const y of [24, 40, 56]) {
      const r = THREE.MathUtils.lerp(4.0, 2.2, y / H)
      const flange = new THREE.Mesh(
        new THREE.TorusGeometry(r + 0.03, 0.09, 8, 48),
        this.paint(0xdfe4ea, 0.4, 0.3),
      )
      flange.rotation.x = Math.PI / 2
      flange.position.y = y
      this.turbine.add(flange)
    }

    // 塔顶过渡法兰（连接偏航轴承）
    const topFlange = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 2.2, 1.3, 48),
      this.paint(0xe4e8ed, 0.42, 0.2),
    )
    topFlange.position.y = H - 0.65
    this.turbine.add(topFlange)

    // ===== 偏航组（机舱 + 转子整体绕 Y 偏转） =====
    this.yawGroup.position.y = H
    this.turbine.add(this.yawGroup)

    // 偏航系统：带齿圈质感的偏航轴承环 + 偏航驱动电机
    const yawPart = new THREE.Group()
    const bearing = new THREE.Mesh(
      new THREE.CylinderGeometry(3.55, 3.55, 0.8, 64),
      this.paint(0x8b95a5, 0.32, 0.88),
    )
    bearing.position.y = 0.45
    yawPart.add(bearing)
    const teethMat = this.paint(0x6b7586, 0.35, 0.9)
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * Math.PI * 2
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.5, 0.26), teethMat)
      tooth.position.set(Math.cos(a) * 3.68, 0.45, Math.sin(a) * 3.68)
      tooth.rotation.y = -a
      yawPart.add(tooth)
    }
    for (const a of [0.7, Math.PI - 0.7]) {
      const motor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.36, 1.2, 20),
        this.paint(0x4b5563, 0.45, 0.7),
      )
      motor.position.set(Math.cos(a) * 2.7, 1.15, Math.sin(a) * 2.7)
      yawPart.add(motor)
    }
    this.yawGroup.add(yawPart)
    this.registerPart('yaw', yawPart)

    // 机舱底座（床身）
    const bedplate = new THREE.Mesh(
      new RoundedBoxGeometry(11.5, 0.5, 4.4, 3, 0.15),
      this.paint(0x39414e, 0.55, 0.65),
    )
    bedplate.position.set(0.4, 0.9, 0)
    this.yawGroup.add(bedplate)

    // ===== 流线型机舱外壳（带倒角） =====
    const shellGeo = new RoundedBoxGeometry(15.6, 5.6, 6.2, 6, 1.3)
    this.shellMat = new THREE.MeshStandardMaterial({
      color: white,
      roughness: 0.4,
      metalness: 0.12,
      transparent: true,
      opacity: 1,
    })
    this.shell = new THREE.Mesh(shellGeo, this.shellMat)
    this.shell.position.set(0.5, NACELLE_Y, 0)
    this.yawGroup.add(this.shell)

    // 机舱透视时的极细白线轮廓
    this.shellOutline = new THREE.LineSegments(
      new THREE.EdgesGeometry(shellGeo, 10),
      new THREE.LineBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    )
    this.shellOutline.position.copy(this.shell.position)
    this.shellOutline.scale.setScalar(1.003)
    this.yawGroup.add(this.shellOutline)

    // 尾部上方散热整流罩
    const fairing = new THREE.Mesh(
      new RoundedBoxGeometry(4.6, 1.1, 3.6, 4, 0.45),
      this.paint(0xe9ecef, 0.42, 0.12),
    )
    fairing.position.set(-4.6, NACELLE_Y + 3.25, 0)
    this.yawGroup.add(fairing)

    // 红色闪烁航空障碍灯
    this.beaconMat = new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      emissive: 0xff2d2d,
      emissiveIntensity: 0.2,
      roughness: 0.3,
      metalness: 0.1,
    })
    const beaconBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.2, 0.5, 16),
      this.paint(0x475569, 0.5, 0.6),
    )
    beaconBase.position.set(-6.2, NACELLE_Y + 3.55, 0)
    this.yawGroup.add(beaconBase)
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 14), this.beaconMat)
    beacon.position.set(-6.2, NACELLE_Y + 3.95, 0)
    this.yawGroup.add(beacon)

    // 迷你风速风向仪
    const mastMat = this.paint(0xcbd5e1, 0.35, 0.7)
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 10), mastMat)
    mast.position.set(-3.2, NACELLE_Y + 3.5, 1.3)
    this.yawGroup.add(mast)
    this.anemometer.position.set(-3.2, NACELLE_Y + 4.2, 1.3)
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 6), mastMat)
      arm.rotation.z = Math.PI / 2
      arm.position.set(Math.cos(a) * 0.21, 0, Math.sin(a) * 0.21)
      arm.rotation.y = -a
      this.anemometer.add(arm)
      const cup = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), mastMat)
      cup.position.set(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42)
      this.anemometer.add(cup)
    }
    this.yawGroup.add(this.anemometer)

    const vaneMast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 10), mastMat)
    vaneMast.position.set(-3.2, NACELLE_Y + 3.5, -1.3)
    this.yawGroup.add(vaneMast)
    const vane = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.05), mastMat)
    vane.position.set(-3.2, NACELLE_Y + 4.2, -1.3)
    this.yawGroup.add(vane)
    const vaneFin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.03), mastMat)
    vaneFin.position.set(-3.6, NACELLE_Y + 4.2, -1.3)
    this.yawGroup.add(vaneFin)

    // ===== 机舱内部精密部件 =====
    // 主轴：带法兰盘联轴节的金属旋转轴 + 加粗透明点击热区
    const shaftPart = new THREE.Group()
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 7.2, 28),
      this.paint(0xa3adbb, 0.24, 0.92),
    )
    shaft.rotation.z = Math.PI / 2
    shaft.position.set(3.8, NACELLE_Y, 0)
    shaftPart.add(shaft)
    for (const x of [5.4, 2.4]) {
      const flange = new THREE.Mesh(
        new THREE.CylinderGeometry(1.05, 1.05, 0.26, 32),
        this.paint(0x7c8798, 0.3, 0.9),
      )
      flange.rotation.z = Math.PI / 2
      flange.position.set(x, NACELLE_Y, 0)
      shaftPart.add(flange)
    }
    const hitZone = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 1.2, 8, 20),
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    )
    hitZone.name = 'shaft-hit-zone'
    hitZone.rotation.z = Math.PI / 2
    hitZone.position.set(3.8, NACELLE_Y, 0)
    shaftPart.add(hitZone)
    this.yawGroup.add(shaftPart)
    this.registerPart('shaft', shaftPart)

    // 齿轮箱：多级工业箱体 + 散热肋片 + 法兰接口
    const gearboxPart = new THREE.Group()
    const gbBody = new THREE.Mesh(
      new RoundedBoxGeometry(3.4, 3.0, 3.0, 4, 0.22),
      this.paint(0x5b6676, 0.5, 0.62),
    )
    gbBody.position.set(-1.4, NACELLE_Y, 0)
    gearboxPart.add(gbBody)
    const finMat = this.paint(0x7a8698, 0.42, 0.7)
    for (let i = 0; i < 10; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 2.7), finMat)
      fin.position.set(-2.9 + i * 0.33, NACELLE_Y + 1.72, 0)
      gearboxPart.add(fin)
    }
    for (const x of [0.42, -3.22]) {
      const iface = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 1.15, 0.3, 32),
        this.paint(0x8994a5, 0.3, 0.88),
      )
      iface.rotation.z = Math.PI / 2
      iface.position.set(x, NACELLE_Y, 0)
      gearboxPart.add(iface)
    }
    const cover = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.9, 0.08),
      this.paint(0x8892a2, 0.4, 0.75),
    )
    cover.position.set(-1.4, NACELLE_Y + 0.2, 1.54)
    gearboxPart.add(cover)
    this.yawGroup.add(gearboxPart)
    this.registerPart('gearbox', gearboxPart)

    // 发电机（圆柱定子壳体 + 铜色绕组光泽）+ 后置变流器机柜
    const genPart = new THREE.Group()
    const stator = new THREE.Mesh(
      new THREE.CylinderGeometry(1.35, 1.35, 3.6, 40),
      this.paint(0x3f4857, 0.36, 0.72),
    )
    stator.rotation.z = Math.PI / 2
    stator.position.set(-5.4, NACELLE_Y, 0)
    genPart.add(stator)
    const copper = this.paint(0xb87333, 0.24, 0.96)
    for (const x of [-6.6, -5.8, -5.0, -4.2]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.075, 10, 48), copper)
      ring.rotation.y = Math.PI / 2
      ring.position.set(x, NACELLE_Y, 0)
      genPart.add(ring)
    }
    for (const x of [-7.25, -3.55]) {
      const bell = new THREE.Mesh(
        new THREE.CylinderGeometry(1.45, 1.45, 0.22, 40),
        this.paint(0x8892a2, 0.3, 0.88),
      )
      bell.rotation.z = Math.PI / 2
      bell.position.set(x, NACELLE_Y, 0)
      genPart.add(bell)
    }
    const cabinet = new THREE.Mesh(
      new RoundedBoxGeometry(2.6, 1.3, 2.6, 3, 0.12),
      this.paint(0x2b323d, 0.5, 0.55),
    )
    cabinet.position.set(-5.4, NACELLE_Y - 2.0, 0)
    genPart.add(cabinet)
    for (const z of [-0.6, 0.6]) {
      const seam = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 1.1, 0.04),
        this.paint(0x94a3b8, 0.4, 0.7),
      )
      seam.position.set(-5.4, NACELLE_Y - 2.0, 1.31 + z * 0.01)
      genPart.add(seam)
    }
    this.yawGroup.add(genPart)
    this.registerPart('generator', genPart)

    // ===== 转子（子弹头轮毂罩 + 3 支翼型叶片） =====
    this.rotorGroup.position.set(ROTOR_X, NACELLE_Y, 0)
    this.yawGroup.add(this.rotorGroup)
    const rotorParts = new THREE.Group()
    this.rotorGroup.add(rotorParts)
    rotorParts.add(this.makeSpinner())

    this.bladeMapNormal = this.makeBladeTexture(false)
    this.bladeMapIcy = this.makeBladeTexture(true)
    this.bladeMat = new THREE.MeshStandardMaterial({
      color: 0xf4f6f8,
      roughness: 0.42,
      metalness: 0.08,
      map: this.bladeMapNormal,
      side: THREE.DoubleSide,
    })
    const bladeGeo = this.makeBladeGeometry()
    const bladesRoot = new THREE.Group()
    for (let i = 0; i < 3; i++) {
      const bGroup = new THREE.Group()
      bGroup.rotation.x = (i * 2 * Math.PI) / 3
      bGroup.add(new THREE.Mesh(bladeGeo, this.bladeMat))
      bladesRoot.add(bGroup)
    }
    rotorParts.add(bladesRoot)
    // 轮毂罩与叶片同属「叶片系统」部件，点击轮毂同样可选中
    this.registerPart('blades', rotorParts)

    this.scene.add(this.turbine)
  }

  /** 顺风飘动的纤细半透明流线丝带（长度与速度随风速变化，直观体现 S3 偏航夹角） */
  private buildWind() {
    const N = 96
    this.windSeed = []
    this.windPos = new Float32Array(N * 12)
    const col = new Float32Array(N * 16)
    const idx: number[] = []
    for (let i = 0; i < N; i++) {
      this.windSeed.push({
        x: -70 + Math.random() * 140,
        y: 3 + Math.random() * 96,
        z: -48 + Math.random() * 96,
        k: 0.7 + Math.random() * 0.6,
      })
      const base = i * 4
      idx.push(base, base + 1, base + 2, base + 2, base + 1, base + 3)
      const head = [0.89, 0.91, 0.94, 0.3]
      const tail = [0.89, 0.91, 0.94, 0]
      col.set(head, base * 4)
      col.set(head, (base + 1) * 4)
      col.set(tail, (base + 2) * 4)
      col.set(tail, (base + 3) * 4)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(this.windPos, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(col, 4))
    geo.setIndex(idx)
    this.windMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    })
    this.windMesh = new THREE.Mesh(geo, this.windMat)
    this.windMesh.frustumCulled = false
    this.scene.add(this.windMesh)
  }

  // ---------- 微粒子 ----------
  /** 柔和圆形光斑贴图（微尘 / 细雪 / 热浪 / 光晕共用） */
  private makeSoftSprite(): THREE.Texture {
    const c = document.createElement('canvas')
    c.width = 64
    c.height = 64
    const g = c.getContext('2d')
    if (g) {
      const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
      grad.addColorStop(0, 'rgba(255,255,255,1)')
      grad.addColorStop(0.4, 'rgba(255,255,255,0.5)')
      grad.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = grad
      g.fillRect(0, 0, 64, 64)
    }
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  }

  private makePoints(
    n: number,
    color: number,
    size: number,
    additive = false,
  ): THREE.Points {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    const mat = new THREE.PointsMaterial({
      color,
      size,
      map: this.softSprite,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      sizeAttenuation: true,
      fog: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    })
    const pts = new THREE.Points(geo, mat)
    pts.frustumCulled = false
    pts.visible = false
    return pts
  }

  /** 戈壁低空微尘 / S2 细雪 / S1 齿轮箱热浪微粒子 */
  private buildParticles() {
    this.softSprite = this.makeSoftSprite()

    // 戈壁：低空随风微尘
    const DUST = 220
    for (let i = 0; i < DUST; i++) {
      this.dustSeed.push({
        x: -90 + Math.random() * 180,
        y: 0.6 + Math.random() * 15,
        z: -70 + Math.random() * 140,
        k: 0.6 + Math.random() * 0.8,
      })
    }
    this.dust = this.makePoints(DUST, 0xd9a066, 2.4)
    this.scene.add(this.dust)

    // S2 叶片结冰：3D 空间柔和细雪
    const SNOW = 320
    for (let i = 0; i < SNOW; i++) {
      this.snowSeed.push({
        x: -80 + Math.random() * 160,
        y: Math.random() * 120,
        z: -70 + Math.random() * 140,
        k: 0.6 + Math.random() * 0.8,
      })
    }
    this.snow = this.makePoints(SNOW, 0xf1f6ff, 1.5)
    this.scene.add(this.snow)

    // S1 齿轮箱过热：机舱内齿轮箱上方缓慢升起的琥珀红热浪（顶点色带透明度）
    const HEAT = 40
    for (let i = 0; i < HEAT; i++) {
      this.heatSeed.push({
        x: -2.9 + Math.random() * 3,
        z: -1.2 + Math.random() * 2.4,
        p: Math.random(),
        k: 0.7 + Math.random() * 0.6,
      })
    }
    const heatGeo = new THREE.BufferGeometry()
    heatGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(HEAT * 3), 3),
    )
    heatGeo.setAttribute(
      'color',
      new THREE.BufferAttribute(new Float32Array(HEAT * 4), 4),
    )
    this.heat = new THREE.Points(
      heatGeo,
      new THREE.PointsMaterial({
        size: 1.4,
        map: this.softSprite,
        vertexColors: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        sizeAttenuation: true,
        fog: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    this.heat.frustumCulled = false
    this.heat.visible = false
    this.yawGroup.add(this.heat)

    // S1 呼吸红光光晕
    this.heatGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.softSprite,
        color: 0xff5a2a,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    this.heatGlow.position.set(-1.4, NACELLE_Y + 2.5, 0)
    this.heatGlow.visible = false
    this.yawGroup.add(this.heatGlow)
  }

  // ---------- 故障专属 3D 特效 ----------
  private makeLabelSprite(
    text: string,
    color: string,
    w = 256,
    h = 64,
  ): { sprite: THREE.Sprite; canvas: HTMLCanvasElement; tex: THREE.CanvasTexture } {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    this.labelTexs.push(tex)
    this.drawLabel(canvas, tex, text, color)
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        opacity: 0,
        depthTest: false,
        depthWrite: false,
        fog: false,
      }),
    )
    return { sprite, canvas, tex }
  }

  private drawLabel(
    canvas: HTMLCanvasElement,
    tex: THREE.CanvasTexture,
    text: string,
    color: string,
  ) {
    const g = canvas.getContext('2d')
    if (!g) return
    g.clearRect(0, 0, canvas.width, canvas.height)
    g.font = `600 ${Math.round(canvas.height * 0.58)}px ui-sans-serif, system-ui, "PingFang SC", "Microsoft YaHei", sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = color
    g.fillText(text, canvas.width / 2, canvas.height / 2)
    tex.needsUpdate = true
  }

  /** S3 偏航偏差：真实风向 vs 机舱朝向的半透明扇形夹角弧线 + 角度标示 */
  private buildYawArc() {
    this.yawArc.position.set(0, YAW_ARC_Y, 0)
    this.yawArc.visible = false
    const overlay = {
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
    } as const
    // 扇形填充（中心 + 弧上顶点）
    const sectorGeo = new THREE.BufferGeometry()
    sectorGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array((YAW_ARC_SEG + 2) * 3), 3),
    )
    const sectorIdx: number[] = []
    for (let i = 0; i < YAW_ARC_SEG; i++) sectorIdx.push(0, i + 1, i + 2)
    sectorGeo.setIndex(sectorIdx)
    this.yawSector = new THREE.Mesh(
      sectorGeo,
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, ...overlay }),
    )
    this.yawSector.renderOrder = 20
    this.yawArc.add(this.yawSector)

    // 夹角弧带
    const bandGeo = new THREE.BufferGeometry()
    bandGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array((YAW_ARC_SEG + 1) * 6), 3),
    )
    const bandIdx: number[] = []
    for (let i = 0; i < YAW_ARC_SEG; i++) {
      const a = i * 2
      bandIdx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3)
    }
    bandGeo.setIndex(bandIdx)
    this.yawBand = new THREE.Mesh(
      bandGeo,
      new THREE.MeshBasicMaterial({ color: 0xfcd34d, ...overlay }),
    )
    this.yawBand.renderOrder = 21
    this.yawArc.add(this.yawBand)

    // 真实风向基准线（细长条带，固定指向 +X 来流方向）
    this.yawWindLine = this.makeRibbon(0xf8fafc)
    this.setRibbon(this.yawWindLine, YAW_ARC_R + 1.5, 0)
    this.yawArc.add(this.yawWindLine)

    // 机舱朝向线（随机舱偏航实时更新）
    this.yawNacelleLine = this.makeRibbon(0xfbbf24)
    this.yawArc.add(this.yawNacelleLine)

    // 文字标示：真实风向 / 机舱朝向 / 夹角角度
    const windLabel = this.makeLabelSprite('真实风向', '#f8fafc')
    windLabel.sprite.scale.set(11, 2.75, 1)
    windLabel.sprite.position.set(YAW_ARC_R + 20, -5.5, 0)
    windLabel.sprite.renderOrder = 23
    this.yawWindLabel = windLabel.sprite
    this.yawArc.add(windLabel.sprite)

    const nacLabel = this.makeLabelSprite('机舱朝向', '#fbbf24')
    nacLabel.sprite.scale.set(11, 2.75, 1)
    nacLabel.sprite.position.set(YAW_ARC_R + 20, 5.5, 0)
    nacLabel.sprite.renderOrder = 23
    this.yawNacelleLabel = nacLabel.sprite
    this.yawArc.add(nacLabel.sprite)

    const angle = this.makeLabelSprite('0°', '#fde68a', 256, 128)
    angle.sprite.scale.set(8, 4, 1)
    angle.sprite.renderOrder = 24
    this.yawAngleSprite = angle.sprite
    this.yawAngleCanvas = angle.canvas
    this.yawAngleTex = angle.tex
    this.yawArc.add(angle.sprite)

    this.scene.add(this.yawArc)
  }

  /** 弧线图层专用的细长条带（比 1px 线更清晰） */
  private makeRibbon(color: number): THREE.Mesh {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3))
    geo.setIndex([0, 1, 2, 2, 1, 3])
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0,
        depthTest: false,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide,
      }),
    )
    mesh.renderOrder = 22
    mesh.frustumCulled = false
    return mesh
  }

  /** 把条带从原点拉伸到 (x, 0, z)，半宽 0.2 */
  private setRibbon(mesh: THREE.Mesh, x: number, z: number) {
    const len = Math.hypot(x, z) || 1
    const px = (-z / len) * 0.2
    const pz = (x / len) * 0.2
    const p = mesh.geometry.getAttribute('position') as THREE.BufferAttribute
    p.setXYZ(0, px, 0, pz)
    p.setXYZ(1, -px, 0, -pz)
    p.setXYZ(2, x + px, 0, z + pz)
    p.setXYZ(3, x - px, 0, z - pz)
    p.needsUpdate = true
  }

  /** S4 变流器异常：机柜周围周期性短促蓝白微电弧 + 高频脉冲光斑 */
  private buildFaultFx() {
    this.buildYawArc()

    const arcGeo = new THREE.BufferGeometry()
    arcGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(ARC_COUNT * 12), 3),
    )
    this.arcLines = new THREE.LineSegments(
      arcGeo,
      new THREE.LineBasicMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0,
        depthTest: false,
        depthWrite: false,
        fog: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    this.arcLines.frustumCulled = false
    this.arcLines.visible = false
    this.arcLines.renderOrder = 25
    this.yawGroup.add(this.arcLines)

    this.arcGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.softSprite,
        color: 0x93c5fd,
        transparent: true,
        opacity: 0,
        depthTest: false,
        depthWrite: false,
        fog: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    this.arcGlow.position.set(-5.4, NACELLE_Y - 2.0, 0)
    this.arcGlow.visible = false
    this.arcGlow.renderOrder = 24
    this.yawGroup.add(this.arcGlow)
  }

  // ---------- 事件 ----------
  private bindEvents() {
    const el = this.renderer.domElement
    el.addEventListener('pointerdown', this.onPointerDown)
    el.addEventListener('pointerup', this.onPointerUp)
    el.addEventListener('wheel', this.cancelCamAnim, { passive: true })
    el.addEventListener('touchstart', this.cancelCamAnim, { passive: true })
  }

  private cancelCamAnim = () => {
    this.camAnim = null
  }

  private onPointerDown = (e: PointerEvent) => {
    this.downX = e.clientX
    this.downY = e.clientY
    this.camAnim = null // 用户手动拖拽立即交还控制权
  }

  private onPointerUp = (e: PointerEvent) => {
    if (Math.abs(e.clientX - this.downX) > 5 || Math.abs(e.clientY - this.downY) > 5) return
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
    this.raycaster.setFromCamera(this.pointer, this.camera)
    // 透视模式下优先命中机舱内部件（转子已虚化，避免点击被叶片拦截）
    const all = [...this.parts.values()].map((p) => p.root)
    const inner = all.filter((r) => r.userData.partId !== 'blades')
    const innerHits = this.perspectiveOn() ? this.raycaster.intersectObjects(inner, true) : []
    const hits =
      innerHits.length > 0 ? innerHits : this.raycaster.intersectObjects(all, true)
    if (hits.length > 0) {
      let obj: THREE.Object3D | null = hits[0].object
      while (obj && !obj.userData.partId) obj = obj.parent
      this.cb.onPartClick?.((obj?.userData.partId as PartId) ?? null)
    } else {
      this.cb.onPartClick?.(null)
    }
  }

  private perspectiveOn(): boolean {
    return this.shellOpacityTarget < 0.5
  }

  // ---------- 对外接口 ----------
  setWindSpeed(v: number) {
    this.windSpeed = v
  }

  setScenario(s: ScenarioId) {
    this.scenario = s
    this.targetYaw = s === 'S3' ? (20 * Math.PI) / 180 : 0
    const map = s === 'S2' ? this.bladeMapIcy : this.bladeMapNormal
    if (this.bladeMat.map !== map) {
      this.bladeMat.map = map
      this.bladeMat.needsUpdate = true
    }
  }

  /** 机舱透视：外壳平滑过渡到 0.16 淡冰灰玻璃质感 + 极细白线轮廓；转子同步虚化以免遮挡内部件 */
  setPerspective(on: boolean) {
    this.shellOpacityTarget = on ? 0.16 : 1
    this.rotorOpacityTarget = on ? 0.16 : 1
    this.calloutsOn = on
  }

  setSelectedPart(p: PartId | null) {
    this.selectedPart = p
  }

  /** 右侧抽屉占位宽度（px）：用于相机居中微平衡，避免风机被抽屉遮挡 */
  setDrawerInset(px: number) {
    this.drawerInset = Math.max(0, px)
    this.applyViewOffset()
  }

  /** 相机丝滑推近至部件特写（lerp 插值） */
  focusPart(part: PartId) {
    const handle = this.parts.get(part)
    if (!handle) return
    const center = new THREE.Vector3()
    if (part === 'blades') {
      this.rotorGroup.getWorldPosition(center)
    } else {
      new THREE.Box3().setFromObject(handle.root).getCenter(center)
    }
    const dir = new THREE.Vector3().subVectors(this.camera.position, center)
    dir.y *= 0.4
    if (dir.lengthSq() < 1e-6) dir.set(0.5, 0.2, 1)
    dir.normalize()
    const toPos = center.clone().addScaledVector(dir, FOCUS_DIST[part])
    toPos.y = Math.max(toPos.y, 4)
    this.startCamAnim(toPos, center, 0.95)
  }

  /** 环境切换：光照色调 / 雾效 / 天空渐变 / 地面与基座形态即时平滑过渡 */
  setEnvironment(env: EnvironmentId) {
    this.env = env
  }

  /**
   * 机舱一键聚焦：镜头优雅推近至机舱黄金特写视角。
   * interior=true（透视开启）：机舱侧前方约 40°，配合转子虚化清晰展现内部主轴法兰 / 齿轮箱 / 发电机铜绕组 / 变流器；
   * interior=false（外观观赏）：机舱侧后方约 40°，无遮挡展现航空障碍灯、风速仪与流线外壳。
   */
  focusNacelle(interior: boolean) {
    this.yawGroup.updateWorldMatrix(true, false)
    const center = this.yawGroup.localToWorld(new THREE.Vector3(0.5, NACELLE_Y, 0))
    const a = THREE.MathUtils.degToRad(40)
    const dir = interior
      ? new THREE.Vector3(Math.cos(a), 0.26, Math.sin(a))
      : new THREE.Vector3(-Math.sin(a), 0.3, Math.cos(a))
    dir.normalize()
    dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yawGroup.rotation.y)
    const toPos = center.clone().addScaledVector(dir, 31)
    toPos.y = Math.max(toPos.y, 4)
    this.rotorOpacityTarget = interior ? 0.16 : 1
    this.calloutsOn = true
    this.startCamAnim(toPos, center, 1.05)
  }

  /** 视角重置：丝滑拉回居中全景（透视标注层同步淡出） */
  resetCamera() {
    this.calloutsOn = false
    this.startCamAnim(this.defaultPos.clone(), this.defaultTarget.clone(), 0.95)
  }

  /** 部件 3D 坐标 → 2D 屏幕坐标（供透视标注层渲染引导线标签） */
  getCallouts(): CalloutAnchor[] {
    const w = this.container.clientWidth
    const h = this.container.clientHeight
    const alpha = this.calloutAlpha
    if (alpha < 0.01 || w === 0 || h === 0) {
      return CALLOUT_ANCHORS.map((a) => ({ part: a.part, x: 0, y: 0, alpha: 0 }))
    }
    this.yawGroup.updateWorldMatrix(true, false)
    this.camera.updateMatrixWorld()
    const v = this.tmpV
    return CALLOUT_ANCHORS.map((a) => {
      v.set(a.local[0], a.local[1], a.local[2])
      this.yawGroup.localToWorld(v)
      v.project(this.camera)
      const inFront = v.z > -1 && v.z < 1
      return {
        part: a.part,
        x: (v.x * 0.5 + 0.5) * w,
        y: (-v.y * 0.5 + 0.5) * h,
        alpha: inFront ? alpha : 0,
      }
    })
  }

  private startCamAnim(p1: THREE.Vector3, t1: THREE.Vector3, dur: number) {
    this.camAnim = {
      p0: this.camera.position.clone(),
      p1,
      t0: this.controls.target.clone(),
      t1,
      k: 0,
      dur,
    }
  }

  private applyViewOffset() {
    const w = this.container.clientWidth
    const h = this.container.clientHeight
    if (w === 0 || h === 0) return
    const inset = this.drawerInset
    if (inset > 0) {
      // 虚拟全画幅比画布宽 inset，渲染右侧子窗口 → 光学中心落在「抽屉左侧可用区」正中
      this.camera.aspect = (w + inset) / h
      this.camera.setViewOffset(w + inset, h, inset, 0, w, h)
    } else {
      this.camera.aspect = w / h
      this.camera.clearViewOffset()
    }
    this.camera.updateProjectionMatrix()
  }

  resize() {
    const w = this.container.clientWidth
    const h = this.container.clientHeight
    if (w === 0 || h === 0) return
    this.renderer.setSize(w, h)
    this.applyViewOffset()
  }

  // ---------- 动画 ----------
  private animate = () => {
    this.raf = requestAnimationFrame(this.animate)
    const now = performance.now()
    const dt = Math.min((now - this.lastT) / 1000, 0.1)
    this.lastT = now
    const t = now / 1000

    // 叶轮旋转（rpm → rad/s）
    const rpm =
      this.scenario === 'S2'
        ? Math.max(0, this.windSpeed - 3) * 1.3
        : this.rotorRpm()
    const dTheta = ((rpm * 2 * Math.PI) / 60) * dt
    this.rotorGroup.rotation.x += dTheta

    // 偏航平滑偏转
    this.yawGroup.rotation.y += (this.targetYaw - this.yawGroup.rotation.y) * 0.06

    // 风速仪旋转 + 航空障碍灯闪烁
    this.anemometer.rotation.y += dt * (2 + this.windSpeed * 0.8)
    this.beaconMat.emissiveIntensity = t % 1.6 < 0.25 ? 2.4 : 0.18

    // 机舱外壳透明度平滑过渡
    this.shellOpacity +=
      (this.shellOpacityTarget - this.shellOpacity) * Math.min(1, dt * 6)
    this.shellMat.opacity = this.shellOpacity
    const glass = THREE.MathUtils.clamp((1 - this.shellOpacity) / 0.84, 0, 1)
    ;(this.shellOutline.material as THREE.LineBasicMaterial).opacity = 0.42 * glass

    // 转子（叶片 + 轮毂罩）虚化：透视模式下不遮挡机舱内部件
    this.rotorOpacity +=
      (this.rotorOpacityTarget - this.rotorOpacity) * Math.min(1, dt * 6)
    const rotorTransparent = this.rotorOpacity < 0.995
    for (const mat of [this.bladeMat, this.spinnerMat]) {
      mat.transparent = rotorTransparent
      mat.opacity = this.rotorOpacity
    }

    // 环境平滑过渡 + 海面顶点波浪
    this.updateEnv(dt)
    this.animateSea(t)

    // 故障专属特效强度平滑淡入淡出
    const fk = Math.min(1, dt * 3)
    this.fx.heat += ((this.scenario === 'S1' ? 1 : 0) - this.fx.heat) * fk
    this.fx.cold += ((this.scenario === 'S2' ? 1 : 0) - this.fx.cold) * fk
    this.fx.yaw += ((this.scenario === 'S3' ? 1 : 0) - this.fx.yaw) * fk
    this.fx.arc += ((this.scenario === 'S4' ? 1 : 0) - this.fx.arc) * fk
    this.updateParticles(dt, t)
    this.updateHeatFx(dt, t)
    this.updateArcFx(t)
    this.updateYawArc()

    // 风流丝带（形态随环境变化：海上流线 / 戈壁微尘 / 草原轻盈丝带）
    const speed = this.envNum.windSpeedBase + this.windSpeed * this.envNum.windSpeedPerSpeed
    const lenBase = this.envNum.windLenBase + this.windSpeed * this.envNum.windLenPerSpeed
    const half = this.envNum.windHalf
    const pos = this.windPos
    for (let i = 0; i < this.windSeed.length; i++) {
      const s = this.windSeed[i]
      s.x += speed * s.k * dt
      if (s.x > 70) {
        s.x = -70
        s.y = 3 + Math.random() * 96
        s.z = -48 + Math.random() * 96
      }
      const len = lenBase * s.k
      const b = i * 12
      pos[b] = s.x
      pos[b + 1] = s.y + half
      pos[b + 2] = s.z
      pos[b + 3] = s.x
      pos[b + 4] = s.y - half
      pos[b + 5] = s.z
      pos[b + 6] = s.x - len
      pos[b + 7] = s.y + half
      pos[b + 8] = s.z
      pos[b + 9] = s.x - len
      pos[b + 10] = s.y - half
      pos[b + 11] = s.z
    }
    this.windMesh.geometry.getAttribute('position').needsUpdate = true

    // 海面涟漪（仅海上环境）
    for (let i = 0; i < this.ripples.length; i++) {
      const p = (t * 0.11 + i / this.ripples.length) % 1
      const scale = 1 + p * 5.5
      this.ripples[i].scale.set(scale, scale, 1)
      this.ripples[i].visible = this.envMix.offshore > 0.02
      ;(this.ripples[i].material as THREE.MeshBasicMaterial).opacity =
        0.14 * (1 - p) * this.envMix.offshore
    }

    // 相机飞入插值
    if (this.camAnim) {
      const a = this.camAnim
      a.k = Math.min(1, a.k + dt / a.dur)
      const e = easeOutCubic(a.k)
      this.camera.position.lerpVectors(a.p0, a.p1, e)
      this.controls.target.lerpVectors(a.t0, a.t1, e)
      if (a.k >= 1) this.camAnim = null
    }

    // 透视标注层：仅在「机舱透视 / 聚焦机舱」后淡入，镜头拉远即淡出
    this.yawGroup.updateWorldMatrix(true, false)
    this.nacelleCenter.set(0.5, NACELLE_Y, 0)
    this.yawGroup.localToWorld(this.nacelleCenter)
    const camDist = this.camera.position.distanceTo(this.nacelleCenter)
    const distFade = 1 - THREE.MathUtils.smoothstep(camDist, 62, 96)
    const calloutTarget = this.calloutsOn ? distFade : 0
    this.calloutAlpha +=
      (calloutTarget - this.calloutAlpha) * Math.min(1, dt * 5)

    this.applyPartEffects(t)
    this.controls.update()
    this.renderer.render(this.scene, this.camera)
  }

  private rotorRpm(): number {
    // 切入 3 → 0，额定 12 → ~15 rpm
    if (this.windSpeed < 3) return 0
    return Math.min(15, ((this.windSpeed - 3) / 9) * 15)
  }

  // ---------- 微粒子与故障特效动画 ----------
  /** 戈壁低空微尘 + S2 细雪（世界空间） */
  private updateParticles(dt: number, t: number) {
    // 戈壁：随风贴地飘移的微尘
    const dustK = this.envMix.desert
    this.dust.visible = dustK > 0.01
    if (this.dust.visible) {
      const pos = this.dust.geometry.getAttribute('position') as THREE.BufferAttribute
      const arr = pos.array as Float32Array
      const sp = 6 + this.windSpeed * 1.3
      for (let i = 0; i < this.dustSeed.length; i++) {
        const s = this.dustSeed[i]
        s.x += sp * s.k * dt
        if (s.x > 90) {
          s.x = -90
          s.y = 0.6 + Math.random() * 15
          s.z = -70 + Math.random() * 140
        }
        arr[i * 3] = s.x
        arr[i * 3 + 1] = s.y + Math.sin(t * 1.3 + s.k * 20) * 0.5
        arr[i * 3 + 2] = s.z
      }
      pos.needsUpdate = true
      ;(this.dust.material as THREE.PointsMaterial).opacity = 0.42 * dustK
    }

    // S2：随风斜飘的柔和细雪
    const coldK = this.fx.cold
    this.snow.visible = coldK > 0.01
    if (this.snow.visible) {
      const pos = this.snow.geometry.getAttribute('position') as THREE.BufferAttribute
      const arr = pos.array as Float32Array
      const sp = 3 + this.windSpeed * 0.9
      for (let i = 0; i < this.snowSeed.length; i++) {
        const s = this.snowSeed[i]
        s.x += sp * s.k * dt
        s.y -= 3.4 * s.k * dt
        if (s.x > 80) {
          s.x = -80
          s.z = -70 + Math.random() * 140
        }
        if (s.y < 0) s.y = 120
        arr[i * 3] = s.x
        arr[i * 3 + 1] = s.y
        arr[i * 3 + 2] = s.z + Math.sin(t * 0.8 + s.k * 30) * 0.8
      }
      pos.needsUpdate = true
      ;(this.snow.material as THREE.PointsMaterial).opacity = 0.85 * coldK
    }
  }

  /** S1 齿轮箱过热：机舱内齿轮箱上方缓慢升起的琥珀红热浪 + 呼吸红光 */
  private updateHeatFx(dt: number, t: number) {
    const k = this.fx.heat
    this.heat.visible = k > 0.01
    this.heatGlow.visible = k > 0.01
    if (k <= 0.01) return

    const pos = this.heat.geometry.getAttribute('position') as THREE.BufferAttribute
    const col = this.heat.geometry.getAttribute('color') as THREE.BufferAttribute
    for (let i = 0; i < this.heatSeed.length; i++) {
      const s = this.heatSeed[i]
      s.p += dt * 0.22 * s.k
      if (s.p > 1) {
        s.p -= 1
        s.x = -2.9 + Math.random() * 3
        s.z = -1.2 + Math.random() * 2.4
      }
      pos.setXYZ(i, s.x, NACELLE_Y + 1.7 + s.p * 6.4, s.z)
      // 琥珀 → 暗红渐变（线性色值，避免叠加后发白），随上升过程淡出
      col.setXYZW(
        i,
        1,
        0.24 - s.p * 0.14,
        0.05 - s.p * 0.03,
        Math.sin(s.p * Math.PI) * 0.55 * k,
      )
    }
    pos.needsUpdate = true
    col.needsUpdate = true
    ;(this.heat.material as THREE.PointsMaterial).opacity = 1

    const breath = 0.5 + 0.5 * Math.sin(t * 2.0)
    const glow = this.heatGlow.material as THREE.SpriteMaterial
    glow.opacity = k * (0.22 + 0.24 * breath)
    this.heatGlow.scale.setScalar(5.2 + 1.6 * breath)
  }

  /** S4 变流器异常：机柜周围周期性短促蓝白微电弧 + 高频脉冲 */
  private updateArcFx(t: number) {
    const k = this.fx.arc
    const on = k > 0.01
    this.arcLines.visible = on
    this.arcGlow.visible = on
    if (!on) return

    // 每 0.9s 一次短促爆发；其余时间保留高频闪烁的微弱电晕
    const burst = t % 0.9 < 0.18
    const high = 0.5 + 0.5 * Math.sin(t * 34)
    const count = burst ? ARC_COUNT : 3
    const p = this.arcLines.geometry.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < ARC_COUNT; i++) {
      const b = i * 4
      if (i >= count) {
        for (let j = 0; j < 4; j++) p.setXYZ(b + j, -5.4, NACELLE_Y - 2.0, 0)
        continue
      }
      // 电弧起点分布在机柜外表面四周，向外上方短促窜动
      const a = Math.random() * Math.PI * 2
      const sx = -5.4 + Math.cos(a) * 1.45
      const sy = NACELLE_Y - 2.5 + Math.random() * 1.1
      const sz = Math.sin(a) * 1.45
      const mx = sx + Math.cos(a) * 0.5 + (Math.random() - 0.5) * 0.6
      const my = sy + Math.random() * 0.7
      const mz = sz + Math.sin(a) * 0.5 + (Math.random() - 0.5) * 0.6
      p.setXYZ(b, sx, sy, sz)
      p.setXYZ(b + 1, mx, my, mz)
      p.setXYZ(b + 2, mx, my, mz)
      p.setXYZ(
        b + 3,
        mx + Math.cos(a) * 0.4 + (Math.random() - 0.5) * 0.6,
        my + Math.random() * 0.7,
        mz + Math.sin(a) * 0.4 + (Math.random() - 0.5) * 0.6,
      )
    }
    p.needsUpdate = true
    ;(this.arcLines.material as THREE.LineBasicMaterial).opacity = burst
      ? 0.9 * k
      : 0.5 * high * k
    const glow = this.arcGlow.material as THREE.SpriteMaterial
    glow.opacity = k * (burst ? 0.7 : 0.18 + 0.26 * high)
    this.arcGlow.scale.setScalar(burst ? 5.6 : 3.8 + 0.8 * high)
  }

  /** S3 偏航偏差：真实风向 vs 机舱朝向的扇形夹角弧线（随机舱偏航实时更新） */
  private updateYawArc() {
    const k = this.fx.yaw
    this.yawArc.visible = k > 0.01
    if (k <= 0.01) return

    // 弧线平面朝相机方向适度倾斜：默认机位接近俯视时也能读出夹角
    const toCam = this.tmpV
      .subVectors(this.camera.position, this.yawArc.position)
      .normalize()
    this.arcNormal.set(0, 1, 0).multiplyScalar(0.7).addScaledVector(toCam, 0.3).normalize()
    this.yawArc.quaternion.setFromUnitVectors(UP_AXIS, this.arcNormal)

    const theta = Math.abs(this.yawGroup.rotation.y)
    const R = YAW_ARC_R
    const sector = this.yawSector.geometry.getAttribute('position') as THREE.BufferAttribute
    sector.setXYZ(0, 0, 0, 0)
    const band = this.yawBand.geometry.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i <= YAW_ARC_SEG; i++) {
      const a = (i / YAW_ARC_SEG) * theta
      const c = Math.cos(a)
      const s = -Math.sin(a)
      sector.setXYZ(i + 1, c * R, 0, s * R)
      band.setXYZ(i * 2, c * (R - 0.45), 0, s * (R - 0.45))
      band.setXYZ(i * 2 + 1, c * (R + 0.45), 0, s * (R + 0.45))
    }
    sector.needsUpdate = true
    band.needsUpdate = true

    const L = R + 1.5
    this.setRibbon(this.yawNacelleLine, Math.cos(theta) * L, -Math.sin(theta) * L)

    // 机舱朝向标签随机舱偏航转动；夹角数值位于弧线中点外侧
    this.yawNacelleLabel.position.set(
      Math.cos(theta) * (R + 20),
      5.5,
      -Math.sin(theta) * (R + 20),
    )
    const half = theta / 2
    this.yawAngleSprite.position.set(
      Math.cos(half) * (R + 6.5),
      0,
      -Math.sin(half) * (R + 6.5),
    )
    const deg = Math.round((theta * 180) / Math.PI)
    if (deg !== this.yawAngleDeg) {
      this.yawAngleDeg = deg
      this.drawLabel(this.yawAngleCanvas, this.yawAngleTex, `${deg}°`, '#fde68a')
    }

    ;(this.yawSector.material as THREE.MeshBasicMaterial).opacity = 0.3 * k
    ;(this.yawBand.material as THREE.MeshBasicMaterial).opacity = 0.9 * k
    ;(this.yawWindLine.material as THREE.MeshBasicMaterial).opacity = 0.8 * k
    ;(this.yawNacelleLine.material as THREE.MeshBasicMaterial).opacity = 0.95 * k
    ;(this.yawWindLabel.material as THREE.SpriteMaterial).opacity = 0.95 * k
    ;(this.yawNacelleLabel.material as THREE.SpriteMaterial).opacity = 0.95 * k
    ;(this.yawAngleSprite.material as THREE.SpriteMaterial).opacity = 0.95 * k
  }

  private applyPartEffects(t: number) {
    // 先全部复位（按各自材质基色，避免多材质部件被统一染色）
    this.parts.forEach((h) => {
      h.mats.forEach((e) => {
        e.m.color.copy(e.base)
        e.m.emissive.setHex(0x000000)
        e.m.emissiveIntensity = 0
        e.m.roughness = e.rough
        e.m.metalness = e.metal
      })
    })

    // 故障光效
    const fault = FAULT_MAP[this.scenario]
    if (fault.parts.length > 0) {
      const pulse = fault.steady
        ? 0.46 + 0.16 * Math.sin(t * 2.1) // 结冰：冰霜冷白微光缓慢闪烁
        : 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * fault.freq))
      fault.parts.forEach((pid) => {
        const h = this.parts.get(pid)
        if (!h) return
        h.mats.forEach((e) => {
          e.m.emissive.setHex(fault.color)
          e.m.emissiveIntensity = pulse * 0.6
          if (pid === 'blades') {
            // 结冰：冰蓝冷霜质感（粗糙度拉高、金属感归零）
            e.m.color.setHex(0xffffff)
            e.m.roughness = 0.85
            e.m.metalness = 0
          }
        })
      })
    }

    // 选中高亮：克制纯白提示
    if (this.selectedPart) {
      const h = this.parts.get(this.selectedPart)
      if (h) {
        h.mats.forEach((e) => {
          e.m.emissive.setHex(0xffffff)
          e.m.emissiveIntensity = 0.32
        })
      }
    }
  }

  // ---------- 销毁 ----------
  dispose() {
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    const el = this.renderer.domElement
    el.removeEventListener('pointerdown', this.onPointerDown)
    el.removeEventListener('pointerup', this.onPointerUp)
    el.removeEventListener('wheel', this.cancelCamAnim)
    el.removeEventListener('touchstart', this.cancelCamAnim)
    this.controls.dispose()
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.geometry) m.geometry.dispose()
      const mat = (m as THREE.Mesh).material
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
      else if (mat) (mat as THREE.Material).dispose()
    })
    this.bladeMapNormal.dispose()
    this.bladeMapIcy.dispose()
    this.softSprite.dispose()
    this.labelTexs.forEach((t) => t.dispose())
    this.renderer.dispose()
    if (el.parentNode) el.parentNode.removeChild(el)
  }
}
