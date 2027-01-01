export type RoomPresetId =
  | "DARK_CHARCOAL"
  | "BROWN_WHITE"
  | "WHITE_GRAY"
  | "WARM_BEIGE";

export interface RoomPreset {
  id: RoomPresetId;
  label: string;
  backWall: string;
  sideWalls: string;
  ceiling: string;
  baseboard: string;
  floorBase: string;
  floorGrout: string;
  background: string;
  exposure: number;
  hemiIntensity: number;
  keyIntensity: number;
  fillIntensity: number;
  contactOpacity: number;
}

export const ROOM_PRESETS: Record<RoomPresetId, RoomPreset> = {
  DARK_CHARCOAL: {
    id: "DARK_CHARCOAL",
    label: "Negro & Gris",
    backWall: "#1E1F22",
    sideWalls: "#393D3C",
    ceiling: "#46484A",
    baseboard: "#26282B",
    floorBase: "#2A2C30",
    floorGrout: "#1B1D20",
    background: "#18191C",
    exposure: 1.02,
    hemiIntensity: 0.3,
    keyIntensity: 2.45,
    fillIntensity: 0.22,
    contactOpacity: 0.78,
  },
  BROWN_WHITE: {
    id: "BROWN_WHITE",
    label: "Marrón & Blanco",
    backWall: "#3D2D25",
    sideWalls: "#F5F0E6",
    ceiling: "#FAF7F0",
    baseboard: "#EDE6DA",
    floorBase: "#DDD3C5",
    floorGrout: "#C0B4A4",
    background: "#ECE6DC",
    exposure: 0.96,
    hemiIntensity: 0.36,
    keyIntensity: 2.3,
    fillIntensity: 0.24,
    contactOpacity: 0.7,
  },
  WHITE_GRAY: {
    id: "WHITE_GRAY",
    label: "Blanco & Gris",
    backWall: "#565A5E",
    sideWalls: "#F4F5F7",
    ceiling: "#FFFFFF",
    baseboard: "#E2E5E9",
    floorBase: "#D8D8D5",
    floorGrout: "#B5B7B4",
    background: "#EAECEF",
    exposure: 0.95,
    hemiIntensity: 0.38,
    keyIntensity: 2.25,
    fillIntensity: 0.25,
    contactOpacity: 0.68,
  },
  WARM_BEIGE: {
    id: "WARM_BEIGE",
    label: "Beige & Arena",
    backWall: "#8E867E",
    sideWalls: "#E6D5BD",
    ceiling: "#FAF7F0",
    baseboard: "#EFE6D8",
    floorBase: "#D8C8B8",
    floorGrout: "#BAA896",
    background: "#EFE7DC",
    exposure: 0.94,
    hemiIntensity: 0.38,
    keyIntensity: 2.2,
    fillIntensity: 0.25,
    contactOpacity: 0.66,
  },
};

export const ROOM_PRESET_LIST: RoomPreset[] = [
  ROOM_PRESETS.DARK_CHARCOAL,
  ROOM_PRESETS.BROWN_WHITE,
  ROOM_PRESETS.WHITE_GRAY,
  ROOM_PRESETS.WARM_BEIGE,
];
