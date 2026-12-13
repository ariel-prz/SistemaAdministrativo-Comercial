import { KitchenBoard } from "./KitchenBoard";

export const metadata = { title: "Cocina" };

export default function CocinaPage() {
  // El layout de /pos ya exige sesión; el proxy filtra por rol.
  return <KitchenBoard />;
}
