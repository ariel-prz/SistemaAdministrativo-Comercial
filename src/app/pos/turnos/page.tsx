import { TurnsDisplay } from "./TurnsDisplay";

export const metadata = { title: "Turnos" };

export default function TurnosPage() {
  // Pantalla para el televisor del local. El layout de /pos ya exige sesión.
  return <TurnsDisplay />;
}
