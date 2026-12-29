import type { BufferGeometry, Camera, ColorRepresentation, Group, Vector3 } from 'three';

export type PresetName = 'green' | 'dark' | 'autumn' | 'bloom' | 'berry' | 'lilac' | 'hydrangea' | 'rose' | 'forsythia';

/** simple = five petals, rose = layered petals, ball and cone = clusters of small flowers, spray = along the twigs */
export type FlowerForm = 'simple' | 'rose' | 'ball' | 'cone' | 'spray';

/** Same shape at every level; roughly 440k, 41k, 6k and 1.5k triangles for a default bush */
export type Detail = 'high' | 'medium' | 'low' | 'tiny';

/** Something that pushes a bush. `position` is its lowest point in world space and is read on every update. */
export interface Contact {
  position: Vector3;
  /** Default 0.35 */
  radius?: number;
  /** Default 1.7 */
  height?: number;
  /** 0 to 1, default 1. Raise or lower it gradually to let a contact appear or leave without a jolt. */
  strength?: number;
}

export interface BushOptions {
  /** Same seed, same bush */
  seed: number;
  detail: Detail;
  /** Number of stems rising from the ground */
  stems: number;
  /** Stem length multiplier; 1 is roughly 2 units tall */
  height: number;
  /** How far the stems lean outwards */
  width: number;
  /** Wind strength, 0 = still */
  wind: number;
  bark: ColorRepresentation;
  leaves: {
    /** Average leaves per twig */
    density: number;
    size: number;
    /** 0.5 is a narrow leaf, 1.4 a broad one */
    width: number;
    inner: ColorRepresentation;
    outer: ColorRepresentation;
    young: ColorRepresentation;
  };
  /** `count` is a maximum; in `ball` and `cone` it counts the small flowers (34 and 44 per cluster). `accent` is a second colour to blend with, unused by `simple`. */
  flowers: { count: number; size: number; form: FlowerForm; color: ColorRepresentation; accent: ColorRepresentation | null };
  /** `count` is a maximum */
  berries: { count: number; size: number; color: ColorRepresentation };
  /** Fallen leaves on the ground */
  litter: {
    count: number;
    radius: number;
    /** Ground height at a point, in the bush's own coordinates, so leaves lie on slopes */
    ground: ((x: number, z: number) => number) | null;
  };
}

export type PartialBushOptions = {
  [K in keyof BushOptions]?: K extends 'leaves' | 'flowers' | 'berries' | 'litter' ? Partial<BushOptions[K]> : BushOptions[K];
};

export declare const BushPreset: { readonly Green: 'green'; readonly Dark: 'dark'; readonly Autumn: 'autumn'; readonly Bloom: 'bloom'; readonly Berry: 'berry'; readonly Lilac: 'lilac'; readonly Hydrangea: 'hydrangea'; readonly Rose: 'rose'; readonly Forsythia: 'forsythia' };
export declare const presets: Record<PresetName, PartialBushOptions>;
export declare const defaultOptions: BushOptions;

export declare class Bush extends Group {
  constructor(options?: PartialBushOptions & { preset?: PresetName });
  options: BushOptions;
  /** 0 = underground, 1 = fully grown */
  growth: number;
  /** Changes immediately, without rebuilding */
  wind: number;
  /** What touches the bush; set once, positions are read live. The nearest four are drawn. */
  contacts: Contact[];
  readonly leafCount: number;
  readonly triangleCount: number;
  /** Merge options and rebuild. Throws on an invalid value and then leaves the bush as it was. */
  set(options: PartialBushOptions): this;
  /** Apply a preset's look, keeping seed and size, and rebuild */
  loadPreset(name: PresetName): this;
  /** Rebuild after editing `options` directly */
  generate(): this;
  /** Call every frame with the elapsed seconds since the last one */
  update(delta: number): void;
  /** Play the growth animation */
  grow(seconds?: number): this;
  /** The whole bush without litter as one geometry, for your own instancing or LOD */
  bake(detail?: Detail): BufferGeometry;
  dispose(): void;
}

export interface FieldItem {
  x: number;
  y?: number;
  z: number;
  scale?: number;
  /** Radians around the vertical axis */
  rotation?: number;
  /** Index into `kinds` */
  kind?: number;
  /** Multiplies the leaf colours */
  color?: ColorRepresentation;
}

export interface BushFieldOptions {
  /** Options of each kind of bush; `detail` and `litter` are ignored */
  kinds?: (PartialBushOptions & { preset?: PresetName })[];
  items?: FieldItem[];
  /** Levels of detail, nearest first */
  details?: Detail[];
  /** How far each level reaches; same length as `details` */
  distances?: number[];
  /** Share of each distance over which one level turns into the next, 0 to 1. 0 switches at once. Default 0.25 */
  fade?: number;
  wind?: number;
  shadow?: boolean;
  shadowDistance?: number;
  /** Patch the shader further, for example with snow. Runs in onBeforeCompile. */
  extend?: ((shader: any) => void) | null;
  /** Called every update while something moves through a bush */
  onTouch?: ((item: FieldItem, contact: Contact, speed: number) => void) | null;
}

export declare class BushField extends Group {
  constructor(options?: BushFieldOptions);
  contacts: Contact[];
  distances: number[];
  fade: number;
  shadow: boolean;
  shadowDistance: number;
  onTouch: BushFieldOptions['onTouch'];
  wind: number;
  readonly bushCount: number;
  /** Triangles drawn after the last update, without shadows */
  readonly triangleCount: number;
  place(items: FieldItem[]): this;
  /** Call every frame. Shadows are cast around `focus`, by default the camera. */
  update(delta: number, camera: Camera, focus?: Vector3): void;
  dispose(): void;
}
