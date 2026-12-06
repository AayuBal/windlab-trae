// ===== 风语 WindLab · Three.js 风机数字孪生场景 =====
// 纯程序化建模，无外部 .glb 依赖。含机舱透视、部件点击、故障脉冲、偏航偏转、风流粒子。

import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { PartId, ScenarioId } from '../../types'

export interface SceneCallbacks {
  onPartClick?: (part: PartId | null) => void
}

interface PartHandle {
  root: THREE.Object3D
  materials: THREE.MeshStandardMaterial[]
  baseColor: THREE.Color
}

const FAULT_MAP: Record<
  ScenarioId,
  { parts: PartId[]; color: number; freq: number; steady?: boolean }
> = {
  S0: { parts: [], color: 0x000000, freq: 0 },
  S1: { parts: ['gearbox'], color: 0xf59e0b, freq: 3.2 }, // 琥珀脉冲
  S2: { parts: ['blades'], color: 0x38bdf8, freq: 0, steady: true }, // 冰蓝冷光
  S3: { parts: ['yaw'], color: 0xf59e0b, freq: 2.2 },
  S4: { parts: ['generator', 'shaft'], color: 0xef4444, freq: 16 }, // 高频红闪
}

// 相机注视点与默认机位（相对原机位 (42,56,78) 整体拉远约 9%，确保叶尖 12 点钟方向留白不触顶）
const CAMERA_TARGET = new THREE.Vector3(0, 52, 0)
const DEFAULT_CAMERA_POS = new THREE.Vector3(45.8, 56.4, 85)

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
  private nacelleShell!: THREE.Mesh
  private shellBaseMat!: THREE.MeshStandardMaterial
  private shellGlassMat!: THREE.MeshStandardMaterial
  private parts = new Map<PartId, PartHandle>()
  private wind!: THREE.Points
  private windPositions!: Float32Array

  private windSpeed = 9
  private scenario: ScenarioId = 'S0'
  private selectedPart: PartId | null = null
  private targetYaw = 0

  // 点击判定
  private downX = 0
  private downY = 0
  private raycaster = new THREE.Raycaster()
  private pointer = new THREE.Vector2()

  constructor(container: HTMLElement, cb: SceneCallbacks = {}) {
    this.container = container
    this.cb = cb

    const w = container.clientWidth || 800
    const h = container.clientHeight || 600

    this.camera = new THREE.PerspectiveCamera(48, w / h, 0.1, 800)
    this.camera.position.copy(DEFAULT_CAMERA_POS)

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setSize(w, h)
    this.renderer.setClearColor(0x000000, 0)
    container.appendChild(this.renderer.domElement)
    this.renderer.domElement.style.display = 'block'
    this.renderer.domElement.style.touchAction = 'none'

    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.08
    this.controls.target.copy(CAMERA_TARGET)
    this.controls.minDistance = 26
    this.controls.maxDistance = 230
    this.controls.maxPolarAngle = Math.PI / 2.05

    this.buildLights()
    this.buildTurbine()
    this.buildWind()
    this.scene.fog = new THREE.Fog(0x0b1120, 70, 210)

    this.bindEvents()
    this.animate()

    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(container)
  }

  // ---------- 场景构建 ----------
  private buildLights() {
    this.scene.add(new THREE.AmbientLight(0x556080, 0.55))
    const sun = new THREE.DirectionalLight(0xffffff, 1.05)
    sun.position.set(30, 55, 25)
    this.scene.add(sun)
    const fill = new THREE.DirectionalLight(0x335070, 0.45)
    fill.position.set(-30, 30, -20)
    this.scene.add(fill)
    const cyan = new THREE.PointLight(0x06b6d4, 1.1, 120, 2)
    cyan.position.set(0, 60, 0)
    this.scene.add(cyan)
  }

  private std(
    color: number,
    metalness = 0.55,
    roughness = 0.45,
  ): THREE.MeshStandardMaterial {
    return new THREE.MeshStandardMaterial({ color, metalness, roughness })
  }

  private makeBlade(): THREE.Mesh {
    const shape = new THREE.Shape()
    shape.moveTo(-0.95, 0)
    shape.quadraticCurveTo(-0.25, 0.55, 0, 30)
    shape.quadraticCurveTo(0.25, 0.55, 0.95, 0)
    shape.lineTo(-0.95, 0)
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.5,
      bevelEnabled: false,
    })
    geo.translate(0, 0, -0.25)
    geo.rotateZ(0.06) // 轻微扭角
    const mat = this.std(0xe2e8f0, 0.4, 0.55)
    const mesh = new THREE.Mesh(geo, mat)
    mesh.castShadow = false
    return mesh
  }

  private registerPart(id: PartId, root: THREE.Object3D): PartHandle {
    const materials: THREE.MeshStandardMaterial[] = []
    root.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh && m.material instanceof THREE.MeshStandardMaterial) {
        materials.push(m.material)
      }
    })
    const baseColor =
      materials.length > 0 ? materials[0].color.clone() : new THREE.Color(0xffffff)
    const handle = { root, materials, baseColor }
    this.parts.set(id, handle)
    root.userData.partId = id
    return handle
  }

  private buildTurbine() {
    const H = 64

    // 科技网格底座
    const grid = new THREE.GridHelper(110, 55, 0x06b6d4, 0x1e293b)
    ;(grid.material as THREE.Material).opacity = 0.35
    ;(grid.material as THREE.Material).transparent = true
    grid.position.y = 0.05
    this.scene.add(grid)

    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(55, 64),
      new THREE.MeshBasicMaterial({ color: 0x0a1020, transparent: true, opacity: 0.85 }),
    )
    ground.rotation.x = -Math.PI / 2
    ground.position.y = 0.02
    this.scene.add(ground)

    const baseDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(7, 7.6, 1.3, 48),
      this.std(0x1e293b, 0.7, 0.5),
    )
    baseDisc.position.y = 0.65
    this.turbine.add(baseDisc)

    // 塔筒（锥形）
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 4.0, H, 36),
      this.std(0x475569, 0.6, 0.45),
    )
    tower.position.y = H / 2
    this.turbine.add(tower)

    // 塔筒顶部装饰环
    const topRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.3, 0.18, 10, 36),
      this.std(0x06b6d4, 0.3, 0.4),
    )
    topRing.rotation.x = Math.PI / 2
    topRing.position.y = H
    this.turbine.add(topRing)
    ;(topRing.material as THREE.MeshStandardMaterial).emissive = new THREE.Color(0x06b6d4)
    ;(topRing.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.5

    // 偏航组（机舱 + 转子整体绕 Y 偏转）
    this.yawGroup.position.y = H
    this.turbine.add(this.yawGroup)

    // 偏航环（偏航系统部件）
    const yawRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.3, 0.4, 12, 48),
      this.std(0x64748b, 0.7, 0.4),
    )
    yawRing.rotation.x = Math.PI / 2
    this.yawGroup.add(yawRing)
    this.registerPart('yaw', yawRing)

    // 机舱外壳
    this.shellBaseMat = this.std(0x334155, 0.7, 0.4)
    this.shellGlassMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      metalness: 0.1,
      roughness: 0.1,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
      wireframe: false,
    })
    this.nacelleShell = new THREE.Mesh(
      new THREE.BoxGeometry(16, 5.5, 6),
      this.shellBaseMat,
    )
    this.yawGroup.add(this.nacelleShell)

    // 机舱顶部小罩
    const nose = new THREE.Mesh(
      new THREE.BoxGeometry(2, 3.6, 4.2),
      this.shellBaseMat,
    )
    nose.position.set(8, 0, 0)
    this.yawGroup.add(nose)

    // ===== 机舱内部部件（均为 yawGroup 子节点，随机舱偏转）=====
    // 主轴（沿 X，连轮毂→齿轮箱）
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.5, 9, 20),
      this.std(0x94a3b8, 0.8, 0.3),
    )
    shaft.rotation.z = Math.PI / 2
    shaft.position.set(2.5, 0, 0)
    // 不可见透明碰撞热区：半径略大于视觉主轴，机舱透视模式下也能轻松点中。
    // opacity=0 仍可被 Raycaster 拾取；MeshBasicMaterial 不会被 registerPart 收进故障/选中染色。
    const shaftHitZone = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.15, 10, 20),
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    )
    shaftHitZone.name = 'shaft-hit-zone'
    shaft.add(shaftHitZone)
    this.yawGroup.add(shaft)
    this.registerPart('shaft', shaft)

    // 齿轮箱
    const gearbox = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 2.8, 2.8),
      this.std(0xb45309, 0.6, 0.4),
    )
    gearbox.position.set(-2.5, 0, 0)
    this.yawGroup.add(gearbox)
    // 齿轮箱细节：两个圆柱齿轮
    const g1 = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 1.4, 20),
      this.std(0x78350f, 0.7, 0.35),
    )
    g1.rotation.z = Math.PI / 2
    g1.position.set(-2.5, 0.6, 0)
    gearbox.add(g1)
    this.registerPart('gearbox', gearbox)

    // 发电机
    const generator = new THREE.Mesh(
      new THREE.CylinderGeometry(1.25, 1.25, 4, 28),
      this.std(0x0ea5e9, 0.6, 0.35),
    )
    generator.rotation.z = Math.PI / 2
    generator.position.set(-6.5, 0, 0)
    this.yawGroup.add(generator)
    this.registerPart('generator', generator)

    // 变流器（发电机下方/后方模块）
    const converter = new THREE.Mesh(
      new THREE.BoxGeometry(2, 1.6, 2.2),
      this.std(0x8b5cf6, 0.5, 0.4),
    )
    converter.position.set(-6.5, -2.2, 0)
    this.yawGroup.add(converter)

    // ===== 转子（轮毂 + 3 叶片），随机翼转速旋转 =====
    this.rotorGroup.position.set(8.6, 0, 0)
    this.yawGroup.add(this.rotorGroup)

    const hub = new THREE.Mesh(
      new THREE.SphereGeometry(1.45, 28, 28),
      this.std(0x64748b, 0.7, 0.35),
    )
    this.rotorGroup.add(hub)

    const bladesRoot = new THREE.Group()
    for (let i = 0; i < 3; i++) {
      const bGroup = new THREE.Group()
      bGroup.rotation.x = (i * 2 * Math.PI) / 3
      const blade = this.makeBlade()
      blade.position.y = 1.3 // 从轮毂外开始
      bGroup.add(blade)
      bladesRoot.add(bGroup)
    }
    this.rotorGroup.add(bladesRoot)
    this.registerPart('blades', bladesRoot)

    this.scene.add(this.turbine)
  }

  private buildWind() {
    const N = 460
    this.windPositions = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) {
      this.windPositions[i * 3] = (Math.random() - 0.5) * 100
      this.windPositions[i * 3 + 1] = Math.random() * 100
      this.windPositions[i * 3 + 2] = (Math.random() - 0.5) * 80
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(this.windPositions, 3))
    const mat = new THREE.PointsMaterial({
      color: 0x06b6d4,
      size: 0.3,
      transparent: true,
      opacity: 0.6,
      sizeAttenuation: true,
      depthWrite: false,
    })
    this.wind = new THREE.Points(geo, mat)
    this.scene.add(this.wind)
  }

  // ---------- 事件 ----------
  private bindEvents() {
    const el = this.renderer.domElement
    el.addEventListener('pointerdown', this.onPointerDown)
    el.addEventListener('pointerup', this.onPointerUp)
  }

  private onPointerDown = (e: PointerEvent) => {
    this.downX = e.clientX
    this.downY = e.clientY
  }

  private onPointerUp = (e: PointerEvent) => {
    if (Math.abs(e.clientX - this.downX) > 5 || Math.abs(e.clientY - this.downY) > 5) return
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const targets = [...this.parts.values()].map((p) => p.root)
    const hits = this.raycaster.intersectObjects(targets, true)
    if (hits.length > 0) {
      let obj: THREE.Object3D | null = hits[0].object
      while (obj && !obj.userData.partId) obj = obj.parent
      this.cb.onPartClick?.((obj?.userData.partId as PartId) ?? null)
    } else {
      this.cb.onPartClick?.(null)
    }
  }

  // ---------- 对外接口 ----------
  setWindSpeed(v: number) {
    this.windSpeed = v
  }
  setScenario(s: ScenarioId) {
    this.scenario = s
    this.targetYaw = s === 'S3' ? (20 * Math.PI) / 180 : 0
  }
  setPerspective(on: boolean) {
    this.nacelleShell.material = on ? this.shellGlassMat : this.shellBaseMat
  }
  setSelectedPart(p: PartId | null) {
    this.selectedPart = p
  }
  resetCamera() {
    this.camera.position.copy(DEFAULT_CAMERA_POS)
    this.controls.target.copy(CAMERA_TARGET)
    this.controls.update()
  }

  resize() {
    const w = this.container.clientWidth
    const h = this.container.clientHeight
    if (w === 0 || h === 0) return
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h)
  }

  // ---------- 动画 ----------
  private animate = () => {
    this.raf = requestAnimationFrame(this.animate)
    const now = performance.now()
    const dt = Math.min((now - this.lastT) / 1000, 0.1)
    this.lastT = now
    const t = now / 1000

    // 叶轮旋转（rpm → rad/s）
    const rpm = this.scenario === 'S2' ? Math.max(0, this.windSpeed - 3) * 1.3 : this.rotorRpm()
    this.rotorGroup.rotation.x += (rpm * 2 * Math.PI) / 60 * dt

    // 偏航平滑偏转
    this.yawGroup.rotation.y += (this.targetYaw - this.yawGroup.rotation.y) * 0.06

    // 风流粒子
    const windFactor = 1.6 + this.windSpeed * 0.75
    const pos = this.windPositions
    for (let i = 0; i < pos.length; i += 3) {
      pos[i] += windFactor * dt
      if (pos[i] > 52) {
        pos[i] = -52
        pos[i + 1] = Math.random() * 100
        pos[i + 2] = (Math.random() - 0.5) * 80
      }
    }
    ;(this.wind.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true

    this.applyPartEffects(t)
    this.controls.update()
    this.renderer.render(this.scene, this.camera)
  }

  private rotorRpm(): number {
    // 切入 3 → 0，额定 12 → ~15 rpm
    if (this.windSpeed < 3) return 0
    return Math.min(15, ((this.windSpeed - 3) / 9) * 15)
  }

  private applyPartEffects(t: number) {
    // 先全部复位
    this.parts.forEach((h) => {
      h.materials.forEach((m) => {
        m.color.copy(h.baseColor)
        m.emissive = new THREE.Color(0x000000)
        m.emissiveIntensity = 0
      })
    })

    // 故障光效
    const fault = FAULT_MAP[this.scenario]
    if (fault.parts.length > 0) {
      const pulse = fault.steady
        ? 0.45
        : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * fault.freq))
      fault.parts.forEach((pid) => {
        const h = this.parts.get(pid)
        if (!h) return
        h.materials.forEach((m) => {
          m.emissive = new THREE.Color(fault.color)
          m.emissiveIntensity = pulse
          if (pid === 'blades') {
            m.color.copy(new THREE.Color(0x7dd3fc)) // 冰蓝偏色
          }
        })
      })
    }

    // 选中高亮（青色，覆盖故障色以提示巡检目标）
    if (this.selectedPart) {
      const h = this.parts.get(this.selectedPart)
      if (h) {
        h.materials.forEach((m) => {
          m.emissive = new THREE.Color(0x06b6d4)
          m.emissiveIntensity = 0.85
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
    this.controls.dispose()
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.geometry) m.geometry.dispose()
      const mat = (m as THREE.Mesh).material
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
      else if (mat) (mat as THREE.Material).dispose()
    })
    this.renderer.dispose()
    if (el.parentNode) el.parentNode.removeChild(el)
  }
}
