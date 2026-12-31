// Posing helper for Blender-rigged models: rotations are expressed in the PARENT's rest frame (X = lateral,
// Y = up, Z = back), independent of Blender bone rolls, so animation code stays readable.
//   const rig = new Rig(root);            // build right after instantiate(), before moving/posing the model
//   rig.rot('neck', pitch, yaw, roll);    // absolute pose offset from rest (any argument optional)
//   rig.add('neck', pitch, yaw, roll);    // multiply an extra rotation on top of the current pose
//   rig.move('root', 0, bob, 0);         // offset from the rest position (parent frame)
//   rig.reset();                         // everything back to rest
import * as THREE from 'three';

const _q = new THREE.Quaternion(), _p = new THREE.Quaternion();

export class Rig {
  constructor(root) {
    this.root = root;
    this.nodes = new Map();
    root.updateMatrixWorld(true); // rest pose, root at its build transform
    root.traverse((o) => {
      if (!o.name || this.nodes.has(o.name)) return;
      this.nodes.set(o.name, {
        o, rest: o.quaternion.clone(), pos: o.position.clone(),
        x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1),
      });
    });
    for (const n of this.nodes.values()) {
      const parent = n.o.parent;
      if (parent && parent !== root) parent.getWorldQuaternion(_p); else _p.identity();
      // a rotation about the parent-frame axis a == a rotation about rest^-1 * parentWorld^-1 * a in the node's own frame
      _q.copy(n.rest).invert().premultiply(_p.clone().invert());
      n.x.set(1, 0, 0).applyQuaternion(_q); n.y.set(0, 1, 0).applyQuaternion(_q); n.z.set(0, 0, 1).applyQuaternion(_q);
    }
    this._qx = new THREE.Quaternion(); this._qy = new THREE.Quaternion(); this._qz = new THREE.Quaternion(); this._t = new THREE.Quaternion();
  }
  node(name) { const n = this.nodes.get(name); if (!n) throw new Error('rig: no node "' + name + '" (have: ' + [...this.nodes.keys()].join(', ') + ')'); return n.o; }
  has(name) { return this.nodes.has(name); }
  /** absolute pose offset: rotations about the parent's rest X/Y/Z axes (radians) */
  rot(name, x = 0, y = 0, z = 0) {
    const n = this.nodes.get(name); if (!n) return null;
    this._qx.setFromAxisAngle(n.x, x); this._qy.setFromAxisAngle(n.y, y); this._qz.setFromAxisAngle(n.z, z);
    this._t.copy(this._qx).multiply(this._qy).multiply(this._qz);
    n.o.quaternion.copy(n.rest).multiply(this._t);
    return n.o;
  }
  /** extra rotation on top of the current pose (additive layer) */
  add(name, x = 0, y = 0, z = 0) {
    const n = this.nodes.get(name); if (!n) return null;
    this._qx.setFromAxisAngle(n.x, x); this._qy.setFromAxisAngle(n.y, y); this._qz.setFromAxisAngle(n.z, z);
    this._t.copy(this._qx).multiply(this._qy).multiply(this._qz);
    n.o.quaternion.multiply(this._t);
    return n.o;
  }
  /** position offset from rest, in the parent frame */
  move(name, x = 0, y = 0, z = 0) {
    const n = this.nodes.get(name); if (!n) return null;
    n.o.position.set(n.pos.x + x, n.pos.y + y, n.pos.z + z);
    return n.o;
  }
  scale(name, s) { const n = this.nodes.get(name); if (!n) return null; n.o.scale.setScalar(s); return n.o; }
  reset() { for (const n of this.nodes.values()) { n.o.quaternion.copy(n.rest); n.o.position.copy(n.pos); } }
  /** rest-pose world height (top) and bounds of the skinned/plain meshes */
  bounds() {
    const box = new THREE.Box3().setFromObject(this.root);
    return box;
  }
}

export const deg = (d) => d * Math.PI / 180;
