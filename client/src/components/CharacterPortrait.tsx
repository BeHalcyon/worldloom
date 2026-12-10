import React, { useId, useState } from 'react';
import type { DominantMood, NpcAgent, ThemeStyle } from '@worldloom/shared';
import {
  getCharacterVisualProfile,
  MOOD_VISUALS,
  type AccessoryType,
  type CharacterVisualProfile,
} from '../art/characterArt.js';

export type PortraitSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
export type PortraitShape = 'editorial' | 'circle' | 'square';

export interface CharacterPortraitProps {
  /** Full or partial NpcAgent object; individual props below override if provided */
  npc?: Pick<NpcAgent, 'id' | 'name' | 'role' | 'avatarColor' | 'avatarSeed' | 'dominantMood'> & {
    factionId?: string;
    archetype?: string;
    influence?: number;
    breakingPointTriggered?: boolean;
  };
  /** Direct lookup ID (e.g. 'npc_vp', 'npc_governor') when NpcAgent isn't passed */
  npcId?: string;
  name?: string;
  role?: string;
  /** Live mood expression (defaults to npc.dominantMood or 'calm') */
  mood?: DominantMood;
  /** Scenario theme for fallback styling of custom WorldForge NPCs */
  theme?: ThemeStyle;
  /** Faction accent color for editorial frame & rim light */
  factionColor?: string;
  /** Size preset: xs(32) | sm(44) | md(68) | lg(104) | xl(136) */
  size?: PortraitSize;
  /** Frame silhouette: editorial (brass-cornered card) | circle | square */
  shape?: PortraitShape;
  /** Show live mood badge pill in corner (defaults true for md/lg/xl, false for xs/sm) */
  showMoodBadge?: boolean;
  /** Show gold VIP star emblem when influence >= 8 */
  showVipBadge?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

const SIZE_MAP: Record<PortraitSize, { w: number; h: number }> = {
  xs: { w: 32, h: 32 },
  sm: { w: 44, h: 48 },
  md: { w: 70, h: 80 },
  lg: { w: 106, h: 122 },
  xl: { w: 138, h: 158 },
};

function facePathFor(shape: CharacterVisualProfile['faceShape']): string {
  switch (shape) {
    case 'angular':
      return 'M 40,42 C 40,26 80,26 80,42 L 79,63 C 78,74 68,85 60,87 C 52,85 42,74 41,63 Z';
    case 'square':
      return 'M 39,42 C 39,26 81,26 81,42 L 80,67 C 79,77 72,84 60,85 C 48,84 41,77 40,67 Z';
    case 'soft':
      return 'M 40,44 C 40,27 80,27 80,44 C 80,66 73,84 60,86 C 47,84 40,66 40,44 Z';
    case 'gaunt':
      return 'M 42,42 C 42,26 78,26 78,42 L 76,65 C 74,77 66,86 60,88 C 54,86 46,77 44,65 Z';
    case 'oval':
    default:
      return 'M 40,43 C 40,26 80,26 80,43 C 80,64 73,84 60,86 C 47,84 40,64 40,43 Z';
  }
}

const ThemeBackdropMotif: React.FC<{ motif: CharacterVisualProfile['signatureMotif']; accent: string }> = ({
  motif,
  accent,
}) => {
  if (motif === 'corporate') {
    return (
      <g opacity="0.22">
        {/* Glass curtain wall skyscraper geometry & neon drizzle */}
        <rect x="8" y="14" width="22" height="72" fill={accent} opacity="0.18" />
        <rect x="92" y="8" width="22" height="78" fill={accent} opacity="0.14" />
        <line x1="18" y1="14" x2="18" y2="86" stroke="#EDE5D2" strokeWidth="0.6" opacity="0.3" />
        <line x1="102" y1="8" x2="102" y2="86" stroke="#EDE5D2" strokeWidth="0.6" opacity="0.3" />
        <line x1="20" y1="10" x2="12" y2="34" stroke="#7DC4B8" strokeWidth="0.8" opacity="0.55" />
        <line x1="96" y1="16" x2="88" y2="42" stroke="#7DC4B8" strokeWidth="0.8" opacity="0.55" />
        <line x1="108" y1="32" x2="101" y2="56" stroke="#D4A359" strokeWidth="0.8" opacity="0.45" />
      </g>
    );
  }
  if (motif === 'frostpunk') {
    return (
      <g opacity="0.24">
        {/* Frost dome ribs & drifting ice crystals */}
        <circle cx="60" cy="60" r="46" fill="none" stroke={accent} strokeWidth="0.8" strokeDasharray="4 4" />
        <path d="M 10,96 Q 60,64 110,96" fill="none" stroke="#9AD2F5" strokeWidth="1" opacity="0.45" />
        <circle cx="19" cy="24" r="1.4" fill="#E3F2FD" />
        <circle cx="101" cy="20" r="1.6" fill="#E3F2FD" />
        <circle cx="24" cy="56" r="1.1" fill="#E3F2FD" />
        <circle cx="96" cy="48" r="1.2" fill="#E3F2FD" />
        <circle cx="88" cy="14" r="0.9" fill="#9AD2F5" />
      </g>
    );
  }
  if (motif === 'coastal') {
    return (
      <g opacity="0.24">
        {/* Lighthouse beam & gentle sea horizon waves */}
        <polygon points="104,18 10,4 10,42" fill={accent} opacity="0.26" />
        <circle cx="104" cy="18" r="3" fill="#F4E3B8" opacity="0.8" />
        <path d="M 4,76 Q 24,70 44,76 T 84,76 T 118,76" fill="none" stroke="#7DC4B8" strokeWidth="1" opacity="0.55" />
        <path d="M 4,84 Q 24,78 44,84 T 84,84 T 118,84" fill="none" stroke="#5B9BD5" strokeWidth="0.9" opacity="0.45" />
      </g>
    );
  }
  // changan: Warm Tang dynasty autumn moon, lattice screen & lanterns
  return (
    <g opacity="0.26">
      <circle cx="92" cy="26" r="16" fill="#E8BE76" opacity="0.28" />
      <rect x="8" y="10" width="24" height="58" fill="none" stroke="#D4A359" strokeWidth="0.7" opacity="0.45" />
      <line x1="20" y1="10" x2="20" y2="68" stroke="#D4A359" strokeWidth="0.6" opacity="0.4" />
      <line x1="8" y1="28" x2="32" y2="28" stroke="#D4A359" strokeWidth="0.6" opacity="0.4" />
      <line x1="8" y1="48" x2="32" y2="48" stroke="#D4A359" strokeWidth="0.6" opacity="0.4" />
      <ellipse cx="102" cy="54" rx="6" ry="8" fill="#E05A47" opacity="0.55" />
      <line x1="102" y1="40" x2="102" y2="46" stroke="#E8BE76" strokeWidth="0.8" />
    </g>
  );
};

const BackHairLayer: React.FC<{ p: CharacterVisualProfile }> = ({ p }) => {
  switch (p.hairStyle) {
    case 'wavy_bob':
      return (
        <path
          d="M 34,46 C 32,22 88,22 86,46 C 90,66 86,84 78,90 L 42,90 C 34,84 30,66 34,46 Z"
          fill={p.hairColor}
        />
      );
    case 'asym_bob':
      return (
        <path
          d="M 35,44 C 34,21 86,21 85,44 C 89,64 85,84 79,92 L 42,86 C 35,76 32,62 35,44 Z"
          fill={p.hairColor}
        />
      );
    case 'half_ponytail':
      return (
        <g>
          <path d="M 35,46 C 35,23 85,23 85,46 L 84,88 L 36,88 Z" fill={p.hairColor} />
          <ellipse cx="86" cy="54" rx="7" ry="15" transform="rotate(14 86 54)" fill={p.hairColor} />
        </g>
      );
    case 'low_bun':
      return (
        <g>
          <circle cx="83" cy="64" r="11" fill={p.hairColor} />
          <circle cx="83" cy="64" r="11" fill="none" stroke={p.hairHighlight} strokeWidth="0.9" opacity="0.5" />
          <path d="M 37,44 C 37,22 83,22 83,44 L 82,66 L 38,66 Z" fill={p.hairColor} />
        </g>
      );
    case 'swept_updo':
      return (
        <g>
          <ellipse cx="60" cy="22" rx="18" ry="11" fill={p.hairColor} />
          <path d="M 37,44 C 36,22 84,22 83,44 L 81,62 L 39,62 Z" fill={p.hairColor} />
        </g>
      );
    case 'braided_side':
      return (
        <g>
          <path d="M 36,44 C 36,22 84,22 84,44 L 81,70 L 39,70 Z" fill={p.hairColor} />
          {/* Side braid resting over right shoulder */}
          <path
            d="M 76,66 C 85,78 86,96 81,116 C 75,114 72,96 72,76 Z"
            fill={p.hairColor}
            stroke={p.hairHighlight}
            strokeWidth="0.8"
          />
          <line x1="74" y1="84" x2="83" y2="88" stroke={p.hairHighlight} strokeWidth="1" opacity="0.65" />
          <line x1="74" y1="95" x2="83" y2="99" stroke={p.hairHighlight} strokeWidth="1" opacity="0.65" />
          <line x1="75" y1="106" x2="82" y2="109" stroke={p.outfitTrim} strokeWidth="1.6" />
        </g>
      );
    case 'long_disheveled':
      return (
        <path
          d="M 32,46 C 32,20 88,20 88,46 L 91,96 L 78,92 L 42,92 L 29,96 Z"
          fill={p.hairColor}
        />
      );
    case 'hooded_cowl':
      return (
        <path
          d="M 24,104 C 22,52 28,16 60,14 C 92,16 98,52 96,104 Z"
          fill={p.outfitPrimary}
          stroke="#0B0E14"
          strokeWidth="1.5"
        />
      );
    case 'tang_lady_bun':
      return (
        <g>
          <ellipse cx="60" cy="21" rx="17" ry="12" fill={p.hairColor} />
          <ellipse cx="44" cy="26" rx="9" ry="8" fill={p.hairColor} />
          <ellipse cx="76" cy="26" rx="9" ry="8" fill={p.hairColor} />
          <path d="M 36,46 C 36,24 84,24 84,46 L 83,74 L 37,74 Z" fill={p.hairColor} />
        </g>
      );
    case 'kerchief_bun':
      return (
        <g>
          <ellipse cx="60" cy="22" rx="16" ry="10" fill={p.hairColor} />
          <path
            d="M 34,42 C 36,19 84,19 86,42 L 84,60 L 36,60 Z"
            fill={p.outfitSecondary}
            stroke={p.outfitPrimary}
            strokeWidth="1.2"
          />
        </g>
      );
    case 'tang_topknot':
      return (
        <g>
          <ellipse cx="60" cy="18" rx="11" ry="9" fill={p.hairColor} />
          <path d="M 38,44 C 38,24 82,24 82,44 L 80,66 L 40,66 Z" fill={p.hairColor} />
        </g>
      );
    case 'curly_western':
      return (
        <path
          d="M 33,48 C 31,20 89,20 87,48 C 91,62 86,76 79,82 L 41,82 C 34,76 29,62 33,48 Z"
          fill={p.hairColor}
        />
      );
    default:
      return (
        <path d="M 37,44 C 37,22 83,22 83,44 L 81,62 L 39,62 Z" fill={p.hairColor} />
      );
  }
};

const OutfitLayer: React.FC<{ p: CharacterVisualProfile; rimColor: string }> = ({ p, rimColor }) => {
  const isTang =
    p.outfitStyle === 'tang_official' ||
    p.outfitStyle === 'tang_brocade' ||
    p.outfitStyle === 'tang_ruqun' ||
    p.outfitStyle === 'tang_jianghu' ||
    p.outfitStyle === 'tang_artisan' ||
    p.outfitStyle === 'tang_scholar' ||
    p.outfitStyle === 'silk_kaftan' ||
    p.outfitStyle === 'courier_vest';

  const isHeavyCoat =
    p.outfitStyle === 'arctic_greatcoat' ||
    p.outfitStyle === 'fur_parka' ||
    p.outfitStyle === 'trenchcoat' ||
    p.outfitStyle === 'security_armor';

  return (
    <g>
      {/* Base sculpted shoulders & torso silhouette */}
      <path
        d={
          isHeavyCoat
            ? 'M 10,138 C 12,104 28,92 48,89 L 72,89 C 92,92 108,104 110,138 Z'
            : 'M 14,138 C 16,108 31,94 49,90 L 71,90 C 89,94 104,108 106,138 Z'
        }
        fill={p.outfitPrimary}
        stroke="#0A0D13"
        strokeWidth="1.5"
      />

      {/* Painterly shadow on left shoulder */}
      <path
        d="M 14,138 C 16,108 31,94 49,90 L 54,138 Z"
        fill="#070A0F"
        opacity="0.28"
      />

      {/* Rim light along right shoulder */}
      <path
        d="M 76,92 C 92,96 104,109 106,138"
        fill="none"
        stroke={rimColor}
        strokeWidth="2.2"
        opacity="0.65"
        strokeLinecap="round"
      />

      {/* Outfit-specific collars, lapels, embroidery & inner shirts */}
      {p.outfitStyle === 'pinstripe_suit' && (
        <g>
          {/* Crisp pinstripe lines */}
          <line x1="28" y1="100" x2="25" y2="136" stroke="#FFFFFF" strokeWidth="0.5" opacity="0.14" />
          <line x1="38" y1="96" x2="36" y2="136" stroke="#FFFFFF" strokeWidth="0.5" opacity="0.14" />
          <line x1="82" y1="96" x2="84" y2="136" stroke="#FFFFFF" strokeWidth="0.5" opacity="0.14" />
          <line x1="92" y1="100" x2="95" y2="136" stroke="#FFFFFF" strokeWidth="0.5" opacity="0.14" />
          {/* Dress shirt V */}
          <polygon points="49,90 71,90 60,122" fill={p.outfitSecondary} />
          {/* Silk necktie */}
          <polygon points="57,94 63,94 64,126 60,134 56,126" fill={p.outfitTrim} />
          {/* Sharp suit lapels */}
          <polygon points="49,90 38,98 46,112 58,125" fill={p.outfitPrimary} stroke="#0B0E14" strokeWidth="1" />
          <polygon points="71,90 82,98 74,112 62,125" fill={p.outfitPrimary} stroke="#0B0E14" strokeWidth="1" />
          {/* Pocket square */}
          <polygon points="77,118 88,116 86,123 78,122" fill={p.outfitTrim} opacity="0.9" />
        </g>
      )}

      {(p.outfitStyle === 'blazer_turtleneck' || p.outfitStyle === 'cashmere_blazer' || p.outfitStyle === 'tweed_coat') && (
        <g>
          <path d="M 48,88 L 72,88 L 70,136 L 50,136 Z" fill={p.outfitSecondary} />
          {p.outfitStyle === 'blazer_turtleneck' && (
            <path d="M 49,85 C 53,90 67,90 71,85 L 71,97 C 66,100 54,100 49,97 Z" fill={p.outfitSecondary} stroke="#0A0D13" strokeWidth="0.8" />
          )}
          <polygon points="49,90 36,102 48,136 53,136" fill={p.outfitPrimary} stroke="#0A0D13" strokeWidth="1" />
          <polygon points="71,90 84,102 72,136 67,136" fill={p.outfitPrimary} stroke="#0A0D13" strokeWidth="1" />
          <line x1="49" y1="90" x2="54" y2="128" stroke={p.outfitTrim} strokeWidth="1" opacity="0.65" />
          <line x1="71" y1="90" x2="66" y2="128" stroke={p.outfitTrim} strokeWidth="1" opacity="0.65" />
        </g>
      )}

      {(p.outfitStyle === 'tech_hoodie' || p.outfitStyle === 'fleece_zip') && (
        <g>
          {/* Hood / high collar rim */}
          <path
            d="M 38,94 C 44,86 76,86 82,94 C 78,104 42,104 38,94 Z"
            fill={p.outfitSecondary}
            stroke={p.outfitTrim}
            strokeWidth="1.2"
          />
          <line x1="60" y1="100" x2="60" y2="138" stroke={p.outfitTrim} strokeWidth="1.4" opacity="0.8" />
          {p.outfitStyle === 'tech_hoodie' && (
            <>
              <line x1="53" y1="101" x2="52" y2="120" stroke="#EDE5D2" strokeWidth="1.2" opacity="0.7" />
              <line x1="67" y1="101" x2="68" y2="120" stroke="#EDE5D2" strokeWidth="1.2" opacity="0.7" />
            </>
          )}
        </g>
      )}

      {(p.outfitStyle === 'turtleneck_vest' || p.outfitStyle === 'knit_cardigan') && (
        <g>
          <polygon points="48,90 72,90 60,116" fill={p.outfitSecondary} />
          <path d="M 48,90 L 60,116 L 72,90" fill="none" stroke={p.outfitTrim} strokeWidth="2" />
          <circle cx="60" cy="123" r="1.6" fill={p.outfitTrim} />
          <circle cx="60" cy="132" r="1.6" fill={p.outfitTrim} />
        </g>
      )}

      {p.outfitStyle === 'trenchcoat' && (
        <g>
          {/* Upturned noir detective collar */}
          <path d="M 36,98 L 46,82 L 54,96 L 60,118 L 66,96 L 74,82 L 84,98 L 72,118 L 60,134 L 48,118 Z" fill={p.outfitPrimary} stroke="#0B0E14" strokeWidth="1.2" />
          <polygon points="52,92 68,92 60,116" fill={p.outfitSecondary} />
          <circle cx="46" cy="124" r="2" fill={p.outfitTrim} />
          <circle cx="74" cy="124" r="2" fill={p.outfitTrim} />
        </g>
      )}

      {(p.outfitStyle === 'arctic_greatcoat' || p.outfitStyle === 'fur_parka') && (
        <g>
          {/* Plush frostpunk fur collar ruff */}
          <path
            d="M 30,98 C 35,84 48,84 60,88 C 72,84 85,84 90,98 C 84,108 72,107 60,110 C 48,107 36,108 30,98 Z"
            fill={p.outfitSecondary}
            stroke="#0A0D13"
            strokeWidth="1.2"
          />
          <path d="M 35,96 Q 44,91 52,96 Q 60,92 68,96 Q 76,91 85,96" fill="none" stroke="#EDE5D2" strokeWidth="0.9" opacity="0.45" />
          {/* Epaulettes / brass clasps */}
          <rect x="22" y="96" width="14" height="4" rx="1.5" fill={p.outfitTrim} transform="rotate(-12 29 98)" />
          <rect x="84" y="96" width="14" height="4" rx="1.5" fill={p.outfitTrim} transform="rotate(12 91 98)" />
          <line x1="60" y1="110" x2="60" y2="138" stroke={p.outfitTrim} strokeWidth="1.4" opacity="0.7" />
        </g>
      )}

      {p.outfitStyle === 'lab_coat' && (
        <g>
          <polygon points="48,90 72,90 66,136 54,136" fill={p.outfitSecondary} />
          <polygon points="48,90 36,104 49,132 54,136" fill="#F2F6F8" stroke="#9BA8B5" strokeWidth="0.9" />
          <polygon points="72,90 84,104 71,132 66,136" fill="#F2F6F8" stroke="#9BA8B5" strokeWidth="0.9" />
          <rect x="75" y="116" width="13" height="12" rx="1.5" fill="none" stroke="#9BA8B5" strokeWidth="0.9" />
        </g>
      )}

      {(p.outfitStyle === 'miner_boiler' || p.outfitStyle === 'engineer_vest') && (
        <g>
          <rect x="44" y="92" width="32" height="46" fill={p.outfitSecondary} />
          {/* Heavy industrial shoulder straps & brass buckles */}
          <rect x="33" y="92" width="11" height="46" fill={p.outfitPrimary} stroke="#0B0E14" strokeWidth="1" />
          <rect x="76" y="92" width="11" height="46" fill={p.outfitPrimary} stroke="#0B0E14" strokeWidth="1" />
          <rect x="34" y="110" width="9" height="5" rx="1" fill={p.outfitTrim} />
          <rect x="77" y="110" width="9" height="5" rx="1" fill={p.outfitTrim} />
          <line x1="44" y1="108" x2="76" y2="108" stroke={p.outfitTrim} strokeWidth="1.5" opacity="0.7" />
        </g>
      )}

      {(p.outfitStyle === 'security_armor' || p.outfitStyle === 'sheriff_uniform') && (
        <g>
          <path d="M 42,88 L 78,88 L 74,104 L 60,114 L 46,104 Z" fill={p.outfitSecondary} stroke={p.outfitTrim} strokeWidth="1.1" />
          <line x1="60" y1="112" x2="60" y2="138" stroke={p.outfitTrim} strokeWidth="1.3" />
          <rect x="23" y="95" width="14" height="5" rx="1.5" fill={p.outfitTrim} transform="rotate(-10 30 97)" />
          <rect x="83" y="95" width="14" height="5" rx="1.5" fill={p.outfitTrim} transform="rotate(10 90 97)" />
        </g>
      )}

      {p.outfitStyle === 'prophet_cloak' && (
        <g>
          <path d="M 24,96 Q 60,118 96,96 L 106,138 L 14,138 Z" fill={p.outfitSecondary} opacity="0.75" />
          <path d="M 38,94 Q 60,116 82,94" fill="none" stroke={p.outfitTrim} strokeWidth="1.6" />
          <circle cx="60" cy="112" r="4" fill="none" stroke={p.outfitTrim} strokeWidth="1.3" />
        </g>
      )}

      {p.outfitStyle === 'oilskin_sweater' && (
        <g>
          {/* Chunky fisherman cable-knit turtleneck under oilskin jacket */}
          <path d="M 46,87 L 74,87 L 72,136 L 48,136 Z" fill={p.outfitSecondary} />
          <line x1="50" y1="95" x2="70" y2="95" stroke="#9B927D" strokeWidth="1.2" />
          <line x1="50" y1="103" x2="70" y2="103" stroke="#9B927D" strokeWidth="1.2" />
          <line x1="50" y1="111" x2="70" y2="111" stroke="#9B927D" strokeWidth="1.2" />
          <path d="M 46,90 L 34,104 L 46,136 L 51,136 Z" fill={p.outfitPrimary} stroke="#0B0E14" strokeWidth="1" />
          <path d="M 74,90 L 86,104 L 74,136 L 69,136 Z" fill={p.outfitPrimary} stroke="#0B0E14" strokeWidth="1" />
        </g>
      )}

      {p.outfitStyle === 'barista_apron' && (
        <g>
          <path d="M 16,138 C 18,108 32,94 49,90 L 71,90 C 88,94 102,108 104,138 Z" fill={p.outfitSecondary} />
          {/* Warm canvas barista apron */}
          <path d="M 36,106 L 84,106 L 88,138 L 32,138 Z" fill={p.outfitPrimary} stroke="#0B0E14" strokeWidth="1" />
          <line x1="43" y1="91" x2="43" y2="107" stroke={p.outfitPrimary} strokeWidth="3.5" />
          <line x1="77" y1="91" x2="77" y2="107" stroke={p.outfitPrimary} strokeWidth="3.5" />
          <rect x="48" y="117" width="24" height="12" rx="2" fill="none" stroke={p.outfitTrim} strokeWidth="1" />
        </g>
      )}

      {p.outfitStyle === 'wool_jacket' && (
        <g>
          <polygon points="48,90 72,90 60,118" fill={p.outfitSecondary} />
          <path d="M 48,90 L 40,104 L 58,120" fill="none" stroke={p.outfitTrim} strokeWidth="1.6" />
          <path d="M 72,90 L 80,104 L 62,120" fill="none" stroke={p.outfitTrim} strokeWidth="1.6" />
        </g>
      )}

      {isTang && (
        <g>
          {p.outfitStyle === 'tang_official' ? (
            <>
              {/* Tang Dynasty Yuanlingpao (Round-Collar Official Robe) + Embroidered Gold Rank Badge */}
              <path d="M 46,91 C 50,102 70,102 74,91" fill="none" stroke={p.outfitTrim} strokeWidth="2.8" />
              <path d="M 49,90 C 53,97 67,97 71,90" fill={p.outfitSecondary} />
              <rect x="48" y="110" width="24" height="18" rx="2" fill={p.outfitSecondary} stroke={p.outfitTrim} strokeWidth="1.4" />
              <path d="M 52,119 Q 60,112 68,119 Q 60,124 52,119 Z" fill={p.outfitTrim} opacity="0.85" />
            </>
          ) : p.outfitStyle === 'silk_kaftan' ? (
            <>
              {/* Sogdian / Silk Road double-lapel kaftan */}
              <polygon points="47,90 30,112 52,118 60,106" fill={p.outfitSecondary} stroke={p.outfitTrim} strokeWidth="1.4" />
              <polygon points="73,90 90,112 68,118 60,106" fill={p.outfitSecondary} stroke={p.outfitTrim} strokeWidth="1.4" />
              <line x1="60" y1="106" x2="60" y2="138" stroke={p.outfitTrim} strokeWidth="1.8" />
            </>
          ) : (
            <>
              {/* Authentic Hanfu Cross-Collar (交领右衽) */}
              <polygon points="47,90 73,90 60,112" fill={p.outfitSecondary} />
              <path d="M 45,91 L 78,136" stroke={p.outfitTrim} strokeWidth="4" />
              <path d="M 75,91 L 57,114" stroke={p.outfitTrim} strokeWidth="3.5" />
              <path d="M 47,91 L 79,136" stroke="#0B0E14" strokeWidth="1" />
              {p.outfitStyle === 'tang_brocade' && (
                <>
                  <circle cx="34" cy="116" r="5" fill="none" stroke={p.outfitTrim} strokeWidth="1" opacity="0.65" />
                  <circle cx="86" cy="116" r="5" fill="none" stroke={p.outfitTrim} strokeWidth="1" opacity="0.65" />
                </>
              )}
              {p.outfitStyle === 'courier_vest' && (
                <path d="M 32,96 L 86,136" stroke="#8C4B32" strokeWidth="5.5" />
              )}
            </>
          )}
        </g>
      )}
    </g>
  );
};

const FacialHairLayer: React.FC<{ p: CharacterVisualProfile }> = ({ p }) => {
  if (p.facialHair === 'none') return null;
  if (p.facialHair === 'stubble') {
    return (
      <path
        d="M 43,66 C 44,77 52,85 60,86 C 68,85 76,77 77,66 C 72,73 66,76 60,76 C 54,76 48,73 43,66 Z"
        fill={p.hairColor}
        opacity="0.22"
      />
    );
  }
  if (p.facialHair === 'mustache') {
    return (
      <path
        d="M 50,70 C 54,67 58,68 60,69 C 62,68 66,67 70,70 C 67,72 62,71 60,70.5 C 58,71 53,72 50,70 Z"
        fill={p.hairColor}
      />
    );
  }
  if (p.facialHair === 'goatee') {
    return (
      <g fill={p.hairColor}>
        <path d="M 52,70 C 55,68 65,68 68,70 C 66,72 54,72 52,70 Z" />
        <path d="M 54,78 C 56,87 64,87 66,78 C 63,82 57,82 54,78 Z" />
      </g>
    );
  }
  if (p.facialHair === 'scholar_beard') {
    return (
      <g fill={p.hairColor}>
        <path d="M 50,70 C 55,67 65,67 70,70 C 69,73 65,71 60,71 C 55,71 51,73 50,70 Z" />
        <path d="M 52,80 C 53,92 57,98 60,101 C 63,98 67,92 68,80 C 64,84 56,84 52,80 Z" />
      </g>
    );
  }
  // full_beard
  return (
    <g>
      <path
        d="M 41,62 C 41,78 49,90 60,92 C 71,90 79,78 79,62 C 75,68 70,71 60,70 C 50,71 45,68 41,62 Z"
        fill={p.hairColor}
      />
      <path d="M 49,70 C 54,67 66,67 71,70 C 67,73 53,73 49,70 Z" fill={p.hairHighlight} opacity="0.45" />
    </g>
  );
};

const MoodExpressionLayer: React.FC<{ p: CharacterVisualProfile; mood: DominantMood }> = ({ p, mood }) => {
  // Dynamic eyebrows, eyes, pupils, mouth & subtle mood marks
  const browColor = p.hairColor;
  const eyeY = 53;
  const leftX = 50.5;
  const rightX = 69.5;

  let leftBrow = 'M 44,46 Q 50,44 56,46';
  let rightBrow = 'M 64,46 Q 70,44 76,46';
  let eyeRy = 3.2;
  let pupilR = 1.6;
  let lidCover = 0; // 0 = wide open, 1 = half-lidded scheming/calm
  let mouthPath = 'M 54,74 Q 60,75 66,74';
  let gazeDx = 0;

  switch (mood) {
    case 'hopeful':
      leftBrow = 'M 44,45 Q 50,42.5 56,44.5';
      rightBrow = 'M 64,44.5 Q 70,42.5 76,45';
      eyeRy = 3.5;
      pupilR = 1.75;
      mouthPath = 'M 53,73 Q 60,78 67,73';
      break;
    case 'determined':
      leftBrow = 'M 44,45.5 L 56.5,47.2';
      rightBrow = 'M 63.5,47.2 L 76,45.5';
      eyeRy = 2.8;
      pupilR = 1.55;
      lidCover = 0.25;
      mouthPath = 'M 54,74.5 L 66,74';
      break;
    case 'anxious':
      leftBrow = 'M 44,47 Q 50,45 56,43.5';
      rightBrow = 'M 64,43.5 Q 70,45 76,47';
      eyeRy = 3.7;
      pupilR = 1.35;
      mouthPath = 'M 54,75.5 Q 57,73.5 60,75 Q 63,73.5 66,75.5';
      gazeDx = 0.6;
      break;
    case 'scheming':
      leftBrow = 'M 44,46.5 Q 50,45 56.5,47.2';
      rightBrow = 'M 63.5,46.5 Q 70,42.5 76,45';
      eyeRy = 2.6;
      pupilR = 1.5;
      lidCover = 0.45;
      mouthPath = 'M 54,74.5 Q 61,75.5 68,72';
      gazeDx = 1.1;
      break;
    case 'angry':
      leftBrow = 'M 44,43.5 L 57,48.5';
      rightBrow = 'M 63,48.5 L 76,43.5';
      eyeRy = 2.8;
      pupilR = 1.4;
      lidCover = 0.3;
      mouthPath = 'M 53,76 Q 60,72.2 67,76';
      break;
    case 'panicked':
      leftBrow = 'M 44,45 Q 50,41.5 56,42.5';
      rightBrow = 'M 64,42.5 Q 70,41.5 76,45';
      eyeRy = 4.1;
      pupilR = 1.1;
      mouthPath = 'M 55,75.5 Q 60,71.5 65,75.5 Q 60,79 55,75.5 Z';
      break;
    case 'calm':
    default:
      leftBrow = 'M 44.5,46 Q 50.5,44.5 56,46';
      rightBrow = 'M 64,46 Q 69.5,44.5 75.5,46';
      eyeRy = 3.1;
      pupilR = 1.6;
      lidCover = 0.15;
      mouthPath = 'M 54.5,74 Q 60,75.6 65.5,74';
      break;
  }

  return (
    <g>
      {/* Subtle under-eye tired/tense shading for stressed moods or mature characters */}
      {(mood === 'anxious' || mood === 'panicked' || p.ageCue === 'mature' || p.ageCue === 'veteran') && (
        <g opacity={mood === 'panicked' ? 0.38 : 0.22} fill="#4A2E36">
          <ellipse cx={leftX} cy={eyeY + 4.4} rx="5" ry="1.4" />
          <ellipse cx={rightX} cy={eyeY + 4.4} rx="5" ry="1.4" />
        </g>
      )}

      {/* Angry furrow crease between brows */}
      {(mood === 'angry' || mood === 'determined') && (
        <g stroke={p.skinShadow} strokeWidth="1" opacity="0.8">
          <line x1="58.5" y1="46.5" x2="58.5" y2="50.5" />
          <line x1="61.5" y1="46.5" x2="61.5" y2="50.5" />
        </g>
      )}

      {/* Eyes */}
      {[leftX, rightX].map((ex, idx) => (
        <g key={idx}>
          {/* Sclera */}
          <ellipse cx={ex} cy={eyeY} rx="4.7" ry={eyeRy} fill="#F7F3EA" />
          {/* Iris */}
          <circle cx={ex + gazeDx} cy={eyeY + 0.2} r={Math.min(2.6, eyeRy - 0.3)} fill={p.eyeColor} />
          {/* Pupil */}
          <circle cx={ex + gazeDx} cy={eyeY + 0.2} r={pupilR} fill="#0D1017" />
          {/* Crisp editorial specular catchlight */}
          <circle cx={ex + gazeDx + 0.9} cy={eyeY - 0.8} r="0.85" fill="#FFFFFF" opacity="0.92" />
          {/* Upper eyelid shadow / half-lid for scheming or calm */}
          {lidCover > 0 && (
            <path
              d={`M ${ex - 5},${eyeY - eyeRy - 0.6} Q ${ex},${eyeY - eyeRy + eyeRy * lidCover * 2} ${ex + 5},${eyeY - eyeRy - 0.6} Z`}
              fill={p.skinShadow}
            />
          )}
          {/* Crisp upper lash line */}
          <path
            d={`M ${ex - 5},${eyeY - 0.2} Q ${ex},${eyeY - eyeRy - 0.9} ${ex + 5},${eyeY - 0.2}`}
            fill="none"
            stroke="#161820"
            strokeWidth={p.genderCue === 'female' ? 1.55 : 1.25}
            strokeLinecap="round"
          />
        </g>
      ))}

      {/* Sculpted eyebrows */}
      <path d={leftBrow} fill="none" stroke={browColor} strokeWidth="2.1" strokeLinecap="round" />
      <path d={rightBrow} fill="none" stroke={browColor} strokeWidth="2.1" strokeLinecap="round" />

      {/* Nose bridge & tip shadow */}
      <path d="M 60,51 L 58.6,64.2 L 62.2,65" fill="none" stroke={p.skinShadow} strokeWidth="1.25" strokeLinecap="round" />
      <ellipse cx="60" cy="65.6" rx="2.6" ry="1.1" fill={p.skinShadow} opacity="0.48" />

      {/* Expressive Mouth */}
      {mood === 'panicked' ? (
        <path d={mouthPath} fill="#3A1D22" stroke="#1E1418" strokeWidth="1.2" />
      ) : (
        <>
          <path
            d={mouthPath}
            fill="none"
            stroke={p.genderCue === 'female' ? '#9C4D4B' : '#3C2522'}
            strokeWidth={p.genderCue === 'female' ? 1.75 : 1.45}
            strokeLinecap="round"
          />
          <path d="M 57,76.8 Q 60,78 63,76.8" fill="none" stroke={p.skinShadow} strokeWidth="0.9" opacity="0.55" />
        </>
      )}

      {/* Subtle panic sweat drop */}
      {(mood === 'panicked' || mood === 'anxious') && (
        <path
          d="M 76,43 C 76,43 79,47.5 76,49.5 C 73,47.5 76,43 76,43 Z"
          fill="#9AD8F5"
          opacity={mood === 'panicked' ? 0.92 : 0.55}
        />
      )}
    </g>
  );
};

const FrontHairLayer: React.FC<{ p: CharacterVisualProfile }> = ({ p }) => {
  switch (p.hairStyle) {
    case 'slick_back':
      return (
        <g>
          <path d="M 39,46 C 37,25 49,21 62,21 C 74,21 83,27 81,46 C 78,34 69,30 60,30 C 49,30 43,35 39,46 Z" fill={p.hairColor} />
          <path d="M 45,28 Q 60,24 75,30" fill="none" stroke={p.hairHighlight} strokeWidth="2.2" opacity="0.65" strokeLinecap="round" />
        </g>
      );
    case 'tousled_wave':
      return (
        <g>
          <path d="M 38,47 C 35,24 50,18 63,20 C 77,20 85,29 82,47 C 77,35 72,33 65,36 C 59,31 51,33 46,38 C 43,35 40,40 38,47 Z" fill={p.hairColor} />
          <path d="M 47,26 Q 60,22 72,28" fill="none" stroke={p.hairHighlight} strokeWidth="1.6" opacity="0.6" />
        </g>
      );
    case 'sharp_fringe':
      return (
        <g>
          <path d="M 38,48 C 36,24 50,19 62,20 C 77,21 84,29 82,48 L 76,36 L 69,43 L 62,33 L 54,44 L 47,36 L 38,48 Z" fill={p.hairColor} />
          <path d="M 48,26 L 66,26" stroke={p.hairHighlight} strokeWidth="1.5" opacity="0.5" />
        </g>
      );
    case 'rebel_undercut':
      return (
        <g>
          <path d="M 39,44 C 37,25 46,16 64,17 C 79,18 85,26 81,43 C 75,33 65,28 52,33 L 44,39 Z" fill={p.hairColor} />
          <path d="M 46,24 Q 62,18 76,25" fill="none" stroke={p.hairHighlight} strokeWidth="2.6" opacity="0.82" strokeLinecap="round" />
        </g>
      );
    case 'pompadour':
      return (
        <g>
          <path d="M 39,45 C 37,24 46,14 63,15 C 79,16 84,26 81,45 C 76,33 68,28 57,30 C 48,31 43,37 39,45 Z" fill={p.hairColor} />
          <path d="M 48,21 Q 63,16 76,23" fill="none" stroke={p.hairHighlight} strokeWidth="2" opacity="0.65" />
        </g>
      );
    case 'wavy_bob':
    case 'asym_bob':
      return (
        <g>
          <path
            d={
              p.hairStyle === 'asym_bob'
                ? 'M 36,52 C 35,24 52,19 63,20 C 78,21 85,30 84,54 C 79,40 73,33 64,32 C 53,32 45,42 36,52 Z'
                : 'M 36,50 C 36,24 50,20 60,20 C 72,20 84,25 84,50 C 78,37 70,32 60,33 C 50,32 42,37 36,50 Z'
            }
            fill={p.hairColor}
          />
          <path d="M 47,26 Q 60,22 74,28" fill="none" stroke={p.hairHighlight} strokeWidth="1.6" opacity="0.6" />
        </g>
      );
    case 'low_bun':
    case 'swept_updo':
    case 'half_ponytail':
    case 'braided_side':
      return (
        <g>
          <path d="M 38,48 C 38,24 52,21 60,21 C 68,21 82,24 82,48 C 76,35 67,31 60,33 C 53,31 44,35 38,48 Z" fill={p.hairColor} />
          <path d="M 40,48 C 38,56 39,62 42,66" fill="none" stroke={p.hairColor} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M 47,27 Q 60,23 73,27" fill="none" stroke={p.hairHighlight} strokeWidth="1.4" opacity="0.55" />
        </g>
      );
    case 'cropped_iron':
    case 'bristly_short':
      return (
        <g>
          <path d="M 39,45 C 39,25 49,21 60,21 C 71,21 81,25 81,45 C 78,34 70,30 60,30 C 50,30 42,34 39,45 Z" fill={p.hairColor} />
          <path d="M 40,39 L 44,35 M 76,35 L 80,39" stroke={p.hairHighlight} strokeWidth="2" opacity="0.7" />
        </g>
      );
    case 'buzzcut_scar':
      return (
        <g>
          <path d="M 40,44 C 40,26 50,22 60,22 C 70,22 80,26 80,44 C 76,34 69,31 60,31 C 51,31 44,34 40,44 Z" fill={p.hairColor} />
          {/* Iconic weathered brow scar */}
          <path d="M 67,39 L 73,50" stroke="#9E5952" strokeWidth="1.35" strokeLinecap="round" opacity="0.85" />
        </g>
      );
    case 'spiky_youth':
      return (
        <path
          d="M 38,45 L 36,30 L 45,25 L 48,17 L 58,23 L 66,16 L 73,24 L 83,26 L 81,45 C 76,34 68,31 60,32 C 51,31 44,35 38,45 Z"
          fill={p.hairColor}
        />
      );
    case 'hooded_cowl':
      return (
        <g>
          <path d="M 38,46 C 42,32 78,32 82,46 C 75,36 45,36 38,46 Z" fill={p.hairColor} />
          <path d="M 27,82 C 26,40 36,18 60,18 C 84,18 94,40 93,82" fill="none" stroke={p.outfitTrim} strokeWidth="1.5" opacity="0.65" />
        </g>
      );
    case 'cloth_headband':
      return (
        <g>
          <path d="M 38,46 C 38,24 50,20 60,20 C 70,20 82,24 82,46 C 78,35 68,32 60,32 C 52,32 42,35 38,46 Z" fill={p.hairColor} />
          {/* Cloth headband */}
          <path d="M 38,37 Q 60,32 82,37 L 82,42 Q 60,37 38,42 Z" fill={p.outfitTrim} stroke="#0B0E14" strokeWidth="0.9" />
        </g>
      );
    case 'tang_topknot':
    case 'tang_lady_bun':
    case 'kerchief_bun':
      return (
        <g>
          <path d="M 38,46 C 38,25 50,22 60,22 C 70,22 82,25 82,46 C 77,35 69,31 60,31 C 51,31 43,35 38,46 Z" fill={p.hairColor} />
          <path d="M 46,28 Q 60,24 74,28" fill="none" stroke={p.hairHighlight} strokeWidth="1.4" opacity="0.55" />
        </g>
      );
    case 'neat_part':
    default:
      return (
        <g>
          <path d="M 39,46 C 38,24 50,20 61,20 C 74,20 83,26 81,46 C 76,34 68,31 58,31 L 48,37 Z" fill={p.hairColor} />
          <line x1="48" y1="24" x2="48" y2="33" stroke={p.skinTone} strokeWidth="1.1" opacity="0.7" />
        </g>
      );
  }
};

const AccessoryLayer: React.FC<{ acc: AccessoryType; p: CharacterVisualProfile }> = ({ acc, p }) => {
  switch (acc) {
    case 'gold_glasses':
      return (
        <g stroke="#E8BE76" strokeWidth="1.25" fill="rgba(232,210,165,0.12)">
          <rect x="43.5" y="48.5" width="13.5" height="9" rx="2.5" />
          <rect x="63" y="48.5" width="13.5" height="9" rx="2.5" />
          <line x1="57" y1="52.5" x2="63" y2="52.5" />
          <line x1="40" y1="51.5" x2="43.5" y2="51.5" />
          <line x1="76.5" y1="51.5" x2="80" y2="51.5" />
          <line x1="46" y1="50" x2="49" y2="55.5" stroke="#FFFFFF" strokeWidth="0.7" opacity="0.55" />
          <line x1="65.5" y1="50" x2="68.5" y2="55.5" stroke="#FFFFFF" strokeWidth="0.7" opacity="0.55" />
        </g>
      );
    case 'thick_glasses':
      return (
        <g stroke="#141821" strokeWidth="2.1" fill="rgba(160,210,240,0.12)">
          <rect x="43" y="48" width="14" height="9.5" rx="2" />
          <rect x="63" y="48" width="14" height="9.5" rx="2" />
          <line x1="57" y1="52" x2="63" y2="52" />
          <line x1="45.5" y1="49.8" x2="48.5" y2="55.8" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.55" />
          <line x1="65.5" y1="49.8" x2="68.5" y2="55.8" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.55" />
        </g>
      );
    case 'round_glasses':
      return (
        <g stroke="#8F5E38" strokeWidth="1.5" fill="rgba(232,200,150,0.12)">
          <circle cx="50.5" cy="53" r="6.2" />
          <circle cx="69.5" cy="53" r="6.2" />
          <line x1="56.7" y1="53" x2="63.3" y2="53" />
          <line x1="47.5" y1="50" x2="50" y2="55" stroke="#FFFFFF" strokeWidth="0.7" opacity="0.55" />
        </g>
      );
    case 'brass_monocle':
      return (
        <g>
          <circle cx="69.5" cy="53" r="6.5" fill="rgba(232,190,118,0.16)" stroke="#E8BE76" strokeWidth="1.6" />
          <path d="M 76,55 Q 81,74 77,94" fill="none" stroke="#E8BE76" strokeWidth="0.9" strokeDasharray="2 1.5" />
          <line x1="66.5" y1="50" x2="69.5" y2="55.5" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.65" />
        </g>
      );
    case 'neck_headphones':
      return (
        <g>
          <path d="M 41,87 C 41,103 79,103 79,87" fill="none" stroke="#1E2532" strokeWidth="3.5" />
          <rect x="36" y="85" width="9" height="13" rx="4" fill="#2A3342" stroke={p.outfitTrim} strokeWidth="1.2" />
          <rect x="75" y="85" width="9" height="13" rx="4" fill="#2A3342" stroke={p.outfitTrim} strokeWidth="1.2" />
        </g>
      );
    case 'broadcast_headset':
      return (
        <g>
          <path d="M 37,54 C 35,20 85,20 83,54" fill="none" stroke="#202736" strokeWidth="3.2" />
          <rect x="34" y="48" width="6.5" height="15" rx="3" fill="#252E3D" stroke={p.outfitTrim} strokeWidth="1.2" />
          <rect x="79.5" y="48" width="6.5" height="15" rx="3" fill="#252E3D" stroke={p.outfitTrim} strokeWidth="1.2" />
          {/* Boom mic curving toward mouth */}
          <path d="M 82,60 Q 80,75 68,75" fill="none" stroke="#1B212E" strokeWidth="1.6" />
          <circle cx="66.5" cy="75" r="2.2" fill={p.outfitTrim} />
        </g>
      );
    case 'earpiece':
      return (
        <g>
          <circle cx="80.5" cy="57" r="2.4" fill="#1C2432" stroke="#4BA39B" strokeWidth="1.1" />
          <path d="M 80.5,59.5 Q 82,70 76,88" fill="none" stroke="#8EE0D8" strokeWidth="0.9" strokeDasharray="2 2" opacity="0.8" />
        </g>
      );
    case 'stethoscope':
      return (
        <g>
          <path d="M 46,90 C 44,106 49,118 60,120 C 71,118 76,106 74,90" fill="none" stroke="#1D2630" strokeWidth="2.8" />
          <line x1="60" y1="120" x2="60" y2="128" stroke="#1D2630" strokeWidth="2.4" />
          <circle cx="60" cy="130" r="4.2" fill="#DCE6EC" stroke="#4A5A68" strokeWidth="1.3" />
          <circle cx="60" cy="130" r="1.8" fill="#4BA39B" />
        </g>
      );
    case 'forehead_goggles':
    case 'snow_goggles':
      return (
        <g>
          <path d="M 38,37 L 82,37" stroke="#22262E" strokeWidth="4" />
          <rect
            x="43"
            y="31.5"
            width="14.5"
            height="9.5"
            rx="4"
            fill={acc === 'snow_goggles' ? '#5B9BD5' : '#D48A49'}
            stroke={acc === 'snow_goggles' ? '#D6E8F5' : '#C99B58'}
            strokeWidth="1.6"
          />
          <rect
            x="62.5"
            y="31.5"
            width="14.5"
            height="9.5"
            rx="4"
            fill={acc === 'snow_goggles' ? '#5B9BD5' : '#D48A49'}
            stroke={acc === 'snow_goggles' ? '#D6E8F5' : '#C99B58'}
            strokeWidth="1.6"
          />
          <line x1="46" y1="34" x2="50" y2="39" stroke="#FFFFFF" strokeWidth="1" opacity="0.65" />
          <line x1="65.5" y1="34" x2="69.5" y2="39" stroke="#FFFFFF" strokeWidth="1" opacity="0.65" />
        </g>
      );
    case 'wrench':
      return (
        <g transform="translate(88, 92) rotate(22)">
          <rect x="-3" y="-14" width="6" height="44" rx="2" fill="#8C99A8" stroke="#141922" strokeWidth="1.2" />
          <path d="M -8,-14 C -8,-24 8,-24 8,-14 L 4,-14 L 4,-19 L -4,-19 L -4,-14 Z" fill="#B6C2CF" stroke="#141922" strokeWidth="1.1" />
        </g>
      );
    case 'scarf':
      return (
        <g>
          <path
            d="M 41,85 C 48,93 72,93 79,85 L 82,97 C 72,104 48,104 38,97 Z"
            fill={p.outfitTrim}
            stroke="#0D1016"
            strokeWidth="1.1"
          />
          <path d="M 65,98 L 76,122 L 66,124 L 58,100 Z" fill={p.outfitTrim} stroke="#0D1016" strokeWidth="1" />
        </g>
      );
    case 'lapel_badge':
      return (
        <g>
          <polygon points="78,105 80,109 84,109 81,112 82,116 78,113.5 74,116 75,112 72,109 76,109" fill="#E8BE76" stroke="#181209" strokeWidth="0.7" />
        </g>
      );
    case 'press_badge':
      return (
        <g>
          <path d="M 48,90 L 58,116 L 72,90" fill="none" stroke={p.outfitTrim} strokeWidth="1.4" opacity="0.85" />
          <rect x="52" y="115" width="13" height="16" rx="2" fill="#F2EBDD" stroke="#1A202C" strokeWidth="1" />
          <rect x="52" y="115" width="13" height="4" rx="1" fill={p.accentColor} />
          <line x1="54.5" y1="123" x2="62.5" y2="123" stroke="#5E697A" strokeWidth="1.1" />
          <line x1="54.5" y1="126.5" x2="60.5" y2="126.5" stroke="#5E697A" strokeWidth="1" />
        </g>
      );
    case 'captain_cap':
    case 'sheriff_cap':
      return (
        <g>
          <path
            d="M 35,34 C 37,16 83,16 85,34 Z"
            fill={acc === 'captain_cap' ? '#1A3447' : '#1F2F45'}
            stroke="#0A0E14"
            strokeWidth="1.3"
          />
          <path d="M 33,34 Q 60,29 87,34 Q 60,40 33,34 Z" fill="#101720" stroke="#0A0E14" strokeWidth="1" />
          <path d="M 37,32 Q 60,28 83,32" fill="none" stroke="#E8BE76" strokeWidth="1.8" />
          <circle cx="60" cy="24" r="3.2" fill="#E8BE76" stroke="#141008" strokeWidth="0.7" />
        </g>
      );
    case 'futou_hat':
      return (
        <g>
          {/* Iconic Tang Dynasty Black Gauze Winged Official Hat (幞头) */}
          <path d="M 38,34 C 39,14 81,14 82,34 Z" fill="#181A20" stroke="#080A0D" strokeWidth="1.3" />
          <path d="M 41,28 Q 60,24 79,28" fill="none" stroke="#D4A359" strokeWidth="1.1" opacity="0.7" />
          {/* Two distinctive horizontal Futou gauze wings */}
          <path d="M 39,30 Q 22,29 12,33 Q 22,36 39,34 Z" fill="#1A1D24" stroke="#080A0D" strokeWidth="1" />
          <path d="M 81,30 Q 98,29 108,33 Q 98,36 81,34 Z" fill="#1A1D24" stroke="#080A0D" strokeWidth="1" />
        </g>
      );
    case 'scholar_cap':
      return (
        <g>
          <path d="M 38,34 C 40,16 80,16 82,34 Q 60,29 38,34 Z" fill="#2A2636" stroke={p.outfitTrim} strokeWidth="1.1" />
          <circle cx="60" cy="25" r="2.2" fill="#76B59C" stroke="#E8BE76" strokeWidth="0.8" />
        </g>
      );
    case 'jade_hairpin':
      return (
        <g>
          <line x1="36" y1="20" x2="86" y2="25" stroke="#E8BE76" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="84" cy="25" r="3.2" fill="#63C9BD" stroke="#E8BE76" strokeWidth="1" />
          <line x1="84" y1="28" x2="85" y2="38" stroke="#E8BE76" strokeWidth="1" />
          <circle cx="85" cy="39" r="1.8" fill="#E8BE76" />
        </g>
      );
    case 'jade_crown':
      return (
        <g>
          <rect x="52" y="13" width="16" height="8" rx="3" fill="#4BA39B" stroke="#E8BE76" strokeWidth="1.2" />
          <line x1="46" y1="17" x2="74" y2="17" stroke="#E8BE76" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      );
    case 'folding_fan':
      return (
        <g transform="translate(88, 118) rotate(-18)">
          <path d="M 0,0 L -20,-24 A 30,30 0 0,1 18,-26 Z" fill="#F2E7D0" stroke="#7A5632" strokeWidth="1.2" />
          <line x1="0" y1="0" x2="-12" y2="-24" stroke="#7A5632" strokeWidth="0.7" opacity="0.65" />
          <line x1="0" y1="0" x2="-2" y2="-27" stroke="#7A5632" strokeWidth="0.7" opacity="0.65" />
          <line x1="0" y1="0" x2="9" y2="-26" stroke="#7A5632" strokeWidth="0.7" opacity="0.65" />
          <path d="M -12,-16 Q -2,-20 8,-15" fill="none" stroke="#364652" strokeWidth="1.2" opacity="0.6" />
        </g>
      );
    case 'turban_cap':
      return (
        <g>
          <path d="M 35,36 C 35,13 85,13 85,36 Q 60,30 35,36 Z" fill="#8A3B28" stroke="#E8BE76" strokeWidth="1.3" />
          <path d="M 37,30 Q 60,24 83,30" fill="none" stroke="#E8BE76" strokeWidth="2.2" />
          <polygon points="60,19 63,24 60,28 57,24" fill="#67C5A8" stroke="#E8BE76" strokeWidth="0.9" />
        </g>
      );
    case 'scroll_bundle':
      return (
        <g transform="translate(26, 110) rotate(-18)">
          <rect x="-4" y="-14" width="8" height="32" rx="3" fill="#EFE4CC" stroke="#6E5233" strokeWidth="1.1" />
          <line x1="-4" y1="2" x2="4" y2="2" stroke="#C85B46" strokeWidth="2.2" />
        </g>
      );
    case 'none':
    default:
      return null;
  }
};

export const CharacterPortrait: React.FC<CharacterPortraitProps> = ({
  npc,
  npcId,
  name,
  role,
  mood,
  theme = 'corporate',
  factionColor,
  size = 'md',
  shape = 'editorial',
  showMoodBadge,
  showVipBadge = false,
  className = '',
  style,
}) => {
  const uid = useId().replace(/:/g, '');
  const [imgFailed, setImgFailed] = useState(false);

  const profile = getCharacterVisualProfile(
    {
      id: npcId ?? npc?.id,
      name: name ?? npc?.name,
      role: role ?? npc?.role,
      avatarColor: factionColor ?? npc?.avatarColor,
      avatarSeed: npc?.avatarSeed,
      archetype: npc?.archetype,
    },
    theme
  );

  const activeMood: DominantMood = mood ?? npc?.dominantMood ?? 'calm';
  const moodSpec = MOOD_VISUALS[activeMood] || MOOD_VISUALS.calm;
  const frameAccent = factionColor || npc?.avatarColor || profile.accentColor;
  const dims = SIZE_MAP[size];
  const isCircle = shape === 'circle';
  const displayMoodBadge = showMoodBadge ?? (size === 'md' || size === 'lg' || size === 'xl');
  const isVip = showVipBadge && (npc?.influence ?? 0) >= 8;
  const isBroken = Boolean(npc?.breakingPointTriggered);

  const borderRadius = isCircle ? '50%' : shape === 'square' ? 8 : size === 'xs' ? 6 : 11;

  return (
    <div
      className={`character-portrait character-portrait--${size} ${isBroken ? 'character-portrait--breaking' : ''} ${className}`.trim()}
      title={`${profile.name}${profile.role ? ` · ${profile.role}` : ''}（${moodSpec.label}）`}
      style={{
        position: 'relative',
        width: isCircle ? dims.w : dims.w,
        height: isCircle ? dims.w : dims.h,
        borderRadius,
        overflow: 'hidden',
        flexShrink: 0,
        border: `1.5px solid ${isBroken ? '#FF4E42' : `${frameAccent}AA`}`,
        boxShadow: `0 6px 20px rgba(0, 0, 0, 0.45), inset 0 0 0 1px rgba(255,255,255,0.08), 0 0 ${
          activeMood === 'panicked' || activeMood === 'angry' ? '14px' : '8px'
        } ${moodSpec.glowColor}`,
        background: `linear-gradient(155deg, ${profile.backdropTone[0]}, ${profile.backdropTone[1]})`,
        ...style,
      }}
    >
      {profile.portraitImage && !imgFailed ? (
        <img
          src={profile.portraitImage}
          alt={profile.name}
          onError={() => setImgFailed(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      ) : (
        <svg
          viewBox="4 6 112 126"
          width="100%"
          height="100%"
          preserveAspectRatio="xMidYMin slice"
          style={{ display: 'block' }}
        >
          <defs>
            <linearGradient id={`bg_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={profile.backdropTone[0]} />
              <stop offset="100%" stopColor={profile.backdropTone[1]} />
            </linearGradient>
            <radialGradient id={`glow_${uid}`} cx="74%" cy="28%" r="65%">
              <stop offset="0%" stopColor={moodSpec.color} stopOpacity="0.42" />
              <stop offset="55%" stopColor={frameAccent} stopOpacity="0.14" />
              <stop offset="100%" stopColor={profile.backdropTone[1]} stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`skin_${uid}`} x1="20%" y1="20%" x2="88%" y2="85%">
              <stop offset="0%" stopColor={profile.skinShadow} />
              <stop offset="42%" stopColor={profile.skinTone} />
              <stop offset="100%" stopColor={profile.skinTone} />
            </linearGradient>
            <linearGradient id={`vignette_${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#070A10" stopOpacity="0.16" />
              <stop offset="68%" stopColor="#070A10" stopOpacity="0" />
              <stop offset="100%" stopColor="#070A10" stopOpacity="0.62" />
            </linearGradient>
            <pattern id={`grain_${uid}`} width="6" height="6" patternUnits="userSpaceOnUse">
              <circle cx="1.5" cy="1.5" r="0.55" fill="#F5EBD6" opacity="0.06" />
              <circle cx="4.5" cy="4.5" r="0.45" fill="#080B12" opacity="0.08" />
            </pattern>
          </defs>

          {/* 1. Editorial Painterly Backdrop */}
          <rect x="0" y="0" width="120" height="136" fill={`url(#bg_${uid})`} />
          <rect x="0" y="0" width="120" height="136" fill={`url(#glow_${uid})`} />

          {/* Disco Elysium-inspired diagonal brush stroke behind head */}
          <path
            d="M -6,78 L 124,20 L 128,44 L -2,102 Z"
            fill={frameAccent}
            opacity="0.11"
          />
          <path
            d="M 10,16 L 112,68 L 106,80 L 4,28 Z"
            fill={moodSpec.color}
            opacity="0.08"
          />

          <ThemeBackdropMotif motif={profile.signatureMotif} accent={frameAccent} />

          {/* 2. Back Hair / Hood Cowl */}
          <BackHairLayer p={profile} />

          {/* 3. Sculpted Torso & Detailed Outfit */}
          <OutfitLayer p={profile} rimColor={moodSpec.color} />

          {/* 4. Neck & Cast Chin Shadow */}
          <path d="M 51,79 L 69,79 L 71,94 C 66,98 54,98 49,94 Z" fill={profile.skinTone} />
          <path d="M 51,79 L 69,79 L 68,87 C 63,90 56,90 51,86 Z" fill={profile.skinShadow} opacity="0.72" />

          {/* 5. Ears */}
          <ellipse cx="40" cy="57" rx="3.4" ry="5.8" fill={profile.skinShadow} />
          <ellipse cx="80" cy="57" rx="3.4" ry="5.8" fill={profile.skinTone} />

          {/* 6. Sculpted Face & Chiaroscuro Rim */}
          <path d={facePathFor(profile.faceShape)} fill={`url(#skin_${uid})`} stroke="#141821" strokeWidth="1.25" />
          {/* Editorial right-edge rim light along cheek & jaw */}
          <path
            d="M 79,44 C 79,62 73,79 62,85"
            fill="none"
            stroke={moodSpec.color}
            strokeWidth="1.6"
            opacity="0.55"
            strokeLinecap="round"
          />

          {/* Subtle rosy/warm cheek wash */}
          <ellipse cx="48" cy="63" rx="4.5" ry="2.4" fill="#D97466" opacity={activeMood === 'angry' ? 0.28 : 0.12} />
          <ellipse cx="72" cy="63" rx="4.5" ry="2.4" fill="#D97466" opacity={activeMood === 'angry' ? 0.28 : 0.12} />

          {/* 7. Facial Hair */}
          <FacialHairLayer p={profile} />

          {/* 8. Live Mood-Reactive Eyes, Brows & Mouth */}
          <MoodExpressionLayer p={profile} mood={activeMood} />

          {/* 9. Front Hair */}
          <FrontHairLayer p={profile} />

          {/* 10. Signature Accessories (primary + optional secondary) */}
          {profile.secondaryAccessory && <AccessoryLayer acc={profile.secondaryAccessory} p={profile} />}
          <AccessoryLayer acc={profile.accessory} p={profile} />

          {/* 11. Subtle Editorial Paper Grain, Vignette & Archival Corner Ticks */}
          <rect x="0" y="0" width="120" height="136" fill={`url(#grain_${uid})`} />
          <rect x="0" y="0" width="120" height="136" fill={`url(#vignette_${uid})`} />
          {shape === 'editorial' && size !== 'xs' && (
            <g stroke={frameAccent} strokeWidth="1.4" opacity="0.78" fill="none">
              <rect x="7" y="9" width="106" height="120" rx="5" strokeWidth="0.55" opacity="0.32" />
              <path d="M 9,19 L 9,10 L 18,10" />
              <path d="M 102,10 L 111,10 L 111,19" />
              <path d="M 9,119 L 9,128 L 18,128" />
              <path d="M 102,128 L 111,128 L 111,119" />
            </g>
          )}
        </svg>
      )}

      {/* VIP Gold Crest */}
      {isVip && (
        <span
          style={{
            position: 'absolute',
            top: 3,
            right: 4,
            fontSize: size === 'lg' || size === 'xl' ? 11 : 9,
            color: '#F3D084',
            textShadow: '0 1px 4px rgba(0,0,0,0.9)',
            lineHeight: 1,
            pointerEvents: 'none',
          }}
        >
          ★
        </span>
      )}

      {/* Live Mood Status Stamp */}
      {displayMoodBadge && !isCircle && (
        <div
          style={{
            position: 'absolute',
            left: 4,
            right: 4,
            bottom: 4,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 4,
            padding: size === 'md' ? '1px 4px' : '2px 6px',
            borderRadius: 5,
            background: 'rgba(10, 14, 20, 0.84)',
            border: `1px solid ${moodSpec.color}88`,
            fontSize: size === 'md' ? 9 : 10,
            fontWeight: 700,
            color: moodSpec.color,
            letterSpacing: '0.04em',
            pointerEvents: 'none',
          }}
        >
          <span
            style={{
              width: 5,
              height: 5,
              borderRadius: '50%',
              background: moodSpec.color,
              boxShadow: `0 0 6px ${moodSpec.color}`,
            }}
          />
          {isBroken ? '临界爆发' : moodSpec.label}
        </div>
      )}
    </div>
  );
};
