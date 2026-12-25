import type { ColorRepresentation, Group } from 'three';

export type PresetName = 'green' | 'dark' | 'autumn' | 'bloom' | 'berry';

export interface BushOptions {
  /** Same seed, same bush */
  seed: number;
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
    inner: ColorRepresentation;
    outer: ColorRepresentation;
    young: ColorRepresentation;
  };
  /** `count` is a maximum */
  flowers: { count: number; size: number; color: ColorRepresentation };
  /** `count` is a maximum */
  berries: { count: number; size: number; color: ColorRepresentation };
  /** Fallen leaves on the ground */
  litter: { count: number; radius: number };
}

export type PartialBushOptions = {
  [K in keyof BushOptions]?: K extends 'leaves' | 'flowers' | 'berries' | 'litter' ? Partial<BushOptions[K]> : BushOptions[K];
};

export declare const BushPreset: { readonly Green: 'green'; readonly Dark: 'dark'; readonly Autumn: 'autumn'; readonly Bloom: 'bloom'; readonly Berry: 'berry' };
export declare const presets: Record<PresetName, PartialBushOptions>;
export declare const defaultOptions: BushOptions;

export declare class Bush extends Group {
  constructor(options?: PartialBushOptions & { preset?: PresetName });
  options: BushOptions;
  /** 0 = underground, 1 = fully grown */
  growth: number;
  /** Changes immediately, without rebuilding */
  wind: number;
  readonly leafCount: number;
  readonly triangleCount: number;
  /** Merge options and rebuild */
  set(options: PartialBushOptions): this;
  /** Apply a preset's look, keeping seed and size, and rebuild */
  loadPreset(name: PresetName): this;
  /** Rebuild after editing `options` directly */
  generate(): this;
  /** Call every frame with the elapsed seconds since the last one */
  update(delta: number): void;
  /** Play the growth animation */
  grow(seconds?: number): this;
  dispose(): void;
}
