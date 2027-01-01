import * as THREE from 'three';

/** Use just one solid facade in the camera cell. No visibility result survives a frame.
 * Only flat, non-shadow-casting ground layers participate. */
export class WallCover {
  private eye = new THREE.Vector3();
  private ahead = new THREE.Vector3();
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();
  private active = false;

  update(camera: THREE.PerspectiveCamera, cell: THREE.Group | null | undefined, year: number) {
    this.active = false;
    if (!cell?.visible) return;
    const eye = this.eye.copy(camera.position);
    const f = camera.getWorldDirection(this.ahead);
    let nearest = 60;
    for (const child of cell.children) {
      const faces: number[] | undefined = child.userData.facades;
      if (!faces || !child.visible || !camera.layers.test(child.layers)) continue;
      const { geometry, material } = child as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
      if (!material.visible || material.transparent || !material.depthWrite || material.wireframe || material.alphaTest || material.side !== THREE.FrontSide) continue;
      const p = geometry.getAttribute('position'), when = geometry.getAttribute('when'), { index } = geometry;
      if (!p.array.length) continue; // still pictures can release vertex data
      const { x, z } = cell.position;
      for (const corner of faces) {
        const [i, top, j] = index ? [index.getX(corner), index.getX(corner + 1), index.getX(corner + 2)] : [corner, corner + 1, corner + 2];
        const h = p.getY(top);
        if (eye.y < 1 || eye.y > h - 1 || when.getX(i) > year) continue;
        const ax = p.getX(i) + x - eye.x, az = p.getZ(i) + z - eye.z;
        const bx = p.getX(j) + x - eye.x, bz = p.getZ(j) + z - eye.z;
        // Outward facing and spanning the horizontal viewing direction.
        if (ax * bz - az * bx >= 0 || ax * f.z - az * f.x >= 0 || bx * f.z - bz * f.x <= 0) continue;
        const da = ax * f.x + az * f.z - eye.y * f.y;
        const db = bx * f.x + bz * f.z - eye.y * f.y;
        const depth = Math.min(da, db) + Math.min(0, h * f.y);
        if (depth <= camera.near + 1 || depth >= nearest || Math.max(da, db) + Math.max(0, h * f.y) >= camera.far - 1) continue;
        nearest = depth;
        this.a.set(ax, 0, az);
        this.b.set(bx, 0, bz);
        this.active = true;
      }
    }
  }

  /** The shadow of a convex rectangle from an eye is convex too. Intersect
   * all four rays with the wall, keeping clear of its edges and the ground. */
  private behind(bounds: THREE.Box3, x: number, z: number) {
    const { min, max } = bounds;
    if (min.y !== 0 || max.y !== 0 || bounds.isEmpty()) return false;
    const { a, b, eye } = this;
    const dx = b.x - a.x, dz = b.z - a.z, width = Math.hypot(dx, dz);
    const front = a.z * dx - a.x * dz;
    for (let i = 0; i < 4; i++) {
      const px = x + (i & 1 ? min.x : max.x) - eye.x, pz = z + (i & 2 ? min.z : max.z) - eye.z;
      const span = pz * dx - px * dz;
      if (span < front + 2 * width) return false;
      const t = front / span;
      const along = ((t * px - a.x) * dx + (t * pz - a.z) * dz) / width;
      if (!(along > 1 && along < width - 1 && eye.y * (1 - t) > 0.25)) return false;
    }
    return true;
  }

  ground(mesh: THREE.Mesh, x: number, z: number) {
    const intersects = mesh.intersectsFrustum.bind(mesh);
    mesh.intersectsFrustum = view => {
      if (!intersects(view)) return false;
      if (!this.active || mesh.castShadow || !(view instanceof THREE.Frustum) || view.planes[0].normal.dot(view.planes[1].normal) < -0.99) return true;
      const g = mesh.geometry;
      if (!g.boundingBox && g.getAttribute('position')?.array.length) g.computeBoundingBox();
      return !g.boundingBox || !this.behind(g.boundingBox, x, z);
    };
  }
}
