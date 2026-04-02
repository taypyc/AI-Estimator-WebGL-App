import { useEffect, useRef } from "react";
import * as THREE from "three";

type Viewer3DProps = {
  fixtureCount: number;
};

export function Viewer3D({ fixtureCount }: Viewer3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = mountRef.current;
    if (!host) {
      return;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#060a16");

    const camera = new THREE.PerspectiveCamera(55, host.clientWidth / host.clientHeight, 0.1, 200);
    camera.position.set(7, 7, 8);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(host.clientWidth, host.clientHeight);
    host.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0xffffff, 0.6);
    const directional = new THREE.DirectionalLight(0xc0d4ff, 1.2);
    directional.position.set(8, 10, 6);
    scene.add(ambient, directional);

    const grid = new THREE.GridHelper(20, 20, 0x26344e, 0x152035);
    scene.add(grid);

    const fixtures = new THREE.Group();
    const geometry = new THREE.BoxGeometry(0.3, 0.3, 0.3);
    const material = new THREE.MeshStandardMaterial({ color: "#68d3ff" });
    const total = Math.max(8, Math.min(60, fixtureCount));

    for (let index = 0; index < total; index += 1) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set((index % 10) - 4.5, 0.15, Math.floor(index / 10) - 2.5);
      fixtures.add(mesh);
    }
    scene.add(fixtures);

    const pathMaterial = new THREE.LineBasicMaterial({ color: "#ffc857" });
    const points: THREE.Vector3[] = [];
    for (let i = 0; i < Math.min(total, 20); i += 1) {
      const x = (i % 5) * 1.8 - 3.6;
      const z = Math.floor(i / 5) * 1.8 - 3.6;
      points.push(new THREE.Vector3(x, 0.2, z));
    }
    const path = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), pathMaterial);
    scene.add(path);

    let frameId = 0;
    const animate = () => {
      fixtures.rotation.y += 0.003;
      path.rotation.y -= 0.002;
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(animate);
    };
    animate();

    const resize = () => {
      if (!host) {
        return;
      }
      camera.aspect = host.clientWidth / host.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(host.clientWidth, host.clientHeight);
    };
    window.addEventListener("resize", resize);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", resize);
      geometry.dispose();
      material.dispose();
      path.geometry.dispose();
      pathMaterial.dispose();
      renderer.dispose();
      host.removeChild(renderer.domElement);
    };
  }, [fixtureCount]);

  return <div className="viewer" ref={mountRef} />;
}
