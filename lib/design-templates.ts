import type { BusinessType, ButtonStyle, FontChoice } from "@/lib/types/database";

export interface DesignTemplate {
  id: string;
  label: string;
  businessTypes: BusinessType[];
  themeColor: string;
  backgroundColor: string;
  fontFamily: FontChoice;
  buttonStyle: ButtonStyle;
}

export const DESIGN_TEMPLATES: DesignTemplate[] = [
  {
    id: "minimal-zarif",
    label: "Minimal Zarif",
    businessTypes: ["cafe", "barber"],
    themeColor: "#8A6D4B",
    backgroundColor: "#FAF7F2",
    fontFamily: "playfair",
    buttonStyle: "rounded",
  },
  {
    id: "cesur-modern",
    label: "Cesur Modern",
    businessTypes: ["barber"],
    themeColor: "#FF5A36",
    backgroundColor: "#141414",
    fontFamily: "poppins",
    buttonStyle: "pill",
  },
  {
    id: "sicak-butik",
    label: "Sıcak Butik",
    businessTypes: ["cafe"],
    themeColor: "#C97A63",
    backgroundColor: "#FCEEE9",
    fontFamily: "caveat",
    buttonStyle: "pill",
  },
  {
    id: "zeytin-dali",
    label: "Zeytin Dalı",
    businessTypes: ["cafe"],
    themeColor: "#6B7A58",
    backgroundColor: "#F6F4EC",
    fontFamily: "playfair",
    buttonStyle: "rounded",
  },
  {
    id: "mono-studyo",
    label: "Mono Stüdyo",
    businessTypes: ["barber"],
    themeColor: "#111111",
    backgroundColor: "#FFFFFF",
    fontFamily: "poppins",
    buttonStyle: "square",
  },
  {
    id: "retro-vitray",
    label: "Retro Vitray",
    businessTypes: ["cafe"],
    themeColor: "#1F4D4A",
    backgroundColor: "#FBF3E3",
    fontFamily: "poppins",
    buttonStyle: "pill",
  },
  {
    id: "tas-teras",
    label: "Taş Teras",
    businessTypes: ["cafe", "barber"],
    themeColor: "#B5694B",
    backgroundColor: "#2B2924",
    fontFamily: "playfair",
    buttonStyle: "rounded",
  },
  {
    id: "klinik-beyaz",
    label: "Klinik Beyaz",
    businessTypes: ["cafe", "barber"],
    themeColor: "#4A90D9",
    backgroundColor: "#FFFFFF",
    fontFamily: "inter",
    buttonStyle: "rounded",
  },
  {
    id: "enerji-mavi",
    label: "Enerji Mavi",
    businessTypes: ["cafe", "barber"],
    themeColor: "#0F5FA8",
    backgroundColor: "#FFFFFF",
    fontFamily: "poppins",
    buttonStyle: "pill",
  },
  {
    id: "pastel-bulut",
    label: "Pastel Bulut",
    businessTypes: ["cafe", "barber"],
    themeColor: "#8E7CC3",
    backgroundColor: "#F7F5FC",
    fontFamily: "inter",
    buttonStyle: "pill",
  },
  {
    id: "neon-gece",
    label: "Neon Gece",
    businessTypes: ["barber"],
    themeColor: "#FF3FA4",
    backgroundColor: "#15131F",
    fontFamily: "poppins",
    buttonStyle: "pill",
  },
  {
    id: "zarif-lacivert",
    label: "Zarif Lacivert",
    businessTypes: ["cafe", "barber"],
    themeColor: "#C9A449",
    backgroundColor: "#101A33",
    fontFamily: "playfair",
    buttonStyle: "rounded",
  },
  {
    id: "toprak-tonu",
    label: "Toprak Tonu",
    businessTypes: ["cafe", "barber"],
    themeColor: "#B5693F",
    backgroundColor: "#F4ECE2",
    fontFamily: "poppins",
    buttonStyle: "rounded",
  },
  {
    id: "taze-yesil",
    label: "Taze Yeşil",
    businessTypes: ["cafe", "barber"],
    themeColor: "#1E9E73",
    backgroundColor: "#F2FBF6",
    fontFamily: "inter",
    buttonStyle: "pill",
  },
];
