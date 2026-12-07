export function createCryoBot(THREE) {
  const root = new THREE.Group();
  const suit = new THREE.MeshStandardMaterial({ color: 0xe9f3f4, roughness: .43, metalness: .16 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x213b4b, roughness: .48, metalness: .46 });
  const visor = new THREE.MeshStandardMaterial({
    color: 0x4de8ff, emissive: 0x0b8297, emissiveIntensity: 1.25, metalness: .7, roughness: .18
  });
  const glow = new THREE.MeshBasicMaterial({ color: 0x60edff });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.39, .58, 4, 8), suit);
  torso.position.y = 1.05;
  root.add(torso);

  const leftLeg = new THREE.Group();
  const upperLeg = new THREE.Mesh(new THREE.CapsuleGeometry(.13, .36, 3, 6), trim);
  upperLeg.position.y = -.25;
  const boot = new THREE.Mesh(new THREE.BoxGeometry(.27, .16, .38), suit);
  boot.position.set(0, -.49, -.09);
  leftLeg.add(upperLeg, boot);
  leftLeg.position.set(-.2, .62, 0);
  const rightLeg = leftLeg.clone();
  rightLeg.position.x = .2;
  root.add(leftLeg, rightLeg);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(.34, 12, 9), suit);
  helmet.position.set(0, 1.79, -.06);
  root.add(helmet);
  const antenna = new THREE.Group();
  const antennaStem = new THREE.Mesh(new THREE.CylinderGeometry(.018, .025, .32, 6), trim);
  antennaStem.position.y = .32;
  const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(.055, 8, 6), glow);
  antennaTip.position.y = .49;
  antenna.add(antennaStem, antennaTip);
  antenna.position.set(.19, 2.03, -.02);
  root.add(antenna);
  const visorMesh = new THREE.Mesh(new THREE.SphereGeometry(.275, 12, 8, 0, Math.PI * 2, .22, 1.5), visor);
  visorMesh.position.set(0, 1.79, -.29);
  visorMesh.rotation.x = -.12;
  root.add(visorMesh);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(.52, .66, .32), trim);
  pack.position.set(0, 1.1, .4);
  root.add(pack);
  const jetGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(.11, .16, .25, 8),
    new THREE.MeshBasicMaterial({ color: 0x64dcff, transparent: true, opacity: .75 })
  );
  jetGlow.position.set(-.19, .68, .47);
  const jetGlow2 = jetGlow.clone();
  jetGlow2.position.x = .19;
  root.add(jetGlow, jetGlow2);
  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(.105, .42, 3, 6), suit);
  leftArm.position.set(-.48, 1.02, -.02);
  leftArm.rotation.z = -.16;
  root.add(leftArm);
  const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(.11, .42, 3, 6), trim);
  rightArm.position.set(.49, 1.02, -.28);
  rightArm.rotation.x = -.4;
  root.add(rightArm);
  const tool = new THREE.Group();
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(.09, .14, .72, 8), trim);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(.49, 1.1, -.62);
  tool.add(barrel);
  const nozzle = new THREE.Mesh(new THREE.SphereGeometry(.135, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff9951 }));
  nozzle.position.set(.49, 1.1, -1.01);
  tool.add(nozzle);
  root.add(tool);
  const coils = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(.13 + i * .013, .025, 5, 10), new THREE.MeshBasicMaterial({ color: 0x63edff }));
    coil.rotation.x = Math.PI / 2;
    coil.position.set(.49, 1.1, -.42 - i * .18);
    coils.add(coil);
  }
  tool.add(coils);
  coils.visible = false;
  root.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  return {
    root, torso, leftLeg, rightLeg, antenna, jetGlow, jetGlow2, tool, nozzle, coils,
    suitMaterial: suit, trimMaterial: trim, muzzleMesh: nozzle
  };
}
