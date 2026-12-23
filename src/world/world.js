import * as THREE from 'three';
import { buildYear, buildField } from './field.js';
import { buildTerrain, paintCanopy, cellTexture } from './terrain.js';
import { buildTrees } from './trees.js';
import { buildRocks } from './rocks.js';
import { buildProps } from './props.js';
import { buildFar, buildMist } from './sky.js';
import { Trail } from './trail.js';
import { U } from './air.js';
export class World {
  constructor(data, renderer, { branch, rock, range }) {
    this.year = buildYear(data); this.field = buildField(this.year); this.group = new THREE.Group(); U.uLen.value = this.field.L; U.uFlatY.value = -this.field.drop / 2;
    this.canopy = paintCanopy(this.field); this.cells = cellTexture(this.year); this.trail = new Trail(renderer, this.field.L);
    this.terrain = buildTerrain(this.field); this.trees = buildTrees(this.field, branch); this.rocks = buildRocks(this.field, rock); this.props = buildProps(this.field); this.far = buildFar(this.field, rock, range); this.mist = buildMist(this.far.base);
    this.group.add(this.terrain.group, this.trees.group, this.rocks.group, this.props.group, this.far.group, this.mist);
  }
  dispose() { this.group.removeFromParent(); this.group.traverse((o) => { o.geometry?.dispose(); if (o.material) { if (o.material !== this.trees.material) o.material.map?.dispose(); o.material.dispose(); } }); this.canopy.dispose(); this.cells.texture.dispose(); this.trail.dispose(); }
}
