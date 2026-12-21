/** Components a visitor can inspect on the 3D model. Positions are in model units (1 = 100 mm). */

export const PARTS = [
  {
    id: 'lidar',
    name: 'LiDAR',
    detail: 'A spinning sensor that measures the distance to everything around the aircraft.',
    photo: './assets/part-lidar-720.webp',
    alt: 'LiDAR sensor on the top deck, photographed from above',
    nodes: ['lidar'],
    anchor: [0, 3.98, 0.09],
    eye: [-2.3, 5.3, 2.7],
    target: [0, 3.7, 0.1],
  },
  {
    id: 'mcu',
    name: 'Microcontroller',
    detail: 'An ESP32 turns raw LiDAR data into obstacle distances for the flight controller.',
    photo: './assets/part-mcu-720.webp',
    alt: 'ESP32 microcontroller board wired to the LiDAR',
    nodes: ['mcu'],
    anchor: [-0.64, 3.16, 0.1],
    eye: [-2.9, 4.9, 1.3],
    target: [-0.5, 3.1, 0.05],
  },
  {
    id: 'fc',
    name: 'Flight controller',
    detail: 'A Pixhawk 6C running PX4 keeps the aircraft stable and carries out every command.',
    photo: './assets/stack-close-640.webp',
    alt: 'Electronics stack between the carbon decks',
    nodes: ['flight-controller'],
    anchor: [0, 2.72, 0.46],
    eye: [1.3, 3.5, 3.5],
    target: [0, 2.65, 0.1],
  },
  {
    id: 'radio',
    name: 'Video and telemetry radio',
    short: 'Radio',
    detail:
      'One link carries live video down, and telemetry and commands both ways. Its antennas run along the legs.',
    photo: './assets/part-radio-720.webp',
    alt: 'Radio air unit with its cooling fan and wiring',
    nodes: ['telemetry'],
    anchor: [0.3, 3.24, 0.3],
    eye: [2.5, 4.3, 2.9],
    target: [0, 2.8, 0.1],
  },
  {
    id: 'camera',
    name: 'Camera',
    detail: 'Forward view for the pilot, and the input for person detection and tracking.',
    photo: './assets/part-camera-720.webp',
    alt: 'Forward camera in its printed housing',
    nodes: ['camera'],
    anchor: [0.015, 2.23, 2.0],
    eye: [-1.5, 2.8, 5],
    target: [0, 2.2, 1.4],
  },
  {
    id: 'gnss',
    name: 'GNSS',
    detail: 'Satellite positioning, raised on a mast away from the power electronics.',
    photo: './assets/part-gnss-720.webp',
    alt: 'GNSS module on its mast, from above',
    nodes: ['gnss'],
    anchor: [-0.02, 3.24, 1.24],
    eye: [2.1, 4.1, 4.1],
    target: [0, 2.8, 1.1],
  },
  {
    id: 'propulsion',
    name: 'Propulsion',
    detail: 'Four brushless motors with carbon propellers on carbon-fibre arms.',
    photo: './assets/part-motor-720.webp',
    alt: 'Brushless motor and carbon propeller at the end of an arm',
    nodes: ['propulsion', 'propellers'],
    anchor: [1.88, 2.8, 1.85],
    eye: [4.8, 4.3, 5],
    target: [1.2, 2.5, 1.2],
  },
  {
    id: 'battery',
    name: 'Battery',
    detail: 'Slung under the frame on rails, with a quick-release power connector.',
    photo: './assets/part-battery-720.webp',
    alt: 'Battery pack strapped under the frame',
    nodes: ['battery'],
    anchor: [-0.3, 1.6, 0.5],
    eye: [-4.2, 1.9, 2.9],
    target: [0, 1.6, 0.4],
  },
];

// The local photo inspector stays usable even if the Three.js CDN is unreachable.
export async function createDroneScene(host, parts, markers, opts = {}) {
  const [
    {
      ACESFilmicToneMapping,
      CanvasTexture,
      CircleGeometry,
      DirectionalLight,
      Group,
      LineBasicMaterial,
      LineSegments,
      BufferGeometry,
      Float32BufferAttribute,
      Mesh,
      MeshBasicMaterial,
      MeshStandardMaterial,
      PCFShadowMap,
      PerspectiveCamera,
      PMREMGenerator,
      Scene,
      ShadowMaterial,
      Vector3,
      WebGLRenderer,
    },
    { OrbitControls },
    { GLTFLoader },
    { MeshoptDecoder },
    { mergeGeometries },
    { RoomEnvironment },
  ] = await Promise.all([
    import('three'),
    import('three/addons/controls/OrbitControls.js'),
    import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/libs/meshopt_decoder.module.js'),
    import('three/addons/utils/BufferGeometryUtils.js'),
    import('three/addons/environments/RoomEnvironment.js'),
  ]);

  const HOME_EYE = new Vector3(-5.2, 4.5, 7.5);
  const HOME_TARGET = new Vector3(0, 1.8, 0.1);

  /** Where each component moves when the aircraft is taken apart, in model units. The airframe stays put; `lift` makes room below it. */
  const APART = {
    lidar: [0, 1.7, 0],
    mcu: [-1.5, 1.35, 0.2],
    telemetry: [1.5, 0.75, 0.2],
    gnss: [1.1, 2.0, -0.4],
    'flight-controller': [-1.5, 0.2, 1.3],
    propellers: [0, 1.05, 0],
    propulsion: [0, 0.45, 0],
    camera: [0, -0.35, 1.7],
    battery: [0, -0.95, 0.2],
    'landing-gear': [0, -1.5, 0],
  };
  const APART_LIFT = 1.5;

  /**
   * Plain-coloured meshes differ only in colour, roughness and metalness. Moving those onto the vertices lets every one of them
   * share a material, so a component draws in one call instead of one per material.
   */
  function bakeGeometry(mesh) {
    const src = mesh.geometry,
      mat = mesh.material,
      pos = src.attributes.position,
      nor = src.attributes.normal,
      n = pos.count;
    const p = new Float32Array(n * 3),
      q = new Float32Array(n * 3),
      c = new Float32Array(n * 3),
      rm = new Float32Array(n * 2);
    const { r, g, b } = mat.color;
    for (let i = 0, k = 0; i < n; i++, k += 3) {
      p[k] = pos.getX(i);
      p[k + 1] = pos.getY(i);
      p[k + 2] = pos.getZ(i);
      q[k] = nor.getX(i);
      q[k + 1] = nor.getY(i);
      q[k + 2] = nor.getZ(i);
      c[k] = r;
      c[k + 1] = g;
      c[k + 2] = b;
      rm[i * 2] = mat.roughness;
      rm[i * 2 + 1] = mat.metalness;
    }
    const out = new BufferGeometry();
    out.setAttribute('position', new Float32BufferAttribute(p, 3));
    out.setAttribute('normal', new Float32BufferAttribute(q, 3));
    out.setAttribute('color', new Float32BufferAttribute(c, 3));
    out.setAttribute('roughMetal', new Float32BufferAttribute(rm, 2));
    out.setIndex(src.index ? Array.from(src.index.array) : Array.from({ length: n }, (_, i) => i));
    return out.applyMatrix4(mesh.matrixWorld);
  }
  function bakedMaterial() {
    const m = new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 roughMetal; varying vec2 vRoughMetal;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoughMetal = roughMetal;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vRoughMetal;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRoughMetal.x;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRoughMetal.y;');
    };
    return m;
  }
  /** The faded version of a material, used for everything except the selected component. */
  function ghostOf(m) {
    const g = m.clone();
    g.onBeforeCompile = m.onBeforeCompile;
    g.transparent = true;
    g.opacity = 0.13;
    g.depthWrite = false;
    return g;
  }

  /** Let the page paint and respond to input between the heavy steps of the setup. */
  const breathe = () =>
    new Promise((done) => {
      setTimeout(done, 30);
    });

  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  // start the download first, so it runs while the renderer and lighting are set up
  const loading = new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(new URL('./assets/intelis-rd-drone.glb', import.meta.url).href);
  loading.catch(() => {}); // reported by the await below
  // phones get a lighter setup; below that, frame() lowers the resolution further if the device still cannot keep up
  const lite = innerWidth < 800 || matchMedia('(pointer: coarse)').matches;
  const maxRatio = Math.min(devicePixelRatio, lite ? 1.5 : 2),
    minRatio = Math.min(1, maxRatio * 0.75);
  let ratio = maxRatio;
  renderer.setPixelRatio(ratio);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  // neither the drone nor the light moves, so the shadow is drawn once and reused
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const canvas = renderer.domElement;

  await breathe();
  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.03, 0.1, 100, { size: lite ? 128 : 256 }).texture;
  room.dispose?.();
  pmrem.dispose();
  scene.environment = env;
  scene.environmentIntensity = 0.95;
  const key = new DirectionalLight('#ffffff', 2.6);
  key.position.set(-4, 9, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20 });
  const rim = new DirectionalLight('#bfe3f2', 1.5);
  rim.position.set(5, 4, -6);
  scene.add(key, rim);

  // floor: soft contact shade, cast shadow, and a degree ring
  const shade = document.createElement('canvas');
  shade.width = shade.height = 256;
  const g = shade.getContext('2d'),
    grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, 'rgba(16,50,71,.34)');
  grad.addColorStop(0.55, 'rgba(16,50,71,.1)');
  grad.addColorStop(1, 'rgba(16,50,71,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const floor = new Group();
  floor.rotation.x = -Math.PI / 2;
  const contact = new Mesh(
    new CircleGeometry(3.1, 48),
    new MeshBasicMaterial({ map: new CanvasTexture(shade), transparent: true, depthWrite: false }),
  );
  const cast = new Mesh(new CircleGeometry(6, 48), new ShadowMaterial({ opacity: 0.2, color: '#103247' }));
  cast.receiveShadow = true;
  cast.position.z = 0.002;
  const ticks = [];
  for (let d = 0; d < 360; d += 5) {
    const a = (d * Math.PI) / 180,
      r = d % 45 === 0 ? 3.2 : d % 15 === 0 ? 3.32 : 3.4;
    ticks.push(Math.cos(a) * r, Math.sin(a) * r, 0.004, Math.cos(a) * 3.48, Math.sin(a) * 3.48, 0.004);
  }
  const ring = new LineSegments(
    new BufferGeometry().setAttribute('position', new Float32BufferAttribute(ticks, 3)),
    new LineBasicMaterial({ color: '#00749d', transparent: true, opacity: 0.4 }),
  );
  floor.add(contact, cast, ring);
  scene.add(floor);

  await breathe();
  const model = (await loading).scene;
  await breathe();
  model.updateMatrixWorld(true);
  const solid = bakedMaterial(),
    ghosts = new Map([[solid, ghostOf(solid)]]);
  const groups = new Map(),
    holders = new Map(),
    plain = new Map(),
    drone = new Group();
  const add = (id, geometry, material) => {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = !lite;
    if (!groups.has(id)) {
      groups.set(id, []);
      holders.set(id, new Group());
      drone.add(holders.get(id));
    }
    groups.get(id).push({ mesh, solid: material });
    holders.get(id).add(mesh);
    return mesh;
  };
  model.traverse((m) => {
    if (!m.isMesh) return;
    let p = m.parent;
    while (p && p.parent && p.parent.name !== 'intelis-rd-drone') p = p.parent;
    const id = (m.name.split('__')[0] || p?.name || '').toString(),
      mat = m.material;
    if (mat.map || mat.emissive.getHex()) {
      if (!ghosts.has(mat)) ghosts.set(mat, ghostOf(mat));
      const mesh = add(id, m.geometry, mat);
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(m.matrixWorld);
    } else {
      if (!plain.has(id)) plain.set(id, []);
      plain.get(id).push(bakeGeometry(m));
      m.geometry.dispose();
    }
  });
  await breathe();
  for (const [id, list] of plain) {
    add(id, mergeGeometries(list), solid);
    list.forEach((x) => x.dispose());
  }
  scene.add(drone);

  const camera = new PerspectiveCamera(30, 1, 0.1, 60);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enablePan = false;
  controls.enableZoom = true;
  controls.zoomSpeed = 0.8;
  controls.minDistance = 2.6;
  controls.maxDistance = 40;
  controls.maxPolarAngle = Math.PI * 0.53;
  controls.autoRotateSpeed = 0.7;
  controls.autoRotate = !opts.reducedMotion;
  // one finger still scrolls the page vertically; sideways drags and pinches reach the model
  canvas.style.touchAction = 'pan-y';
  // a plain wheel scrolls the page; Ctrl/Cmd + wheel (and trackpad pinch) zooms the model
  const guardWheel = (e) => {
    if (!e.ctrlKey && !e.metaKey) e.stopPropagation();
  };
  host.addEventListener('wheel', guardWheel, { capture: true, passive: true });

  let visible = false,
    raf = 0,
    dirtyUntil = 0,
    fit = 1,
    width = 0,
    height = 0;
  let spin = 0,
    last = 0,
    slowSum = 0,
    slowCount = 0,
    previousAvg = 0,
    previousRatio = 0,
    tuned = false;
  let tween = null;
  let selected = null;
  const wake = (ms = 900) => {
    dirtyUntil = Math.max(dirtyUntil, performance.now() + ms);
    if (!raf && visible) raf = requestAnimationFrame(frame);
  };
  let apart = 0,
    apartFrom = 0,
    apartTo = 0,
    apartStart = 0; // 0 assembled, 1 taken apart
  const homeTarget = () => HOME_TARGET.clone().setY(HOME_TARGET.y + (apartTo ? 1.9 : 0));
  const home = () =>
    HOME_EYE.clone()
      .sub(HOME_TARGET)
      .multiplyScalar(fit * (apartTo ? 1.5 : 1))
      .add(homeTarget());
  /** How far a component sits from its assembled position when the aircraft is `amount` apart. */
  const shift = (id, amount, out) => {
    const o = APART[id] ?? [0, 0, 0];
    return out.set(o[0] * amount, (o[1] + APART_LIFT) * amount, o[2] * amount);
  };
  function setApart(amount) {
    apart = amount;
    for (const [id, holder] of holders) shift(id, amount, holder.position);
    renderer.shadowMap.needsUpdate = true;
  }

  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    width = w;
    height = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const before = fit;
    fit = Math.max(1, 1.45 / camera.aspect);
    camera.updateProjectionMatrix();
    if (before !== fit && !selected) {
      if (tween)
        tween.e1
          .sub(tween.c1)
          .multiplyScalar(fit / before)
          .add(tween.c1);
      else
        camera.position
          .sub(controls.target)
          .multiplyScalar(fit / before)
          .add(controls.target);
    }
    wake();
  }
  function moveTo(eye, target) {
    if (opts.reducedMotion) {
      camera.position.copy(eye);
      controls.target.copy(target);
      controls.update();
      wake();
      return;
    }
    tween = {
      t0: performance.now(),
      e0: camera.position.clone(),
      e1: eye,
      c0: controls.target.clone(),
      c1: target,
    };
    wake(1500);
  }
  const v = new Vector3();
  function placeMarkers() {
    for (const p of parts) {
      const el = markers.get(p.id);
      if (!el) continue;
      v.set(...p.anchor).add(holders.get(p.nodes[0]).position).project(camera);
      const x = ((v.x + 1) / 2) * width;
      const y = ((1 - v.y) / 2) * height;
      el.style.transform = `translate(${x}px, ${y}px)`;
      // Open the label away from the aircraft unless it would run off the stage.
      const left = x < width / 2;
      const roomOutside = Math.min(x, width - x) >= 140;
      const side = left === roomOutside ? 'left' : 'right';
      if (el.dataset.side !== side) el.dataset.side = side;
      const vis = v.z < 1 && Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.98 ? 'visible' : 'hidden';
      if (el.style.visibility !== vis) el.style.visibility = vis;
    }
  }
  function setRatio(x) {
    if (x !== ratio) {
      ratio = x;
      renderer.setPixelRatio(x);
    }
  }
  /** Lower the resolution while frames are slow. If that does not help (a 30 fps battery saver, say), undo it and stop trying. */
  function tune(ms) {
    if (tuned || ms > 250) return;
    slowSum += ms;
    if (++slowCount < 30 && slowSum < 900) return;
    const avg = slowSum / slowCount;
    slowSum = slowCount = 0;
    if (previousAvg && avg > previousAvg * 0.92) {
      setRatio(previousRatio);
      tuned = true;
      return;
    }
    if (avg < 21) {
      previousAvg = 0;
      return;
    }
    if (ratio <= minRatio) {
      tuned = true;
      return;
    }
    previousAvg = avg;
    previousRatio = ratio;
    setRatio(Math.max(minRatio, ratio * 0.8));
  }
  function frame(now) {
    raf = 0;
    const ms = last ? now - last : 0;
    last = now;
    if (ms) tune(ms);
    if (apart !== apartTo) {
      const k = Math.min(1, (now - apartStart) / 1100),
        e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
      setApart(k === 1 ? apartTo : apartFrom + (apartTo - apartFrom) * e);
    }
    if (tween) {
      const k = Math.min(1, (now - tween.t0) / 1100),
        e = 1 - Math.pow(1 - k, 4);
      camera.position.lerpVectors(tween.e0, tween.e1, e);
      controls.target.lerpVectors(tween.c0, tween.c1, e);
      if (k === 1) tween = null;
    }
    // ease into the turn, because the still image it replaces is not moving
    if (controls.autoRotate) {
      spin = Math.min(1, spin + ms / 1500);
      controls.autoRotateSpeed = 0.7 * spin;
    }
    // passing the elapsed time keeps the turning speed the same at any frame rate
    if (controls.update(Math.min(ms || 16.7, 100) / 1000)) dirtyUntil = Math.max(dirtyUntil, now + 120);
    renderer.render(scene, camera);
    placeMarkers();
    // update() can already have scheduled the next frame through wake(); a second request here would double the work every frame
    if (visible && (now < dirtyUntil || tween || apart !== apartTo || controls.autoRotate)) {
      if (!raf) raf = requestAnimationFrame(frame);
    } else if (!raf) last = 0;
  }
  camera.position.copy(HOME_EYE);
  controls.target.copy(HOME_TARGET);
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();
  controls.addEventListener('start', () => {
    controls.autoRotate = false;
    tween = null;
    opts.onInteract?.();
    wake();
  });
  controls.addEventListener('change', () => wake(200));
  // compile before the first frame, so the hand-over from the still image does not stall
  const dress = (lit) => {
    for (const [id, list] of groups)
      for (const x of list) x.mesh.material = lit(id) ? x.solid : ghosts.get(x.solid);
  };
  await renderer.compileAsync(scene, camera);
  await breathe();
  host.appendChild(canvas);
  frame(performance.now());
  // the faded look is only needed once a component is picked, so prepare it after the model is on screen
  const warmUp = setTimeout(() => {
    if (selected || apartTo) return;
    dress(() => false);
    void renderer.compileAsync(scene, camera);
    dress(() => true);
  }, 1200);

  const api = {
    focus(part) {
      selected = part;
      controls.autoRotate = false;
      // the loose wires only make sense while the aircraft is in one piece
      dress((id) => (part ? part.nodes.includes(id) : !(apartTo && id === 'wiring')));
      key.shadow.intensity = part ? 0 : 1; // unlike castShadow, this does not recompile every material
      if (part) {
        const t = new Vector3(...part.target),
          from = t.clone();
        t.add(shift(part.nodes[0], apartTo, new Vector3()));
        moveTo(
          new Vector3(...part.eye)
            .sub(from)
            .multiplyScalar(Math.max(1, fit * 0.85))
            .add(t),
          t,
        );
      } else moveTo(home(), homeTarget());
    },
    zoom(step) {
      const d = camera.position.clone().sub(controls.target);
      d.setLength(Math.min(controls.maxDistance, Math.max(controls.minDistance, d.length() * step)));
      controls.autoRotate = false;
      moveTo(d.add(controls.target), controls.target.clone());
    },
    reset() {
      api.focus(null);
    },
    /** Take the aircraft apart, or put it back together. */
    takeApart(on) {
      apartFrom = apart;
      apartTo = on ? 1 : 0;
      apartStart = performance.now();
      if (opts.reducedMotion) setApart(apartTo);
      api.focus(null);
    },
    setVisible(x) {
      visible = x;
      if (x) wake();
      else {
        cancelAnimationFrame(raf);
        raf = last = 0;
      }
    },
    dispose() {
      visible = false;
      clearTimeout(warmUp);
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      host.removeEventListener('wheel', guardWheel, { capture: true });
      scene.traverse((m) => {
        m.geometry?.dispose?.();
        const mt = m.material;
        mt?.map?.dispose?.();
        mt?.dispose?.();
      });
      for (const g of ghosts.values()) g.dispose();
      env.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
  return api;
}
