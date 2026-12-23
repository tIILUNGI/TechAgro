export type AngolaLocation = {
  name: string;
  province: string;
  lng: number;
  lat: number;
  zoom: number;
};

/** Principais cidades de Angola (coordenadas aproximadas do centro urbano). */
export const ANGOLA_LOCATIONS: AngolaLocation[] = [
  { name: "Luanda", province: "Luanda", lng: 13.2343, lat: -8.8383, zoom: 11 },
  { name: "Huambo", province: "Huambo", lng: 15.7392, lat: -12.7761, zoom: 12 },
  { name: "Benguela", province: "Benguela", lng: 13.4072, lat: -12.5763, zoom: 12 },
  { name: "Lobito", province: "Benguela", lng: 13.536, lat: -12.3498, zoom: 12 },
  { name: "Lubango", province: "Huíla", lng: 13.4925, lat: -14.9177, zoom: 12 },
  { name: "Malanje", province: "Malanje", lng: 16.3409, lat: -9.5402, zoom: 12 },
  { name: "Kuito", province: "Bié", lng: 16.9333, lat: -12.3833, zoom: 12 },
  { name: "Uíge", province: "Uíge", lng: 15.0613, lat: -7.6087, zoom: 12 },
  { name: "Ndalatando", province: "Cuanza Norte", lng: 14.91, lat: -9.2978, zoom: 12 },
  { name: "Soyo", province: "Zaire", lng: 12.3689, lat: -6.1349, zoom: 11 },
  { name: "Cabinda", province: "Cabinda", lng: 12.197, lat: -5.556, zoom: 12 },
  { name: "Menongue", province: "Cuando Cubango", lng: 17.6911, lat: -14.6585, zoom: 11 },
  { name: "Namibe", province: "Namibe", lng: 12.1522, lat: -15.1961, zoom: 12 },
  { name: "Ondjiva", province: "Cunene", lng: 15.7392, lat: -17.0667, zoom: 11 },
  { name: "Sumbe", province: "Cuanza Sul", lng: 13.8437, lat: -11.2061, zoom: 12 },
  { name: "Dundo", province: "Lunda Norte", lng: 20.8269, lat: -7.3697, zoom: 11 },
  { name: "Saurimo", province: "Lunda Sul", lng: 20.3915, lat: -9.6608, zoom: 11 },
  { name: "Caxito", province: "Bengo", lng: 13.6641, lat: -8.5786, zoom: 12 },
  { name: "Mbanza Kongo", province: "Zaire", lng: 14.2369, lat: -6.2694, zoom: 11 },
  { name: "Luena", province: "Moxico", lng: 19.9067, lat: -11.7833, zoom: 11 },
];

export const ANGOLA_CENTER: [number, number] = [17.5, -12.5];
